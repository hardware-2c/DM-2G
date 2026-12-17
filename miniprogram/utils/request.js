// 所有網路請求的唯一出口：統一帶 token、統一處理 401
const BASE_URL = 'https://dm-2g.vercel.app' // TODO: 換成實際的 Vercel 專案網域（見 docs/ARCHITECTURE.md §5）

function request({ url, method = 'GET', data = {}, auth = true }) {
  return new Promise((resolve, reject) => {
    const header = { 'content-type': 'application/json' }
    if (auth) {
      const token = wx.getStorageSync('token')
      if (token) header.Authorization = 'Bearer ' + token
    }

    wx.request({
      url: BASE_URL + url,
      method,
      data,
      header,
      timeout: 10000,
      success(res) {
        if (res.statusCode === 401) {
          wx.removeStorageSync('token')
          wx.reLaunch({ url: '/pages/today/today' })
          reject(new Error('UNAUTHORIZED'))
          return
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        reject(new Error('HTTP_' + res.statusCode))
      },
      fail(err) {
        reject(new Error(err.errMsg || 'NETWORK_ERROR'))
      }
    })
  })
}

module.exports = { request, BASE_URL }
