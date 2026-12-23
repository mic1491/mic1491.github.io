// Three.js Ligne Claire + Architectural Watercolor 3D Diorama Builder

import * as THREE from 'three';
import { mulberry32, hashString } from './sketch.js';
import {
  createFacadeTexture,
  createBrickRoadTexture,
  createCanalBrickTexture,
  createRoofTexture,
  createWaterTexture,
  createGroundPaperTexture,
} from './textures.js';

const SEASON_TREES = {
  spring: ['#f2b5c6', '#9cc282', '#b3d188', '#f6cbd8', '#89b074'],
  summer: ['#6fa65b', '#84b566', '#5e914d', '#94bf72'],
  autumn: ['#d87a3b', '#e2a644', '#bf5336', '#cc8c40'],
  winter: [], // bare branches!
};

const SEASON_PARK = {
  spring: '#c8ddb2',
  summer: '#a9cf8e',
  autumn: '#d7c38c',
  winter: '#dde5e8',
};

function addInkEdges(mesh, threshold = 22, isNight = false, opacity = 0.58) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, threshold);
  const mat = new THREE.LineBasicMaterial({
    color: isNight ? 0x101728 : 0x3b322a,
    transparent: true,
    opacity: isNight ? opacity * 0.78 : opacity,
  });
  const line = new THREE.LineSegments(edges, mat);
  mesh.add(line);
  return line;
}

function makeMat(params) {
  return new THREE.MeshLambertMaterial(params);
}

// Build Sun Yat-sen Memorial Hall (王大閎, 1972)
function buildMemorialHall(b, isNight, isWinter) {
  const group = new THREE.Group();
  group.position.set(b.cx, 0, b.cy);

  const stoneColor = isNight ? 0x5c6475 : 0xf2ece0;
  const wallColor = isNight ? 0x453d38 : 0xd9c7ad;
  const roofYellow = isWinter
    ? (isNight ? 0x5d6e82 : 0xeef3f6)
    : (isNight ? 0x8f7438 : 0xdfb24c);
  const crownBrown = isNight ? 0x2b2626 : 0x5e4635;

  // 1. Raised white stone terrace & wide front stairs
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(b.w + 8, 2.2, b.d + 8), makeMat({ color: stoneColor }));
  plinth.position.y = 1.1;
  plinth.receiveShadow = true;
  addInkEdges(plinth, 20, isNight, 0.5);
  group.add(plinth);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(18 + s * 2, 0.55, 1.8),
      makeMat({ color: stoneColor })
    );
    step.position.set(0, 0.3 + (2 - s) * 0.55, b.d / 2 + 4.8 + s * 1.4);
    addInkEdges(step, 25, isNight, 0.4);
    group.add(step);
  }

  // 2. Main recessed hall core
  const hall = new THREE.Mesh(new THREE.BoxGeometry(b.w - 4, 8.5, b.d - 4), makeMat({ color: wallColor }));
  hall.position.y = 2.2 + 4.25;
  hall.castShadow = true;
  addInkEdges(hall, 20, isNight, 0.55);
  group.add(hall);

  // Warm glowing entrance gallery at night
  if (isNight) {
    const glow = new THREE.Mesh(
      new THREE.BoxGeometry(b.w - 7, 4.2, b.d - 3.6),
      new THREE.MeshBasicMaterial({ color: 0xffd77a })
    );
    glow.position.y = 4.6;
    group.add(glow);
  }

  // 3. White perimeter colonnade pillars
  const colMat = makeMat({ color: stoneColor });
  const colGeo = new THREE.BoxGeometry(1.1, 8.8, 1.1);
  const colsX = 7;
  const colsZ = 5;
  for (let i = 0; i < colsX; i++) {
    const x = -b.w / 2 + 1.5 + (i / (colsX - 1)) * (b.w - 3);
    for (const z of [-b.d / 2 + 1.2, b.d / 2 - 1.2]) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(x, 2.2 + 4.4, z);
      addInkEdges(col, 25, isNight, 0.45);
      group.add(col);
    }
  }
  for (let j = 1; j < colsZ - 1; j++) {
    const z = -b.d / 2 + 1.2 + (j / (colsZ - 1)) * (b.d - 2.4);
    for (const x of [-b.w / 2 + 1.5, b.w / 2 - 1.5]) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(x, 2.2 + 4.4, z);
      addInkEdges(col, 25, isNight, 0.45);
      group.add(col);
    }
  }

  // 4. Sweeping Yellow-Ochre Curved Roof (iconic flying eaves!)
  const roofShape = new THREE.Shape();
  const rw = b.w * 0.64;
  roofShape.moveTo(-rw, 0);
  roofShape.quadraticCurveTo(-rw * 0.45, 0.8, 0, 5.8);
  roofShape.quadraticCurveTo(rw * 0.45, 0.8, rw, 0);
  roofShape.lineTo(rw * 0.94, -1.2);
  roofShape.quadraticCurveTo(0, 3.6, -rw * 0.94, -1.2);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: b.d + 6,
    bevelEnabled: false,
  });
  roofGeo.translate(0, 0, -(b.d + 6) / 2);
  const roof = new THREE.Mesh(roofGeo, makeMat({ color: roofYellow }));
  roof.position.y = 11.4;
  roof.castShadow = true;
  addInkEdges(roof, 18, isNight, 0.6);
  group.add(roof);

  // Dark brown central clerestory ridge crown
  const crown = new THREE.Mesh(new THREE.BoxGeometry(12, 2.6, b.d * 0.7), makeMat({ color: crownBrown }));
  crown.position.y = 16.4;
  addInkEdges(crown, 20, isNight, 0.65);
  group.add(crown);

  // Flagpole in front plaza
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.18, 13, 6),
    makeMat({ color: isNight ? 0x99a4b8 : 0xeae5db })
  );
  pole.position.set(0, 6.5, b.d / 2 + 10.5);
  group.add(pole);

  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.9, 0.12),
    makeMat({ color: 0xc94238 })
  );
  flag.position.set(1.65, 11.8, b.d / 2 + 10.5);
  addInkEdges(flag, 25, isNight, 0.5);
  group.add(flag);

  return group;
}

// Build Iconic 8-tier Bamboo Pagoda Taipei 101 (李祖原, 2004)
function buildTaipei101(b, isNight, isWinter) {
  const group = new THREE.Group();
  group.position.set(b.cx, 0, b.cy);

  const jadeColor = isNight ? 0x26545c : 0x7cbdb0;
  const trimColor = isNight ? 0xffd778 : 0x4b7d73;
  const roofCol = isWinter ? (isNight ? 0x4d657d : 0xf0f5f8) : jadeColor;

  const totalH = b.height;
  const baseW = 19;

  // Base trapezoidal plinth
  const plinthGeo = new THREE.CylinderGeometry(baseW * 0.56, baseW * 0.72, totalH * 0.2, 4);
  plinthGeo.rotateY(Math.PI / 4);
  const plinth = new THREE.Mesh(plinthGeo, makeMat({ color: jadeColor }));
  plinth.position.y = totalH * 0.1;
  plinth.castShadow = true;
  addInkEdges(plinth, 18, isNight, 0.6);
  group.add(plinth);

  // 8 outward-flaring bamboo boxes
  const tierStart = totalH * 0.2;
  const tierH = (totalH * 0.62) / 8;
  for (let i = 0; i < 8; i++) {
    const shrink = 1 - i * 0.025;
    const rTop = baseW * 0.58 * shrink;
    const rBot = baseW * 0.46 * shrink;
    const geo = new THREE.CylinderGeometry(rTop, rBot, tierH, 4);
    geo.rotateY(Math.PI / 4);
    const tier = new THREE.Mesh(geo, makeMat({ color: jadeColor }));
    tier.position.y = tierStart + i * tierH + tierH / 2;
    tier.castShadow = true;
    addInkEdges(tier, 18, isNight, 0.62);
    group.add(tier);

    // Night golden architectural band at top of each bamboo tier!
    if (isNight) {
      const bandGeo = new THREE.CylinderGeometry(rTop * 1.015, rTop * 1.015, 0.55, 4);
      bandGeo.rotateY(Math.PI / 4);
      const band = new THREE.Mesh(bandGeo, new THREE.MeshBasicMaterial({ color: trimColor }));
      band.position.y = tierStart + (i + 1) * tierH - 0.3;
      group.add(band);
    }
  }

  // Upper crown & spire
  const crownY = tierStart + tierH * 8;
  const crownGeo = new THREE.CylinderGeometry(baseW * 0.22, baseW * 0.34, totalH * 0.09, 4);
  crownGeo.rotateY(Math.PI / 4);
  const crown = new THREE.Mesh(crownGeo, makeMat({ color: roofCol }));
  crown.position.y = crownY + totalH * 0.045;
  addInkEdges(crown, 18, isNight, 0.6);
  group.add(crown);

  const spireH = totalH * 0.16;
  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.75, spireH, 6),
    makeMat({ color: isNight ? 0xffd97d : 0x5c7d76 })
  );
  spire.position.y = crownY + totalH * 0.09 + spireH / 2;
  group.add(spire);

  // Beacon sphere at tip
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 8, 8),
    new THREE.MeshBasicMaterial({ color: isNight ? 0xffe494 : 0xd9534f })
  );
  beacon.position.y = crownY + totalH * 0.09 + spireH;
  group.add(beacon);

  return group;
}

// Build Standard Architectural Building (Gabled / Pitched / Flat + Procedural Watercolor Facades)
function buildStandardBuilding(b, isNight, isWinter, isCurated) {
  const group = new THREE.Group();
  const seed = hashString(b.id);
  const rng = mulberry32(seed);

  const wallBase = isNight
    ? new THREE.Color(b.color || '#dfd2bf').multiplyScalar(0.36).offsetHSL(0.05, 0.06, 0).getStyle()
    : (b.color || '#dfd2bf');
  const roofBase = isNight
    ? new THREE.Color(b.roofColor || '#9e8e7e').multiplyScalar(0.4).getStyle()
    : (b.roofColor || '#9e8e7e');

  const levels = Math.max(1, Math.min(20, b.levels || 4));
  const facadeTex = createFacadeTexture({
    baseColor: wallBase,
    levels,
    cols: Math.max(3, Math.min(6, Math.round((b.w || 18) / 4.2))),
    style: b.style || 'taiwan',
    isNight,
    seed,
    hasStorefront: b.style !== 'modern' && levels <= 12,
  });
  const roofTex = createRoofTexture(roofBase, isWinter, isNight, seed + 5);

  const facadeMat = makeMat({ map: facadeTex });
  const roofMat = makeMat({ map: roofTex });

  if (isCurated && b.w && b.d) {
    // Soft watercolor ambient-occlusion base shadow skirt
    const aoSkirt = new THREE.Mesh(
      new THREE.PlaneGeometry(b.w + 2.4, b.d + 2.4),
      new THREE.MeshBasicMaterial({
        color: isNight ? 0x080c18 : 0x45382c,
        transparent: true,
        opacity: isNight ? 0.34 : 0.14,
        depthWrite: false,
      })
    );
    aoSkirt.rotation.x = -Math.PI / 2;
    aoSkirt.position.set(b.cx, 0.25, b.cy);
    group.add(aoSkirt);

    // Crisp rectangular architectural building with textured facades + detailed roof!
    const h = b.height;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, h, b.d),
      [facadeMat, facadeMat, roofMat, roofMat, facadeMat, facadeMat]
    );
    body.position.set(b.cx, h / 2, b.cy);
    body.castShadow = true;
    body.receiveShadow = true;
    addInkEdges(body, 22, isNight, 0.56);
    group.add(body);

    if (b.roofType === 'gable') {
      // Triangular Dutch / European Gabled Roof + Stepped Gables (Trapgevel) & Dormer Windows!
      const roofH = Math.min(6.4, Math.max(3.8, Math.min(b.w, b.d) * 0.36));
      const shape = new THREE.Shape();
      shape.moveTo(-b.w / 2 - 0.25, 0);
      shape.lineTo(0, roofH);
      shape.lineTo(b.w / 2 + 0.25, 0);
      shape.closePath();

      const gableGeo = new THREE.ExtrudeGeometry(shape, { depth: b.d + 0.5, bevelEnabled: false });
      gableGeo.translate(0, 0, -(b.d + 0.5) / 2);
      const gable = new THREE.Mesh(gableGeo, [makeMat({ color: wallBase }), roofMat]);
      gable.position.set(b.cx, h, b.cy);
      gable.castShadow = true;
      addInkEdges(gable, 20, isNight, 0.6);
      group.add(gable);

      // Authentic Amsterdam Stepped Gable (Trapgevel) front & back parapets with white sandstone coping!
      const isStepped = rng() > 0.38;
      if (isStepped) {
        const capMat = makeMat({ color: isNight ? 0x828896 : 0xf4eee2 });
        const wallMat = makeMat({ color: wallBase });
        const steps = 4;
        for (const zSide of [-1, 1]) {
          const zPos = b.cy + zSide * (b.d / 2 + 0.15);
          for (let st = 0; st < steps; st++) {
            const frac = 1 - st / steps;
            const sw = b.w * frac;
            const sh = roofH / steps;
            const sy = h + st * sh + sh / 2;
            const stepWall = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, 0.55), wallMat);
            stepWall.position.set(b.cx, sy, zPos);
            addInkEdges(stepWall, 25, isNight, 0.55);
            group.add(stepWall);

            // White sandstone coping cap on each step
            const cap = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.35, 0.24, 0.72), capMat);
            cap.position.set(b.cx, h + (st + 1) * sh + 0.1, zPos);
            group.add(cap);
          }
          // Traditional Dutch hoisting beam (hijsbalk) protruding at the peak!
          const beam = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.35), makeMat({ color: 0x3b312a }));
          beam.position.set(b.cx, h + roofH - 0.5, zPos + zSide * 0.55);
          group.add(beam);
        }
      }

      // Cute Roof Dormer Window (老虎窗) on roof slope!
      if (rng() > 0.35) {
        const dormer = new THREE.Group();
        const dBox = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 2.4), makeMat({ color: wallBase }));
        addInkEdges(dBox, 25, isNight, 0.55);
        dormer.add(dBox);
        const dGlass = new THREE.Mesh(
          new THREE.BoxGeometry(1.5, 1.25, 0.15),
          isNight ? new THREE.MeshBasicMaterial({ color: 0xffe08a }) : makeMat({ color: 0x89a9b5 })
        );
        dGlass.position.set(0, 0, 1.22);
        dormer.add(dGlass);
        const dRoof = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.32, 2.8), roofMat);
        dRoof.position.y = 1.1;
        addInkEdges(dRoof, 25, isNight, 0.55);
        dormer.add(dRoof);
        dormer.position.set(b.cx - b.w * 0.18, h + roofH * 0.42, b.cy + b.d * 0.26);
        group.add(dormer);
      }

      // Cute brick chimney
      if (rng() > 0.3) {
        const chim = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 2.9, 1.45),
          makeMat({ color: isNight ? 0x42383a : 0x9c6d5c })
        );
        chim.position.set(b.cx + b.w * 0.24, h + roofH * 0.72, b.cy - b.d * 0.16);
        addInkEdges(chim, 25, isNight, 0.55);
        group.add(chim);
      }
    } else if (b.roofType === 'pitched') {
      // Cozy 4-sided hipped/pitched tiled roof + skylight/dormer!
      const roofH = Math.min(5.2, Math.max(2.8, Math.min(b.w, b.d) * 0.24));
      const cone = new THREE.ConeGeometry(Math.hypot(b.w, b.d) * 0.52, roofH, 4);
      cone.rotateY(Math.PI / 4);
      const pitched = new THREE.Mesh(cone, roofMat);
      pitched.scale.set(b.w / Math.max(b.w, b.d) * 1.06, 1, b.d / Math.max(b.w, b.d) * 1.06);
      pitched.position.set(b.cx, h + roofH / 2, b.cy);
      pitched.castShadow = true;
      addInkEdges(pitched, 20, isNight, 0.58);
      group.add(pitched);

      if (rng() > 0.4) {
        const skylight = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 1.5, 2.2),
          makeMat({ color: isNight ? 0x4d5669 : 0xefe9dc })
        );
        skylight.position.set(b.cx, h + roofH * 0.44, b.cy + b.d * 0.2);
        addInkEdges(skylight, 25, isNight, 0.55);
        group.add(skylight);
      }
    } else {
      // Flat roof with parapet rim + rooftop mechanical penthouse!
      const phW = b.w * (0.28 + rng() * 0.18);
      const phD = b.d * (0.28 + rng() * 0.18);
      const phH = 2.0 + rng() * 1.8;
      const ph = new THREE.Mesh(new THREE.BoxGeometry(phW, phH, phD), makeMat({ color: wallBase }));
      ph.position.set(b.cx + (rng() - 0.5) * b.w * 0.2, h + phH / 2, b.cy + (rng() - 0.5) * b.d * 0.2);
      addInkEdges(ph, 22, isNight, 0.5);
      group.add(ph);
    }
  } else {
    // Live OSM arbitrary footprint polygon extrusion!
    const shape = new THREE.Shape();
    b.polygon.forEach((p, idx) => {
      if (idx === 0) shape.moveTo(p.x, -p.y);
      else shape.lineTo(p.x, -p.y);
    });
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, { depth: b.height, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, [roofMat, facadeMat]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    addInkEdges(mesh, 22, isNight, 0.55);
    group.add(mesh);
  }

  return group;
}

// Arched Brick Canal Bridge or Wooden Park Footbridge
function buildBridge(br, isNight, isKingsDay) {
  const group = new THREE.Group();
  group.position.set(br.x, 0, br.y);
  group.rotation.y = br.rotY || 0;

  if (br.style === 'brickArch') {
    const brickTex = createCanalBrickTexture(isNight);
    const roadTex = createBrickRoadTexture('brick', isNight);
    const brickMat = makeMat({ map: brickTex });
    const deckMat = makeMat({ map: roadTex });
    const capColor = isNight ? 0x626875 : 0xeae2d2;

    // Clean low-arch Dutch brick canal bridge profile (arch stays strictly below deck!)
    const span = br.w;
    const archHalfW = Math.min(10, span * 0.24);
    const shape = new THREE.Shape();
    shape.moveTo(-span / 2, 0.06);
    shape.lineTo(-span / 2, 1.25);
    shape.quadraticCurveTo(0, 2.75, span / 2, 1.25);
    shape.lineTo(span / 2, 0.06);
    shape.lineTo(archHalfW, 0.06);
    shape.quadraticCurveTo(0, 1.85, -archHalfW, 0.06);
    shape.closePath();

    const archGeo = new THREE.ExtrudeGeometry(shape, { depth: br.d, bevelEnabled: false });
    archGeo.translate(0, 0, -br.d / 2);
    const archMesh = new THREE.Mesh(archGeo, [brickMat, deckMat]);
    archMesh.receiveShadow = true;
    addInkEdges(archMesh, 22, isNight, 0.55);
    group.add(archMesh);

    // Wrought-iron bridge railings on both sides
    const railMat = makeMat({ color: isNight ? 0x1b2233 : 0x2d3338 });
    for (const side of [-1, 1]) {
      const z = side * (br.d / 2 - 0.35);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(span * 0.88, 0.18, 0.18), railMat);
      topRail.position.set(0, 2.85, z);
      group.add(topRail);

      const postCount = 11;
      for (let i = 0; i < postCount; i++) {
        const px = -span * 0.44 + (i / (postCount - 1)) * span * 0.88;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.16), railMat);
        post.position.set(px, 2.25, z);
        group.add(post);
      }

      // King's Day festive Dutch tricolor & orange flags!
      if (isKingsDay) {
        const flagColors = [0xff6f1a, 0xd43b2f, 0xfaf7f0, 0x2a579a];
        for (let i = 0; i < 9; i++) {
          const fx = -span * 0.38 + (i / 8) * span * 0.76;
          const flag = new THREE.Mesh(
            new THREE.ConeGeometry(0.65, 1.4, 3),
            makeMat({ color: flagColors[i % flagColors.length] })
          );
          flag.rotation.z = Math.PI;
          flag.position.set(fx, 2.15, z + side * 0.22);
          group.add(flag);
        }
      }
    }

    // Pale limestone bridge deck trim
    const curbGeo = new THREE.BoxGeometry(span * 0.92, 0.28, 0.6);
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, makeMat({ color: capColor }));
      curb.position.set(0, 1.8, side * (br.d / 2 - 0.3));
      group.add(curb);
    }
  } else {
    // Cozy wooden footbridge over Shuizhen Park pond
    const woodMat = makeMat({ color: isNight ? 0x523f32 : 0xb8865c });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.6, br.d), woodMat);
    deck.position.y = 0.8;
    addInkEdges(deck, 20, isNight, 0.55);
    group.add(deck);
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(br.w, 0.2, 0.2), woodMat);
      rail.position.set(0, 1.9, side * (br.d / 2 - 0.25));
      group.add(rail);
    }
  }

  return group;
}

// Illustrated Layered Seasonal Tree (Bare branches in Winter/Frozen!)
function buildTree(t, season, isNight, isFrozen, seed) {
  const group = new THREE.Group();
  group.position.set(t.x, 0, t.y);
  const rng = mulberry32(seed);
  const s = t.scale || 1;

  const trunkMat = makeMat({ color: isNight ? 0x3b312d : 0x6b4e38 });
  const trunkH = (3.6 + rng() * 1.4) * s;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.38 * s, trunkH, 6), trunkMat);
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  group.add(trunk);

  if (season === 'winter' || isFrozen) {
    // Authentic 2-level bare winter branches + fine twigs like Pocket City's Frozen Canals!
    const branchCount = 5 + Math.floor(rng() * 2);
    for (let i = 0; i < branchCount; i++) {
      const len = (2.6 + rng() * 1.6) * s;
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.17 * s, len, 5), trunkMat);
      const yaw = (i / branchCount) * Math.PI * 2 + rng() * 0.45;
      const tilt = 0.45 + rng() * 0.35;
      const bx = Math.cos(yaw) * len * 0.36;
      const by = trunkH + len * 0.34;
      const bz = Math.sin(yaw) * len * 0.36;
      br.position.set(bx, by, bz);
      br.rotation.set(Math.sin(yaw) * tilt, 0, -Math.cos(yaw) * tilt);
      group.add(br);

      // Secondary fine forked twig
      for (const side of [-1, 1]) {
        const twigLen = (1.3 + rng() * 0.8) * s;
        const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.075 * s, twigLen, 4), trunkMat);
        const tyaw = yaw + side * 0.55;
        twig.position.set(
          bx * 1.55 + Math.cos(tyaw) * twigLen * 0.35,
          by + len * 0.3 + twigLen * 0.28,
          bz * 1.55 + Math.sin(tyaw) * twigLen * 0.35
        );
        twig.rotation.set(Math.sin(tyaw) * (tilt + 0.25), 0, -Math.cos(tyaw) * (tilt + 0.25));
        group.add(twig);
      }
    }
    return group;
  }

  const colors = SEASON_TREES[season] || SEASON_TREES.spring;
  const col = new THREE.Color(colors[Math.floor(rng() * colors.length)]);
  if (isNight) col.multiplyScalar(0.42);
  const leafMat = makeMat({ color: col });

  // 3-4 soft overlapping watercolor foliage clusters
  const puffs = [
    [0, trunkH + 1.8 * s, 0, 2.3 * s],
    [-1.1 * s, trunkH + 1.0 * s, 0.6 * s, 1.7 * s],
    [1.1 * s, trunkH + 1.1 * s, -0.5 * s, 1.65 * s],
    [0.2 * s, trunkH + 2.6 * s, -0.4 * s, 1.5 * s],
  ];
  for (const [px, py, pz, r] of puffs) {
    const sph = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), leafMat);
    sph.position.set(px, py, pz);
    sph.castShadow = true;
    addInkEdges(sph, 38, isNight, 0.24);
    group.add(sph);
  }

  return group;
}

// Vintage Black Streetlamp (glows warm gold at night!)
function buildStreetlamp(l, isNight) {
  const group = new THREE.Group();
  group.position.set(l.x, 0, l.y);

  const ironMat = makeMat({ color: isNight ? 0x1e2638 : 0x2f363d });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 5.2, 6), ironMat);
  pole.position.y = 2.6;
  group.add(pole);

  const lantern = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.32, 0.9, 6),
    isNight
      ? new THREE.MeshBasicMaterial({ color: 0xffe296 })
      : makeMat({ color: 0xe6e0d2 })
  );
  lantern.position.y = 5.45;
  group.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.45, 6), ironMat);
  cap.position.y = 6.08;
  group.add(cap);

  // Soft warm light pool on sidewalk at night
  if (isNight) {
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(3.4, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd578, transparent: true, opacity: 0.18, depthWrite: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = 0.28;
    group.add(pool);
  }

  return group;
}

export function buildCityWorld(city, { season, isNight, isFrozen, isKingsDay }) {
  const root = new THREE.Group();
  const isCurated = city.source === 'curated';

  // 1. Warm Architectural Paper Ground Base
  const groundTex = createGroundPaperTexture(isNight);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    makeMat({ map: groundTex })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  root.add(ground);

  // 2. Parks & Green Spaces
  const parkCol = new THREE.Color(SEASON_PARK[season] || SEASON_PARK.spring);
  if (isNight) parkCol.multiplyScalar(0.32);
  const parkMat = makeMat({ color: parkCol });

  for (const pk of city.parks) {
    const shape = new THREE.Shape();
    pk.points.forEach((p, i) => (i === 0 ? shape.moveTo(p.x, -p.y) : shape.lineTo(p.x, -p.y)));
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, parkMat);
    mesh.receiveShadow = true;
    addInkEdges(mesh, 25, isNight, 0.35);
    root.add(mesh);
  }

  // 3. Waters & Recessed Brick-Lined Canals
  const waterTex = createWaterTexture(isFrozen, isNight);
  const waterMat = makeMat({ map: waterTex });
  const canalBrickTex = createCanalBrickTexture(isNight);
  const canalWallMat = makeMat({ map: canalBrickTex });

  for (const wt of city.waters) {
    if (wt.isRibbon) {
      for (let i = 0; i < wt.points.length - 1; i++) {
        const a = wt.points[i];
        const b = wt.points[i + 1];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 1) continue;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(len, 0.16, wt.width || 10), waterMat);
        mesh.position.set((a.x + b.x) / 2, 0.04, (a.y + b.y) / 2);
        mesh.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
        root.add(mesh);
      }
      continue;
    }

    const shape = new THREE.Shape();
    wt.points.forEach((p, i) => (i === 0 ? shape.moveTo(p.x, -p.y) : shape.lineTo(p.x, -p.y)));
    shape.closePath();

    const waterGeo = new THREE.ShapeGeometry(shape);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMesh = new THREE.Mesh(waterGeo, waterMat);
    // Keep water cleanly ABOVE the ground plane (-0.05) and above park lawn (0.22) for ponds!
    waterMesh.position.y = wt.isCanal ? 0.08 : 0.27;
    waterMesh.receiveShadow = true;
    root.add(waterMesh);

    // Subtle stone rim around park reflecting pools & ponds
    if (!wt.isCanal) {
      const rimMat = makeMat({ color: isNight ? 0x4b5568 : 0xe4dccb });
      const pts = wt.points;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 1) continue;
        const rim = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.38, 0.7), rimMat);
        rim.position.set((a.x + b.x) / 2, 0.24, (a.y + b.y) / 2);
        rim.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
        addInkEdges(rim, 25, isNight, 0.4);
        root.add(rim);
      }
    }

    // Weathered brick canal embankment walls rising from water level (0.08) to quay level (1.05)!
    if (wt.isCanal) {
      const pts = wt.points;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        if (len < 2) continue;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 1.05, 1.1), canalWallMat);
        wall.position.set((a.x + b.x) / 2, 0.56, (a.y + b.y) / 2);
        wall.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
        addInkEdges(wall, 25, isNight, 0.45);
        root.add(wall);
      }
    }
  }

  // 4. Roads, Raised Pale Sidewalks (Curbs) & Zebra Crosswalks
  const brickTex = createBrickRoadTexture('brick', isNight);
  const asphaltTex = createBrickRoadTexture('asphalt', isNight);
  const sidewalkMat = makeMat({ color: isNight ? 0x3b4459 : 0xe9e2d2 });

  for (const r of city.roads) {
    const isBrick = r.surface === 'brick' || city.roadStyle === 'brick';
    const roadMat = makeMat({ map: isBrick ? brickTex : asphaltTex });

    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len < 1) continue;
      const angle = -Math.atan2(b.y - a.y, b.x - a.x);
      const mx = (a.x + b.x) / 2;
      const mz = (a.y + b.y) / 2;

      // Raised sidewalk curb border underneath
      if (r.type !== 'footway') {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 2, 0.28, r.width + 4.4), sidewalkMat);
        curb.position.set(mx, 0.14, mz);
        curb.rotation.y = angle;
        curb.receiveShadow = true;
        addInkEdges(curb, 25, isNight, 0.3);
        root.add(curb);
      }

      // Roadway surface
      const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(len + 0.5, 0.34, r.width), roadMat);
      roadMesh.position.set(mx, 0.17, mz);
      roadMesh.rotation.y = angle;
      roadMesh.receiveShadow = true;
      root.add(roadMesh);

      // Subtle cast-iron manhole covers along roads
      if (r.type !== 'footway' && len > 45) {
        const mhMat = makeMat({ color: isNight ? 0x222938 : 0x5c5750 });
        const count = Math.min(3, Math.floor(len / 55));
        for (let m = 1; m <= count; m++) {
          const t = m / (count + 1);
          const mh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.08, 10), mhMat);
          mh.position.set(a.x + (b.x - a.x) * t, 0.36, a.y + (b.y - a.y) * t);
          root.add(mh);
        }
      }
    }
  }

  // 4b. Detect Road Intersections → Zebra Crosswalks & 3D Animated Traffic Lights!
  const intersections = [];
  const trafficLights = [];
  const horizRoads = [];
  const vertRoads = [];

  for (const r of city.roads) {
    if (r.type !== 'primary' && r.type !== 'secondary') continue;
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      if (Math.abs(a.y - b.y) < 3 && Math.abs(a.x - b.x) > 30) {
        horizRoads.push({ y: (a.y + b.y) / 2, xMin: Math.min(a.x, b.x), xMax: Math.max(a.x, b.x), width: r.width });
      } else if (Math.abs(a.x - b.x) < 3 && Math.abs(a.y - b.y) > 30) {
        vertRoads.push({ x: (a.x + b.x) / 2, yMin: Math.min(a.y, b.y), yMax: Math.max(a.y, b.y), width: r.width });
      }
    }
  }

  const stripeMat = makeMat({ color: isNight ? 0xb8bec9 : 0xf7f4ec });
  const poleMat = makeMat({ color: isNight ? 0x202738 : 0x353b42 });

  for (const hr of horizRoads) {
    for (const vr of vertRoads) {
      if (vr.x > hr.xMin + 12 && vr.x < hr.xMax - 12 && hr.y > vr.yMin + 12 && hr.y < vr.yMax - 12) {
        const ix = vr.x;
        const iz = hr.y;
        const hw = hr.width / 2;
        const vw = vr.width / 2;
        intersections.push({ x: ix, z: iz, hw, vw });

        // Zebra crosswalks on all 4 approaches
        const stripeCount = 5;
        for (const side of [-1, 1]) {
          // Crosswalk across vertical road (north & south of intersection)
          for (let s = 0; s < stripeCount; s++) {
            const sx = ix - vw + 1.4 + (s / (stripeCount - 1)) * (vr.width - 2.8);
            const st = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 3.2), stripeMat);
            st.position.set(sx, 0.36, iz + side * (hw + 2.4));
            root.add(st);
          }
          // Crosswalk across horizontal road (west & east of intersection)
          for (let s = 0; s < stripeCount; s++) {
            const sz = iz - hw + 1.4 + (s / (stripeCount - 1)) * (hr.width - 2.8);
            const st = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.06, 0.95), stripeMat);
            st.position.set(ix + side * (vw + 2.4), 0.36, sz);
            root.add(st);
          }
        }

        // Miniature 3D Traffic Light poles on diagonal corners (EW & NS signals!)
        const corners = [
          { cx: ix + vw + 1.8, cz: iz + hw + 1.8, axis: 'ew' },
          { cx: ix - vw - 1.8, cz: iz - hw - 1.8, axis: 'ns' },
        ];
        for (const c of corners) {
          const tlGroup = new THREE.Group();
          tlGroup.position.set(c.cx, 0.28, c.cz);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 4.4, 6), poleMat);
          pole.position.y = 2.2;
          tlGroup.add(pole);

          const box = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.55, 0.55), poleMat);
          box.position.y = 4.35;
          tlGroup.add(box);

          const redMat = new THREE.MeshBasicMaterial({ color: 0x4a1e1e });
          const greenMat = new THREE.MeshBasicMaterial({ color: 0x38d97c });
          const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), redMat);
          redDot.position.set(0, 4.72, 0.28);
          const greenDot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), greenMat);
          greenDot.position.set(0, 4.02, 0.28);
          tlGroup.add(redDot, greenDot);

          root.add(tlGroup);
          trafficLights.push({ axis: c.axis, redMat, greenMat });
        }
      }
    }
  }
  root.userData.intersections = intersections;
  root.userData.trafficLights = trafficLights;

  // 5. Bridges (Arched Brick Bridges & Wooden Park Bridges)
  for (const br of city.bridges || []) {
    root.add(buildBridge(br, isNight, isKingsDay));
  }

  // 6. Canal Wrought-Iron Railings
  const railMat = makeMat({ color: isNight ? 0x1b2334 : 0x2f363c });
  for (const rl of city.railings || []) {
    const len = Math.hypot(rl.x2 - rl.x1, rl.y2 - rl.y1);
    const angle = -Math.atan2(rl.y2 - rl.y1, rl.x2 - rl.x1);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, 0.14), railMat);
    bar.position.set((rl.x1 + rl.x2) / 2, 1.15, (rl.y1 + rl.y2) / 2);
    bar.rotation.y = angle;
    root.add(bar);

    const posts = Math.max(4, Math.floor(len / 5));
    for (let i = 0; i <= posts; i++) {
      const t = i / posts;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.0, 0.14), railMat);
      post.position.set(rl.x1 + (rl.x2 - rl.x1) * t, 0.65, rl.y1 + (rl.y2 - rl.y1) * t);
      root.add(post);
    }
  }

  // 7. Buildings & Hero Landmarks
  for (const b of city.buildings) {
    if (b.special === 'sysmh') {
      root.add(buildMemorialHall(b, isNight, season === 'winter'));
    } else if (b.special === 'taipei101') {
      root.add(buildTaipei101(b, isNight, season === 'winter'));
    } else {
      root.add(buildStandardBuilding(b, isNight, season === 'winter', isCurated));
    }
  }

  // 8. Illustrated Seasonal Trees
  city.trees.forEach((t, idx) => {
    root.add(buildTree(t, season, isNight, isFrozen, 5000 + idx * 41));
  });

  // 9. Vintage Streetlamps
  for (const l of city.lamps || []) {
    root.add(buildStreetlamp(l, isNight));
  }

  return root;
}
