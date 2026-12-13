const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route } = require('./_lib/http')

module.exports = route(async (req) => {
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  return core.stats(store, user)
})
