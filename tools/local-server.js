// 本機測試伺服器：路由與 Vercel 上的 /api 完全相同，用來驗證「機器人遠程連接」整條鏈路
// 用法：node tools/local-server.js [port]
const http = require('http')
const { URL } = require('url')

const ROUTES = {
  'POST /api/login': require('../api/login'),
  'GET /api/me': require('../api/me'),
  'GET /api/chores': require('../api/chores'),
  'POST /api/chores': require('../api/chores'),
  'PATCH /api/chore': require('../api/chore'),
  'DELETE /api/chore': require('../api/chore'),
  'POST /api/complete': require('../api/complete'),
  'GET /api/stats': require('../api/stats'),
  'POST /api/device/pair-code': require('../api/device/pair-code'),
  'POST /api/device/pair': require('../api/device/pair'),
  'GET /api/device/tasks': require('../api/device/tasks'),
  'POST /api/device/checkin': require('../api/device/checkin'),
  'POST /api/device/heartbeat': require('../api/device/heartbeat'),
  'POST /api/device/state': require('../api/device/state'),
  'POST /api/device/evidence': require('../api/device/evidence'),
  'GET /api/device/status': require('../api/device/status')
}

const port = Number(process.argv[2] || 8787)

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost')
  const path = u.pathname
  const handler = ROUTES[req.method + ' ' + path]
  if (!handler) {
    res.statusCode = 404
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ error: 'NO_ROUTE', path, method: req.method }))
    return
  }
  const query = {}
  u.searchParams.forEach((v, k) => (query[k] = v))

  let raw = ''
  req.on('data', (c) => (raw += c))
  await new Promise((r) => req.on('end', r))
  let parsed = {}
  try {
    parsed = raw ? JSON.parse(raw) : {}
  } catch (e) {
    parsed = {}
  }

  req.query = query
  req.body = parsed
  await handler(req, res)
}).listen(port, () => {
  console.log('[local-server] listening on http://127.0.0.1:' + port)
  console.log('[local-server] DATA_FILE =', process.env.DATA_FILE || '(default .data/db.json)')
})
