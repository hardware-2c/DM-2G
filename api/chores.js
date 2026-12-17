const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route, body } = require('./_lib/http')

module.exports = route(async (req) => {
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  if (req.method === 'POST') return core.createChore(store, user, await body(req))
  const date = (req.query && req.query.date) || null
  if (date) return core.today(store, user, date)
  return { items: await store.listChores(user.id) }
})
