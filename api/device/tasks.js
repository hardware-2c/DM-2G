const { getStore } = require('../_lib/store')
const core = require('../_lib/core')
const { route } = require('../_lib/http')

// 機器人每 60 秒輪詢：今天要做的家務、哪些做完、幾件未做
module.exports = route(async (req) => {
  const store = getStore()
  const device = await core.requireDevice(store, req.headers)
  return core.deviceTasks(store, device)
})
