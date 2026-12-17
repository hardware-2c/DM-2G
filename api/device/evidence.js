const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route, body } = require('../_lib/http')

// 感測證據：{ chore_id?, kind, score, detail }
// kind: tool_off | tool_on | motion | current | manual
module.exports = route(async (req) => {
  if (req.method !== 'POST') return core.bad('METHOD_NOT_ALLOWED')
  const store = getStore()
  const device = await core.requireDevice(store, req.headers)
  return core.deviceEvidence(store, device, await body(req))
})
