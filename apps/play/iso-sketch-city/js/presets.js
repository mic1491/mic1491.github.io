// Curated Pocket City Diorama Presets with Editorial Field-Guide Metadata,
// Architectural Styles, Map Legends, Camera Presets & Contextual Special Scenes

import { mulberry32 } from './sketch.js';

function rectPoly(cx, cy, w, h) {
  const hw = w / 2;
  const hh = h / 2;
  return [
    { x: cx - hw, y: cy - hh },
    { x: cx + hw, y: cy - hh },
    { x: cx + hw, y: cy + hh },
    { x: cx - hw, y: cy + hh },
  ];
}

function buildTaipei() {
  const rng = mulberry32(1011972);
  const buildings = [];
  const roads = [];
  const parks = [];
  const waters = [];
  const bridges = [];
  const trees = [];
  const lamps = [];

  // Main Xinyi / Zhongshan Park road grid
  roads.push(
    { id: 'r1', type: 'primary', width: 15, surface: 'asphalt', points: [{ x: -135, y: 12 }, { x: 135, y: 12 }] },  // Ren'ai / Songshou
    { id: 'r2', type: 'primary', width: 15, surface: 'asphalt', points: [{ x: 14, y: -135 }, { x: 14, y: 135 }] },  // Guangfu / Shifu
    { id: 'r3', type: 'secondary', width: 10, surface: 'asphalt', points: [{ x: -135, y: -102 }, { x: 135, y: -102 }] },
    { id: 'r4', type: 'secondary', width: 10, surface: 'asphalt', points: [{ x: -135, y: 104 }, { x: 135, y: 104 }] },
    { id: 'r5', type: 'secondary', width: 10, surface: 'asphalt', points: [{ x: -104, y: -135 }, { x: -104, y: 135 }] },
    { id: 'r6', type: 'secondary', width: 10, surface: 'asphalt', points: [{ x: 106, y: -135 }, { x: 106, y: 135 }] },
    // Park footpaths
    { id: 'fp1', type: 'footway', width: 4, surface: 'brick', points: [{ x: -90, y: -88 }, { x: -90, y: -6 }, { x: -4, y: -6 }] },
    { id: 'fp2', type: 'footway', width: 4, surface: 'brick', points: [{ x: -50, y: -88 }, { x: -50, y: -4 }] }
  );

  // Zhongshan Park (中山公園) around Sun Yat-sen Memorial Hall
  parks.push(
    { id: 'pk_zhongshan', points: rectPoly(-45, -45, 102, 96) },
    { id: 'pk_xinyi', points: rectPoly(60, 58, 72, 70) }
  );

  // Cuihu Reflecting Pool (翠湖)
  waters.push({ id: 'wt_cuihu', isCanal: false, points: rectPoly(-76, -24, 28, 22) });

  // Hero Landmark 1: 國父紀念館 (Sun Yat-sen Memorial Hall, Wang Da-hong 1972)
  buildings.push({
    id: 'hero_sysmh',
    name: '國父紀念館',
    special: 'sysmh',
    cx: -42,
    cy: -54,
    w: 44,
    d: 34,
    height: 18,
    levels: 3,
    polygon: rectPoly(-42, -54, 44, 34),
  });

  // Hero Landmark 2: 台北 101 (Taipei 101, C.Y. Lee 2004)
  buildings.push({
    id: 'hero_101',
    name: '台北 101',
    special: 'taipei101',
    cx: 58,
    cy: -44,
    w: 28,
    d: 28,
    height: 112,
    levels: 101,
    polygon: rectPoly(58, -44, 28, 28),
  });
  // 101 Podium Mall
  buildings.push({
    id: 'b_101_podium',
    cx: 58,
    cy: -18,
    w: 38,
    d: 22,
    height: 14,
    levels: 4,
    style: 'modern',
    roofType: 'flat',
    color: '#dfd5c5',
    roofColor: '#c7bba8',
    polygon: rectPoly(58, -18, 38, 22),
  });

  // Surrounding Xinyi commercial towers & cozy Taipei neighborhood shophouses with storefronts!
  const blocks = [
    // South-West neighborhood (Ren'ai / Guangfu cozy apartments & street shops)
    { cx: -74, cy: 40, w: 22, d: 18, levels: 5, style: 'taiwan', roofType: 'pitched', color: '#e6d8c3', roofColor: '#b9785d' },
    { cx: -46, cy: 40, w: 24, d: 18, levels: 6, style: 'taiwan', roofType: 'flat', color: '#dfd0bc', roofColor: '#c2b6a3' },
    { cx: -18, cy: 42, w: 20, d: 20, levels: 4, style: 'taiwan', roofType: 'pitched', color: '#d9c5b2', roofColor: '#8d9ca8' },
    { cx: -74, cy: 72, w: 24, d: 20, levels: 7, style: 'taiwan', roofType: 'flat', color: '#e3d5c0', roofColor: '#bfb5a4' },
    { cx: -42, cy: 74, w: 26, d: 18, levels: 5, style: 'taiwan', roofType: 'pitched', color: '#d8b49b', roofColor: '#9c6854' },
    { cx: -14, cy: 74, w: 20, d: 18, levels: 8, style: 'modern', roofType: 'flat', color: '#c4d2d9', roofColor: '#9fb0ba' },
    // East modern towers (Nan Shan / Breeze)
    { cx: 92, cy: -52, w: 22, d: 28, levels: 18, style: 'modern', roofType: 'flat', color: '#b4cbd4', roofColor: '#8faab5' },
    { cx: 56, cy: 56, w: 28, d: 24, levels: 12, style: 'modern', roofType: 'flat', color: '#c8d0d6', roofColor: '#a2aeb8' },
    { cx: 90, cy: 48, w: 22, d: 24, levels: 14, style: 'modern', roofType: 'flat', color: '#d8cfc2', roofColor: '#b8afa0' },
    // North edge
    { cx: -56, cy: -120, w: 28, d: 18, levels: 7, style: 'taiwan', roofType: 'flat', color: '#dfd3c3', roofColor: '#bdb2a2' },
    { cx: -18, cy: -120, w: 24, d: 18, levels: 6, style: 'taiwan', roofType: 'pitched', color: '#d6bfa8', roofColor: '#a66d58' },
    { cx: 58, cy: -120, w: 30, d: 18, levels: 10, style: 'modern', roofType: 'flat', color: '#bccad1', roofColor: '#96a8b0' },
  ];

  blocks.forEach((b, i) => {
    buildings.push({
      id: `tb_${i}`,
      ...b,
      height: b.levels * 3.2 + 2.5,
      polygon: rectPoly(b.cx, b.cy, b.w, b.d),
    });
  });

  // Park & boulevard trees
  for (let i = 0; i < 34; i++) {
    const x = -92 + rng() * 92;
    const y = -88 + rng() * 84;
    // Keep clear of Memorial Hall & Cuihu pond
    const inHall = x > -68 && x < -16 && y > -75 && y < -32;
    const inPond = x > -92 && x < -60 && y > -38 && y < -10;
    if (!inHall && !inPond) {
      trees.push({ x, y, scale: 0.9 + rng() * 0.45 });
    }
  }
  for (let x = -96; x <= 96; x += 26) {
    if (Math.abs(x - 14) > 14) {
      trees.push({ x, y: 22, scale: 0.85 + rng() * 0.25 });
      lamps.push({ x: x + 12, y: 21 });
      lamps.push({ x: x + 12, y: 3 });
    }
  }
  for (let y = -86; y <= 86; y += 28) {
    if (Math.abs(y - 12) > 14) {
      lamps.push({ x: 4, y });
      lamps.push({ x: 24, y });
    }
  }

  return {
    key: 'taipei',
    headerCity: 'Taipei',
    district: 'XINYI DISTRICT · TAIPEI',
    title: '台北 101 × 國父紀念館',
    lat: 25.0369,
    lon: 121.5624,
    footprint: '260 × 260 m',
    source: 'curated',
    roadStyle: 'asphalt',
    hasTaipei101: true,
    specialScenes: [
      { id: 'nye', label: '🎆 跨年夜 23:59', isNight: true, isFireworks: true },
      { id: 'rain', label: '🌧️ 午後雷陣雨', isRain: true },
    ],
    climateNotes: {
      spring: { text: '春暖花開的信義區，中山公園步道的樹冠換上嫩綠與櫻粉。', cite: '中央氣象署 · 台北氣候誌' },
      summer: { text: '盛夏午後常有短暫對流陣雨，雨後柏油路與翠湖倒映著高樓天際線。', cite: 'Wikipedia · Taipei climate' },
      autumn: { text: '東北季風帶來微涼晴空，陽光斜灑在王大閎設計的黃瓦飛簷上。', cite: '中央氣象署 · 1991–2020' },
      winter: { text: '冬季濕冷微風吹過信義廣場，傍晚五點半街燈與商辦窗火便陸續亮起。', cite: '中央氣象署 · 1991–2020' },
      nye: { text: '每年 12 月 31 日 23:59，台北 101 八層竹節塔身點亮倒數，迎來萬發跨年煙火。', cite: '台北市觀光傳播局' },
      rain: { text: '亞熱帶午後雷陣雨傾盆而下，行人在仁愛路與公園步道紛紛撐起花傘。', cite: '中央氣象署' },
    },
    legend: [
      { color: '#79b8a6', title: '台北 101', meta: '李祖原, 2004 · 508 m' },
      { color: '#deb04e', title: '國父紀念館', meta: '王大閎, 1972 · 飛簷迴廊' },
      { color: '#9dc8d1', title: '翠湖水池', meta: '中山公園生態水景' },
      { color: '#8ab376', title: `行道與公園樹 (${trees.length})`, meta: '隨四季更迭葉色' },
    ],
    cameras: {
      cinematic: { azimuth: 0.72, polar: 0.96, zoom: 0.86, target: [4, 24, -14] },
      landmark: { azimuth: 0.52, polar: 1.08, zoom: 1.38, target: [10, 26, -42] },
      street: { azimuth: 1.15, polar: 1.18, zoom: 1.75, target: [-28, 5, 22] },
      birdseye: { azimuth: 0.78, polar: 0.48, zoom: 0.82, target: [0, 0, 0] },
    },
    buildings,
    roads,
    parks,
    waters,
    bridges,
    trees,
    lamps,
    railings: [],
  };
}

function buildZhubei() {
  const rng = mulberry32(3021999);
  const buildings = [];
  const roads = [];
  const parks = [];
  const waters = [];
  const bridges = [];
  const trees = [];
  const lamps = [];

  roads.push(
    { id: 'zr1', type: 'primary', width: 14, surface: 'asphalt', points: [{ x: -135, y: -74 }, { x: 135, y: -74 }] },
    { id: 'zr2', type: 'primary', width: 14, surface: 'asphalt', points: [{ x: -135, y: 74 }, { x: 135, y: 74 }] },
    { id: 'zr3', type: 'primary', width: 14, surface: 'asphalt', points: [{ x: -82, y: -135 }, { x: -82, y: 135 }] },
    { id: 'zr4', type: 'primary', width: 14, surface: 'asphalt', points: [{ x: 82, y: -135 }, { x: 82, y: 135 }] },
    { id: 'zf1', type: 'footway', width: 4, surface: 'brick', points: [{ x: -64, y: -52 }, { x: 64, y: -52 }, { x: 64, y: 52 }, { x: -64, y: 52 }, { x: -64, y: -52 }] },
    { id: 'zf2', type: 'footway', width: 4, surface: 'brick', points: [{ x: -64, y: 0 }, { x: 64, y: 0 }] }
  );

  parks.push({ id: 'zpk', points: rectPoly(0, 0, 144, 128) });
  waters.push({ id: 'zwt', isCanal: false, points: rectPoly(-6, 4, 72, 48) });
  bridges.push({ x: -6, y: 0, w: 30, d: 6.5, rotY: 0, style: 'wood' });

  // Wooden park pavilion on the pond shore
  buildings.push({
    id: 'zb_pavilion',
    name: '水圳涼亭',
    cx: 26,
    cy: -10,
    w: 14,
    d: 14,
    height: 7.5,
    levels: 1,
    style: 'taiwan',
    roofType: 'pitched',
    color: '#d9b58c',
    roofColor: '#9c5840',
    polygon: rectPoly(26, -10, 14, 14),
  });

  // Surrounding modern Zhubei residential towers with ground-floor cafes/bakeries
  const towers = [
    { cx: -46, cy: -108, w: 28, d: 22, levels: 12, style: 'taiwan', roofType: 'flat', color: '#e6dccb', roofColor: '#c4b8a5' },
    { cx: 4, cy: -108, w: 30, d: 22, levels: 15, style: 'modern', roofType: 'flat', color: '#cfd9de', roofColor: '#a6b4bd' },
    { cx: 52, cy: -108, w: 26, d: 22, levels: 13, style: 'taiwan', roofType: 'flat', color: '#dfd2c0', roofColor: '#bdb09d' },
    { cx: -46, cy: 108, w: 28, d: 22, levels: 11, style: 'taiwan', roofType: 'flat', color: '#e3d5c1', roofColor: '#c2b4a0' },
    { cx: 6, cy: 108, w: 30, d: 22, levels: 14, style: 'modern', roofType: 'flat', color: '#c4d2d9', roofColor: '#9fb0ba' },
    { cx: 54, cy: 108, w: 26, d: 22, levels: 10, style: 'taiwan', roofType: 'pitched', color: '#d9c1ab', roofColor: '#a66b53' },
    { cx: -112, cy: -32, w: 22, d: 28, levels: 11, style: 'taiwan', roofType: 'flat', color: '#e5dac8', roofColor: '#c4b9a6' },
    { cx: -112, cy: 26, w: 22, d: 28, levels: 13, style: 'modern', roofType: 'flat', color: '#cbd4d9', roofColor: '#a4b0b8' },
    { cx: 112, cy: -30, w: 22, d: 28, levels: 14, style: 'modern', roofType: 'flat', color: '#c4d2d9', roofColor: '#9fb0ba' },
    { cx: 112, cy: 28, w: 22, d: 28, levels: 12, style: 'taiwan', roofType: 'flat', color: '#dfd0bc', roofColor: '#bfb09c' },
  ];

  towers.forEach((b, i) => {
    buildings.push({
      id: `zt_${i}`,
      ...b,
      height: b.levels * 3.1 + 3,
      polygon: rectPoly(b.cx, b.cy, b.w, b.d),
    });
  });

  // Lush park trees
  for (let i = 0; i < 48; i++) {
    const x = -66 + rng() * 132;
    const y = -56 + rng() * 112;
    const inPond = x > -46 && x < 36 && y > -24 && y < 32;
    if (!inPond) {
      trees.push({ x, y, scale: 0.9 + rng() * 0.55 });
    }
  }
  for (let x = -60; x <= 60; x += 30) {
    lamps.push({ x, y: -64 });
    lamps.push({ x, y: 64 });
  }

  return {
    key: 'zhubei',
    headerCity: 'Zhubei',
    district: 'HIGH-SPEED RAIL DISTRICT · HSINCHU',
    title: '竹北水圳森林公園',
    lat: 24.8126,
    lon: 121.0319,
    footprint: '260 × 260 m',
    source: 'curated',
    roadStyle: 'asphalt',
    hasTaipei101: false,
    specialScenes: [
      { id: 'rain', label: '🌧️ 梅雨季 · Plum Rains', isRain: true },
      { id: 'night', label: '🌙 水岸夜景', isNight: true },
    ],
    climateNotes: {
      spring: { text: '春日微風拂過水圳池畔，木棧道與落羽松林成為高鐵特區最療癒的散步角落。', cite: '新竹縣政府 · 水圳公園誌' },
      summer: { text: '仲夏水池倒映著藍天與周圍高樓，傍晚許多居民沿環湖步道慢跑騎車。', cite: '中央氣象署 · 新竹測站' },
      autumn: { text: '九降風吹起，池畔林木轉為金黃與赭紅，空氣格外清透。', cite: '中央氣象署 · 1991–2020' },
      winter: { text: '冬日冷風穿過高樓間隙，涼亭與湖面呈現靜謐的淡灰藍色調。', cite: '中央氣象署 · 1991–2020' },
      rain: { text: '五、六月鋒面滯留帶來綿綿梅雨，池面泛起層層雨紋，行人撐傘走過木橋。', cite: '中央氣象署 · 台灣梅雨氣候' },
      night: { text: '入夜後四周社區窗燈如星海般亮起，水圳步道與涼亭映照著暖黃燈光。', cite: '竹北城市生活觀察' },
    },
    legend: [
      { color: '#9dc8d1', title: '水圳生態池', meta: '百年東興圳水系再生' },
      { color: '#9c5840', title: '親水木涼亭與拱橋', meta: '環湖步道的視覺焦點' },
      { color: '#8ab376', title: `森林公園喬木 (${trees.length})`, meta: '隨季節呈現四季林相' },
    ],
    cameras: {
      cinematic: { azimuth: 0.76, polar: 0.96, zoom: 1.05, target: [0, 4, 0] },
      landmark: { azimuth: 0.45, polar: 1.06, zoom: 1.65, target: [4, 3, -2] },
      street: { azimuth: 1.15, polar: 1.18, zoom: 1.8, target: [0, 4, 62] },
      birdseye: { azimuth: 0.78, polar: 0.48, zoom: 0.88, target: [0, 0, 0] },
    },
    buildings,
    roads,
    parks,
    waters,
    bridges,
    trees,
    lamps,
    railings: [],
  };
}

function buildAmsterdam() {
  const rng = mulberry32(16122018);
  const buildings = [];
  const roads = [];
  const parks = [];
  const waters = [];
  const bridges = [];
  const trees = [];
  const lamps = [];
  const railings = [];

  // Iconic L-shaped Amsterdam Canal (Herengracht × Reguliersgracht)
  waters.push(
    { id: 'aw1', isCanal: true, points: rectPoly(0, 12, 270, 46) },
    { id: 'aw2', isCanal: true, points: rectPoly(-18, -68, 42, 130) }
  );

  // Warm brick canal quays & arched brick bridges!
  roads.push(
    { id: 'ar1', type: 'primary', width: 12, surface: 'brick', points: [{ x: -135, y: -19 }, { x: 135, y: -19 }] }, // North quay
    { id: 'ar2', type: 'primary', width: 12, surface: 'brick', points: [{ x: -135, y: 43 }, { x: 135, y: 43 }] },   // South quay
    { id: 'ar3', type: 'primary', width: 11, surface: 'brick', points: [{ x: -46, y: -135 }, { x: -46, y: 120 }] }, // West quay crossing main canal!
    { id: 'ar4', type: 'primary', width: 11, surface: 'brick', points: [{ x: 10, y: -135 }, { x: 10, y: 120 }] }    // East quay crossing main canal!
  );

  // 3 Iconic Arched Brick Canal Bridges!
  bridges.push(
    { x: -18, y: -19, w: 46, d: 13, rotY: 0, style: 'brickArch' },
    { x: -46, y: 12, w: 50, d: 12, rotY: Math.PI / 2, style: 'brickArch' },
    { x: 10, y: 12, w: 50, d: 12, rotY: Math.PI / 2, style: 'brickArch' }
  );

  // Wrought-iron railings along canal edges
  railings.push(
    { x1: 20, y1: -11, x2: 128, y2: -11 },
    { x1: -128, y1: -11, x2: -56, y2: -11 },
    { x1: 20, y1: 35, x2: 128, y2: 35 },
    { x1: -128, y1: 35, x2: -56, y2: 35 }
  );

  // Narrow, colorful gabled Dutch canal houses!
  const canalPalette = [
    { color: '#b5929d', roof: '#7c7b82' }, // dusty mauve
    { color: '#8e9db2', roof: '#6f7987' }, // slate blue
    { color: '#c48374', roof: '#8c5a4f' }, // brick terracotta
    { color: '#d8b97c', roof: '#877867' }, // warm ochre
    { color: '#8fa99b', roof: '#697872' }, // sage green
    { color: '#c9a68c', roof: '#7e6c63' }, // sandstone
  ];

  // Row 1: North-East canal-front houses (facing south onto main canal)
  let xCursor = 24;
  let idx = 0;
  while (xCursor < 118) {
    const w = 13 + Math.floor(rng() * 6);
    const pal = canalPalette[idx % canalPalette.length];
    const levels = 3 + Math.floor(rng() * 3);
    buildings.push({
      id: `ah_ne_${idx++}`,
      cx: xCursor + w / 2,
      cy: -42,
      w: w - 0.6,
      d: 20,
      levels,
      height: levels * 3.6 + 2,
      style: 'canal',
      roofType: 'gable',
      color: pal.color,
      roofColor: pal.roof,
      polygon: rectPoly(xCursor + w / 2, -42, w - 0.6, 20),
    });
    xCursor += w;
  }

  // Row 2: East side of vertical canal (facing west)
  let yCursor = -64;
  while (yCursor > -126) {
    const d = 14 + Math.floor(rng() * 5);
    const pal = canalPalette[(idx + 2) % canalPalette.length];
    const levels = 3 + Math.floor(rng() * 3);
    buildings.push({
      id: `ah_ev_${idx++}`,
      cx: 32,
      cy: yCursor - d / 2,
      w: 20,
      d: d - 0.6,
      levels,
      height: levels * 3.6 + 2,
      style: 'canal',
      roofType: 'gable',
      color: pal.color,
      roofColor: pal.roof,
      polygon: rectPoly(32, yCursor - d / 2, 20, d - 0.6),
    });
    yCursor -= d;
  }

  // Row 3: North-West canal houses
  xCursor = -124;
  while (xCursor < -58) {
    const w = 14 + Math.floor(rng() * 6);
    const pal = canalPalette[(idx + 1) % canalPalette.length];
    const levels = 3 + Math.floor(rng() * 2);
    buildings.push({
      id: `ah_nw_${idx++}`,
      cx: xCursor + w / 2,
      cy: -42,
      w: w - 0.6,
      d: 20,
      levels,
      height: levels * 3.5 + 2,
      style: 'canal',
      roofType: 'gable',
      color: pal.color,
      roofColor: pal.roof,
      polygon: rectPoly(xCursor + w / 2, -42, w - 0.6, 20),
    });
    xCursor += w;
  }

  // Row 4: South canal-front houses (foreground gabled silhouettes!)
  xCursor = -120;
  while (xCursor < 118) {
    if (xCursor > -58 && xCursor < 18) {
      xCursor = 22;
    }
    const w = 14 + Math.floor(rng() * 6);
    const pal = canalPalette[(idx + 3) % canalPalette.length];
    const levels = 3 + Math.floor(rng() * 3);
    buildings.push({
      id: `ah_s_${idx++}`,
      cx: xCursor + w / 2,
      cy: 68,
      w: w - 0.6,
      d: 22,
      levels,
      height: levels * 3.4 + 2,
      style: 'canal',
      roofType: 'gable',
      color: pal.color,
      roofColor: pal.roof,
      polygon: rectPoly(xCursor + w / 2, 68, w - 0.6, 22),
    });
    xCursor += w;
  }

  // Canal-side elms & vintage black streetlamps
  const treeSpots = [
    [-112, -13], [-82, -13], [32, -13], [64, -13], [96, -13],
    [-108, 37], [-76, 37], [38, 37], [74, 37], [108, 37],
    [15, -56], [15, -92], [-51, -56], [-51, -92],
  ];
  treeSpots.forEach(([x, y]) => {
    trees.push({ x, y, scale: 1.05 + rng() * 0.25 });
    lamps.push({ x: x + 13, y });
  });
  // Lamps on bridge corners
  lamps.push({ x: -38, y: -12 }, { x: 2, y: -12 }, { x: -38, y: 36 }, { x: 2, y: 36 });

  return {
    key: 'amsterdam',
    headerCity: 'Amsterdam',
    district: 'CANAL RING · HERENGRACHT',
    title: '阿姆斯特丹運河 × 拱橋',
    lat: 52.3646,
    lon: 4.8965,
    footprint: '260 × 260 m',
    source: 'curated',
    roadStyle: 'brick',
    hasTaipei101: false,
    hasCanalBoats: true,
    specialScenes: [
      { id: 'kingsday', label: "🧡 國王節 King's Day", isKingsDay: true },
      { id: 'frozen', label: '⛸️ 運河結冰 Frozen', isFrozen: true },
    ],
    climateNotes: {
      spring: { text: '春日暖陽照在紅磚河岸與榆樹嫩葉上，腳踏車與遊船交織出運河日常。', cite: 'De Natuurkalender · WUR' },
      summer: { text: '漫長的北歐夏夜裡，人們坐在運河拱橋邊聽著船隻劃過水面的輕響。', cite: 'KNMI · 1991–2020' },
      autumn: { text: '秋風把沿河榆樹染成金黃，紅磚街面與彩色山牆屋顯得格外溫暖。', cite: 'I amsterdam' },
      winter: { text: '冬日落葉後的枯枝映襯著復古街燈，運河水面泛著冷冽的灰藍色。', cite: 'KNMI · 1991–2020' },
      kingsday: { text: '每年 4 月 27 日國王節，橋上掛滿荷蘭三色旗，整座城市與遊船化為橘色海洋！', cite: 'I amsterdam' },
      frozen: { text: 'In March 2018, some Amsterdam canals closed to boats and skaters took to the ice.', cite: 'European Space Agency' },
    },
    legend: [
      { color: '#b5929d', title: '17 世紀山牆運河屋', meta: '窄立面、白框窗與磚砌護岸' },
      { color: '#c48374', title: '紅磚拱橋', meta: '跨河三拱橋與鑄鐵欄杆' },
      { color: '#9dc8d1', title: 'Herengracht 運河', meta: '冬季極寒時結冰可溜冰' },
      { color: '#8ab376', title: `運河榆樹 (${trees.length})`, meta: '冬日呈現手繪枯枝輪廓' },
    ],
    cameras: {
      cinematic: { azimuth: 0.74, polar: 0.96, zoom: 1.12, target: [-4, 4, 4] },
      landmark: { azimuth: 0.62, polar: 1.05, zoom: 1.7, target: [-18, 2, 10] },
      street: { azimuth: 0.92, polar: 1.16, zoom: 1.95, target: [34, 4, -22] },
      birdseye: { azimuth: 0.78, polar: 0.48, zoom: 0.88, target: [0, 0, 0] },
    },
    buildings,
    roads,
    parks,
    waters,
    bridges,
    trees,
    lamps,
    railings,
  };
}

export const CURATED_CITIES = {
  taipei: buildTaipei,
  zhubei: buildZhubei,
  amsterdam: buildAmsterdam,
};

export function getCuratedCity(key) {
  return (CURATED_CITIES[key] || CURATED_CITIES.taipei)();
}
