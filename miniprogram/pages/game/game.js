const { updateSafeArea } = require('../../utils/safe.js');
const { onPress, onRelease, onPreviewTap } = require('../../utils/press.js');

Page({
  data: {
    safeStyle: '',
    pressed: '',
    location: '基座艙段',
    shortcuts: [
      { id: 'store', label: '商店', alert: true },
      { id: 'events', label: '萬國行旅' },
      { id: 'warp', label: '世界之門' },
      { id: 'guide', label: '指南' },
      { id: 'bag', label: '背包' },
      { id: 'team', label: '編隊' },
      { id: 'hero', label: '角色' }
    ],
    mapTools: [
      { id: 'menu', label: '選單' },
      { id: 'lesson', label: '教學目錄' },
      { id: 'tasks', label: '任務' }
    ],
    // 只供版面定位，尚未讀取玩家隊伍或計算秘技點。
    members: [
      { id: 'slot1', name: '隊員 01', burst: 'burst1' },
      { id: 'slot2', name: '隊員 02', burst: 'burst2' },
      { id: 'slot3', name: '隊員 03', burst: 'burst3' },
      { id: 'slot4', name: '隊員 04', burst: 'burst4' }
    ],
    activeMember: 'slot1',
    pips: [1, 2, 3, 4, 5]
  },

  onLoad: updateSafeArea,
  onReady: updateSafeArea,
  onShow: updateSafeArea,
  onResize: updateSafeArea,
  onHide: onRelease,
  onPress,
  onRelease,
  onPreviewTap,

  // 僅切換畫面上的隊員標記，不改動存檔或戰鬥狀態。
  onMemberTap(e) {
    const id = e.currentTarget.dataset.key;
    if (this.data.members.some(member => member.id === id)) {
      this.setData({ activeMember: id });
    }
  }
});
