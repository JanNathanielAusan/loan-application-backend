import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccessGuard, AuthController, AuthService, jwtOptions } from './auth/auth';
import { databaseOptions } from './database/database';
import { AuthSession, LoanApplication, UserAccount } from './database/entities';
import { DocumentsController, DocumentsService } from './resources/documents';
import { LoansController, LoansService } from './resources/loans';
import { WorkflowController, WorkflowService } from './resources/workflow';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: () => ({ ...databaseOptions(), retryAttempts: 1 }) }),
    TypeOrmModule.forFeature([UserAccount, AuthSession]),
    JwtModule.registerAsync({ useFactory: jwtOptions }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 200 }]),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
})
class AuthModule {}

@Module({
  imports: [TypeOrmModule.forFeature([LoanApplication])],
  controllers: [LoansController],
  providers: [LoansService],
})
class LoansModule {}

@Module({
  controllers: [DocumentsController],
  providers: [DocumentsService],
})
class DocumentsModule {}

@Module({
  controllers: [WorkflowController],
  providers: [WorkflowService],
})
class WorkflowModule {}

@Module({ imports: [AuthModule, LoansModule, DocumentsModule, WorkflowModule] })
export class AppModule {}
