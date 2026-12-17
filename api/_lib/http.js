function send(res, status, obj) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(obj))
}

function body(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body)
  if (typeof req.body === 'string') {
    try {
      return Promise.resolve(JSON.parse(req.body || '{}'))
    } catch (e) {
      return Promise.resolve({})
    }
  }
  return new Promise((resolve) => {
    let raw = ''
    req.on('data', (c) => (raw += c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(raw || '{}'))
      } catch (e) {
        resolve({})
      }
    })
  })
}

// 包一層：統一把 Error.code 轉成 HTTP status，錯誤只回代碼不回堆疊
function route(fn) {
  return async (req, res) => {
    try {
      const out = await fn(req, res)
      if (!res.writableEnded) send(res, 200, out === undefined ? { ok: true } : out)
    } catch (e) {
      const status = e.status || 400
      // 不印 token、不印完整 openid
      console.error('[api]', status, e.code || e.message)
      if (!res.writableEnded) send(res, status, { error: e.code || 'ERROR', message: e.message })
    }
  }
}

module.exports = { send, body, route }
