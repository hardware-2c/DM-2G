const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route, body } = require('../_lib/http')

// 機器人按鍵打卡：{ chore_id }
module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  const store = getStore()
  const device = await core.requireDevice(store, req.headers)
  return core.deviceCheckin(store, device, await body(req))
})
