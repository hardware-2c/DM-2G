const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route, body } = require('../_lib/http')

// 機器人呼叫：{ pair_code, device_uid } → 取得長期 device token
module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  return core.pairDevice(getStore(), await body(req))
})
