// 遊戲內頁面（game / lesson / bag）採 wx.redirectTo 無滑動動畫直接切換，
// 由本模組於記憶體內保留玩家位置、朝向、目前隊員與角色技能圖示。

const DEFAULT_POSITION = { x: 50, y: 50 };

let savedState = null;

function cloneIcons(icons) {
  if (!icons || typeof icons !== 'object' || Array.isArray(icons)) return {};
  const out = {};
  const keys = Object.keys(icons);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    const v = icons[k];
    if (v && typeof v === 'object') {
      out[k] = {
        attack: typeof v.attack === 'string' ? v.attack : '',
        summon: typeof v.summon === 'string' ? v.summon : ''
      };
    }
  }
  return out;
}

function getState() {
  if (!savedState) return null;
  return {
    position: { x: savedState.position.x, y: savedState.position.y },
    heading: savedState.heading,
    activeMember: savedState.activeMember,
    actionIcons: cloneIcons(savedState.actionIcons)
  };
}

function saveState(partial) {
  if (!partial || typeof partial !== 'object') return;
  const base = savedState || {
    position: { ...DEFAULT_POSITION },
    heading: 0,
    activeMember: 'slot1',
    actionIcons: {}
  };
  const nextPos = partial.position && Number.isFinite(partial.position.x) && Number.isFinite(partial.position.y)
    ? { x: partial.position.x, y: partial.position.y }
    : { ...base.position };
  const nextHeading = Number.isFinite(partial.heading) ? partial.heading : base.heading;
  const nextMember = typeof partial.activeMember === 'string' && partial.activeMember
    ? partial.activeMember
    : base.activeMember;
  const nextIcons = partial.actionIcons ? cloneIcons(partial.actionIcons) : cloneIcons(base.actionIcons);
  savedState = {
    position: nextPos,
    heading: nextHeading,
    activeMember: nextMember,
    actionIcons: nextIcons
  };
}

function resetState() {
  savedState = null;
}

function switchInGamePage(url, { onFail } = {}) {
  if (typeof wx === 'undefined' || typeof wx.redirectTo !== 'function') {
    if (typeof onFail === 'function') onFail(new Error('redirectTo unavailable'));
    return;
  }
  wx.redirectTo({
    url,
    fail: (err) => {
      if (typeof onFail === 'function') onFail(err);
    }
  });
}

module.exports = {
  getState,
  saveState,
  resetState,
  switchInGamePage
};
