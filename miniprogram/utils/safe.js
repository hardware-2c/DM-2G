// 計算全站安全區：
// - 左右：靈動島／瀏海安全區（safeArea inset），最少保留「公告寬度 ×1.25」
// - 上方：預留微信右上角膠囊（關閉／更多）的高度
function computeSafe() {
  let win = {};
  try {
    win = (typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync()) || {};
  } catch (e) {
    win = {};
  }
  const width = win.windowWidth || 0;
  const height = win.windowHeight || 0;
  const reserved = height > 0 ? Math.round(height * 0.04875) : 0; // 公告 2 字 ×1.95vh ×1.25

  let rect = null;
  try {
    if (typeof wx.getMenuButtonBoundingClientRect === 'function') {
      rect = wx.getMenuButtonBoundingClientRect();
    }
  } catch (e) {
    rect = null;
  }

  const sa = win.safeArea || null;
  const insetLeft = sa && typeof sa.left === 'number' ? Math.max(0, Math.round(sa.left)) : 0;
  const insetRight = sa && typeof sa.right === 'number' ? Math.max(0, Math.round(width - sa.right)) : 0;
  const insetTop = sa && typeof sa.top === 'number' ? Math.max(0, Math.round(sa.top)) : 0;

  // 左右安全區：靈動島 inset（60 左右）與「公告寬×1.25」取較大者
  const left = Math.max(reserved, insetLeft);
  const right = Math.max(reserved, insetRight);

  let top = reserved;
  if (rect && rect.height > 0) {
    top = Math.round(rect.bottom + Math.max(4, height * 0.025)); // 膠囊下方
  }
  top = Math.max(top, insetTop + reserved);

  return {
    left,
    right,
    top,
    width,
    height,
    reserved,
    rect,
    insetLeft,
    insetRight,
    insetTop
  };
}

module.exports = { computeSafe };
