// 登入：wx.login 拿 code → 丟給後端換 token（前端永不接觸 openid / AppSecret）
const { request } = require('../utils/request')

function login() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (!res.code) {
          reject(new Error('NO_CODE'))
          return
        }
        request({ url: '/api/login', method: 'POST', data: { code: res.code }, auth: false })
          .then((data) => {
            wx.setStorageSync('token', data.token)
            resolve(data)
          })
          .catch(reject)
      },
      fail(err) {
        reject(new Error(err.errMsg || 'WX_LOGIN_FAIL'))
      }
    })
  })
}

function logout() {
  wx.removeStorageSync('token')
  wx.reLaunch({ url: '/pages/today/today' })
}

module.exports = { login, logout }
