import crypto from 'node:crypto';
import { query } from '../lib/db.js';
import {
  authenticateRequest,
  createSession,
  extractBearerToken,
  formatUser,
  hashToken,
  parseDeviceInfo
} from '../lib/auth.js';
import { handleCors, handleError, readJsonBody, requireMethod, sendJson } from '../lib/http.js';

const TICKET_TTL_SECONDS = 60;
const TICKET_PATTERN = /^[a-f0-9]{64}$/i;

export default async function handler(req, res) {
  if (handleCors(req, res)) return;
  if (!requireMethod(req, res, 'POST')) return;

  try {
    const bearer = extractBearerToken(req);
    const body = await readJsonBody(req);

    if (bearer) {
      const session = await authenticateRequest(req);
      if (!session) {
        sendJson(res, 401, { code: 'UNAUTHORIZED', error: '登入階段已失效，請重新登入' });
        return;
      }
      await query(
        `DELETE FROM public.portal_tickets WHERE user_id = $1 AND expires_at <= NOW()`,
        [session.row.id]
      );
      const ticket = crypto.randomBytes(32).toString('hex');
      const ticketHash = hashToken(ticket);
      const expiresAt = new Date(Date.now() + TICKET_TTL_SECONDS * 1000).toISOString();
      await query(
        `INSERT INTO public.portal_tickets (ticket_hash, user_id, expires_at)
         VALUES ($1, $2, $3::timestamptz)`,
        [ticketHash, session.row.id, expiresAt]
      );
      sendJson(res, 201, {
        ticket,
        expiresIn: TICKET_TTL_SECONDS
      });
      return;
    }

    const rawTicket = typeof body.ticket === 'string' ? body.ticket.trim() : '';
    if (!TICKET_PATTERN.test(rawTicket)) {
      sendJson(res, 401, { code: 'INVALID_TICKET', error: '登入憑證無效或已過期，請重新從遊戲開啟' });
      return;
    }
    const ticketHash = hashToken(rawTicket);
    const consumed = await query(
      `DELETE FROM public.portal_tickets
       WHERE ticket_hash = $1 AND expires_at > NOW()
       RETURNING user_id`,
      [ticketHash]
    );
    if (!consumed.length) {
      sendJson(res, 401, { code: 'INVALID_TICKET', error: '登入憑證無效或已過期，請重新從遊戲開啟' });
      return;
    }
    const userRows = await query(
      `SELECT id, account_id, uid, username, account_type, is_admin, server_region, server_locked_at, character_created_at, user_data
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [consumed[0].user_id]
    );
    if (!userRows.length) {
      sendJson(res, 401, { code: 'INVALID_TICKET', error: '帳號不存在或已註銷' });
      return;
    }
    const { token } = await createSession(userRows[0].id, parseDeviceInfo(req, body));
    sendJson(res, 200, {
      token,
      user: formatUser(userRows[0])
    });
  } catch (err) {
    handleError(res, err, '無法驗證帳號中心登入憑證');
  }
}
