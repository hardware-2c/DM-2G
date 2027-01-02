import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '../lib/db.js';
import { formatAccountId, formatUid, validateAccount } from '../lib/auth.js';

function loadLocalEnv() {
  if (process.env.DATABASE_URL || process.env.POSTGRES_URL) return;
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const envFile = path.resolve(dir, '../.env');
  if (!existsSync(envFile)) return;
  const lines = readFileSync(envFile, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

async function main() {
  loadLocalEnv();
  const args = process.argv.slice(2);
  const revoke = args.includes('--revoke');
  const positional = args.filter(arg => !arg.startsWith('--'));
  const [rawAccount] = positional;

  if (!rawAccount) {
    console.error('用法：node server/scripts/set-admin.mjs <username> [--revoke]');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
    console.error('缺少 DATABASE_URL（請透過環境變數或未進版控的 server/.env 提供）');
    process.exit(1);
  }

  const { usernameLower } = validateAccount(rawAccount);
  const rows = revoke
    ? await query(
        `UPDATE public.users
         SET is_admin = FALSE, updated_at = NOW()
         WHERE username_lower = $1
         RETURNING username, account_id, uid, account_type, server_region, is_admin`,
        [usernameLower]
      )
    : await query(
        `SELECT id, username, account_id, uid, account_type, server_region, is_admin
         FROM public.promote_user_to_admin($1)`,
        [usernameLower]
      );

  if (!rows.length) {
    console.error(`找不到帳號：${rawAccount}`);
    process.exit(1);
  }

  const row = rows[0];
  console.log(JSON.stringify({
    action: revoke ? 'admin_revoked' : 'admin_granted',
    username: row.username,
    accountId: formatAccountId(row.account_id),
    uid: formatUid(row.uid),
    accountType: row.account_type,
    server: row.server_region || '',
    isAdmin: Boolean(row.is_admin)
  }));
}

main().catch((err) => {
  console.error('更新管理員權限失敗：', err && err.message ? err.message : '未知錯誤');
  process.exit(1);
});
