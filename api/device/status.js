const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route } = require('../_lib/http')

// 小程序用：機器人現在在幹什麼（在線、狀態、電量、幾秒前回報）
module.exports = route(async (req) => {
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  return core.deviceStatus(store, user)
})
