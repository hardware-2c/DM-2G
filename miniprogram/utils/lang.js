// 自動識別裝置語言 → 代號：zh / cn / en / pt
function detectLanguageCode() {
  let language = '';
  try {
    if (typeof wx.getAppBaseInfo === 'function') {
      language = wx.getAppBaseInfo().language || '';
    } else if (typeof wx.getSystemInfoSync === 'function') {
      language = wx.getSystemInfoSync().language || '';
    }
  } catch (e) {
    language = '';
  }

  const l = String(language).toLowerCase();

  if (l.indexOf('zh') === 0) {
    // 簡體：zh_CN / zh_SG / zh_Hans…
    if (l.indexOf('cn') >= 0 || l.indexOf('sg') >= 0 || l.indexOf('hans') >= 0) return 'cn';
    // 繁體：zh_TW / zh_HK / zh_Hant…
    return 'zh';
  }
  if (l.indexOf('en') === 0) return 'en';
  if (l.indexOf('pt') === 0) return 'pt';
  return 'zh';
}

module.exports = {
  detectLanguageCode
};
