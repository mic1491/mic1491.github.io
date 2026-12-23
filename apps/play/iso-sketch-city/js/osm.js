// OpenStreetMap Nominatim Geocoder + Overpass API Multi-Mirror Fetcher

import { mulberry32, hashString } from './sketch.js';

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://lz4.overpass-api.de/api/interpreter',
];

const CACHE_PREFIX = 'isosketch_osm_v1_';

export async function geocodeAddress(query) {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=zh-TW,en&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`Nominatim 查詢失敗 (${res.status})`);
  const data = await res.json();
  if (!data || data.length === 0) {
    throw new Error(`找不到「${query}」，請嘗試更完整的地標或地址`);
  }
  const hit = data[0];
  const shortName = (hit.display_name || query).split(',').slice(0, 2).join(' · ');
  return {
    lat: parseFloat(hit.lat),
    lon: parseFloat(hit.lon),
    label: shortName,
  };
}

function latLonToMeters(lat, lon, centerLat, centerLon) {
  const cosLat = Math.cos((centerLat * Math.PI) / 180);
  return {
    x: (lon - centerLon) * 111320 * cosLat,
    y: -(lat - centerLat) * 110540,
  };
}

function roadStyleFromHighway(hw) {
  switch (hw) {
    case 'motorway':
    case 'trunk':
    case 'primary':
      return { type: 'primary', width: 15 };
    case 'secondary':
    case 'tertiary':
      return { type: 'secondary', width: 11 };
    case 'residential':
    case 'unclassified':
    case 'living_street':
    case 'service':
      return { type: 'residential', width: 7.5 };
    case 'footway':
    case 'pedestrian':
    case 'path':
    case 'cycleway':
      return { type: 'footway', width: 3.6 };
    default:
      return null;
  }
}

function pickBuildingStyle(tags, seed) {
  const rng = mulberry32(seed);
  const mat = (tags['building:material'] || '').toLowerCase();
  const isModern = mat.includes('glass') || tags.building === 'commercial' || tags.building === 'office';
  if (isModern) {
    return {
      style: 'modern',
      roofType: 'flat',
      color: rng() > 0.5 ? '#b9ced6' : '#c8d0d6',
      roofColor: '#96a9b2',
    };
  }
  const palettes = [
    { color: '#e5d8c3', roofColor: '#b9785d' },
    { color: '#dfd0bc', roofColor: '#9e8e7e' },
    { color: '#d9c2ae', roofColor: '#8d9ca8' },
    { color: '#d7b39a', roofColor: '#9c6854' },
    { color: '#c4cdd6', roofColor: '#8d98a3' },
  ];
  const p = palettes[Math.floor(rng() * palettes.length)];
  return {
    style: 'taiwan',
    roofType: rng() > 0.55 ? 'pitched' : 'flat',
    color: p.color,
    roofColor: p.roofColor,
  };
}

function parseLevelsAndHeight(tags, seed) {
  const rng = mulberry32(seed);
  let levels = parseFloat(tags['building:levels']);
  let heightM = parseFloat(tags.height);

  if (Number.isFinite(heightM) && heightM > 0) {
    if (!Number.isFinite(levels)) levels = Math.max(1, Math.round(heightM / 3.4));
  } else if (Number.isFinite(levels) && levels > 0) {
    heightM = levels * 3.3 + 2;
  } else {
    // Infer plausible levels from building type
    const bType = tags.building || 'yes';
    if (bType === 'apartments' || bType === 'office' || bType === 'commercial') {
      levels = 5 + Math.floor(rng() * 8);
    } else if (bType === 'house' || bType === 'detached' || bType === 'retail') {
      levels = 2 + Math.floor(rng() * 3);
    } else {
      levels = 3 + Math.floor(rng() * 5);
    }
    heightM = levels * 3.2 + 2;
  }

  // Stylized scaling so skyscrapers look majestic without blowing off-screen
  const visualHeight = heightM > 120
    ? 90 + Math.min(85, (heightM - 120) * 0.18)
    : Math.max(7, heightM * 0.82);

  return { levels: Math.round(levels), height: visualHeight, rawHeight: heightM };
}

function pointInPoly(pt, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function polyBounds(poly) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  return { minX, maxX, minY, maxY };
}

async function queryOverpassWithMirrors(ql) {
  let lastErr = null;
  for (const endpoint of OVERPASS_MIRRORS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14000);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(ql)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastErr = new Error(`HTTP ${res.status} from ${endpoint}`);
        continue;
      }
      return await res.json();
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }
  throw lastErr || new Error('Overpass API 全部節點皆逾時');
}

export async function fetchOverpassCity(lat, lon, radius = 380, label = '') {
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(4)}_${lon.toFixed(4)}_${radius}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed && parsed.buildings && parsed.buildings.length > 0) {
        return { ...parsed, label: label || parsed.label, source: 'osm-cache' };
      }
    }
  } catch {
    // Ignore storage errors
  }

  const ql = `
[out:json][timeout:14];
(
  way["building"](around:${radius},${lat},${lon});
  way["highway"](around:${radius},${lat},${lon});
  way["leisure"~"park|garden|playground|pitch"](around:${radius},${lat},${lon});
  way["landuse"~"grass|forest|meadow|recreation_ground"](around:${radius},${lat},${lon});
  way["natural"="water"](around:${radius},${lat},${lon});
  way["waterway"](around:${radius},${lat},${lon});
);
out body;
>;
out skel qt;
`;

  const json = await queryOverpassWithMirrors(ql);
  const nodeMap = new Map();
  for (const el of json.elements || []) {
    if (el.type === 'node') {
      nodeMap.set(el.id, latLonToMeters(el.lat, el.lon, lat, lon));
    }
  }

  const buildings = [];
  const roads = [];
  const parks = [];
  const waters = [];
  const trees = [];

  const isNearTaipei101 = Math.hypot(lat - 25.033964, lon - 121.564468) < 0.008;
  let hasTaipei101 = false;

  for (const el of json.elements || []) {
    if (el.type !== 'way' || !el.nodes || el.nodes.length < 2 || !el.tags) continue;
    const pts = [];
    for (const nid of el.nodes) {
      const p = nodeMap.get(nid);
      if (p) pts.push(p);
    }
    if (pts.length < 2) continue;

    const tags = el.tags;
    const idStr = `osm_${el.id}`;
    const seed = hashString(idStr);

    if (tags.building && pts.length >= 3) {
      // Remove duplicate closing point if present
      const first = pts[0];
      const last = pts[pts.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) < 0.1) pts.pop();
      if (pts.length < 3) continue;

      const { levels, height, rawHeight } = parseLevelsAndHeight(tags, seed);
      const name = tags['name:zh'] || tags.name || '';
      const is101 =
        (isNearTaipei101 && (rawHeight > 300 || levels > 80 || /101/.test(name))) ||
        /台北\s*101|Taipei\s*101/i.test(name);
      if (is101) hasTaipei101 = true;

      const bStyle = pickBuildingStyle(tags, seed);
      const bBounds = polyBounds(pts);
      buildings.push({
        id: idStr,
        name,
        levels: is101 ? 101 : levels,
        height: is101 ? 112 : height,
        special: is101 ? 'taipei101' : undefined,
        cx: (bBounds.minX + bBounds.maxX) * 0.5,
        cy: (bBounds.minY + bBounds.maxY) * 0.5,
        w: Math.max(6, bBounds.maxX - bBounds.minX),
        d: Math.max(6, bBounds.maxY - bBounds.minY),
        ...bStyle,
        polygon: pts,
      });
    } else if (tags.highway) {
      const style = roadStyleFromHighway(tags.highway);
      if (style) {
        roads.push({
          id: idStr,
          type: style.type,
          width: style.width,
          points: pts,
        });
      }
    } else if (tags.natural === 'water' || tags.waterway) {
      if (pts.length >= 3 && tags.natural === 'water') {
        waters.push({ id: idStr, points: pts });
      } else if (tags.waterway) {
        // Ribbon waterway as a wide blue road-like channel
        waters.push({ id: idStr, isRibbon: true, width: tags.waterway === 'river' ? 18 : 8, points: pts });
      }
    } else if (tags.leisure || tags.landuse) {
      if (pts.length >= 3) {
        parks.push({ id: idStr, points: pts });
      }
    }
  }

  // Scatter hand-drawn trees inside parks (up to 75 trees)
  const rng = mulberry32(hashString(`${lat.toFixed(3)}_${lon.toFixed(3)}`));
  for (const pk of parks) {
    const b = polyBounds(pk.points);
    const areaApprox = (b.maxX - b.minX) * (b.maxY - b.minY);
    const count = Math.min(22, Math.max(3, Math.floor(areaApprox / 650)));
    for (let i = 0; i < count && trees.length < 90; i++) {
      const pt = {
        x: b.minX + rng() * (b.maxX - b.minX),
        y: b.minY + rng() * (b.maxY - b.minY),
      };
      if (pointInPoly(pt, pk.points)) {
        trees.push({ x: pt.x, y: pt.y, scale: 0.85 + rng() * 0.45 });
      }
    }
  }

  // Also place a few street trees along primary/secondary roads
  for (const r of roads) {
    if (r.type !== 'primary' && r.type !== 'secondary') continue;
    for (let i = 0; i < r.points.length - 1 && trees.length < 130; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 22) continue;
      const nx = -(b.y - a.y) / segLen;
      const ny = (b.x - a.x) / segLen;
      const offset = r.width * 0.72 + 3.5;
      const t = 0.5;
      const px = a.x + (b.x - a.x) * t + nx * offset;
      const py = a.y + (b.y - a.y) * t + ny * offset;
      // Quick check not inside a building
      const insideBld = buildings.some((bl) => pointInPoly({ x: px, y: py }, bl.polygon));
      if (!insideBld) {
        trees.push({ x: px, y: py, scale: 0.8 + rng() * 0.3 });
      }
    }
  }

  const lamps = [];
  for (let i = 0; i < trees.length; i += 3) {
    if (lamps.length < 28) {
      lamps.push({ x: trees[i].x + 6, y: trees[i].y + 4 });
    }
  }

  const displayTitle = label || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  const city = {
    key: 'custom',
    headerCity: displayTitle.split(' · ')[0],
    district: 'OPENSTREETMAP LIVE DIORAMA',
    title: displayTitle,
    lat,
    lon,
    footprint: `${radius * 2} × ${radius * 2} m`,
    source: 'osm-live',
    roadStyle: 'asphalt',
    hasTaipei101,
    specialScenes: [
      { id: 'rain', label: '🌧️ 雨天撐傘', isRain: true },
      { id: 'nye', label: '🎆 跨年煙火', isNight: true, isFireworks: true },
    ],
    climateNotes: {
      spring: { text: `依真實 OpenStreetMap 圖資生成的「${displayTitle}」春日街區。`, cite: 'OpenStreetMap Contributors' },
      summer: { text: `夏日陽光灑落在 ${buildings.length} 棟真實建築輪廓與 ${roads.length} 條街道路網上。`, cite: 'OpenStreetMap Contributors' },
      autumn: { text: '秋色染黃了街邊行道樹與公園綠地，呈現繪本般的溫暖色調。', cite: 'OpenStreetMap Contributors' },
      winter: { text: '冬日樹枝落葉、屋頂覆上微雪，街道透出靜謐清冷的氣息。', cite: 'OpenStreetMap Contributors' },
      rain: { text: '斜雨落下，行人沿著真實街區人行道撐起小傘漫步。', cite: 'OpenStreetMap Contributors' },
      nye: { text: '入夜後整座街區亮起暖黃窗火，最高建築頂端綻放跨年煙火！', cite: 'OpenStreetMap Contributors' },
    },
    legend: [
      { color: '#e5d8c3', title: `真實建築 (${buildings.length})`, meta: 'Overpass API 即時輪廓與樓高' },
      { color: '#cfc7b9', title: `真實路網 (${roads.length})`, meta: '含車道與人行步道模擬' },
      { color: '#8ab376', title: `公園與行道樹 (${trees.length})`, meta: '依綠地與道路自動配置' },
    ],
    cameras: {
      cinematic: { azimuth: 0.74, polar: 0.96, zoom: 0.95, target: [0, 6, 0] },
      landmark: { azimuth: 0.55, polar: 1.08, zoom: 1.5, target: [0, 10, 0] },
      street: { azimuth: 1.1, polar: 1.18, zoom: 1.85, target: [0, 4, 20] },
      birdseye: { azimuth: 0.78, polar: 0.48, zoom: 0.75, target: [0, 0, 0] },
    },
    buildings,
    roads,
    parks,
    waters,
    bridges: [],
    trees,
    lamps,
    railings: [],
  };

  try {
    // Only cache reasonable sizes
    if (buildings.length > 0 && buildings.length < 500) {
      localStorage.setItem(cacheKey, JSON.stringify(city));
    }
  } catch {
    // Ignore quota errors
  }

  return city;
}
