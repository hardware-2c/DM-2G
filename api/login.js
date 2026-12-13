const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route, body } = require('./_lib/http')

module.exports = route(async (req) => {
  if (req.method !== 'POST') return { error: 'METHOD_NOT_ALLOWED' }
  const b = await body(req)
  return core.login(getStore(), b.code)
})
