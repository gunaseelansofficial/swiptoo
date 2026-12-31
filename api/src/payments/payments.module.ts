import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  HttpStatus,
  Injectable,
  Logger,
  Module,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import * as crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { USER_ROLES } from '../shared/constants';
import { PaymentMethod, PaymentStatus, Prisma } from '../shared/database';
import { createRazorpayOrderSchema, verifyRazorpayPaymentSchema } from '../shared/validation';
import { EnvService } from '../config/env.module';
import { OrdersModule, OrdersService } from '../orders/orders.module';
import { PrismaService } from '../prisma/prisma.module';
import { CurrentUser, Public, Roles, type AuthenticatedUser } from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly razorpay: Razorpay | null;

  constructor(
    private readonly envService: EnvService,
    private readonly ordersService: OrdersService,
    private readonly prisma: PrismaService,
  ) {
    const keyId = this.envService.get('RAZORPAY_KEY_ID');
    const keySecret = this.envService.get('RAZORPAY_KEY_SECRET');
    this.razorpay =
      keyId && keySecret && !keyId.startsWith('your_')
        ? new Razorpay({ key_id: keyId, key_secret: keySecret })
        : null;
  }

  private getKeySecretOrThrow(): string {
    const secret = this.envService.get('RAZORPAY_KEY_SECRET');
    if (!secret || secret.startsWith('your_')) {
      throw new BadRequestException(
        'Razorpay keys are not configured. Please use COD or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }
    return secret;
  }

  private verifyHmacSha256(payload: string | Buffer, signature: string, secret: string): boolean {
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const expectedBuf = Buffer.from(expected, 'utf8');
    const providedBuf = Buffer.from(signature, 'utf8');
    if (expectedBuf.length !== providedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, providedBuf);
  }

  async createRazorpayOrder(
    userId: string,
    body: {
      items: Array<{ productId: string; variantId?: string | null; quantity: number }>;
      addressId: string;
      couponCode?: string;
    },
  ) {
    if (!this.razorpay) {
      throw new BadRequestException(
        'Razorpay keys are not configured. Please use COD or configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      );
    }

    // Server-side authoritative pricing calculation
    const quote = await this.ordersService.computeOrderQuote(userId, body);

    const rzpOrder = await this.razorpay.orders.create({
      amount: quote.totalPaise,
      currency: 'INR',
      receipt: `rcpt_${Date.now()}`,
    });

    return {
      id: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      keyId: this.envService.get('RAZORPAY_KEY_ID'),
    };
  }

  async verifyRazorpayPayment(
    userId: string,
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      items: Array<{ productId: string; variantId?: string | null; quantity: number }>;
      addressId: string;
      couponCode?: string;
      deliveryInstructions?: string[];
      deliveryNote?: string | null;
      idempotencyKey?: string;
    },
  ) {
    const secret = this.getKeySecretOrThrow();
    const signatureValid = this.verifyHmacSha256(
      `${body.razorpayOrderId}|${body.razorpayPaymentId}`,
      body.razorpaySignature,
      secret,
    );

    if (!signatureValid) {
      throw new BadRequestException('Invalid Razorpay payment signature');
    }

    // Idempotent check for duplicate frontend callback
    const existingPayment = await this.prisma.payment.findUnique({
      where: { gatewayPaymentId: body.razorpayPaymentId },
      include: { order: true },
    });
    if (existingPayment) {
      return {
        success: true,
        orderId: existingPayment.orderId,
        orderNumber: existingPayment.order.orderNumber,
      };
    }

    const quote = await this.ordersService.computeOrderQuote(userId, {
      items: body.items,
      addressId: body.addressId,
      couponCode: body.couponCode,
    });

    // Verify gateway payment amount & status with Razorpay API when client is active
    if (this.razorpay) {
      const paymentEntity = await this.razorpay.payments.fetch(body.razorpayPaymentId);
      if (Number(paymentEntity.amount) !== quote.totalPaise) {
        throw new BadRequestException('Payment amount mismatch against order total');
      }
      if (paymentEntity.order_id && paymentEntity.order_id !== body.razorpayOrderId) {
        throw new BadRequestException('Razorpay order mismatch');
      }
      if (paymentEntity.currency && paymentEntity.currency !== 'INR') {
        throw new BadRequestException('Invalid payment currency');
      }
      if (!['authorized', 'captured'].includes(String(paymentEntity.status))) {
        throw new BadRequestException(`Razorpay payment is not completed (status: ${paymentEntity.status})`);
      }
    }

    const order = await this.ordersService.createOrderTransactional(userId, {
      items: body.items,
      addressId: body.addressId,
      paymentMethod: PaymentMethod.ONLINE,
      couponCode: body.couponCode,
      deliveryInstructions: body.deliveryInstructions,
      deliveryNote: body.deliveryNote,
      idempotencyKey: body.idempotencyKey,
      paymentStatus: PaymentStatus.COMPLETED,
      gatewayOrderId: body.razorpayOrderId,
      gatewayPaymentId: body.razorpayPaymentId,
      gatewaySignature: body.razorpaySignature,
    });

    return {
      success: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
      order,
    };
  }

  async handleWebhook(
    signature: string | undefined,
    rawBody: Buffer | undefined,
    payload: Record<string, unknown>,
    headerEventId?: string,
  ) {
    const webhookSecret = this.envService.get('RAZORPAY_WEBHOOK_SECRET');
    if (!webhookSecret) {
      throw new BadRequestException('Razorpay webhook secret is not configured');
    }
    if (!signature) {
      throw new BadRequestException('Missing Razorpay webhook signature');
    }
    if (!rawBody || rawBody.length === 0) {
      throw new BadRequestException('Missing raw webhook request body for signature verification');
    }

    if (!this.verifyHmacSha256(rawBody, signature, webhookSecret)) {
      throw new BadRequestException('Invalid Razorpay webhook signature');
    }

    const eventType = String(payload.event || 'unknown');
    const entity = ((payload.payload as Record<string, unknown> | undefined)?.payment as
      | Record<string, unknown>
      | undefined)?.entity as Record<string, unknown> | undefined;
    const paymentId = entity?.id ? String(entity.id) : null;
    const orderGatewayId = entity?.order_id ? String(entity.order_id) : null;
    const bodyHash = crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16);
    const eventKey = headerEventId
      ? `rzp:${headerEventId}`
      : `${eventType}:${paymentId ?? orderGatewayId ?? bodyHash}`;

    const existingEvent = await this.prisma.webhookEvent.findUnique({
      where: { eventId: eventKey },
    });
    if (existingEvent) {
      return { received: true, duplicate: true };
    }

    const paymentCurrency = entity?.currency ? String(entity.currency).toUpperCase() : null;
    const paymentAmount = entity?.amount !== undefined ? Number(entity.amount) : null;

    // Wrap webhook event recording + payment state update in a single transaction so a
    // failed payment update rolls back the event row and permits Razorpay retries.
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.webhookEvent.create({
          data: {
            provider: 'razorpay',
            eventId: eventKey,
            eventType,
            payload: payload as Prisma.InputJsonValue,
          },
        });

        if (eventType === 'payment.captured' && orderGatewayId) {
          if (paymentCurrency && paymentCurrency !== 'INR') {
            this.logger.warn(`Ignoring payment.captured with unexpected currency ${paymentCurrency}`);
            return;
          }
          const payment = await tx.payment.findUnique({
            where: { gatewayOrderId: orderGatewayId },
          });
          if (!payment) return;
          if (paymentAmount !== null && Number.isFinite(paymentAmount) && paymentAmount !== payment.amountPaise) {
            this.logger.warn(
              `Ignoring payment.captured amount mismatch for ${orderGatewayId}: expected ${payment.amountPaise}, got ${paymentAmount}`,
            );
            return;
          }
          if (payment.status !== PaymentStatus.COMPLETED) {
            await tx.payment.update({
              where: { id: payment.id },
              data: {
                status: PaymentStatus.COMPLETED,
                gatewayPaymentId: paymentId ?? payment.gatewayPaymentId,
                verifiedAt: new Date(),
              },
            });
          }
        } else if (eventType === 'payment.failed' && orderGatewayId) {
          // Only fail PENDING payments so out-of-order failure events never overwrite COMPLETED.
          await tx.payment.updateMany({
            where: { gatewayOrderId: orderGatewayId, status: PaymentStatus.PENDING },
            data: {
              status: PaymentStatus.FAILED,
              gatewayPaymentId: paymentId,
            },
          });
        }
        // NOTE: payment.authorized is deliberately NOT treated as COMPLETED/captured.
      });
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === 'P2002') {
        return { received: true, duplicate: true };
      }
      throw err;
    }

    this.logger.log(`Processed Razorpay webhook ${eventKey}`);
    return { received: true, duplicate: false };
  }
}

@ApiTags('Payments')
@Controller()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('orders/create-payment')
  @Roles(USER_ROLES.CUSTOMER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create Razorpay order with server-verified amount' })
  async createRazorpayOrder(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createRazorpayOrderSchema))
    body: {
      items: Array<{ productId: string; variantId?: string | null; quantity: number }>;
      addressId: string;
      couponCode?: string;
    },
  ) {
    return this.paymentsService.createRazorpayOrder(user.id, body);
  }

  @HttpCode(HttpStatus.OK)
  @Post('orders/verify-payment')
  @Roles(USER_ROLES.CUSTOMER)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Verify Razorpay signature + amount and create order idempotently' })
  async verifyRazorpayPayment(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(verifyRazorpayPaymentSchema))
    body: {
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
      items: Array<{ productId: string; variantId?: string | null; quantity: number }>;
      addressId: string;
      couponCode?: string;
      deliveryInstructions?: string[];
      deliveryNote?: string | null;
      idempotencyKey?: string;
    },
  ) {
    return this.paymentsService.verifyRazorpayPayment(user.id, body);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @Post('payments/webhook')
  @ApiOperation({ summary: 'Razorpay webhook receiver with raw-body signature verification & idempotency' })
  async webhook(
    @Headers('x-razorpay-signature') signature: string | undefined,
    @Headers('x-razorpay-event-id') eventId: string | undefined,
    @Req() req: RawBodyRequest<Request>,
    @Body() payload: Record<string, unknown>,
  ) {
    return this.paymentsService.handleWebhook(signature, req.rawBody, payload, eventId);
  }
}

@Module({
  imports: [OrdersModule],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
