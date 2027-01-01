const { detectLanguageCode } = require('./utils/lang.js');
const gameData = require('./utils/game-data.js');

App({
  onLaunch() {
    this.globalData.langCode = detectLanguageCode();
    gameData.syncGameData();
  },
  onShow() {
    gameData.syncGameData();
  },
  globalData: {}
});
