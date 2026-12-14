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
export const SPOTS = [
  { id: 'dock', name: 'Dock End', x: 0, z: 15.5, label: 'Dock End spot' },
  { id: 'island', name: 'Island Shore', x: ISLAND.x - 7, z: ISLAND.z + 8, label: 'Island spot' },
  { id: 'reeds', name: 'Reed Bay', x: REEDS.x, z: REEDS.z, label: 'Reed Bay spot' },
  { id: 'deep', name: 'Open Water', x: -8, z: -42, label: 'Open water' },
  { id: 'island', name: 'Heron Islet', x: -58, z: -46, label: 'Heron Islet spot' },
  { id: 'island', name: 'Lantern Islet', x: 68, z: -9, label: 'Lantern Islet spot' },
  { id: 'deep', name: 'Mist Islet', x: -20, z: -78, label: 'Mist Islet spot' },
  { id: 'deep', name: 'Amber Islet', x: 54, z: -85, label: 'Amber Islet spot' },
];

let seed = 987654;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function rr(a, b) { return a + rnd() * (b - a); }

// Island profile shared by the terrain mesh, feet, trees and disembarking, so
// the visible surface and the walk height are always the same surface.
function islandHeight(isl, di) {
  const u = di / isl.r;
  const peak = isl === ISLAND ? 1.85 : 1.6;
  const pts = [[0, peak], [0.5, peak * 0.97], [0.72, peak * 0.88],
    [0.86, peak * 0.66], [0.96, 0.52], [1.04, 0.16], [1.14, -0.35], [1.3, -0.95], [1.45, -1.4]];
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
  for (const isl of ALL_ISLANDS) {
    if (Math.hypot(x - isl.x, z - isl.z) <= isl.r * 0.96) return true;
  }
  return false;
}

export function isBoatWater(x, z) {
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
  scene.fog = new THREE.Fog(0xd9a37e, 95, 340);
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(330, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: new THREE.Vector3(-0.55, 0.16, -0.82).normalize() } },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        varying vec3 vDir; uniform vec3 sunDir;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164))) * 43758.5453); }
        void main(){
          float h = clamp(vDir.y, -0.08, 1.0);
          vec3 horizon = vec3(0.98, 0.62, 0.38);
          vec3 mid = vec3(0.72, 0.55, 0.62);
          vec3 zenith = vec3(0.16, 0.28, 0.48);
          vec3 col = mix(horizon, mid, smoothstep(0.0, 0.24, h));
          col = mix(col, zenith, smoothstep(0.2, 0.72, h));
          float sun = max(dot(normalize(vDir), sunDir), 0.0);
          col += vec3(1.0, 0.55, 0.24) * pow(sun, 18.0) * 0.55;
          col += vec3(1.0, 0.78, 0.5) * pow(sun, 240.0) * 1.6;
          col += vec3(1.0, 0.9, 0.75) * smoothstep(0.9993, 0.9997, sun) * 2.2;
          float star = step(0.9985, hash(floor(vDir * 220.0))) * smoothstep(0.35, 0.8, h);
          col += vec3(star * 0.55);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }));
  scene.add(sky);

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
    uSunDir: { value: new THREE.Vector3(-0.55, 0.22, -0.82).normalize() },
    uIslands: { value: ALL_ISLANDS.map((i) => new THREE.Vector3(i.x, i.z, i.r)) },
  };
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(215, 96),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: waterUniforms,
      vertexShader: `
        uniform float uTime; varying vec3 vWorld; varying float vWave;
        void main(){
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float w = sin(wp.x * 0.32 + uTime * 1.25) * 0.055
                  + sin(wp.z * 0.41 - uTime * 1.6) * 0.045
                  + sin((wp.x + wp.z) * 0.16 + uTime * 0.8) * 0.05;
          wp.y += w; vWave = w; vWorld = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        uniform float uTime; uniform vec3 uSunDir; uniform vec3 uIslands[5];
        varying vec3 vWorld; varying float vWave;
        float ripple(vec2 p, float t){
          return sin(p.x * 2.6 + t * 2.1) * sin(p.y * 2.2 - t * 1.7)
               + sin((p.x + p.y) * 1.35 - t * 1.2) * 0.7;
        }
        void main(){
          vec3 viewDir = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(viewDir.y, 0.0), 2.2);
          vec3 deep = vec3(0.02, 0.14, 0.22);
          vec3 shallow = vec3(0.13, 0.42, 0.47);
          vec3 skyRef = vec3(0.96, 0.58, 0.36);
          float shoreBand = smoothstep(14.0, 0.0, abs(vWorld.z - 36.0));
          vec3 col = mix(deep, shallow, shoreBand * 0.55 + vWave * 2.2);
          col = mix(col, skyRef, fres * 0.34);
          vec3 n = normalize(vec3(ripple(vWorld.xz * 0.7, uTime) * 0.14, 1.0,
                                  ripple(vWorld.zx * 0.6, -uTime) * 0.14));
          vec3 hv = normalize(viewDir + uSunDir);
          float spec = pow(max(dot(n, hv), 0.0), 190.0);
          float sparkle = pow(max(dot(n, hv), 0.0), 46.0) * 0.35;
          col += vec3(1.0, 0.62, 0.32) * (spec * 1.9 + sparkle);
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
    const mat = std(tex.grass, 0xffffff, 1, { vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  for (const isl of ALL_ISLANDS) islandTerrain(isl);

  // west rocky point (reed bay anchor)
  const westPoint = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9, 2.2, 24), std(tex.rock, 0xffffff, 1));
  westPoint.position.set(-50, -0.4, 2);
  westPoint.castShadow = westPoint.receiveShadow = true;
  scene.add(westPoint);
  colliders.push({ x: -50, z: 2, r: 6.4 });

  return { colliders, animated, sun, hemi, waterUniforms, tex, std, rnd, rr, glowSprite, cloudSprite };
}

// ---- set dressing: dock, cabin, forest, rocks, reeds, mountains, life --------
export function populateWorld(scene, ctx) {
  const { colliders, animated, tex, std, rr } = ctx;
  const wood = std(tex.wood, 0xffffff, 0.85);
  const woodDark = std(tex.woodDark, 0xffffff, 0.9);
  const rockMat = std(tex.rock, 0xffffff, 1);
  const barkMat = std(tex.bark, 0xffffff, 1);
  const pineMat = std(tex.pine, 0xffffff, 1);
  const leafMat = std(tex.leaf, 0xffffff, 1);
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  // dock: individual planks, beams, posts, lanterns, crates, sign
  const dock = new THREE.Group();
  const plankGeo = new THREE.BoxGeometry(3.5, 0.14, 0.86);
  for (let z = DOCK.zFar; z <= DOCK.zNear + 0.6; z += 0.94) {
    const p = shadowed(new THREE.Mesh(plankGeo, rnd() > 0.28 ? wood : woodDark));
    p.position.set((rnd() - 0.5) * 0.05, DOCK.deckY - 0.07, z);
    p.rotation.y = (rnd() - 0.5) * 0.012;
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

  // cabin on the south shore: stone foundation, horizontal log walls,
  // gabled shingle roof, framed glowing windows, porch with posts and steps.
  const cabin = new THREE.Group();
  const foundation = shadowed(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.65, 6.0), rockMat));
  foundation.position.y = 0.3; cabin.add(foundation);
  const logMat = std(tex.wall, 0xffffff, 0.95);
  // stacked horizontal logs, front/back and sides, ends alternating
  for (let i = 0; i < 9; i++) {
    const y = 0.82 + i * 0.34;
    for (const sz of [-1, 1]) {
      const log = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 7.5, 10), logMat));
      log.rotation.z = Math.PI / 2;
      log.position.set(i % 2 ? 0.12 : -0.12, y, sz * 2.72);
      cabin.add(log);
    }
    for (const sx of [-1, 1]) {
      const log = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 5.5, 10), logMat));
      log.rotation.x = Math.PI / 2;
      log.position.set(sx * 3.68, y + 0.08, i % 2 ? -0.1 : 0.1);
      cabin.add(log);
    }
  }
  // gable ends (triangular prisms) closing the roof space
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-2.85, 0); gableShape.lineTo(2.85, 0); gableShape.lineTo(0, 1.85); gableShape.closePath();
  for (const sx of [-1, 1]) {
    const gable = shadowed(new THREE.Mesh(
      new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false }), logMat));
    gable.rotation.y = Math.PI / 2;
    gable.position.set(sx * 3.55, 3.78, 0);
    cabin.add(gable);
  }
  const roofMat = std(tex.roof, 0xffffff, 1);
  tex.roof.repeat.set(6, 3);
  for (const s of [-1, 1]) {
    const roof = shadowed(new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.16, 3.85), roofMat));
    roof.position.set(0, 4.78, s * 1.58); roof.rotation.x = -s * 0.585;
    cabin.add(roof);
    // shingle rows
    for (let r = 0; r < 5; r++) {
      const row = shadowed(new THREE.Mesh(new THREE.BoxGeometry(8.52, 0.05, 0.16), woodDark));
      const along = -1.5 + r * 0.72;
      row.position.set(0, 4.78 - Math.sin(0.585) * along * s + 0.1, s * 1.58 + Math.cos(0.585) * along);
      row.rotation.x = -s * 0.585;
      cabin.add(row);
    }
  }
  const ridge = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 8.6, 8), woodDark));
  ridge.rotation.z = Math.PI / 2; ridge.position.y = 5.72; cabin.add(ridge);
  // door with frame, handle and steps
  const doorFrame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.45, 0.16), woodDark));
  doorFrame.position.set(1.35, 1.85, -2.9); cabin.add(doorFrame);
  const door = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.25, 0.1), wood));
  door.position.set(1.35, 1.8, -2.97); cabin.add(door);
  for (let i = 0; i < 3; i++) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.13, 0.04), woodDark);
    brace.position.set(1.35, 1.05 + i * 0.75, -3.04); cabin.add(brace);
  }
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), std(null, 0xc9a24d, 0.35));
  knob.position.set(0.95, 1.8, -3.08); cabin.add(knob);
  // windows: warm glass, frame, cross mullions, sill, flower box
  for (const wx of [-2.3, 2.95]) {
    const frame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.34, 1.3, 0.14), woodDark));
    frame.position.set(wx, 2.35, -2.9); cabin.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.14, 1.1, 0.06),
      new THREE.MeshStandardMaterial({ color: 0xffc978, emissive: 0xcc7a2e, emissiveIntensity: 0.75, roughness: 0.25 }));
    glass.position.set(wx, 2.35, -2.99); cabin.add(glass);
    for (const [w, h, ox, oy] of [[0.07, 1.1, 0, 0], [1.14, 0.07, 0, 0]]) {
      const mull = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), woodDark);
      mull.position.set(wx + ox, 2.35 + oy, -3.03); cabin.add(mull);
    }
    const sill = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.11, 0.3), wood));
    sill.position.set(wx, 1.66, -3.0); cabin.add(sill);
  }
  // side window
  const sideFrame = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.2, 1.25), woodDark));
  sideFrame.position.set(3.86, 2.4, 0.4); cabin.add(sideFrame);
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 1.05),
    new THREE.MeshStandardMaterial({ color: 0xffc978, emissive: 0xcc7a2e, emissiveIntensity: 0.7, roughness: 0.25 }));
  sideGlass.position.set(3.95, 2.4, 0.4); cabin.add(sideGlass);
  const chimney = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.72, 2.1, 0.72), rockMat));
  chimney.position.set(-2.6, 5.15, 0.8); cabin.add(chimney);
  const chimneyCap = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.16, 0.92), woodDark));
  chimneyCap.position.set(-2.6, 6.26, 0.8); cabin.add(chimneyCap);
  // porch: deck planks, posts, sloped roof, steps
  for (let i = 0; i < 6; i++) {
    const plank = shadowed(new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.1, 0.34), i % 2 ? wood : woodDark));
    plank.position.set(0, 0.62, -3.15 - i * 0.36); cabin.add(plank);
  }
  for (const px of [-3.6, -1.2, 1.2, 3.6]) {
    const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), woodDark));
    post.position.set(px, 1.95, -4.95); cabin.add(post);
  }
  const porchRoof = shadowed(new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.13, 2.5), roofMat));
  porchRoof.position.set(0, 3.42, -4.05); porchRoof.rotation.x = 0.3; cabin.add(porchRoof);
  for (let i = 0; i < 3; i++) {
    const step = shadowed(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.42), wood));
    step.position.set(1.35, 0.48 - i * 0.19, -5.25 - i * 0.36); cabin.add(step);
  }
  cabin.position.set(-15, groundHeight(-15, 54) - 0.08, 54);
  cabin.rotation.y = 0.22;
  scene.add(cabin);
  colliders.push({ x: -15, z: 54, r: 4.9 });
  lantern(-10.6, groundHeight(-10.6, 50.5), 50.5);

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

  // rocks
  function rock(x, z, s, baseY = null) {
    const geo = new THREE.IcosahedronGeometry(s, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const f = 0.78 + rnd() * 0.45;
      pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.72, pos.getZ(i) * f);
    }
    geo.computeVertexNormals();
    const m = shadowed(new THREE.Mesh(geo, rockMat));
    m.position.set(x, (baseY ?? groundHeight(x, z)) + s * 0.22, z);
    m.rotation.set(rnd() * 0.4, rnd() * 6.3, rnd() * 0.3);
    scene.add(m);
    if (s > 0.55) colliders.push({ x, z, r: s * 0.92 });
    return m;
  }
  for (let i = 0; i < 64; i++) {
    const side = rnd();
    if (side < 0.4) rock(rr(-90, 90), rr(34.5, 44), rr(0.35, 1.5));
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

  function update(t, dt) {
    ctx.waterUniforms.uTime.value = t;
    for (const c of clouds) { c.position.x += dt * 0.55; if (c.position.x > 260) c.position.x = -260; }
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
    fireflies.material.opacity = 0.55 + Math.sin(t * 1.8) * 0.3;
    fireflies.position.y = Math.sin(t * 0.6) * 0.22;
    for (const l of lanternLights) {
      l.light.intensity = 1.65 + Math.sin(t * 9 + l.phase) * 0.22 + Math.sin(t * 23 + l.phase) * 0.1;
      l.glow.material.opacity = 0.78 + Math.sin(t * 7 + l.phase) * 0.1;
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
