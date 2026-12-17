const { getStore } = require('./_lib/store')
const core = require('./_lib/core')
const { route } = require('./_lib/http')

module.exports = route(async (req) => {
  const store = getStore()
  const user = await core.requireUser(store, req.headers)
  const devices = await store.listDevices(user.id)
  return {
    user: { id: user.id, nickname: user.nickname, role: user.role },
    devices: devices.map((d) => ({ uid: d.device_uid, name: d.name, place: d.place, battery: d.battery }))
  }
})
