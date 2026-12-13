const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route, body } = require('../_lib/http')

// 小程序呼叫：產生 6 位配對碼（5 分鐘有效），顯示給使用者輸入到機器人
module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  return core.createPairCode(store, user, await body(req))
})
