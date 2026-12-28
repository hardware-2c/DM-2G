const { detectLanguageCode } = require('./utils/lang.js');

App({
  onLaunch() {
    this.globalData.langCode = detectLanguageCode();
  },
  globalData: {}
});
