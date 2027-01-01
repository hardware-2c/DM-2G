import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query } from '../lib/db.js';
import { formatUid, hashPassword, TEST_SERVER, validateAccount, validatePassword } from '../lib/auth.js';

function loadLocalEnv() {
  if (process.env.DATABASE_URL) return;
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
  const resetPassword = args.includes('--reset-password');
  const positional = args.filter(arg => !arg.startsWith('--'));
  const [rawAccount, rawPassword] = positional;

  if (!rawAccount || !rawPassword) {
    console.error('用法：node server/scripts/provision-test-account.mjs <username> <password> [--reset-password]');
    process.exit(1);
  }
  if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
    console.error('缺少 DATABASE_URL（請透過環境變數或未進版控的 server/.env 提供）');
    process.exit(1);
  }

  const { username, usernameLower } = validateAccount(rawAccount);
  const password = validatePassword(rawPassword);
  const passwordHash = hashPassword(password);

  const existing = await query(
    `SELECT id, uid, username, account_type, server_region
     FROM public.users
     WHERE username_lower = $1
     LIMIT 1`,
    [usernameLower]
  );

  if (existing.length) {
    const row = existing[0];
    const currentUid = formatUid(row.uid);
    if (row.account_type !== 'test') {
      console.error(`帳號 ${row.username} 已是普通帳號（UID: ${currentUid || '尚未建角'}），拒絕改為測試帳號。`);
      process.exit(1);
    }
    if (!resetPassword) {
      console.error(`測試帳號 ${row.username} 已存在（UID: ${currentUid || '尚未建角'}，伺服器: ${row.server_region}）。如需重設密碼請加上 --reset-password。`);
      process.exit(1);
    }
    const updated = await query(
      `UPDATE public.users
       SET password_hash = $1, updated_at = NOW()
       WHERE id = $2 AND account_type = 'test'
       RETURNING uid, username, account_type, server_region`,
      [passwordHash, row.id]
    );
    const uid = formatUid(updated[0].uid);
    console.log(JSON.stringify({
      action: 'password_reset',
      uid,
      username: updated[0].username,
      accountType: updated[0].account_type,
      server: updated[0].server_region,
      ...(uid ? {} : { note: 'UID 將於首次進入遊戲建立角色時依 Develop 規則生成' })
    }));
    return;
  }

  const inserted = await query(
    `INSERT INTO public.users (username, username_lower, password_hash, account_type, server_region, server_locked_at)
     VALUES ($1, $2, $3, 'test', $4, NOW())
     RETURNING uid, username, account_type, server_region`,
    [username, usernameLower, passwordHash, TEST_SERVER]
  );
  console.log(JSON.stringify({
    action: 'created',
    uid: formatUid(inserted[0].uid),
    username: inserted[0].username,
    accountType: inserted[0].account_type,
    server: inserted[0].server_region,
    note: 'UID 將於首次進入遊戲建立角色時依 Develop 規則生成'
  }));
}

main().catch(err => {
  console.error('派發測試帳號失敗：', err && err.message ? err.message : '未知錯誤');
  process.exit(1);
});
