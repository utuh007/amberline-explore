// The lake world: sky, water, shores, dock, cabin, island, forest, spots.
// One hand-tuned map with a clear layout: spawn on the south shore, dock reaching
// north into the lake, boat beside it, island north-east, reed bay north-west.

import {
  woodTexture, grassTexture, sandTexture, rockTexture, barkTexture,
  leafTexture, clothTexture, cloudSprite, glowSprite,
} from './textures.js';

export const SPAWN = { x: 0, z: 43 };
export const DOCK = { x: 0, zNear: 40, zFar: 17.5, halfWidth: 1.7, deckY: 0.72 };
export const ISLAND = { x: 34, z: -44, r: 13, name: 'Pine Island' };
export const ISLETS = [
  { x: -58, z: -54, r: 7.5, name: 'Heron Islet' },
  { x: 68, z: -16, r: 6.5, name: 'Lantern Islet' },
  { x: -20, z: -86, r: 8.5, name: 'Mist Islet' },
  { x: 54, z: -92, r: 7, name: 'Amber Islet' },
];
export const ALL_ISLANDS = [ISLAND, ...ISLETS];
export const REEDS = { x: -42, z: -10, r: 9 };
export const BOAT_START = { x: 5.6, z: 24, heading: Math.PI }; // bow pointing north (-z)
export const CABIN = { x: -15, z: 54 };
export const NPC_POS = { x: -10.7, z: 49.1 };
export const SHOP_POS = { x: -8.6, z: 48.2 };
// Map 2: Willow River — a winding channel leaving the lake's north-east
// shore, climbing between cliff banks to a small waterfall and estuary pool.
export const RIVER_PATH = [
  { x: 70, z: -48 }, { x: 82, z: -66 }, { x: 93, z: -88 }, { x: 82, z: -112 },
  { x: 96, z: -138 }, { x: 88, z: -162 },
];
export const RIVER_GATE = { x: 82, z: -70 };
export const FALLS = { x: 88, z: -166 };
export function riverDistance(x, z) {
  let best = 1e9;
  for (let i = 1; i < RIVER_PATH.length; i++) {
    const a = RIVER_PATH[i - 1], b = RIVER_PATH[i];
    const abx = b.x - a.x, abz = b.z - a.z;
    const t = Math.max(0, Math.min(1,
      ((x - a.x) * abx + (z - a.z) * abz) / (abx * abx + abz * abz)));
    best = Math.min(best, Math.hypot(x - (a.x + abx * t), z - (a.z + abz * t)));
  }
  return best;
}
export const SPOTS = [
  { id: 'dock', name: 'Dock End', x: 0, z: 15.5, label: 'Dock End spot' },
  { id: 'island', name: 'Island Shore', x: ISLAND.x - 7, z: ISLAND.z + 8, label: 'Island spot' },
  { id: 'reeds', name: 'Reed Bay', x: REEDS.x, z: REEDS.z, label: 'Reed Bay spot' },
  { id: 'deep', name: 'Open Water', x: -8, z: -42, label: 'Open water' },
  { id: 'island', name: 'Heron Islet', x: -58, z: -46, label: 'Heron Islet spot' },
  { id: 'island', name: 'Lantern Islet', x: 68, z: -9, label: 'Lantern Islet spot' },
  { id: 'deep', name: 'Mist Islet', x: -20, z: -78, label: 'Mist Islet spot' },
  { id: 'deep', name: 'Amber Islet', x: 54, z: -85, label: 'Amber Islet spot' },
  { id: 'river', name: 'River Gate', x: 82, z: -70, label: 'Willow River gate' },
  { id: 'river', name: 'Willow Bend', x: 86, z: -104, label: 'Willow Bend spot' },
  { id: 'river', name: 'Cliff Pool', x: 92, z: -132, label: 'Cliff Pool spot' },
  { id: 'falls', name: 'Falls Pool', x: 88, z: -158, label: 'Waterfall pool spot' },
];

let seed = 987654;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function rr(a, b) { return a + rnd() * (b - a); }

// Island profile shared by the terrain mesh, feet, trees and disembarking, so
// the visible surface and the walk height are always the same surface.
function islandHeight(isl, di) {
  const u = di / isl.r;
  const peak = isl === ISLAND ? 1.95 : 1.95;
  // broad, clearly dry plateau on top so every islet has real footing:
  // grass soil well above the water, then a sand rim down to the lake
  const pts = [[0, peak], [0.55, peak * 0.99], [0.74, peak * 0.94],
    [0.88, peak * 0.72], [0.97, 0.55], [1.05, 0.14], [1.15, -0.38], [1.3, -0.95], [1.45, -1.4]];
  if (u >= pts[pts.length - 1][0]) return -1.4;
  for (let i = 1; i < pts.length; i++) {
    if (u <= pts[i][0]) {
      const [u0, h0] = pts[i - 1], [u1, h1] = pts[i];
      const t = (u - u0) / (u1 - u0);
      const s = t * t * (3 - 2 * t);
      return h0 + (h1 - h0) * s;
    }
  }
  return -1.4;
}

export function groundHeight(x, z) {
  if (Math.abs(x - DOCK.x) <= DOCK.halfWidth && z >= DOCK.zFar && z <= DOCK.zNear + 1) return DOCK.deckY;
  // Willow River banks: dry footing beside the channel, cliffs beyond.
  // Only north of the gate, so the open lake keeps its old shape.
  if (z < -52 && x > 45) {
    const d = riverDistance(x, z);
    if (d < 8.6) return -1.4;
    if (d < 21) {
      const u = (d - 8.6) / 12.4;
      const bank = 0.28 + u * u * 3.4 + Math.sin(x * 0.22 + z * 0.17) * 0.18 * u;
      // fade the bank into the lake at the gate so boats/walkers enter cleanly
      const gateFade = Math.min(1, Math.max(0, (-z - 52) / 14));
      return -1.4 + (bank + 1.4) * gateFade;
    }
  }
  let h = -1.4;
  for (const isl of ALL_ISLANDS) {
    const di = Math.hypot(x - isl.x, z - isl.z);
    if (di < isl.r * 1.45) h = Math.max(h, islandHeight(isl, di));
  }
  if (h > -1.4) return h;
  if (z > 31) {
    const shore = Math.min(1, (z - 31) / 9);
    return -0.55 + shore * 1.05 + Math.max(0, z - 58) * 0.035
      + Math.sin(x * 0.08) * 0.12 * shore;
  }
  return -1.4;
}

export function isWalkable(x, z) {
  if (Math.abs(x - DOCK.x) <= DOCK.halfWidth && z >= DOCK.zFar - 0.4 && z <= DOCK.zNear + 1.2) return true;
  if (z >= 35.4 && z <= 112 && Math.abs(x) <= 96) return true;
  if (z < -56 && x > 45) { // Willow River banks (not the channel, not cliffs)
    const d = riverDistance(x, z);
    if (d >= 8.2 && d <= 17.5 && groundHeight(x, z) > 0.05) return true;
  }
  for (const isl of ALL_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.r * 0.96) return true;
  }
  return false;
}

export function isBoatWater(x, z) {
  // Willow River channel (map 2), joined to the lake at the north-east gate
  if (z < -48 && x > 45 && z > -164.5 && riverDistance(x, z) < 7.4) {
    for (const isl of ALL_ISLANDS) {
      if (Math.hypot(x - isl.x, z - isl.z) < isl.r + 2.4) return false;
    }
    return true;
  }
  if (Math.hypot(x, z + 18) > 128) return false;
  if (z > 33.6) return false;
  for (const isl of ALL_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) < isl.r + 2.4) return false;
  }
  if (Math.abs(x - DOCK.x) < 3.1 && z > DOCK.zFar - 2.4 && z < DOCK.zNear + 1) return false;
  if (Math.hypot(x + 50, z - 2) < 6) return false; // west rocks
  return true;
}

export function placeName(x, z, mode) {
  if (z < -146 && x > 55) return '💧 Falls Pool · Willow River';
  if (z < -62 && x > 50 && riverDistance(x, z) < 24) {
    return mode === 'boat' ? '🚤 Willow River' : '🌿 Willow River bank';
  }
  if (Math.hypot(x - CABIN.x, z - CABIN.z) < 11) return '🏠 Keeper’s Cabin · Shop';
  if (mode === 'boat') return '🚤 On the lake';
  for (const isl of ALL_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) < isl.r + 3) return `🏝️ ${isl.name}`;
  }
  if (Math.abs(x) <= 3 && z >= DOCK.zFar - 2 && z <= DOCK.zNear + 2) return '⚓ Amberline Dock';
  if (z > 46) return '🌲 South Shore';
  return '🌅 Lakeside';
}

function std(map, color, rough = 0.9, extra = {}) {
  return new THREE.MeshStandardMaterial({
    map, color, roughness: rough, metalness: 0.02,
    bumpMap: map || null, bumpScale: map ? 0.55 : 0, ...extra });
}

export function buildWorld(scene) {
  const colliders = [];
  const animated = [];
  const tex = {
    wood: woodTexture(), woodDark: woodTexture('#6e4525', '#472a12', '#8f5f36'),
    grass: grassTexture(), sand: sandTexture(), rock: rockTexture(),
    bark: barkTexture(), leaf: leafTexture(), pine: leafTexture('#22492a', '#335f36', '#4d7f47'),
    roof: clothTexture('#7a4a38'), wall: woodTexture('#9a7350', '#6e4e2e', '#bd9468'),
  };
  tex.grass.repeat.set(26, 14); tex.sand.repeat.set(20, 3); tex.rock.repeat.set(3, 3);
  tex.wood.repeat.set(1, 1); tex.leaf.repeat.set(2, 2); tex.pine.repeat.set(2, 2);

  // ---- sky, sun, fog, lights -------------------------------------------------
  // Environment state shared with populateWorld: setEnvironment() below drives
  // morning / midday / dusk / night plus sunny / cloudy / rain / wind.
  const env = {
    sunDir: new THREE.Vector3(-0.55, 0.3, -0.82).normalize(),
    lantern: 1, firefly: 1, cloudSpeed: 0.55, cloudDark: 0,
    rain: 0, wind: 0, daylight: 0.4,
  };
  scene.fog = new THREE.Fog(0xd9a37e, 95, 340);
  const skyUniforms = {
    sunDir: { value: env.sunDir },
    uHorizon: { value: new THREE.Color(0xfa9e61) },
    uMid: { value: new THREE.Color(0xb88c9e) },
    uZenith: { value: new THREE.Color(0x29476f) },
    uSunCol: { value: new THREE.Color(0xffb877) },
    uStar: { value: 0.25 }, uGrey: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(330, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: skyUniforms,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform vec3 sunDir;
        uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uZenith;
        uniform vec3 uSunCol; uniform float uStar; uniform float uGrey;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
        void main(){
          float h = clamp(vDir.y, -0.08, 1.0);
          vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.24, h));
          col = mix(col, uZenith, smoothstep(0.2, 0.72, h));
          float sun = max(dot(normalize(vDir), sunDir), 0.0);
          col += uSunCol * pow(sun, 18.0) * 0.5;
          col += uSunCol * pow(sun, 240.0) * 1.5;
          col += vec3(1.0, 0.95, 0.88) * smoothstep(0.9993, 0.9997, sun) * 2.0;
          float star = step(0.9982, hash(floor(vDir * 220.0)))
            * smoothstep(0.22, 0.75, h) * uStar;
          col += vec3(star * 0.85);
          float grey = dot(col, vec3(0.35, 0.45, 0.2));
          col = mix(col, vec3(grey) * vec3(0.92, 0.98, 1.05), uGrey);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
  scene.add(sky);
  // moon disc that takes over at night
  const moon = new THREE.Mesh(new THREE.CircleGeometry(9, 28),
    new THREE.MeshBasicMaterial({ color: 0xe8eef4, fog: false, transparent: true, opacity: 0 }));
  moon.position.set(120, 130, -240);
  moon.lookAt(0, 0, 0);
  scene.add(moon);

  const hemi = new THREE.HemisphereLight(0xffd9b0, 0x2e4a3a, 0.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb877, 1.35);
  sun.position.set(-55, 34, -82);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.left = -46; sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46; sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 8; sun.shadow.camera.far = 230;
  sun.shadow.bias = -0.0006;
  scene.add(sun); scene.add(sun.target);
  const bounce = new THREE.DirectionalLight(0x7fb6c9, 0.18);
  bounce.position.set(30, 12, 60);
  scene.add(bounce);

  // ---- water -----------------------------------------------------------------
  const waterUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: env.sunDir },
    uIslands: { value: ALL_ISLANDS.map((i) => new THREE.Vector3(i.x, i.z, i.r)) },
    uDeep: { value: new THREE.Color(0x052433) },
    uShallow: { value: new THREE.Color(0x216b78) },
    uSkyRef: { value: new THREE.Color(0xf5945c) },
    uSunCol: { value: new THREE.Color(0xff9e52) },
    uWaveAmp: { value: 1 }, uRain: { value: 0 },
  };
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(215, 96),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: waterUniforms,
      vertexShader: `
        uniform float uTime; uniform float uWaveAmp;
        varying vec3 vWorld; varying float vWave;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w = (sin(wp.x * 0.32 + uTime * 1.25) * 0.055
                  + sin(wp.z * 0.41 - uTime * 1.6) * 0.045
                  + sin((wp.x + wp.z) * 0.16 + uTime * 0.8) * 0.05) * uWaveAmp;
          wp.y += w; vWave = w; vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uSunDir; uniform vec3 uIslands[5];
        uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uSkyRef;
        uniform vec3 uSunCol; uniform float uRain;
        varying vec3 vWorld; varying float vWave;
        float ripple(vec2 p, float t){
          return sin(p.x * 2.6 + t * 2.1) * sin(p.y * 2.2 - t * 1.7)
               + sin((p.x + p.y) * 1.35 - t * 1.2) * 0.7;
        }
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main(){
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(viewDir.y, 0.0), 2.2);
          float shoreBand = smoothstep(14.0, 0.0, abs(vWorld.z - 36.0));
          vec3 col = mix(uDeep, uShallow, shoreBand * 0.55 + vWave * 2.2);
          col = mix(col, uSkyRef, fres * 0.34);
          vec3 n = normalize(vec3(ripple(vWorld.xz * 0.7, uTime) * 0.14, 1.0,
                                  ripple(vWorld.zx * 0.6, -uTime) * 0.14));
          vec3 hv = normalize(viewDir + uSunDir);
          float spec = pow(max(dot(n, hv), 0.0), 190.0);
          float sparkle = pow(max(dot(n, hv), 0.0), 46.0) * 0.35;
          col += uSunCol * (spec * 1.9 + sparkle);
          // rain rings stippling the surface
          vec2 cell = floor(vWorld.xz * 2.4);
          float ringPhase = fract(uTime * 0.9 + hash(cell));
          float ringDist = length(fract(vWorld.xz * 2.4) - 0.5);
          float rainRing = smoothstep(0.06, 0.0, abs(ringDist - ringPhase * 0.45))
            * (1.0 - ringPhase) * uRain;
          col += vec3(0.75, 0.85, 0.9) * rainRing * 0.5;
          float foamLine = sin(uTime * 1.7 + vWorld.x * 0.55) * 0.5;
          float foam = smoothstep(1.7, 0.15, abs(vWorld.z - 35.2 + foamLine * 0.35));
          for (int i = 0; i < 5; i++) {
            float di = distance(vWorld.xz, uIslands[i].xy);
            foam += smoothstep(1.9, 0.2, abs(di - (uIslands[i].z + 1.2) + foamLine * 0.3));
          }
          float dockFoam = smoothstep(1.1, 0.1, abs(abs(vWorld.x) - 1.9))
                         * step(16.5, vWorld.z) * step(vWorld.z, 41.0);
          foam = clamp(foam + dockFoam * 0.7, 0.0, 1.0);
          col = mix(col, vec3(0.96, 0.98, 0.97), foam * (0.32 + 0.24 * sin(uTime * 2.3 + vWorld.x)));
          float alpha = mix(0.86, 0.97, fres);
          gl_FragColor = vec4(col, alpha);
        }`,
    }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  water.renderOrder = 2;
  scene.add(water);

  // lake bed (seen through the clear shallows)
  const bed = new THREE.Mesh(new THREE.CircleGeometry(215, 64),
    std(tex.sand, 0x8a7a58, 1));
  bed.rotation.x = -Math.PI / 2; bed.position.y = -1.55;
  scene.add(bed);

  // ---- south shore terrain ---------------------------------------------------
  const shoreGeo = new THREE.PlaneGeometry(240, 86, 96, 40);
  shoreGeo.rotateX(-Math.PI / 2);
  {
    const pos = shoreGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) + 74;
      pos.setY(i, groundHeight(x, z) - 0.02);
      pos.setZ(i, z);
    }
    shoreGeo.computeVertexNormals();
  }
  const shore = new THREE.Mesh(shoreGeo, std(tex.grass, 0xffffff, 1));
  shore.receiveShadow = true;
  scene.add(shore);

  // beach strip displaced onto the same groundHeight the feet use
  const beachGeo = new THREE.PlaneGeometry(240, 11, 96, 8);
  beachGeo.rotateX(-Math.PI / 2);
  {
    const pos = beachGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i) + 35.6;
      pos.setY(i, groundHeight(x, z) + 0.025);
      pos.setZ(i, z);
    }
    beachGeo.computeVertexNormals();
  }
  const beach = new THREE.Mesh(beachGeo, std(tex.sand, 0xffffff, 1));
  beach.receiveShadow = true;
  scene.add(beach);

  // ---- islands: polar terrain built from groundHeight itself -----------------
  function islandTerrain(isl) {
    const rings = 22, segs = 56, maxR = isl.r * 1.45;
    const positions = [], colors = [], uvs = [], index = [];
    const sand = new THREE.Color(0xd8bd8e), grass = new THREE.Color(0xffffff),
      wet = new THREE.Color(0x9a8461), tmp = new THREE.Color();
    for (let ring = 0; ring <= rings; ring++) {
      const rad = (ring / rings) * maxR;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        // gentle shoreline wobble, identical for mesh and height via radius scale
        const wob = 1 + Math.sin(a * 3 + isl.x) * 0.03 + Math.sin(a * 7 + isl.z) * 0.015;
        const x = isl.x + Math.cos(a) * rad * wob;
        const z = isl.z + Math.sin(a) * rad * wob;
        const h = groundHeight(x, z);
        positions.push(x, h, z);
        tmp.copy(h < 0.12 ? wet : h < 0.34 ? sand : grass);
        if (h >= 0.12 && h < 0.34) tmp.lerp(grass, (h - 0.12) / 0.22 * 0.55);
        colors.push(tmp.r, tmp.g, tmp.b);
        uvs.push(x * 0.14, z * 0.14);
      }
    }
    for (let ring = 0; ring < rings; ring++) {
      for (let s = 0; s < segs; s++) {
        const a = ring * (segs + 1) + s, b = a + segs + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const mat = std(tex.grass, 0xffffff, 1, { vertexColors: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  for (const isl of ALL_ISLANDS) islandTerrain(isl);

  // Clear dry footing pads on every small islet: a soil-and-grass disc that
  // hugs the terrain surface, so the walkable ground reads at a glance and
  // feet always land exactly on it (same groundHeight the walker uses).
  for (const isl of ALL_ISLANDS) {
    const rings = 12, segs = 48, maxR = isl.r * 0.96;
    const positions = [], colors = [], uvs = [], index = [];
    const soil = new THREE.Color(0x7d5c38), grassTop = new THREE.Color(0xb9d69a),
      sandEdge = new THREE.Color(0xd8bd8e), tmpC = new THREE.Color();
    for (let ring = 0; ring <= rings; ring++) {
      const rad = (ring / rings) * maxR;
      for (let s = 0; s <= segs; s++) {
        const a = (s / segs) * Math.PI * 2;
        const x = isl.x + Math.cos(a) * rad, z = isl.z + Math.sin(a) * rad;
        positions.push(x, Math.max(groundHeight(x, z), 0.16) + 0.045, z);
        const u = rad / maxR;
        tmpC.copy(u < 0.45 ? soil : u < 0.78 ? grassTop : sandEdge);
        if (u >= 0.45 && u < 0.78) tmpC.lerp(soil, 0.35);
        colors.push(tmpC.r, tmpC.g, tmpC.b);
        uvs.push(x * 0.22, z * 0.22);
      }
    }
    for (let ring = 0; ring < rings; ring++) {
      for (let s = 0; s < segs; s++) {
        const a = ring * (segs + 1) + s, b = a + segs + 1;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const pad = new THREE.Mesh(geo, std(tex.grass, 0xffffff, 1, { vertexColors: true, side: THREE.DoubleSide }));
    pad.receiveShadow = true;
    scene.add(pad);
  }

  // ---- Willow River terrain (map 2): banks/cliffs from groundHeight -------
  {
    const riverGeo = new THREE.PlaneGeometry(86, 140, 72, 116);
    riverGeo.rotateX(-Math.PI / 2);
    const pos = riverGeo.attributes.position;
    const uv = riverGeo.attributes.uv;
    const colors = [];
    const sand = new THREE.Color(0xd8bd8e), grass = new THREE.Color(0xffffff),
      rockC = new THREE.Color(0x8b9096), wet = new THREE.Color(0x9a8461), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + 88, z = pos.getZ(i) - 112;
      const h = groundHeight(x, z);
      pos.setXYZ(i, x, h - 0.02, z);
      uv.setXY(i, x * 0.16, z * 0.16);
      tmp.copy(h < 0.1 ? wet : h < 0.42 ? sand : h < 1.7 ? grass : rockC);
      if (h >= 0.42 && h < 1.7) tmp.lerp(sand, 0.22);
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    riverGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    riverGeo.computeVertexNormals();
    const riverLand = new THREE.Mesh(riverGeo,
      std(tex.grass, 0xffffff, 1, { vertexColors: true, side: THREE.DoubleSide }));
    riverLand.receiveShadow = true;
    scene.add(riverLand);
    // waterfall sheet + foam pool at the head of the river
    const fallsMat = new THREE.MeshStandardMaterial({
      color: 0xbfe6f2, transparent: true, opacity: 0.62, roughness: 0.18,
      emissive: 0x3d6b7a, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    const falls = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 13, 1, 8), fallsMat);
    falls.position.set(FALLS.x, 5.4, FALLS.z - 2.5);
    falls.rotation.x = 0.16;
    scene.add(falls);
    const falls2 = falls.clone();
    falls2.scale.set(0.55, 0.82, 1);
    falls2.position.set(FALLS.x - 6.4, 4.4, FALLS.z - 1.6);
    scene.add(falls2);
    const foam = new THREE.Mesh(new THREE.CircleGeometry(7.6, 28),
      new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.5, depthWrite: false }));
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(FALLS.x, 0.09, FALLS.z + 3.4);
    foam.renderOrder = 3;
    scene.add(foam);
    animated.push((t) => {
      fallsMat.opacity = 0.54 + Math.sin(t * 3.1) * 0.1;
      falls.position.y = 5.4 + Math.sin(t * 1.7) * 0.12;
      foam.scale.setScalar(1 + Math.sin(t * 2.3) * 0.07);
    });
  }

  // west rocky point (reed bay anchor)
  const westPoint = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9, 2.2, 24), std(tex.rock, 0xffffff, 1));
  westPoint.position.set(-50, -0.4, 2);
  westPoint.castShadow = westPoint.receiveShadow = true;
  scene.add(westPoint);
  colliders.push({ x: -50, z: 2, r: 6.4 });

  // rain: a falling sheet of streaks that follows the camera
  const RAIN_N = 1100;
  const rainPos = new Float32Array(RAIN_N * 3);
  for (let i = 0; i < RAIN_N; i++) {
    rainPos[i * 3] = (rnd() - 0.5) * 90;
    rainPos[i * 3 + 1] = rnd() * 34;
    rainPos[i * 3 + 2] = (rnd() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: 0xcfe4f2, size: 0.34, transparent: true, opacity: 0.55, depthWrite: false }));
  rain.visible = false; rain.frustumCulled = false;
  scene.add(rain);

  // ---- time of day + weather --------------------------------------------------
  // Keyframed palettes around the clock; weather greys/dims on top of them.
  const KEYS = [ // hour, horizon, mid, zenith, sunCol, fog, hemiI, sunI, star, daylight
    [0, 0x1a2738, 0x101c2c, 0x060d1a, 0x8fb4d8, 0x101c2a, 0.16, 0.22, 1, 0],
    [5, 0x2a3550, 0x1a2740, 0x0a1626, 0x9db8d8, 0x182636, 0.2, 0.3, 0.8, 0.05],
    [6.5, 0xf2a56b, 0xc9a0a8, 0x4a6f9e, 0xffc38a, 0xd9a37e, 0.42, 0.95, 0.12, 0.55],
    [8.5, 0xcfe4ee, 0x9fc6de, 0x4a86c2, 0xfff0d0, 0xc4d8de, 0.62, 1.5, 0, 1],
    [13, 0xd8ecf4, 0xa8cfe4, 0x3d7fc0, 0xfff6e0, 0xc8dde2, 0.7, 1.7, 0, 1],
    [16.5, 0xf4cf9a, 0xc4b098, 0x55749e, 0xffe0ae, 0xdcc09a, 0.58, 1.35, 0, 0.9],
    [18.4, 0xfa9e61, 0xb88c9e, 0x29476f, 0xffb877, 0xd9a37e, 0.5, 1.35, 0.25, 0.42],
    [19.8, 0x8a5a72, 0x4a4468, 0x16263f, 0xe08a6a, 0x4a4258, 0.3, 0.5, 0.65, 0.14],
    [21.5, 0x24344c, 0x16263e, 0x081222, 0x8fb4d8, 0x14202f, 0.18, 0.26, 1, 0.02],
    [24, 0x1a2738, 0x101c2c, 0x060d1a, 0x8fb4d8, 0x101c2a, 0.16, 0.22, 1, 0],
  ];
  const cA = new THREE.Color(), cB = new THREE.Color();
  function lerpKey(hour, idx, target) {
    let i = 0;
    while (i < KEYS.length - 2 && hour > KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = THREE.MathUtils.clamp((hour - a[0]) / (b[0] - a[0]), 0, 1);
    if (target) { target.copy(cA.setHex(a[idx])).lerp(cB.setHex(b[idx]), t); return target; }
    return a[idx] + (b[idx] - a[idx]) * t;
  }
  function setEnvironment(clockMin, weather) {
    const hour = ((clockMin / 60) % 24 + 24) % 24;
    const daylight = lerpKey(hour, 9);
    env.daylight = daylight;
    // sun arcs east -> south -> west; at night the moon takes its place
    const sunAngle = ((hour - 6) / 12) * Math.PI; // 0 sunrise, pi sunset
    const elev = Math.sin(sunAngle);
    if (elev > -0.06) {
      env.sunDir.set(Math.cos(sunAngle) * 0.85, Math.max(0.06, elev * 0.95), -0.52).normalize();
    } else {
      const moonAngle = ((hour < 12 ? hour + 24 : hour) - 18) / 12 * Math.PI;
      env.sunDir.set(Math.cos(moonAngle) * 0.7, Math.max(0.18, Math.sin(moonAngle) * 0.8), -0.55).normalize();
    }
    moon.material.opacity = THREE.MathUtils.clamp(1 - daylight * 2.4, 0, 0.95);
    moon.position.copy(env.sunDir).multiplyScalar(300);
    moon.lookAt(0, 0, 0);
    lerpKey(hour, 1, skyUniforms.uHorizon.value);
    lerpKey(hour, 2, skyUniforms.uMid.value);
    lerpKey(hour, 3, skyUniforms.uZenith.value);
    lerpKey(hour, 4, skyUniforms.uSunCol.value);
    skyUniforms.uStar.value = lerpKey(hour, 8);
    lerpKey(hour, 5, scene.fog.color);
    hemi.intensity = lerpKey(hour, 6);
    sun.intensity = lerpKey(hour, 7);
    sun.color.copy(skyUniforms.uSunCol.value);
    hemi.color.copy(skyUniforms.uHorizon.value).lerp(cA.setHex(0xffffff), 0.35);
    bounce.intensity = 0.05 + daylight * 0.16;
    // water follows the sky
    waterUniforms.uSkyRef.value.copy(skyUniforms.uHorizon.value);
    waterUniforms.uSunCol.value.copy(skyUniforms.uSunCol.value)
      .multiplyScalar(0.22 + daylight * 0.78); // moon glitter stays gentle
    waterUniforms.uDeep.value.setHex(0x06283e).lerp(cA.setHex(0x04121f), 1 - daylight);
    waterUniforms.uShallow.value.setHex(0x2a7d8c).lerp(cA.setHex(0x123240), 1 - daylight);
    env.lantern = 0.25 + (1 - daylight) * 1.5;
    env.firefly = THREE.MathUtils.clamp(1.1 - daylight * 1.7, 0, 1);
    scene.fog.near = 95; scene.fog.far = 340;
    skyUniforms.uGrey.value = 0;
    env.rain = 0; env.wind = 0; env.cloudDark = 0; env.cloudSpeed = 0.55;
    waterUniforms.uWaveAmp.value = 1; waterUniforms.uRain.value = 0;
    rain.visible = false;
    if (weather === 'cloudy') {
      skyUniforms.uGrey.value = 0.45;
      sun.intensity *= 0.62; hemi.intensity *= 0.92;
      scene.fog.near = 70; scene.fog.far = 270;
      env.cloudDark = 0.45; env.cloudSpeed = 0.8;
    } else if (weather === 'rain') {
      skyUniforms.uGrey.value = 0.72;
      sun.intensity *= 0.34; hemi.intensity *= 0.8;
      scene.fog.near = 42; scene.fog.far = 190;
      env.cloudDark = 0.78; env.cloudSpeed = 1.5; env.rain = 1;
      waterUniforms.uRain.value = 1; waterUniforms.uWaveAmp.value = 1.5;
      rain.visible = true;
    } else if (weather === 'windy') {
      env.wind = 1; env.cloudSpeed = 2.6;
      waterUniforms.uWaveAmp.value = 1.9;
      scene.fog.near = 85; scene.fog.far = 310;
    }
    return { hour, daylight };
  }
  function updateRain(dt, center) {
    if (!rain.visible || !center) return;
    rain.position.set(center.x, 0, center.z);
    const pos = rainGeo.attributes.position;
    for (let i = 0; i < RAIN_N; i++) {
      let y = pos.getY(i) - dt * 26;
      if (y < 0) y = 32 + rnd() * 3;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + dt * 3.2);
      if (pos.getX(i) > 46) pos.setX(i, -46);
    }
    pos.needsUpdate = true;
  }

  return { colliders, animated, sun, hemi, waterUniforms, tex, std, rnd, rr,
    glowSprite, cloudSprite, env, setEnvironment, updateRain };
}

// ---- set dressing: dock, cabin, forest, rocks, reeds, mountains, life --------
export function populateWorld(scene, ctx) {
  const { colliders, animated, tex, std, rr } = ctx;
  const wood = std(tex.wood, 0xffffff, 0.85);
  const woodDark = std(tex.woodDark, 0xffffff, 0.9);
  const rockMat = std(tex.rock, 0xffffff, 1, { flatShading: true, bumpScale: 1.4 });
  const rockMatVC = std(tex.rock, 0xffffff, 1, { flatShading: true, bumpScale: 1.4, vertexColors: true });
  const barkMat = std(tex.bark, 0xffffff, 1);
  const pineMat = std(tex.pine, 0xffffff, 1);
  const leafMat = std(tex.leaf, 0xffffff, 1);
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // dock: tight planks over a solid dark under-deck, so nothing (sand, beach,
  // water glare) ever shows through the seams; fascia boards close the sides
  const dock = new THREE.Group();
  const dockLen = DOCK.zNear + 1.2 - DOCK.zFar;
  const underDeck = new THREE.Mesh(new THREE.BoxGeometry(3.56, 0.1, dockLen),
    std(null, 0x2e2118, 1));
  underDeck.position.set(0, DOCK.deckY - 0.17, DOCK.zFar + dockLen / 2);
  dock.add(underDeck);
  for (const sx of [-1.79, 1.79]) {
    const fascia = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.42, dockLen), woodDark));
    fascia.position.set(sx, DOCK.deckY - 0.2, DOCK.zFar + dockLen / 2);
    dock.add(fascia);
  }
  const endFascia = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.66, 0.42, 0.09), woodDark));
  endFascia.position.set(0, DOCK.deckY - 0.2, DOCK.zFar - 0.02);
  dock.add(endFascia);
  const plankGeo = new THREE.BoxGeometry(3.54, 0.15, 0.93);
  for (let z = DOCK.zFar + 0.46; z <= DOCK.zNear + 0.9; z += 0.945) {
    const p = shadowed(new THREE.Mesh(plankGeo, rnd() > 0.28 ? wood : woodDark));
    p.position.set((rnd() - 0.5) * 0.02, DOCK.deckY - 0.075, z);
    dock.add(p);
  }
  for (const sx of [-1.45, 1.45]) {
    const beam = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, DOCK.zNear - DOCK.zFar + 2), woodDark));
    beam.position.set(sx, DOCK.deckY - 0.3, (DOCK.zFar + DOCK.zNear) / 2);
    dock.add(beam);
    for (let z = DOCK.zFar + 0.6; z <= DOCK.zNear; z += 3.6) {
      const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 2.5, 9), woodDark));
      post.position.set(sx, DOCK.deckY - 1.05, z);
      dock.add(post);
    }
  }
  const lanternLights = [];
  function lantern(x, y, z, parent = scene) {
    const g = new THREE.Group();
    const pole = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.1, 8), woodDark));
    pole.position.y = 1.05; g.add(pole);
    const cage = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x2c2c30, roughness: 0.5, metalness: 0.6 }));
    cage.position.y = 2.28; g.add(cage);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
    bulb.position.y = 2.28; g.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: ctx.glowSprite(), transparent: true, depthWrite: false, opacity: 0.85 }));
    glow.scale.setScalar(2.6); glow.position.y = 2.28; g.add(glow);
    const light = new THREE.PointLight(0xffbe78, 1.7, 15, 1.8);
    light.position.y = 2.3; g.add(light);
    lanternLights.push({ light, glow, phase: rnd() * 9 });
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }
  lantern(-1.35, DOCK.deckY, DOCK.zFar + 0.5);
  lantern(1.35, DOCK.deckY, 29);
  lantern(-2.6, groundHeight(-2.6, 41), 41);
  lantern(ISLAND.x - 4, groundHeight(ISLAND.x - 4, ISLAND.z + 5), ISLAND.z + 5);
  for (const isl of ISLETS) {
    lantern(isl.x + isl.r * 0.35, groundHeight(isl.x + isl.r * 0.35, isl.z + isl.r * 0.3),
      isl.z + isl.r * 0.3);
  }

  function crate(x, y, z, s = 0.72) {
    const c = shadowed(new THREE.Mesh(new THREE.BoxGeometry(s, s, s), wood));
    c.position.set(x, y + s / 2, z); c.rotation.y = rnd() * 0.7;
    scene.add(c);
    const rim = shadowed(new THREE.Mesh(new THREE.BoxGeometry(s * 1.04, s * 0.16, s * 1.04), woodDark));
    rim.position.set(x, y + s * 0.92, z); rim.rotation.y = c.rotation.y;
    scene.add(rim);
    colliders.push({ x, z, r: s * 0.72 });
  }
  crate(1.15, DOCK.deckY, 37.5); crate(1.2, DOCK.deckY + 0.72, 37.4, 0.56);
  crate(-3.4, groundHeight(-3.4, 42), 42.4);
  const barrel = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.32, 0.86, 14), woodDark));
  barrel.position.set(-1.2, DOCK.deckY + 0.43, 34.5); scene.add(barrel);
  colliders.push({ x: -1.2, z: 34.5, r: 0.5 });

  function signPost(x, y, z, ry) {
    const g = new THREE.Group();
    const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.9, 8), woodDark));
    post.position.y = 0.95; g.add(post);
    const board = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 0.07), wood));
    board.position.y = 1.62; board.rotation.z = 0.04; g.add(board);
    const board2 = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.34, 0.07), woodDark));
    board2.position.y = 1.18; board2.rotation.y = 0.5; g.add(board2);
    g.position.set(x, y, z); g.rotation.y = ry;
    scene.add(g);
    colliders.push({ x, z, r: 0.34 });
  }
  signPost(2.7, groundHeight(2.7, 40.5), 40.5, -0.4);
  signPost(ISLAND.x - 7.5, groundHeight(ISLAND.x - 7.5, ISLAND.z + 6.5), ISLAND.z + 6.5, 2.4);
  for (const isl of ISLETS) {
    signPost(isl.x - isl.r * 0.45, groundHeight(isl.x - isl.r * 0.45, isl.z + isl.r * 0.4),
      isl.z + isl.r * 0.4, rr(0, 6.3));
  }
  signPost(-8, groundHeight(-8, 47), 47, 0.7);

  // Lakeside cabin, rebuilt with ordinary house proportions: a rectangular
  // body on a low stone plinth, vertical board walls with corner trim, a
  // modest pitched shingle roof with eaves, human-scale door and windows,
  // and a small front porch. Front faces the lake (-z local).
  const cabin = new THREE.Group();
  const wallMat = std(tex.wall, 0xf3e2c8, 0.92);
  const trimMat = std(tex.woodDark, 0xffffff, 0.9);
  const roofMat2 = std(tex.roof, 0xffffff, 1);
  tex.roof.repeat.set(5, 2.4);
  const W = 7.2, D = 5.4, WALL_H = 2.75, PLINTH = 0.42;
  const plinth = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W + 0.35, PLINTH, D + 0.35), rockMat));
  plinth.position.y = PLINTH / 2 - 0.06; cabin.add(plinth);
  const body = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W, WALL_H, D), wallMat));
  body.position.y = PLINTH + WALL_H / 2; cabin.add(body);
  // vertical board battens + corner boards give the walls real structure
  for (let x = -W / 2 + 0.45; x < W / 2; x += 0.9) {
    for (const sz of [-1, 1]) {
      const batten = new THREE.Mesh(new THREE.BoxGeometry(0.11, WALL_H, 0.05), trimMat);
      batten.position.set(x, PLINTH + WALL_H / 2, sz * (D / 2 + 0.02));
      cabin.add(batten);
    }
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const corner = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.2, WALL_H + 0.06, 0.2), trimMat));
    corner.position.set(sx * W / 2, PLINTH + WALL_H / 2, sz * D / 2);
    cabin.add(corner);
  }
  const wallTop = PLINTH + WALL_H;
  // gable triangles in the wall plane, then two roof slabs meeting at a ridge
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-D / 2, 0); gableShape.lineTo(D / 2, 0); gableShape.lineTo(0, 1.55); gableShape.closePath();
  for (const sx of [-1, 1]) {
    const gable = shadowed(new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.16, bevelEnabled: false }), wallMat));
    gable.rotation.y = Math.PI / 2;
    gable.position.set(sx * (W / 2 - 0.08), wallTop, 0);
    cabin.add(gable);
  }
  const roofRise = 1.62, roofHalf = D / 2 + 0.55;
  const roofLen = Math.hypot(roofHalf, roofRise);
  const roofAngle = Math.atan2(roofRise, roofHalf);
  for (const s of [-1, 1]) {
    const slab = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W + 0.85, 0.13, roofLen), roofMat2));
    slab.position.set(0, wallTop + roofRise / 2 + 0.05, s * roofHalf / 2);
    slab.rotation.x = s * roofAngle;
    cabin.add(slab);
    // fascia along the eave
    const fascia = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W + 0.88, 0.2, 0.07), trimMat));
    fascia.position.set(0, wallTop + 0.02, s * (roofHalf + 0.02));
    cabin.add(fascia);
  }
  const ridge = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W + 0.9, 0.14, 0.34), trimMat));
  ridge.position.y = wallTop + roofRise + 0.1; cabin.add(ridge);
  // door (human scale) with frame, panels, knob and a stone step
  const doorX = 1.7;
  const doorFrame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.16, 2.24, 0.14), trimMat));
  doorFrame.position.set(doorX, PLINTH + 1.12, -D / 2 - 0.03); cabin.add(doorFrame);
  const door = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.96, 2.06, 0.09), woodDark));
  door.position.set(doorX, PLINTH + 1.05, -D / 2 - 0.08); cabin.add(door);
  for (const py of [0.62, 1.48]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 0.04), wood);
    panel.position.set(doorX, PLINTH + py, -D / 2 - 0.13); cabin.add(panel);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), std(null, 0xc9a24d, 0.35));
  knob.position.set(doorX - 0.36, PLINTH + 1.02, -D / 2 - 0.16); cabin.add(knob);
  // windows with warm glass, frames, mullions and sills
  function cabinWindow(x, y, z, ry = 0) {
    const g = new THREE.Group();
    const frame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.16, 0.13), trimMat));
    g.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.98, 0.05),
      new THREE.MeshStandardMaterial({ color: 0xffc978, emissive: 0xcc7a2e, emissiveIntensity: 0.65, roughness: 0.25 }));
    glass.position.z = -0.05; g.add(glass);
    for (const [w, h] of [[0.06, 0.98], [0.88, 0.06]]) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), trimMat);
      mull.position.z = -0.085; g.add(mull);
    }
    const sill = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.1, 0.24), trimMat));
    sill.position.set(0, -0.64, -0.06); g.add(sill);
    g.position.set(x, y, z); g.rotation.y = ry;
    cabin.add(g);
  }
  cabinWindow(-2.15, PLINTH + 1.62, -D / 2 - 0.03);
  cabinWindow(3.05, PLINTH + 1.62, -D / 2 - 0.03);
  cabinWindow(-W / 2 - 0.03, PLINTH + 1.62, 0.5, -Math.PI / 2);
  cabinWindow(W / 2 + 0.03, PLINTH + 1.62, -0.6, Math.PI / 2);
  // chimney with cap, sitting on the ridge slope
  const chimney = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.7, 0.62), rockMat));
  chimney.position.set(-2.4, wallTop + roofRise - 0.25, 0.55); cabin.add(chimney);
  const chimneyCap = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.15, 0.84), trimMat));
  chimneyCap.position.set(-2.4, wallTop + roofRise + 0.66, 0.55); cabin.add(chimneyCap);
  // front porch: deck, four posts, its own shallow sloped roof, two steps
  const porchZ = -D / 2 - 0.95;
  const deck = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W - 0.4, 0.14, 1.9), wood));
  deck.position.set(0, PLINTH - 0.02, porchZ); cabin.add(deck);
  for (const px of [-3.1, -1.05, 1.05, 3.1]) {
    const post = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.25, 0.15), trimMat));
    post.position.set(px, PLINTH + 1.12, porchZ - 0.78); cabin.add(post);
  }
  const porchRoof = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, 0.11, 2.25), roofMat2));
  porchRoof.position.set(0, PLINTH + 2.42, porchZ - 0.12);
  porchRoof.rotation.x = -0.17; cabin.add(porchRoof);
  const porchBeam = shadowed(new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.18, 0.14), trimMat));
  porchBeam.position.set(0, PLINTH + 2.22, porchZ - 0.78); cabin.add(porchBeam);
  for (let i = 0; i < 2; i++) {
    const step = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.15, 0.4), wood));
    step.position.set(doorX, PLINTH - 0.16 - i * 0.2, porchZ - 1.08 - i * 0.34);
    cabin.add(step);
  }
  // wood pile + barrel beside the wall
  for (let i = 0; i < 7; i++) {
    const log = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1.15, 9), barkMat));
    log.rotation.x = Math.PI / 2;
    log.position.set(-W / 2 - 0.55, 0.16 + Math.floor(i / 4) * 0.26, -1.2 + (i % 4) * 0.3);
    cabin.add(log);
  }
  cabin.position.set(-15, groundHeight(-15, 54) - 0.1, 54);
  cabin.rotation.y = 0.18;
  scene.add(cabin);
  colliders.push({ x: -15, z: 54, r: 4.9 });
  lantern(-10.6, groundHeight(-10.6, 50.5), 50.5);

  // Keeper's shop stall beside the cabin: counter, awning, rods, bait jars.
  {
    const shop = new THREE.Group();
    const counter = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.95, 0.95), wood));
    counter.position.y = 0.48; shop.add(counter);
    const top = shadowed(new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.1, 1.12), woodDark));
    top.position.y = 1.0; shop.add(top);
    for (const px of [-1.32, 1.32]) {
      const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.5, 8), woodDark));
      post.position.set(px, 1.25, -0.42); shop.add(post);
    }
    const awning = shadowed(new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.08, 1.65),
      std(null, 0xb5542f, 0.92)));
    awning.position.set(0, 2.52, -0.08); awning.rotation.x = -0.24; shop.add(awning);
    for (let i = 0; i < 5; i++) { // awning stripes
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 1.66),
        std(null, 0xf2e3c2, 0.92));
      stripe.position.set(-1.3 + i * 0.65, 2.53, -0.08); stripe.rotation.x = -0.24; shop.add(stripe);
    }
    const sign = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.42, 0.07), woodDark));
    sign.position.set(0, 2.08, -0.62); shop.add(sign);
    for (let i = 0; i < 4; i++) { // bait jars with coloured lids
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 12),
        new THREE.MeshStandardMaterial({ color: 0xcfe8ee, transparent: true, opacity: 0.55, roughness: 0.15 }));
      jar.position.set(-1.0 + i * 0.42, 1.2, -0.18); shop.add(jar);
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12),
        std(null, [0xc9553e, 0x4d7d3c, 0xc9a24d, 0x3f6f9e][i], 0.6));
      lid.position.set(-1.0 + i * 0.42, 1.38, -0.18); shop.add(lid);
    }
    for (let i = 0; i < 3; i++) { // display rods leaning on the stall
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 2.5, 7),
        std(null, [0x2e4a56, 0x6e4423, 0x7a2e35][i], 0.45));
      rod.position.set(1.52 + i * 0.14, 1.18, 0.25 - i * 0.1);
      rod.rotation.z = 0.34; rod.rotation.x = -0.08; shop.add(rod);
    }
    shop.position.set(SHOP_POS.x, groundHeight(SHOP_POS.x, SHOP_POS.z), SHOP_POS.z);
    shop.rotation.y = 0.35;
    scene.add(shop);
    colliders.push({ x: SHOP_POS.x, z: SHOP_POS.z, r: 1.55 });
    colliders.push({ x: NPC_POS.x, z: NPC_POS.z, r: 0.55 });
    lantern(SHOP_POS.x + 2.1, groundHeight(SHOP_POS.x + 2.1, SHOP_POS.z - 1), SHOP_POS.z - 1);
  }

  // trees
  function pine(x, z, s = 1, baseY = null) {
    const y = baseY ?? groundHeight(x, z);
    const g = new THREE.Group();
    const trunk = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s, 0.3 * s, 2.6 * s, 8), barkMat));
    trunk.position.y = 1.3 * s; g.add(trunk);
    const tiers = [[2.3, 3.4, 2.7], [1.8, 3.0, 4.1], [1.25, 2.5, 5.4], [0.68, 1.7, 6.6]];
    for (const [r, h, cy] of tiers) {
      const cone = shadowed(new THREE.Mesh(new THREE.ConeGeometry(r * s, h * s, 10), pineMat));
      cone.position.y = cy * s;
      cone.rotation.y = rnd() * 3;
      g.add(cone);
    }
    g.position.set(x, y - 0.15, z);
    g.rotation.y = rnd() * 6.3;
    g.rotation.z = (rnd() - 0.5) * 0.045;
    scene.add(g);
    colliders.push({ x, z, r: 0.55 * s });
    return g;
  }
  function broadleaf(x, z, s = 1, baseY = null) {
    const y = baseY ?? groundHeight(x, z);
    const g = new THREE.Group();
    const trunk = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.38 * s, 3.1 * s, 8), barkMat));
    trunk.position.y = 1.55 * s; trunk.rotation.z = (rnd() - 0.5) * 0.14; g.add(trunk);
    for (let i = 0; i < 5; i++) {
      const blob = shadowed(new THREE.Mesh(
        new THREE.IcosahedronGeometry(rr(1.25, 1.95) * s, 1), i % 2 ? leafMat : pineMat));
      blob.position.set(rr(-1.3, 1.3) * s, rr(3.6, 5.4) * s, rr(-1.3, 1.3) * s);
      blob.scale.y = 0.82;
      g.add(blob);
    }
    g.position.set(x, y - 0.15, z);
    scene.add(g);
    colliders.push({ x, z, r: 0.6 * s });
    return g;
  }
  // south forest (keep the spawn/dock/path clearing open)
  for (let i = 0; i < 125; i++) {
    const x = rr(-96, 96), z = rr(42, 108);
    if (Math.abs(x) < 7 && z < 62) continue;
    if (Math.hypot(x + 15, z - 54) < 9) continue;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 6) continue;
    const s = rr(0.85, 1.7) * (z > 74 ? 1.35 : 1);
    if (rnd() > 0.42) pine(x, z, s); else broadleaf(x, z, s * 0.92);
  }
  // shoreline trees framing the lake
  for (const [x, z] of [[-26, 40], [24, 41], [-44, 38], [48, 39], [-64, 34], [66, 33], [13, 44], [-12, 43]]) {
    if (rnd() > 0.5) pine(x, z, rr(1, 1.45)); else broadleaf(x, z, rr(0.95, 1.3));
  }
  // island trees, rooted at the shared groundHeight surface
  pine(ISLAND.x + 3.5, ISLAND.z - 3, 1.35);
  pine(ISLAND.x - 2.5, ISLAND.z - 6, 1.1);
  broadleaf(ISLAND.x + 6.5, ISLAND.z + 2.5, 1.05);
  broadleaf(ISLAND.x - 6, ISLAND.z - 1, 0.9);
  pine(ISLAND.x + 0.5, ISLAND.z + 7.5, 0.85);
  // small islets: each with its own character
  pine(ISLETS[0].x - 1.5, ISLETS[0].z - 1, 1.05);
  broadleaf(ISLETS[0].x + 2.2, ISLETS[0].z + 1.4, 0.8);
  broadleaf(ISLETS[1].x, ISLETS[1].z - 1.6, 0.95);
  pine(ISLETS[1].x + 2.4, ISLETS[1].z + 1.2, 0.8);
  pine(ISLETS[2].x - 2, ISLETS[2].z - 2, 1.2);
  pine(ISLETS[2].x + 2.6, ISLETS[2].z - 0.5, 0.9);
  broadleaf(ISLETS[2].x + 0.4, ISLETS[2].z + 2.6, 0.85);
  broadleaf(ISLETS[3].x - 1.8, ISLETS[3].z - 1.2, 1.0);
  pine(ISLETS[3].x + 2.2, ISLETS[3].z + 1.6, 0.95);
  // Willow River banks: willows/pines on the dry footing, cliffs behind
  for (const [x, z, s, broad] of [
    [70, -76, 1.1, 1], [102, -72, 1.2, 0], [104, -96, 1.3, 0], [71, -100, 1.05, 1],
    [72, -122, 1.2, 0], [107, -128, 1.15, 1], [76, -148, 1.25, 0], [102, -152, 1.1, 1],
    [76, -162, 1.0, 1], [100, -164, 1.2, 0], [66, -60, 1.0, 1], [98, -60, 1.1, 0],
  ]) {
    if (broad) broadleaf(x, z, s); else pine(x, z, s);
  }
  signPost(RIVER_GATE.x - 10.5, groundHeight(RIVER_GATE.x - 10.5, RIVER_GATE.z + 3),
    RIVER_GATE.z + 3, -0.7);
  signPost(76, groundHeight(76, -150), -150, 0.9);
  lantern(72, groundHeight(72, -104), -104);
  lantern(109, groundHeight(109, -140), -140);
  lantern(78, groundHeight(78, -158), -158);

  // rocks
  function rock(x, z, s, baseY = null) {
    // displaced, faceted stone: coherent noise lumps (same displacement for
    // shared vertices), flattened base, mossy vertex tint near the waterline
    const geo = new THREE.IcosahedronGeometry(s, 2);
    const pos = geo.attributes.position;
    const colors = [];
    const seedR = rnd() * 40;
    const grey = new THREE.Color(0xffffff), moss = new THREE.Color(0x9db38a), tmpC = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = Math.sin(vx * 2.1 + seedR) * Math.cos(vz * 1.8 + seedR * 2)
        + Math.sin(vy * 3.1 + vx * 1.4) * 0.55;
      const f = 0.86 + n * 0.17;
      const ny = vy * f * 0.74;
      pos.setXYZ(i, vx * f, Math.max(ny, -s * 0.52), vz * f);
      tmpC.copy(grey).lerp(moss, THREE.MathUtils.clamp(0.55 - ny / (s * 1.4), 0, 0.65));
      colors.push(tmpC.r, tmpC.g, tmpC.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = shadowed(new THREE.Mesh(geo, rockMatVC));
    m.position.set(x, (baseY ?? groundHeight(x, z)) + s * 0.22, z);
    m.rotation.set(rnd() * 0.4, rnd() * 6.3, rnd() * 0.3);
    scene.add(m);
    if (s > 0.55) colliders.push({ x, z, r: s * 0.92 });
    return m;
  }
  for (let i = 0; i < 64; i++) {
    const side = rnd();
    if (side < 0.4) {
      let rx = rr(-90, 90); const rz = rr(34.5, 44);
      if (Math.abs(rx) < 8 && rz > 32) rx += rx < 0 ? -13 : 13; // keep dock path clear
      rock(rx, rz, rr(0.35, 1.5));
    }
    else if (side < 0.68) {
      const isl = ALL_ISLANDS[(rnd() * ALL_ISLANDS.length) | 0];
      const a = rnd() * 6.3, r = isl.r * rr(0.55, 1.05);
      rock(isl.x + Math.cos(a) * r, isl.z + Math.sin(a) * r, rr(0.4, 1.25));
    } else rock(rr(-95, 95), rr(-105, 28), rr(0.5, 1.7), -0.55);
  }
  rock(REEDS.x - 5, REEDS.z - 4, 1.9, -0.5); rock(REEDS.x + 6, REEDS.z + 3, 1.4, -0.55);
  rock(-50, 2, 2.6, 0.4); rock(-46, 6, 1.7, 0.1);

  // reeds + lily pads
  const reedMat = std(null, 0x4d7d3c, 1);
  const cattailMat = std(null, 0x6e4a26, 1);
  function reedCluster(cx, cz, n, spread) {
    const stem = new THREE.CylinderGeometry(0.022, 0.035, 1, 5);
    const inst = new THREE.InstancedMesh(stem, reedMat, n);
    const heads = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.055, 0.34, 6), cattailMat, n);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < n; i++) {
      const x = cx + rr(-spread, spread), z = cz + rr(-spread, spread), h = rr(1.3, 2.3);
      e.set(rr(-0.09, 0.09), 0, rr(-0.09, 0.09)); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, h / 2 - 0.25, z), q, new THREE.Vector3(1, h, 1));
      inst.setMatrixAt(i, m4);
      m4.compose(new THREE.Vector3(x, h - 0.32, z), q, new THREE.Vector3(1, 1, 1));
      heads.setMatrixAt(i, m4);
    }
    scene.add(inst); scene.add(heads);
  }
  reedCluster(REEDS.x, REEDS.z, 130, 6.5);
  reedCluster(-18, 33.5, 80, 7); reedCluster(20, 33.8, 80, 7);
  reedCluster(ISLAND.x - 12, ISLAND.z + 7, 60, 3.4);
  reedCluster(-46, -4, 70, 4);
  for (const isl of ISLETS) reedCluster(isl.x - isl.r - 1.5, isl.z + isl.r * 0.5, 42, 2.6);
  const lilyMat = std(null, 0x3f7d46, 0.75);
  const flowerMat = std(null, 0xf2a7c3, 0.6);
  for (let i = 0; i < 46; i++) {
    const near = rnd() > 0.5 ? REEDS : { x: ISLAND.x - 13, z: ISLAND.z + 8 };
    const pad = new THREE.Mesh(new THREE.CircleGeometry(rr(0.32, 0.62), 12, 0.5, 5.5), lilyMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(near.x + rr(-7, 7), 0.045, near.z + rr(-6, 6));
    scene.add(pad);
    if (rnd() > 0.72) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.24, 7), flowerMat);
      fl.position.set(pad.position.x, 0.16, pad.position.z);
      scene.add(fl);
    }
  }

  // grass tufts + flowers on land
  const tuft = new THREE.ConeGeometry(0.3, 0.75, 6);
  const tufts = new THREE.InstancedMesh(tuft, std(tex.leaf, 0xbfe8a8, 1), 720);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let placed = 0, guard = 0;
    while (placed < 720 && guard++ < 12000) {
      let x, z;
      if (placed < 260) {
        const isl = ALL_ISLANDS[(rnd() * ALL_ISLANDS.length) | 0];
        const a = rnd() * 6.3, r = rnd() * isl.r * 0.92;
        x = isl.x + Math.cos(a) * r; z = isl.z + Math.sin(a) * r;
      } else { x = rr(-92, 92); z = rr(37, 104); }
      const y = groundHeight(x, z);
      if (y < 0.12) continue;
      e.set(rr(-0.16, 0.16), rnd() * 6.3, rr(-0.16, 0.16)); q.setFromEuler(e);
      const s = rr(0.7, 1.7);
      m4.compose(new THREE.Vector3(x, y + 0.3 * s, z), q, new THREE.Vector3(s, s, s));
      tufts.setMatrixAt(placed++, m4);
    }
    tufts.count = placed;
  }
  scene.add(tufts);

  // mountains: two layered rings, displaced ridges with vertex-coloured
  // forest -> rock -> snow, hazy with distance. Never raw pyramids.
  function mountain(dist, h, r, angle, tint) {
    const geo = new THREE.ConeGeometry(r, h, 28, 7);
    const pos = geo.attributes.position;
    const colors = [];
    const forest = new THREE.Color(0x2e4d33), rock = new THREE.Color(0x6d7480),
      snow = new THREE.Color(0xf2f5f8), tmp = new THREE.Color();
    const ridgeSeed = rnd() * 20;
    for (let k = 0; k < pos.count; k++) {
      let x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      const a = Math.atan2(z, x);
      const hf = (y + h / 2) / h; // 0 base .. 1 peak
      const ridge = 1 + Math.sin(a * 3 + ridgeSeed) * 0.2 * (1 - hf * 0.5)
        + Math.sin(a * 7 + ridgeSeed * 2) * 0.11
        + Math.sin(a * 13 + hf * 9) * 0.05;
      x *= ridge; z *= ridge * 0.86;
      if (hf > 0.06 && hf < 0.97) y += Math.sin(a * 5 + ridgeSeed) * h * 0.018;
      pos.setXYZ(k, x, y, z);
      if (hf < 0.34) tmp.copy(forest).lerp(rock, Math.max(0, (hf - 0.2) / 0.14));
      else if (hf < 0.72) tmp.copy(rock);
      else tmp.copy(rock).lerp(snow, (hf - 0.72) / 0.2);
      tmp.multiplyScalar(tint * (0.88 + 0.2 * Math.abs(Math.sin(a * 4 + ridgeSeed))));
      colors.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, std(tex.rock, 0xffffff, 1, { vertexColors: true }));
    m.position.set(Math.cos(angle) * dist, h / 2 - 5, Math.sin(angle) * dist - 16);
    m.rotation.y = rnd() * 6.3;
    scene.add(m);
  }
  for (let i = 0; i < 30; i++) { // far snow ring
    const a = (i / 30) * Math.PI * 2 + rr(-0.06, 0.06);
    if (Math.sin(a) > 0.86) continue;
    mountain(rr(240, 300), rr(58, 105), rr(46, 78), a, 0.92);
  }
  for (let i = 0; i < 22; i++) { // nearer forested foothills
    const a = (i / 22) * Math.PI * 2 + rr(-0.09, 0.09);
    if (Math.sin(a) > 0.78) continue;
    mountain(rr(168, 205), rr(26, 48), rr(38, 62), a, 0.8);
  }
  // dense bush layer along shores and island edges
  const bushGeo = new THREE.IcosahedronGeometry(0.72, 1);
  {
    const bp = bushGeo.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const f = 0.8 + rnd() * 0.4;
      bp.setXYZ(i, bp.getX(i) * f, bp.getY(i) * f * 0.68, bp.getZ(i) * f);
    }
    bushGeo.computeVertexNormals();
  }
  const bushes = new THREE.InstancedMesh(bushGeo, leafMat, 340);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let placed = 0, guard = 0;
    while (placed < 340 && guard++ < 9000) {
      let x, z;
      if (placed < 150) {
        const isl = ALL_ISLANDS[(rnd() * ALL_ISLANDS.length) | 0];
        const a = rnd() * 6.3, r = isl.r * rr(0.45, 0.95);
        x = isl.x + Math.cos(a) * r; z = isl.z + Math.sin(a) * r;
      } else { x = rr(-94, 94); z = rr(36.5, 96); }
      const y = groundHeight(x, z);
      if (y < 0.25) continue;
      if (Math.abs(x) < 5 && z < 64) continue;
      e.set(0, rnd() * 6.3, 0); q.setFromEuler(e);
      const sc = rr(0.7, 1.9);
      m4.compose(new THREE.Vector3(x, y + 0.32 * sc, z), q, new THREE.Vector3(sc, sc, sc));
      bushes.setMatrixAt(placed++, m4);
    }
    bushes.count = placed;
    bushes.castShadow = true; bushes.receiveShadow = true;
  }
  scene.add(bushes);

  // clouds, birds, fireflies, dragonflies
  const cloudTex = ctx.cloudSprite();
  const clouds = [];
  for (let i = 0; i < 24; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cloudTex, transparent: true, depthWrite: false, opacity: rr(0.45, 0.9) }));
    const a = rnd() * 6.3, d = rr(130, 280);
    sp.position.set(Math.cos(a) * d, rr(42, 78), Math.sin(a) * d - 20);
    sp.scale.set(rr(52, 110), rr(15, 30), 1);
    scene.add(sp); clouds.push(sp);
  }
  const birds = [];
  const birdMat = new THREE.MeshBasicMaterial({ color: 0x24313e, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group();
    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.3), birdMat);
      wing.position.x = s * 0.58;
      wing.rotation.x = -Math.PI / 2;
      const pivot = new THREE.Group();
      pivot.add(wing); b.add(pivot);
      b.userData[s < 0 ? 'wl' : 'wr'] = pivot;
    }
    b.userData.phase = rnd() * 9;
    b.userData.radius = rr(38, 86);
    b.userData.height = rr(17, 30);
    b.userData.speed = rr(0.02, 0.045) * (rnd() > 0.5 ? 1 : -1);
    scene.add(b); birds.push(b);
  }
  const flyGeo = new THREE.BufferGeometry();
  {
    const pts = [];
    for (let i = 0; i < 130; i++) {
      const near = rnd() > 0.55 ? { x: rr(-46, 46), z: rr(36, 62) } : { x: ISLAND.x + rr(-11, 11), z: ISLAND.z + rr(-11, 11) };
      pts.push(near.x, rr(0.7, 3.4), near.z);
    }
    flyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  }
  const fireflies = new THREE.Points(flyGeo, new THREE.PointsMaterial({
    color: 0xffe9a3, size: 0.32, transparent: true, opacity: 0.85,
    map: ctx.glowSprite(), depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(fireflies);

  // fishing spot rings + quest beam
  const spotRings = SPOTS.map((spot) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.86, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.75,
        side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spot.x, 0.09, spot.z);
    ring.renderOrder = 3;
    scene.add(ring);
    return ring;
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.8, 17, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.13,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.renderOrder = 4;
  scene.add(beam);
  const beamGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: ctx.glowSprite(), transparent: true, depthWrite: false, opacity: 0.9 }));
  beamGlow.scale.setScalar(5.2);
  scene.add(beamGlow);

  scene.add(dock);

  function update(t, dt, center = null) {
    for (const fn of animated) fn(t, dt);
    ctx.waterUniforms.uTime.value = t;
    ctx.updateRain(dt, center);
    for (const c of clouds) {
      c.position.x += dt * ctx.env.cloudSpeed;
      if (c.position.x > 260) c.position.x = -260;
      const dark = 1 - ctx.env.cloudDark * 0.55;
      const warm = 0.55 + ctx.env.daylight * 0.45;
      c.material.color.setRGB(dark * warm, dark * (0.5 + ctx.env.daylight * 0.42),
        dark * (0.55 + ctx.env.daylight * 0.4));
      c.material.opacity = 0.5 + ctx.env.cloudDark * 0.4;
    }
    for (const b of birds) {
      const a = t * b.userData.speed + b.userData.phase;
      b.position.set(Math.cos(a) * b.userData.radius,
        b.userData.height + Math.sin(t * 0.7 + b.userData.phase) * 1.6,
        Math.sin(a) * b.userData.radius - 12);
      b.rotation.y = -a + (b.userData.speed > 0 ? 0 : Math.PI);
      const flap = Math.sin(t * 7 + b.userData.phase * 4) * 0.65;
      b.userData.wl.rotation.z = flap;
      b.userData.wr.rotation.z = -flap;
    }
    fireflies.material.opacity = ctx.env.firefly * (0.55 + Math.sin(t * 1.8) * 0.3);
    fireflies.visible = ctx.env.firefly > 0.03;
    fireflies.position.y = Math.sin(t * 0.6) * 0.22;
    for (const l of lanternLights) {
      l.light.intensity = ctx.env.lantern
        * (1.15 + Math.sin(t * 9 + l.phase) * 0.14 + Math.sin(t * 23 + l.phase) * 0.07);
      l.glow.material.opacity = Math.min(0.92, ctx.env.lantern * 0.62)
        + Math.sin(t * 7 + l.phase) * 0.06;
    }
    spotRings.forEach((ring, i) => {
      const s = 1 + Math.sin(t * 2.4 + i * 1.7) * 0.13;
      ring.scale.setScalar(s);
      ring.material.opacity = 0.55 + Math.sin(t * 2.4 + i * 1.7) * 0.25;
    });
    beam.material.opacity = 0.1 + Math.sin(t * 2.1) * 0.04;
    beamGlow.position.copy(beam.position); beamGlow.position.y = 2.2;
  }

  return { update, beam, beamGlow, lantern };
}
