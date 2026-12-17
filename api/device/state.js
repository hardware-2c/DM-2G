const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route, body } = require('../_lib/http')

// 機器人狀態一變就上報：{ state, detail }
// state: idle | reminding | session | confirm | done | skip_today | offline
module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  const store = getStore()
  const device = await core.requireDevice(store, req.headers)
  return core.deviceState(store, device, await body(req))
})
