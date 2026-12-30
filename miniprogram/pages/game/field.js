// 黃色場景的本機訓練場。座標從左上 (0, 0) 到右下 (100, 100)，不依賴手機尺寸。
const regions = [
  { name: '訓練場・西營', right: 30, safe: true },
  { name: '訓練場・中庭', right: 60 },
  { name: '訓練場・東哨', right: 100 }
];
const guard = { x: 90, y: 50, warning: 32, detected: 15 };

function locate(position) {
  const x = Math.max(0, Math.min(100, position.x));
  const y = Math.max(0, Math.min(100, position.y));
  const region = regions.find(area => x <= area.right);
  const distance = Math.hypot(x - guard.x, y - guard.y);
  let mapState = 'normal';
  if (region.safe) mapState = 'safe';
  else if (distance <= guard.detected) mapState = 'detected';
  else if (distance <= guard.warning) mapState = 'warning';

  // 正方形場地縮入圓框，四角也留足箭頭轉向所需的空間。
  return {
    position: { x, y }, location: region.name, mapState,
    pointerX: 25 + x / 2, pointerY: 25 + y / 2
  };
}

module.exports = { locate };
