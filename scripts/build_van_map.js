// 產生巡迴車小地圖的資料。先 npm pack taiwan-atlas 解開，再執行：node scripts/build_van_map.js <taiwan-atlas 資料夾>
// 界線來源：內政部鄉鎮市區界線，由 taiwan-atlas（MIT）轉檔
const fs = require('fs'), d = JSON.parse(fs.readFileSync(process.argv[2] + '/towns-10t.json'));
const { scale: s, translate: t } = d.transform, K = Math.cos(23.8 * Math.PI / 180) * 111.32;
const arcs = d.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [(x * s[0] + t[0] - 118) * K, (26.5 - (y * s[1] + t[1])) * 110.7]; }); }); // 單位：公里
const simp = (p, e) => { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]]; let m = 0, k = 0; const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 1; i < p.length - 1; i++) { const q = p[i], h = L ? Math.abs((b[0] - a[0]) * (a[1] - q[1]) - (a[0] - q[0]) * (b[1] - a[1])) / L : Math.hypot(q[0] - a[0], q[1] - a[1]); if (h > m) { m = h; k = i; } }
  return m > e ? simp(p.slice(0, k + 1), e).slice(0, -1).concat(simp(p.slice(k), e)) : [a, b]; };
const S = arcs.map(a => simp(a, 0.12).map(p => p.map(v => Math.round(v * 10))));  // 0.1 公里
const towns = d.objects.towns.geometries.map(g => { const polys = g.type === 'Polygon' ? [g.arcs] : g.arcs; let best = [0, 0, 0];
  polys.forEach(P => { const r = P[0].flatMap(i => i < 0 ? arcs[~i].slice().reverse() : arcs[i]); let A = 0, X = 0, Y = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], c = a[0] * b[1] - b[0] * a[1]; A += c; X += (a[0] + b[0]) * c; Y += (a[1] + b[1]) * c; } if (Math.abs(A) > Math.abs(best[0])) best = [A, X / 3 / A, Y / 3 / A]; });
  return { c: g.properties.COUNTYNAME, n: g.properties.TOWNNAME, x: Math.round(best[1] * 10), y: Math.round(best[2] * 10), a: polys.map(P => P.map(r => r)) }; });
fs.writeFileSync('apps/map/tw.json', JSON.stringify({ arcs: S, towns }));
console.log(towns.length, fs.statSync('apps/map/tw.json').size, towns.filter(x => /竹/.test(x.c)).map(x => x.c + x.n).join(' '));
