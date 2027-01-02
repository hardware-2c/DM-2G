import nodemailer from 'nodemailer';
import { HttpError } from './http.js';

let customSender = null;
let smtpTransportFactory = (options) => nodemailer.createTransport(options);

export function __setMailSender(fn) {
  customSender = typeof fn === 'function' ? fn : null;
}

export function __setSmtpTransportFactory(fn) {
  smtpTransportFactory = typeof fn === 'function'
    ? fn
    : (options) => nodemailer.createTransport(options);
}

function getSmtpConfig() {
  const user = typeof process.env.SMTP_USER === 'string' ? process.env.SMTP_USER.trim() : '';
  const pass = typeof process.env.SMTP_PASS === 'string' ? process.env.SMTP_PASS.replace(/\s+/g, '') : '';
  const hostRaw = typeof process.env.SMTP_HOST === 'string' ? process.env.SMTP_HOST.trim() : '';
  const host = hostRaw || (/@(?:gmail|googlemail)\.com$/i.test(user) ? 'smtp.gmail.com' : '');
  const portRaw = Number(process.env.SMTP_PORT);
  const port = Number.isInteger(portRaw) && portRaw > 0 ? portRaw : 465;
  const secureRaw = typeof process.env.SMTP_SECURE === 'string' ? process.env.SMTP_SECURE.trim() : '';
  const secure = secureRaw ? /^(1|true|yes)$/i.test(secureRaw) : port === 465;
  const fromRaw = typeof process.env.MAIL_FROM === 'string' ? process.env.MAIL_FROM.trim() : '';
  const from = fromRaw || (user ? `DM-2G <${user}>` : '');
  return { host, port, secure, user, pass, from };
}

function getResendConfig() {
  const apiKey = typeof process.env.RESEND_API_KEY === 'string' ? process.env.RESEND_API_KEY.trim() : '';
  const fromRaw = typeof process.env.MAIL_FROM === 'string' && process.env.MAIL_FROM.trim()
    ? process.env.MAIL_FROM
    : (typeof process.env.RESEND_FROM === 'string' ? process.env.RESEND_FROM : '');
  const from = fromRaw.trim();
  return { apiKey, from };
}

export function getMailTransportMode() {
  if (customSender) return 'custom';
  const smtp = getSmtpConfig();
  if (smtp.user && smtp.pass && smtp.host && smtp.from) return 'smtp';
  const resend = getResendConfig();
  if (resend.apiKey && resend.from) return 'resend';
  return 'none';
}

export function isMailConfigured() {
  return getMailTransportMode() !== 'none';
}

function escapeHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPasswordResetEmail({ to, username, code, expiresMinutes = 10 }) {
  const safeName = String(username || '').trim() || '玩家';
  const safeCode = String(code || '').trim();
  const subject = 'DM-2G 密碼重設驗證碼';
  const text = [
    `您好 ${safeName}：`,
    '',
    `您正在申請重設 DM-2G 帳號密碼，驗證碼為：${safeCode}`,
    `此驗證碼將於 ${expiresMinutes} 分鐘後失效，請勿提供給他人。`,
    '',
    '若非本人操作，請忽略此郵件並確保您的帳號安全。'
  ].join('\n');

  const html = [
    '<div style="font-family:-apple-system,BlinkMacSystemFont,Segoe UI,PingFang TC,Microsoft JhengHei,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;color:#1d1e22;">',
    '<h2 style="margin:0 0 12px;font-size:18px;">DM-2G 密碼重設驗證碼</h2>',
    `<p style="margin:0 0 16px;font-size:14px;line-height:1.6;">您好 ${escapeHtml(safeName)}，您正在申請重設 DM-2G 帳號密碼，請於 <strong>${escapeHtml(expiresMinutes)} 分鐘</strong>內輸入以下驗證碼：</p>`,
    `<div style="margin:16px 0;padding:14px 18px;border-radius:8px;background:#f4f6fb;font-size:28px;font-weight:700;letter-spacing:6px;text-align:center;color:#2045a8;">${escapeHtml(safeCode)}</div>`,
    '<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:#6f747e;">請勿將驗證碼提供給任何人。若非本人操作，請忽略此郵件。</p>',
    '</div>'
  ].join('');

  if (customSender) {
    return customSender({ to, username: safeName, code: safeCode, expiresMinutes, subject, text, html });
  }

  const smtp = getSmtpConfig();
  if (smtp.user && smtp.pass && smtp.host && smtp.from) {
    try {
      const transport = smtpTransportFactory({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
      await transport.sendMail({
        from: smtp.from,
        to,
        subject,
        text,
        html
      });
      return { sent: true, mode: 'smtp' };
    } catch {
      throw new HttpError(502, 'MAIL_SEND_FAILED', '驗證碼郵件發送失敗，請稍後再試或聯繫管理員');
    }
  }

  const { apiKey, from } = getResendConfig();
  if (!apiKey || !from) {
    throw new HttpError(
      503,
      'MAIL_NOT_CONFIGURED',
      '伺服器尚未設定郵件發送服務，暫無法自動寄送驗證碼。如需立即重設密碼，請聯繫管理員取得一次性重設碼。'
    );
  }

  let response;
  try {
    response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text,
        html
      })
    });
  } catch {
    throw new HttpError(502, 'MAIL_SEND_FAILED', '驗證碼郵件發送失敗，請稍後再試或聯繫管理員');
  }

  if (!response.ok) {
    throw new HttpError(502, 'MAIL_SEND_FAILED', '驗證碼郵件發送失敗，請稍後再試或聯繫管理員');
  }
  return { sent: true, mode: 'resend' };
}
