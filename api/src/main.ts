import * as path from 'node:path';
import * as fs from 'node:fs';
import * as crypto from 'node:crypto';
import dotenv from 'dotenv';

const localEnv = path.resolve(process.cwd(), '.env');
if (fs.existsSync(localEnv)) {
  dotenv.config({ path: localEnv });
}

import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { ServerOptions } from 'socket.io';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { EnvService } from './config/env.module';

class RestrictedCorsIoAdapter extends IoAdapter {
  constructor(
    app: NestExpressApplication,
    private readonly allowedOrigins: string[],
  ) {
    super(app);
  }

  createIOServer(port: number, options?: ServerOptions) {
    return super.createIOServer(port, {
      ...options,
      cors: {
        origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
          // Allow non-browser clients (e.g. mobile/server-to-server) with no Origin header
          if (!origin) return callback(null, true);
          if (this.allowedOrigins.includes(origin)) return callback(null, true);
          return callback(new Error(`Socket.IO origin not allowed: ${origin}`), false);
        },
        credentials: true,
        methods: ['GET', 'POST'],
      },
      allowRequest: (
        req: { headers: { origin?: string } },
        callback: (err: string | null | undefined, success: boolean) => void,
      ) => {
        const origin = req.headers.origin;
        if (!origin || this.allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(`Origin not allowed: ${origin}`, false);
      },
    });
  }
}

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true, // Required for exact Razorpay webhook HMAC-SHA256 verification
  });

  const envService = app.get(EnvService);
  const port = Number(process.env.PORT || envService.get('API_PORT'));
  const corsOrigins = envService.corsOrigins;
  const isProd = envService.get('NODE_ENV') === 'production';

  app.enableShutdownHooks();
  app.useWebSocketAdapter(new RestrictedCorsIoAdapter(app, corsOrigins));

  // Trust single reverse proxy hop (Nginx) so client IPs and secure cookies work correctly
  app.set('trust proxy', 1);

  app.use(compression());
  app.use(cookieParser());
  // Lightweight structured request logging with correlation ID (never logs bodies/cookies/secrets)
  app.use(
    (
      req: { method: string; originalUrl?: string; url: string; headers: Record<string, string | string[] | undefined> },
      res: { statusCode: number; setHeader: (k: string, v: string) => void; on: (e: string, cb: () => void) => void },
      next: () => void,
    ) => {
      const incomingId = req.headers['x-request-id'];
      const requestId =
        typeof incomingId === 'string' && incomingId.trim().length > 0 && incomingId.length <= 128
          ? incomingId.trim()
          : crypto.randomUUID();
      res.setHeader('X-Request-Id', requestId);
      const startedAt = Date.now();
      res.on('finish', () => {
        if (isProd) {
          const url = (req.originalUrl || req.url).split('?')[0];
          process.stdout.write(
            `${JSON.stringify({
              ts: new Date().toISOString(),
              level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
              requestId,
              method: req.method,
              path: url,
              status: res.statusCode,
              durationMs: Date.now() - startedAt,
            })}\n`,
          );
        }
      });
      next();
    },
  );
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (corsOrigins.includes(origin)) return callback(null, true);
      return callback(new Error(`Not allowed by CORS: ${origin}`), false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  const uploadsPath = path.resolve(process.cwd(), envService.get('LOCAL_UPLOAD_DIR'));
  fs.mkdirSync(uploadsPath, { recursive: true });
  if (envService.get('STORAGE_DRIVER') === 'local') {
    app.useStaticAssets(uploadsPath, { prefix: '/uploads' });
  }

  app.setGlobalPrefix('api/v1');

  const swaggerEnv = envService.get('SWAGGER_ENABLED');
  const swaggerEnabled = swaggerEnv !== undefined ? swaggerEnv : !isProd;
  if (swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('SWIFTOO 2.0 API')
      .setDescription('Central NestJS API for SWIFTOO Customer, Admin, and Delivery Partner apps')
      .setVersion('2.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
    logger.log(`Swagger docs enabled at http://localhost:${port}/api/docs`);
  } else {
    logger.log('Swagger docs disabled in production');
  }

  await app.listen(port, '0.0.0.0');
  logger.log(`SWIFTOO 2.0 NestJS API running on http://0.0.0.0:${port}/api/v1`);
}

bootstrap().catch((err) => {
  console.error('Failed to start NestJS API:', err);
  process.exit(1);
});
