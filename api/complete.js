const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route, body } = require('./_lib/http')

module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  const id = req.query && req.query.id
  const b = await body(req)
  return core.complete(store, user, id, b.via)
})
