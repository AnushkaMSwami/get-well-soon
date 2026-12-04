import mysql, { type Pool, type PoolConnection } from 'mysql2/promise';
import 'dotenv/config';

function requireProductionConfiguration(): void {
  if (process.env.NODE_ENV !== 'production') return;
  const required = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_DATABASE', 'JWT_SECRET'];
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (missing.length) throw new Error(`Missing required production environment variables: ${missing.join(', ')}`);
  const origins = (process.env.CORS_ORIGINS || process.env.APP_URL || '').split(',').map((value) => value.trim()).filter(Boolean);
  if (!origins.length) throw new Error('Set CORS_ORIGINS to the allowed frontend origin(s) in production');
  for (const origin of origins) {
    let parsed: URL;
    try { parsed = new URL(origin); } catch { throw new Error('CORS_ORIGINS must contain valid origin URLs'); }
    if (parsed.protocol !== 'https:' || parsed.origin !== origin) throw new Error('Production CORS origins must be HTTPS origins without paths');
  }
}

requireProductionConfiguration();

export const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || '')
  .split(',').map((value) => value.trim()).filter(Boolean);

export const pool: Pool = mysql.createPool({
  host: process.env.MYSQL_HOST || '127.0.0.1',
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER || 'gws_app',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'get_well_soon',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  allowPublicKeyRetrieval: true,
  dateStrings: true,
});

export async function testDatabaseConnection(): Promise<void> {
  const connection: PoolConnection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}
