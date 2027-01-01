// 保留最新一份未讀狀態；資料可先於 HUD 到達，不需要各功能直接操作頁面。
let unread = {};
const listeners = new Set();

function publish(items) {
  const next = {};
  for (const item of items) {
    if (item && item.read === false && typeof item.entry === 'string' && /^[a-z]+$/.test(item.entry)) {
      next[item.entry] = true;
    }
  }
  unread = next;
  listeners.forEach(listener => listener(unread));
}

function subscribe(listener) {
  listeners.add(listener);
  listener(unread);
  return () => listeners.delete(listener);
}

module.exports = { publish, subscribe };
