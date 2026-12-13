const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route, body } = require('./_lib/http')

module.exports = route(async (req) => {
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  const id = req.query && req.query.id
  if (req.method === 'PATCH') return core.updateChore(store, user, id, await body(req))
  if (req.method === 'DELETE') return core.removeChore(store, user, id)
  return core.bad('METHOD_NOT_ALLOWED')
})
