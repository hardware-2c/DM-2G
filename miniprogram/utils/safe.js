// 計算全站安全區：
// - 左右：靈動島／瀏海安全區（safeArea inset），最少保留「公告寬度 ×1.25」
// - 上方：預留微信右上角膠囊（關閉／更多）的高度
function computeSafe(size, api = wx) {
  let win = {};
  try {
    win = (typeof api.getWindowInfo === 'function' ? api.getWindowInfo() : api.getSystemInfoSync()) || {};
  } catch (e) {
    win = {};
  }
  const width = (size && size.windowWidth) || win.windowWidth || 0;
  const height = (size && size.windowHeight) || win.windowHeight || 0;
  if (width <= 0 || height <= 0) return null;
  const reserved = Math.ceil(height * 0.04875); // 原「公告」2 字 × 1.95vh × 1.25

  let rect = null;
  try {
    if (typeof api.getMenuButtonBoundingClientRect === 'function') {
      rect = api.getMenuButtonBoundingClientRect();
    }
  } catch (e) {
    rect = null;
  }

  // 轉為橫屏時，微信有時會先回傳上一幀的直屏安全區。直屏安全區本身高於寬，
  // 與目前的橫屏視窗相反，所以用安全區自己的形狀辨認，不逐像素比較新視窗高度。
  const sa = win.safeArea || {};
  const saWidth = Math.max(0, (sa.right || 0) - (sa.left || 0));
  const saHeight = Math.max(0, (sa.bottom || 0) - (sa.top || 0));
  const stalePortrait = width > height && saHeight > saWidth;
  const notch = Math.max(sa.top || 0, width - (sa.bottom || width));
  const insetLeft = stalePortrait ? notch : Math.max(0, sa.left || 0);
  const insetRight = stalePortrait ? notch : Math.max(0, width - (sa.right || width));
  const insetTop = stalePortrait ? 0 : Math.max(0, sa.top || 0);

  // 橫屏可左右翻轉；只取較大的那一側，不再疊加邊距。
  // 兩側都套用會佔去半個視窗以上的值（例如殘留的上一幀寬度）不採用。
  const usableInset = (px) => (px > 0 && px * 2 < width ? px : 0);
  const inset = Math.max(usableInset(insetLeft), usableInset(insetRight));
  // 部分超寬橫屏只回報全屏。實機缺口約佔高度 12.6%，另留少量邊距。
  const side = Math.ceil(Math.max(reserved, inset || (width >= 2 * height ? height * 0.135 : 0)));
  const bottom = stalePortrait ? 0 : Math.max(0, Math.ceil(height - (sa.bottom || height)));
  const validRect = Boolean(rect && rect.height > 0);
  const rectRight = validRect ? (rect.right || (rect.left && rect.width ? rect.left + rect.width : 0)) : 0;
  const staleRect = validRect && width > height && (
    (rectRight > 0 && rectRight <= width / 2) ||
    (rect.left > 0 && rect.left <= width / 2)
  );
  const usableRect = validRect && !staleRect ? rect : null;
  const capsuleBottom = usableRect && (usableRect.bottom || (usableRect.top || 0) + usableRect.height);
  const capsuleTop = usableRect
    ? (typeof usableRect.top === 'number' && usableRect.top >= 0 ? usableRect.top : Math.max(0, capsuleBottom - usableRect.height))
    : insetTop;
  const hasCapsuleLeft = Boolean(usableRect && typeof usableRect.left === 'number' && usableRect.left > width / 2 && usableRect.left < width);
  const topGap = Math.max(4, height * 0.025);
  const top = Math.ceil(Math.max(
    (capsuleBottom || insetTop + 44) + topGap,
    insetTop + reserved
  ));
  const hudTop = Math.min(top, Math.ceil(Math.max(insetTop, capsuleTop, height * 0.015)));
  const capsuleRight = Math.ceil(Math.max(
    side,
    hasCapsuleLeft ? width - usableRect.left + Math.max(8, height * 0.025) : side + 104
  ));

  return { left: side, right: side, top, bottom, hudTop, capsuleRight };
}

// 頁面初次顯示、膠囊就緒及旋轉時重新量度；只在數值有變時傳到視圖層。
function updateSafeArea(event) {
  const safe = computeSafe(event && event.size);
  if (!safe) return;
  const { left, right, top, bottom, hudTop, capsuleRight } = safe;
  const safeStyle = `--pad-left:${left}px;--pad-right:${right}px;--pad-top:${top}px;--pad-bottom:${bottom}px;--pad-hud-top:${hudTop}px;--pad-capsule-right:${capsuleRight}px;`;
  if (safeStyle !== this.data.safeStyle) this.setData({ safeStyle });
}

module.exports = { computeSafe, updateSafeArea };
