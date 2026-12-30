import { neon } from '@neondatabase/serverless';

let cachedUrl = '';
let cachedSql = null;
let customExecutor = null;

export function __setQueryExecutor(fn) {
  customExecutor = typeof fn === 'function' ? fn : null;
}

export function __resetClientCache() {
  cachedUrl = '';
  cachedSql = null;
}

export function getSql() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    const err = new Error('DATABASE_URL or POSTGRES_URL is not configured');
    err.code = 'DB_NOT_CONFIGURED';
    throw err;
  }
  if (!cachedSql || cachedUrl !== url) {
    cachedUrl = url;
    cachedSql = neon(url);
  }
  return cachedSql;
}

export async function query(text, params = []) {
  const result = customExecutor
    ? await customExecutor(text, params)
    : await getSql().query(text, params);
  if (Array.isArray(result)) return result;
  if (result && Array.isArray(result.rows)) return result.rows;
  return [];
}

export function getPgErrorCode(err) {
  if (!err || typeof err !== 'object') return '';
  return String(err.code || (err.cause && err.cause.code) || '');
}
