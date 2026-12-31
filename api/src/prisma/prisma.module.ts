import { Global, Injectable, Logger, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '../shared/database';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      const dbUrl = process.env.DATABASE_URL || '';
      if (!dbUrl.includes('connection_limit=')) {
        this.logger.warn(
          'DATABASE_URL does not specify connection_limit; set connection_limit=10&pool_timeout=20 to protect RDS connections.',
        );
      }
      if (!dbUrl.includes('sslmode=verify-full')) {
        this.logger.warn(
          'DATABASE_URL does not enforce sslmode=verify-full; TLS certificate verification is recommended for AWS RDS.',
        );
      }
    }
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
