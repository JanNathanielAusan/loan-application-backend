import 'reflect-metadata';
import {
  ArgumentsHost, Catch, ExceptionFilter, HttpException, Logger, ValidationPipe,
} from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppModule } from './app.module';

@Catch()
class ApiErrors implements ExceptionFilter {
  private readonly log = new Logger(ApiErrors.name);

  catch(error: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const statusCode = error instanceof HttpException ? error.getStatus() : 500;
    const details = error instanceof HttpException ? error.getResponse() : undefined;
    const value = typeof details === 'object' && details !== null && 'message' in details
      ? details.message : details;
    const errors = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
    const message = typeof value === 'string' ? value
      : statusCode === 400 ? 'Request validation failed.' : 'An unexpected error occurred.';
    if (statusCode >= 500) this.log.error('Request failed with status ' + statusCode + '.');
    if (statusCode === 401 && !['/api/v1/auth/login', '/api/v1/auth/refresh'].includes(request.path)) {
      response.setHeader('WWW-Authenticate', 'Bearer');
    }
    response.status(statusCode).json({
      success: false, statusCode, message, errors, timestamp: new Date().toISOString(),
    });
  }
}

async function start() {
  const app = await NestFactory.create(AppModule, { abortOnError: false });
  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    validationError: { target: false, value: false },
  }));
  app.useGlobalFilters(new ApiErrors());
  app.enableShutdownHooks();
  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '127.0.0.1');
  Logger.log('Listening on http://127.0.0.1:' + port + '/api/v1', 'Bootstrap');
}

void start().catch(() => {
  Logger.error('Startup failed. Check local configuration and the MySQL connection.', 'Bootstrap');
  process.exitCode = 1;
});
