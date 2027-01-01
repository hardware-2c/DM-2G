// 圖示按下變色，動作只由 tap 觸發。放手與取消由頁面根節點統一處理。
function onPress(e) {
  this.setData({ pressed: e.currentTarget.dataset.key });
}

function onRelease() {
  if (this.data.pressed) this.setData({ pressed: '' });
}

// 功能分頁未接入前，仍讓玩家知道自己按了哪一個入口。
function onPreviewTap(e) {
  wx.showToast({ title: `${e.currentTarget.dataset.label}尚未開放`, icon: 'none', duration: 900 });
}

module.exports = { onPress, onRelease, onPreviewTap };
