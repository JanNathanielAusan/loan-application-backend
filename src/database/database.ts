import 'dotenv/config';
import 'reflect-metadata';
import { DataSourceOptions } from 'typeorm';
import { entities } from './entities';

export function databaseOptions(): DataSourceOptions {
  const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;
  if (DB_USER === undefined || DB_PASSWORD === undefined || !DB_NAME) {
    throw new Error('Set DB_USER, DB_PASSWORD and DB_NAME in your local .env.');
  }
  return {
    type: 'mysql',
    connectorPackage: 'mysql2',
    host: DB_HOST || '127.0.0.1',
    port: Number(DB_PORT || 3306),
    username: DB_USER,
    password: DB_PASSWORD,
    database: DB_NAME,
    timezone: 'Z',
    charset: 'utf8mb4_unicode_ci',
    extra: { decimalNumbers: true },
    entities,
    synchronize: false,
  };
}
