// Amberline Explore — walk the shore, row the boat, fish the spots, finish the quest.
// State machine: title -> explore <-> boat, explore/boat -> fishing -> back. No softlocks:
// every mode has an exit (E ashore, F/Esc stop fishing, respawn if somehow in deep water).

import { buildWorld, populateWorld, groundHeight, isWalkable, isBoatWater,
  placeName, SPAWN, DOCK, ISLAND, REEDS, SPOTS } from './world.js';
import { buildAngler, buildBoat, buildFish, buildBobber } from './angler.js';
import { LakeAudio } from './audio.js';

const SPECIES = [
  { id: 'perch', name: 'Brass Perch', rarity: 'COMMON', color: '#c9a24d', fin: '#7a5a1e', stripes: true, min: 0.3, max: 1.1, coins: 14, spots: ['dock', 'island', 'reeds', 'deep'], note: 'A dockside regular with brass-bright scales.' },
  { id: 'minnow', name: 'Ember Minnow', rarity: 'COMMON', color: '#d97b4a', fin: '#8f3d1e', min: 0.1, max: 0.4, coins: 9, spots: ['dock', 'reeds'], note: 'Tiny, quick, and glowing like a coal.' },
  { id: 'trout', name: 'Amber Trout', rarity: 'UNCOMMON', color: '#b5793f', fin: '#6e4423', stripes: true, min: 0.8, max: 2.6, coins: 30, spots: ['dock', 'island', 'deep'], note: 'Amber flanks that flash in the dusk light.' },
  { id: 'pike', name: 'Reed Pike', rarity: 'UNCOMMON', color: '#5f7d46', fin: '#33491f', min: 1.2, max: 4.2, coins: 42, spots: ['reeds', 'island'], note: 'An ambush hunter hiding in the reed bay.' },
  { id: 'carp', name: 'Moon Carp', rarity: 'RARE', color: '#c8ccd4', fin: '#7d8aa0', min: 2.0, max: 6.5, coins: 75, spots: ['island', 'deep'], note: 'Pale as moonlight, heavy as a secret.' },
  { id: 'tuna', name: 'Comet Tuna', rarity: 'RARE', color: '#3f6f9e', fin: '#1e3f63', min: 3.0, max: 9.0, coins: 110, spots: ['deep', 'island'], note: 'It fights like a comet with a tail of spray.' },
  { id: 'koi', name: 'Lantern Koi', rarity: 'EPIC', color: '#e8873a', fin: '#b34a1e', stripes: true, min: 1.5, max: 4.8, coins: 180, spots: ['reeds', 'island'], note: 'Said to gather where lantern light touches water.' },
  { id: 'sturgeon', name: 'Old Sturgeon', rarity: 'EPIC', color: '#5d6a72', fin: '#333e45', min: 6.0, max: 16.0, coins: 260, spots: ['deep'], note: 'Older than the dock, older than the cabin.' },
  { id: 'leviathan', name: 'Amber Leviathan', rarity: 'LEGENDARY', color: '#d99a2b', fin: '#8a5410', stripes: true, min: 12.0, max: 28.0, coins: 600, spots: ['deep', 'island'], note: 'The lake legend. Almost nobody believes you.' },
  { id: 'goby', name: 'Pebble Goby', rarity: 'COMMON', color: '#8a7a5c', fin: '#5c4f36', min: 0.15, max: 0.6, coins: 11, spots: ['dock', 'island', 'reeds'], note: 'Small, round, and unbothered by everything.' },
];
const RARITY_COLOR = { COMMON: '#b9c9d4', UNCOMMON: '#8fe3a8', RARE: '#6fc3ff', EPIC: '#c99aff', LEGENDARY: '#ffd166' };
const QUESTS = [
  { title: 'First Cast', text: 'Walk to the end of the dock — follow the golden beam.', target: { x: 0, z: 18.5 } },
  { title: 'First Catch', text: 'Press F at the dock end and catch your first fish.', target: { x: 0, z: 18.5 } },
  { title: 'Row to Pine Island', text: 'Board the boat beside the dock (E) and row north-east to the island.', target: { x: ISLAND.x, z: ISLAND.z } },
  { title: 'Island Catch', text: 'Catch a fish at the island spot — from its shore or your boat.', target: { x: ISLAND.x - 6, z: ISLAND.z + 7 } },
  { title: 'Home Before Dark', text: 'Row back and step onto the dock to finish the quest.', target: { x: 0, z: 24 } },
  { title: 'Lake Legend', text: 'Quest complete! Free fish anywhere — try Reed Bay and open water.', target: null },
];

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let rngState = (parseInt(params.get('seed') || '7', 10) * 7919) % 2147483647;
function rng() { rngState = (rngState * 16807) % 2147483647; return (rngState - 1) / 2147483646; }

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.domElement.className = 'webgl';
$('scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 700);
const worldCtx = buildWorld(scene);
const world = populateWorld(scene, worldCtx);
const audio = new LakeAudio();

const angler = buildAngler();
scene.add(angler.group);
const boat = buildBoat();
scene.add(boat.group);
const bobber = buildBobber();
bobber.visible = false;
scene.add(bobber);
const shadowFish = buildFish(SPECIES[2], 0.9);
shadowFish.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.55; o.material.color?.set?.(0x1c3038); } });
shadowFish.visible = false;
scene.add(shadowFish);
let trophyFish = null;

// fishing line
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(26 * 3), 3));
const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf4f7f2, transparent: true, opacity: 0.85 }));
line.visible = false; line.frustumCulled = false;
scene.add(line);

// splash / wake particles
const PMAX = 420;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PMAX * 3);
pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0xeaf6ff, size: 0.17, transparent: true, opacity: 0.85, depthWrite: false }));
particles.frustumCulled = false;
scene.add(particles);
const pData = Array.from({ length: PMAX }, () => ({ life: 0, vx: 0, vy: 0, vz: 0 }));
let pCursor = 0;
function spawnParticles(x, y, z, count, spread = 1.4, up = 2.4) {
  for (let i = 0; i < count; i++) {
    const p = pData[pCursor];
    p.life = 0.55 + rng() * 0.6;
    p.vx = (rng() - 0.5) * spread * 2; p.vy = up * (0.4 + rng()); p.vz = (rng() - 0.5) * spread * 2;
    pPos[pCursor * 3] = x; pPos[pCursor * 3 + 1] = y; pPos[pCursor * 3 + 2] = z;
    pCursor = (pCursor + 1) % PMAX;
  }
}

const state = {
  mode: 'title', // title | explore | boat | fishing
  paused: false,
  player: new THREE.Vector3(SPAWN.x, groundHeight(SPAWN.x, SPAWN.z), SPAWN.z),
  heading: Math.PI, walkPhase: 0, speedNow: 0, stepAcc: 0,
  boatPos: new THREE.Vector3(5.6, 0, 24), boatHeading: 0, boatSpeed: 0,
  camYaw: 0, camPitch: 0.42, camDist: 11.5,
  coins: 0, xp: 0, level: 1, catches: 0,
  journal: {}, best: {},
  quest: 0, questFlags: {},
  fish: null, // fishing sub-state
  clockMin: 18 * 60 + 20,
  toastTimer: 0,
};
const keys = {};
let dragging = false, dragMoved = 0, lastPX = 0, lastPY = 0;

function toast(title, sub = '') {
  const el = $('toast');
  el.innerHTML = `${title}${sub ? `<small>${sub}</small>` : ''}`;
  el.classList.add('show');
  state.toastTimer = 3.4;
}
function levelTitle() {
  return ['Newcomer', 'Dock Walker', 'Reed Reader', 'Island Rower', 'Lake Legend'][Math.min(4, state.level - 1)];
}
function gainRewards(coins, xp) {
  state.coins += coins; state.xp += xp;
  while (state.xp >= state.level * 120) { state.xp -= state.level * 120; state.level++; toast('⭐ Level up!', `You are now Lv ${state.level} · ${levelTitle()}`); }
}
function setQuest(n) {
  if (n <= state.quest) return;
  state.quest = n;
  audio.questDone();
  toast(n >= QUESTS.length - 1 ? '🏆 Quest complete!' : '✦ Quest updated', QUESTS[n].title);
  refreshQuestHud();
}
function refreshQuestHud() {
  const q = QUESTS[state.quest];
  $('questTitle').textContent = q.title;
  $('questText').textContent = q.text;
  $('questSteps').innerHTML = QUESTS.slice(0, 5).map((s, i) =>
    `<div class="${i < state.quest ? 'done' : i === state.quest ? 'now' : ''}">${i < state.quest ? '✓' : i === state.quest ? '▸' : '·'} ${s.title}</div>`).join('');
  if (q.target) {
    world.beam.visible = world.beamGlow.visible = true;
    world.beam.position.set(q.target.x, 8.5, q.target.z);
  } else world.beam.visible = world.beamGlow.visible = false;
}
function refreshTopHud() {
  $('coinsPill').textContent = `🪙 ${state.coins}`;
  $('levelPill').textContent = `Lv ${state.level} · ${levelTitle()}`;
  const hh = String(Math.floor(state.clockMin / 60) % 24).padStart(2, '0');
  const mm = String(Math.floor(state.clockMin % 60)).padStart(2, '0');
  $('clockPill').textContent = `🌇 Dusk ${hh}:${mm}`;
  $('placePill').textContent = `📍 ${placeName(state.player.x, state.player.z, state.mode)}`;
}

// ---- movement, collision, camera ---------------------------------------------
function collide(x, z, radius = 0.45) {
  for (const c of worldCtx.colliders) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d > 0.001 && d < min) { x = c.x + (dx / d) * min; z = c.z + (dz / d) * min; }
  }
  return [x, z];
}
function tryWalk(nx, nz) {
  if (isWalkable(nx, state.player.z)) state.player.x = nx;
  if (isWalkable(state.player.x, nz)) state.player.z = nz;
  const [cx, cz] = collide(state.player.x, state.player.z);
  if (isWalkable(cx, cz)) { state.player.x = cx; state.player.z = cz; }
}
function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * Math.min(1, t);
}

function updateExplore(dt, t) {
  const fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const strafe = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
  const running = keys.ShiftLeft || keys.ShiftRight;
  const speed = running ? 7.4 : 4.3;
  state.speedNow = 0;
  if (fwd || strafe) {
    const fx = -Math.sin(state.camYaw), fz = -Math.cos(state.camYaw);
    const rx = -fz, rz = fx;
    let dx = fx * fwd + rx * strafe, dz = fz * fwd + rz * strafe;
    const len = Math.hypot(dx, dz); dx /= len; dz /= len;
    tryWalk(state.player.x + dx * speed * dt, state.player.z + dz * speed * dt);
    state.heading = angleLerp(state.heading, Math.atan2(dx, dz), dt * 11);
    state.walkPhase += dt * (running ? 11.5 : 8.2);
    state.speedNow = speed;
    state.stepAcc += speed * dt;
    if (state.stepAcc > 2.1) {
      state.stepAcc = 0;
      audio.step(Math.abs(state.player.x) <= DOCK.halfWidth && state.player.z < DOCK.zNear);
    }
    angler.setWalk(state.walkPhase, running ? 1 : 0.78);
  } else angler.setIdle(t);
  const gy = groundHeight(state.player.x, state.player.z);
  state.player.y += (gy - state.player.y) * Math.min(1, dt * 14);
  if (state.player.y < -0.7) { // safety respawn, never softlock in water
    state.player.set(SPAWN.x, groundHeight(SPAWN.x, SPAWN.z), SPAWN.z);
    toast('Back on shore', 'The lake gave you a gentle push home.');
  }
  angler.group.position.copy(state.player);
  angler.group.rotation.y = state.heading;
  if (state.quest === 0 && Math.abs(state.player.x) < 3.2 && state.player.z < 20.6) setQuest(1);
  if (state.quest === 2 && Math.hypot(state.boatPos.x - ISLAND.x, state.boatPos.z - ISLAND.z) < 20
      && (state.mode === 'boat' || state.mode === 'fishing')) setQuest(3);
  if (state.quest === 4 && Math.abs(state.player.x) < 3.2 && state.player.z < 34 && state.player.z > DOCK.zFar) {
    setQuest(5); gainRewards(150, 90);
  }
}

function boatForward() {
  return new THREE.Vector3(-Math.sin(state.boatHeading), 0, -Math.cos(state.boatHeading));
}
function updateBoat(dt, t) {
  const thrust = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
  const turn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
  state.boatSpeed += thrust * 5.2 * dt;
  state.boatSpeed -= state.boatSpeed * 0.55 * dt;
  state.boatSpeed = THREE.MathUtils.clamp(state.boatSpeed, -2.6, 8.6);
  if (Math.abs(state.boatSpeed) > 0.25) {
    state.boatHeading += turn * dt * 0.85 * Math.sign(state.boatSpeed)
      * Math.min(1, Math.abs(state.boatSpeed) / 3);
  }
  const f = boatForward();
  const nx = state.boatPos.x + f.x * state.boatSpeed * dt;
  const nz = state.boatPos.z + f.z * state.boatSpeed * dt;
  if (isBoatWater(nx, nz)) { state.boatPos.x = nx; state.boatPos.z = nz; }
  else if (isBoatWater(nx, state.boatPos.z)) { state.boatPos.x = nx; state.boatSpeed *= 0.55; }
  else if (isBoatWater(state.boatPos.x, nz)) { state.boatPos.z = nz; state.boatSpeed *= 0.55; }
  else state.boatSpeed *= 0.4;
  const bob = Math.sin(t * 1.5) * 0.055 + Math.sin(t * 2.3 + 1) * 0.03;
  boat.group.position.set(state.boatPos.x, bob, state.boatPos.z);
  boat.group.rotation.set(Math.sin(t * 1.3) * 0.018 - state.boatSpeed * 0.006,
    state.boatHeading, Math.sin(t * 1.7) * 0.022 - turn * Math.abs(state.boatSpeed) * 0.008);
  const rowing = Math.abs(state.boatSpeed) > 0.7;
  boat.oars.forEach((oar, i) => {
    oar.rotation.x = rowing ? Math.sin(t * 2.6 + (i ? 0.15 : 0)) * 0.34 : 0;
    oar.rotation.z = (i ? 1 : -1) * (0.16 + (rowing ? Math.cos(t * 2.6) * 0.1 : 0));
  });
  if (rowing && rng() > 0.55) {
    const back = state.boatPos.clone().addScaledVector(f, -2.3);
    spawnParticles(back.x + (rng() - 0.5) * 1.5, 0.12, back.z + (rng() - 0.5) * 1.5,
      2, 0.8, 0.7);
    if (rng() > 0.93) audio.rowStroke();
  }
  // seated angler follows the boat
  const seat = state.boatPos.clone().addScaledVector(f, 0.35);
  state.player.set(seat.x, 0.62 + bob, seat.z);
  state.heading = state.boatHeading + Math.PI;
  angler.group.position.copy(state.player);
  angler.group.rotation.y = state.heading;
  angler.setSit(t, rowing);
  if (state.quest === 2 && Math.hypot(state.boatPos.x - ISLAND.x, state.boatPos.z - ISLAND.z) < 20) setQuest(3);
}

function syncBoatIdle(t) {
  if (state.mode === 'boat' || state.mode === 'fishing') return;
  boat.group.position.set(state.boatPos.x, Math.sin(t * 1.5) * 0.05, state.boatPos.z);
  boat.group.rotation.set(Math.sin(t * 1.3) * 0.016, state.boatHeading, Math.sin(t * 1.7) * 0.02);
}

function updateCamera(dt) {
  let target, desiredYaw = null, desiredPitch = null, desiredDist = null;
  if (state.mode === 'fishing' && state.fish) {
    target = state.player.clone(); target.y += 1.5;
    desiredPitch = 0.34; desiredDist = 10.5;
  } else if (state.mode === 'boat') {
    target = state.boatPos.clone(); target.y += 1.6;
    if (!dragging && Math.abs(state.boatSpeed) > 1.2) {
      desiredYaw = state.boatHeading;
    }
    desiredPitch = 0.4; desiredDist = Math.max(state.camDist, 12.5);
  } else {
    target = state.player.clone(); target.y += 1.65;
  }
  if (desiredYaw !== null && !dragging) state.camYaw = angleLerp(state.camYaw, desiredYaw, dt * 1.4);
  const pitch = desiredPitch !== null && !dragging
    ? state.camPitch + (desiredPitch - state.camPitch) * Math.min(1, dt * 2) : state.camPitch;
  const dist = desiredDist !== null && !dragging
    ? state.camDist + (desiredDist - state.camDist) * Math.min(1, dt * 2) : state.camDist;
  const cp = Math.cos(pitch);
  const pos = new THREE.Vector3(
    target.x + Math.sin(state.camYaw) * cp * dist,
    target.y + Math.sin(pitch) * dist,
    target.z + Math.cos(state.camYaw) * cp * dist);
  pos.y = Math.max(pos.y, 1.1);
  camera.position.lerp(pos, Math.min(1, dt * 7));
  camera.lookAt(target.x, target.y, target.z);
  worldCtx.sun.position.set(target.x - 55, 34, target.z - 82);
  worldCtx.sun.target.position.copy(target);
}

// ---- context actions ----------------------------------------------------------
function nearestSpot() {
  let best = null, bestD = 1e9;
  for (const s of SPOTS) {
    const d = Math.hypot(state.player.x - s.x, state.player.z - s.z);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { spot: best, dist: bestD };
}
function canFishHere() {
  if (state.mode === 'boat') return Math.abs(state.boatSpeed) < 0.85;
  if (state.mode !== 'explore') return false;
  const { dist } = nearestSpot();
  if (dist < 7.5) return true;
  if (Math.abs(state.player.x) <= DOCK.halfWidth && state.player.z < DOCK.zNear) return true;
  if (state.player.z < 39.5 && state.player.z >= 35.4) return true; // south shore
  if (Math.hypot(state.player.x - ISLAND.x, state.player.z - ISLAND.z) < ISLAND.r) return true;
  return false;
}
function currentSpotId() {
  const { spot, dist } = nearestSpot();
  if (dist < 17) return spot.id;
  return state.mode === 'boat' ? 'deep' : 'dock';
}
function nearBoat() {
  return Math.hypot(state.player.x - state.boatPos.x, state.player.z - state.boatPos.z) < 4.4;
}
function disembarkTarget() {
  const b = state.boatPos;
  const candidates = [
    { x: 0, z: 26, ok: Math.hypot(b.x - 3, b.z - 24) < 11 },
    { x: ISLAND.x - 8.5, z: ISLAND.z + 5.5, ok: Math.hypot(b.x - ISLAND.x, b.z - ISLAND.z) < 21 },
    { x: THREE.MathUtils.clamp(b.x, -60, 60), z: 37.5, ok: b.z > 24 },
  ];
  return candidates.find((c) => c.ok && isWalkable(c.x, c.z)) || null;
}

function boardBoat() {
  state.mode = 'boat';
  state.boatSpeed = 0;
  audio.board();
  toast('🚤 On the boat', 'WASD to row · E to step ashore near land');
  refreshPrompt();
}
function leaveBoat() {
  const target = disembarkTarget();
  if (!target) { toast('Too deep here', 'Row closer to the dock, island, or south shore.'); return; }
  state.mode = 'explore';
  state.boatSpeed = 0;
  state.player.set(target.x, groundHeight(target.x, target.z), target.z);
  state.heading = Math.PI;
  audio.board();
  refreshPrompt();
}

// ---- fishing ------------------------------------------------------------------
function pickSpecies(spotId) {
  const pool = SPECIES.filter((s) => s.spots.includes(spotId));
  const weights = pool.map((s) => ({ COMMON: 34, UNCOMMON: 20, RARE: 9, EPIC: 3.6, LEGENDARY: 0.9 }[s.rarity]));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
  return pool[0];
}

function startFishing() {
  if (!canFishHere()) return;
  const fromBoat = state.mode === 'boat';
  // face open water: away from the nearest land mass
  let face;
  if (fromBoat) face = boatForward();
  else if (Math.hypot(state.player.x - ISLAND.x, state.player.z - ISLAND.z) < ISLAND.r + 2) {
    face = new THREE.Vector3(state.player.x - ISLAND.x, 0, state.player.z - ISLAND.z).normalize();
  } else face = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
  if (Math.abs(state.player.x) <= DOCK.halfWidth && state.player.z < DOCK.zNear) face = new THREE.Vector3(0, 0, -1);
  state.heading = Math.atan2(face.x, face.z);
  state.mode = 'fishing';
  state.fish = {
    phase: 'aim', t: 0, power: 0, chargeDir: 1, fromBoat,
    spotId: currentSpotId(), face,
    bobberPos: new THREE.Vector3(), bobberFrom: new THREE.Vector3(), bobberTo: new THREE.Vector3(),
    biteAt: 0, nibbled: false, species: null, weight: 0,
    progress: 0, tension: 0, surgeCycle: 0, surgeState: 'calm', fishPos: new THREE.Vector3(),
    jumpT: 0,
  };
  state.camYaw = angleLerp(state.camYaw, state.heading + Math.PI + 0.55, 1);
  $('meters').style.display = 'block';
  setMeter('aim');
  audio.click();
  refreshPrompt();
}
function stopFishing(returnMode) {
  state.mode = returnMode || (state.fish?.fromBoat ? 'boat' : 'explore');
  state.fish = null;
  bobber.visible = false; shadowFish.visible = false; line.visible = false;
  $('meters').style.display = 'none';
  refreshPrompt();
}
function setMeter(phase, label) {
  $('powerBar').style.display = phase === 'aim' || phase === 'charge' ? 'block' : 'none';
  $('catchBar').style.display = phase === 'reel' ? 'block' : 'none';
  $('tensionBar').style.display = phase === 'reel' ? 'block' : 'none';
  $('meterLabel').textContent = label || {
    aim: 'Hold SPACE to charge your cast',
    charge: 'Release SPACE to cast!',
    flying: 'Cast away…',
    wait: 'Watch the bobber…',
    bite: '❗ BITE! Tap SPACE!',
    reel: 'Hold SPACE to reel — release on surge!',
  }[phase] || '';
}
function releaseCast() {
  const f = state.fish;
  if (!f || f.phase !== 'charge') return;
  const dist = 6.5 + f.power * 13.5;
  let target = state.player.clone().addScaledVector(f.face, dist);
  let d = dist;
  while (d > 4 && !isBoatWater(target.x, target.z)) {
    d -= 1.2;
    target = state.player.clone().addScaledVector(f.face, d);
  }
  f.bobberFrom.copy(state.player).y += 2.1;
  f.bobberTo.set(target.x, 0.05, target.z);
  f.phase = 'flying'; f.t = 0;
  bobber.visible = true;
  audio.castWhoosh();
  setMeter('flying');
  refreshPrompt();
}
function strike() {
  const f = state.fish;
  if (!f) return;
  if (f.phase === 'bite') {
    f.phase = 'reel'; f.t = 0;
    f.progress = 20; f.tension = 34;
    f.surgeCycle = 0; f.surgeState = 'calm'; f.jumpT = 0.4;
    f.fishPos.copy(f.bobberPos);
    shadowFish.visible = true;
    shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.96; o.material.color?.set?.(0xffffff); } });
    audio.splash(true);
    spawnParticles(f.bobberPos.x, 0.25, f.bobberPos.z, 34, 2.1, 3.1);
    setMeter('reel');
  } else if (f.phase === 'wait') {
    toast('Too early!', 'Wait for the BITE flash, then tap Space.');
    stopFishing();
  }
  refreshPrompt();
}
function finishCatch() {
  const f = state.fish;
  const s = f.species;
  const coins = Math.round(s.coins * (0.7 + (f.weight - s.min) / Math.max(0.01, s.max - s.min) * 0.9));
  const xp = Math.round(18 + coins * 0.35);
  state.catches++;
  state.journal[s.id] = (state.journal[s.id] || 0) + 1;
  state.best[s.id] = Math.max(state.best[s.id] || 0, f.weight);
  gainRewards(coins, xp);
  if (trophyFish) { scene.remove(trophyFish); trophyFish = null; }
  trophyFish = buildFish(s, 0.75 + Math.min(1.15, f.weight * 0.07));
  const side = new THREE.Vector3(f.face.z, 0, -f.face.x);
  trophyFish.position.copy(state.player).addScaledVector(f.face, 2.6).addScaledVector(side, 1.4);
  trophyFish.position.y = 1.25;
  trophyFish.rotation.y = state.heading + 0.7;
  scene.add(trophyFish);
  spawnParticles(trophyFish.position.x, 0.3, trophyFish.position.z, 42, 2.3, 3.4);
  audio.caught(); audio.splash(true);
  $('catchName').textContent = s.name;
  $('catchRarity').textContent = s.rarity;
  $('catchRarity').style.color = RARITY_COLOR[s.rarity];
  $('catchNote').textContent = s.note;
  $('catchStats').innerHTML =
    `<span class="pill">⚖️ ${f.weight.toFixed(2)} kg</span>
     <span class="pill">🪙 +${coins}</span><span class="pill">⭐ +${xp} XP</span>
     <span class="pill">📖 ${Object.keys(state.journal).length}/${SPECIES.length} species</span>`;
  const spotId = f.spotId;
  stopFishing();
  $('catchCard').classList.add('open');
  if (state.quest === 1) setQuest(2);
  else if (state.quest === 3 && (spotId === 'island' ||
    Math.hypot(state.player.x - ISLAND.x, state.player.z - ISLAND.z) < 24)) setQuest(4);
  refreshTopHud();
}
function loseFish(reason) {
  audio.snap();
  toast(reason, 'Cast again — the lake is generous at dusk.');
  stopFishing();
}

function updateFishing(dt, t) {
  const f = state.fish;
  if (!f) return;
  if (f.frozen) { // screenshot staging: hold the reel pose, fish still thrashes
    angler.setFishing('reel', 0.58);
    shadowFish.position.y = 1.05 + Math.abs(Math.sin(t * 5.2)) * 0.35;
    shadowFish.rotation.z = Math.sin(t * 9) * 0.4;
    shadowFish.userData.tail.rotation.y = Math.sin(t * 11) * 0.7;
    angler.group.position.copy(state.player);
    angler.group.rotation.y = state.heading;
    const tip = new THREE.Vector3();
    angler.rodTip.getWorldPosition(tip);
    const pos = lineGeo.attributes.position;
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      const p = tip.clone().lerp(shadowFish.position, k);
      p.y -= Math.sin(k * Math.PI) * 0.12;
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    line.visible = true;
    return;
  }
  f.t += dt;
  const space = keys.Space;
  if (f.phase === 'aim') {
    angler.setFishing('aim', 0);
    if (space) { f.phase = 'charge'; f.power = 0; f.chargeDir = 1; setMeter('charge'); refreshPrompt(); }
  } else if (f.phase === 'charge') {
    f.power += f.chargeDir * dt * 0.85;
    if (f.power >= 1) { f.power = 1; f.chargeDir = -1; }
    if (f.power <= 0) { f.power = 0; f.chargeDir = 1; }
    $('powerFill').style.width = `${f.power * 100}%`;
    angler.setFishing('charge', f.power);
    if (!space) releaseCast();
  } else if (f.phase === 'flying') {
    const k = Math.min(1, f.t / 0.95);
    f.bobberPos.lerpVectors(f.bobberFrom, f.bobberTo, k);
    f.bobberPos.y += Math.sin(k * Math.PI) * 3.4;
    bobber.position.copy(f.bobberPos);
    angler.setFishing('wait', 0);
    if (k >= 1) {
      f.phase = 'wait'; f.t = 0;
      f.biteAt = 2.1 + rng() * 2.3;
      f.nibbled = false;
      shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.55; o.material.color?.set?.(0x1c3038); } });
      f.species = pickSpecies(f.spotId);
      f.weight = f.species.min + Math.pow(rng(), 1.6) * (f.species.max - f.species.min);
      shadowFish.visible = true;
      audio.splash(false);
      spawnParticles(f.bobberPos.x, 0.2, f.bobberPos.z, 18, 1.3, 2.0);
      setMeter('wait');
      refreshPrompt();
    }
  } else if (f.phase === 'wait' || f.phase === 'bite') {
    bobber.position.copy(f.bobberPos);
    bobber.position.y = 0.05 + Math.sin(t * 2.6) * 0.045 - (f.phase === 'bite' ? 0.13 : 0);
    bobber.userData.ring.scale.setScalar(1 + Math.sin(t * 3.2) * 0.35);
    const approach = Math.min(1, f.t / Math.max(0.4, f.biteAt));
    const start = f.bobberPos.clone().addScaledVector(f.face, 7);
    shadowFish.position.lerpVectors(start, f.bobberPos, approach * approach);
    shadowFish.position.y = -0.42 + Math.sin(t * 2.2) * 0.06;
    shadowFish.rotation.y = Math.atan2(-f.face.x, -f.face.z);
    shadowFish.userData.tail.rotation.y = Math.sin(t * 7) * 0.55;
    angler.setFishing('wait', 0);
    if (f.phase === 'wait') {
      if (!f.nibbled && f.t > f.biteAt * 0.55) {
        f.nibbled = true; audio.nibble();
        spawnParticles(f.bobberPos.x, 0.16, f.bobberPos.z, 7, 0.8, 1.2);
      }
      if (f.t >= f.biteAt) {
        f.phase = 'bite'; f.t = 0;
        audio.bite();
        spawnParticles(f.bobberPos.x, 0.25, f.bobberPos.z, 22, 1.6, 2.6);
        setMeter('bite');
        refreshPrompt();
      }
    } else if (f.t > 1.05) {
      toast('It slipped away…', 'Tap Space the moment BITE flashes.');
      stopFishing();
      return;
    }
  } else if (f.phase === 'reel') {
    f.surgeCycle += dt;
    const cyclePos = f.surgeCycle % 3.4;
    const prev = f.surgeState;
    f.surgeState = cyclePos > 2.55 ? 'surge' : cyclePos > 1.85 ? 'warn' : 'calm';
    if (f.surgeState === 'surge' && prev !== 'surge') {
      audio.surge();
      spawnParticles(f.fishPos.x, 0.3, f.fishPos.z, 26, 2.0, 3.0);
    }
    if (space) {
      f.tension += (f.surgeState === 'surge' ? 58 : 21) * dt;
      f.progress += (f.surgeState === 'surge' ? 2.5 : 10.5) * dt;
      if (rng() > 0.72) audio.reelTick();
    } else {
      f.tension -= 42 * dt;
      f.progress -= 2.2 * dt;
    }
    f.tension = THREE.MathUtils.clamp(f.tension, 0, 105);
    f.progress = THREE.MathUtils.clamp(f.progress, 0, 100);
    $('catchFill').style.width = `${f.progress}%`;
    $('tensionFill').style.width = `${Math.min(100, f.tension)}%`;
    $('meterLabel').textContent = f.surgeState === 'surge'
      ? '⚠️ SURGE — release SPACE!'
      : f.surgeState === 'warn' ? 'It is about to surge…' : 'Hold SPACE to reel — release on surge!';
    angler.setFishing('reel', f.tension / 100);
    // fish fights between bobber point and player, jumping clear of the water
    const k = f.progress / 100;
    f.fishPos.lerpVectors(f.bobberPos, state.player.clone().addScaledVector(f.face, 2.2), k * 0.82);
    f.jumpT -= dt;
    const jumping = f.surgeState === 'surge' || f.jumpT > 0;
    if (f.jumpT < -1.6) f.jumpT = 0.55;
    f.fishPos.y = jumping ? 0.55 + Math.abs(Math.sin(t * 5.2)) * 0.95 : -0.3;
    shadowFish.position.copy(f.fishPos);
    shadowFish.rotation.y = Math.atan2(-f.face.x, -f.face.z) + Math.sin(t * 6) * 0.4;
    shadowFish.rotation.z = jumping ? Math.sin(t * 9) * 0.55 : 0;
    shadowFish.userData.tail.rotation.y = Math.sin(t * 11) * 0.7;
    bobber.position.copy(f.fishPos); bobber.position.y = Math.max(0.06, f.fishPos.y);
    if (rng() > 0.8) spawnParticles(f.fishPos.x, 0.2, f.fishPos.z, 3, 1.1, 1.8);
    if (f.tension >= 100) { loseFish('💥 The line snapped!'); return; }
    if (f.progress <= 0) { loseFish('It shook free…'); return; }
    if (f.progress >= 100) { finishCatch(); return; }
  }
  // line from rod tip to bobber / fish
  if (bobber.visible) {
    const tip = new THREE.Vector3();
    angler.rodTip.getWorldPosition(tip);
    const end = f.phase === 'reel' ? f.fishPos : bobber.position;
    const pos = lineGeo.attributes.position;
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      const p = tip.clone().lerp(end, k);
      p.y -= Math.sin(k * Math.PI) * (f.phase === 'reel' ? 0.12 : 0.55);
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    pos.needsUpdate = true;
    line.visible = true;
    line.material.color.set(f.phase === 'reel' && f.tension > 78 ? 0xff8a7a : 0xf4f7f2);
  } else line.visible = false;
  angler.group.position.copy(state.player);
  angler.group.rotation.y = state.heading;
  if (f.fromBoat) { // boat bobs under the angler
    boat.group.position.y = Math.sin(t * 1.5) * 0.05;
    boat.group.rotation.z = Math.sin(t * 1.7) * 0.02;
  }
}

// ---- HUD, prompt, minimap ------------------------------------------------------
function refreshPrompt() {
  const prompt = $('prompt');
  const btn = $('actionBtn');
  let text = '', action = '';
  if (state.mode === 'title') { prompt.style.display = 'none'; btn.textContent = '🎣 Start exploring'; return; }
  if (state.mode === 'explore') {
    if (nearBoat()) { text = '<b>E</b> — Board the boat'; action = '🚤 Board the boat (E)'; }
    else if (canFishHere()) { text = '<b>F</b> — Fish here'; action = '🎣 Fish here (F)'; }
    else action = state.quest < 5 ? `✦ ${QUESTS[state.quest].title}` : '🎣 Explore & fish';
  } else if (state.mode === 'boat') {
    if (Math.abs(state.boatSpeed) >= 0.85) action = '🚤 Rowing… slow down to fish';
    else if (disembarkTarget()) { text = '<b>E</b> — Step ashore · <b>F</b> — Fish from the boat'; action = '🎣 Fish from the boat (F)'; }
    else { text = '<b>F</b> — Fish from the boat'; action = '🎣 Fish from the boat (F)'; }
  } else if (state.mode === 'fishing' && state.fish) {
    action = { aim: '🎣 Hold SPACE to cast', charge: '🎣 Release to cast!',
      flying: '🎣 Cast away…', wait: '👀 Watch the bobber…',
      bite: '❗ BITE! Tap SPACE!', reel: '🎣 Hold SPACE to reel' }[state.fish.phase] || '🎣 Fishing';
    if (state.fish.phase === 'aim') text = '<b>F / Esc</b> — Stop fishing';
  }
  prompt.innerHTML = text;
  prompt.style.display = text ? 'block' : 'none';
  btn.textContent = action;
}

function drawMinimap() {
  const cv = $('minimap'), ctx = cv.getContext('2d');
  const S = cv.width, map = (x, z) => [S / 2 + x * 1.32, S / 2 + (z + 4) * 1.32];
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#2a5d74'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#4a7a38';
  ctx.fillRect(0, map(0, 35)[1], S, S); // south shore
  ctx.fillStyle = '#cdb287';
  ctx.fillRect(0, map(0, 33)[1], S, 7);
  const [ix, iy] = map(ISLAND.x, ISLAND.z);
  ctx.fillStyle = '#cdb287'; ctx.beginPath(); ctx.arc(ix, iy, ISLAND.r * 1.32, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#4a7a38'; ctx.beginPath(); ctx.arc(ix, iy, (ISLAND.r - 1.6) * 1.32, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#3f7d46';
  const [rx, ry] = map(REEDS.x, REEDS.z);
  ctx.beginPath(); ctx.arc(rx, ry, 12, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  const [dx, dy] = map(0, DOCK.zFar), [, dy2] = map(0, DOCK.zNear);
  ctx.fillRect(dx - 3, dy, 6, dy2 - dy);
  ctx.fillStyle = '#ffd166';
  for (const s of SPOTS) {
    const [sx, sy] = map(s.x, s.z);
    ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, 6.3); ctx.fill();
  }
  const q = QUESTS[state.quest];
  if (q.target) {
    const [qx, qy] = map(q.target.x, q.target.z);
    ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(qx, qy, 9 + Math.sin(performance.now() * 0.005) * 2.5, 0, 6.3); ctx.stroke();
  }
  const [bx, by] = map(state.boatPos.x, state.boatPos.z);
  ctx.fillStyle = '#e8f2f8';
  ctx.save(); ctx.translate(bx, by); ctx.rotate(-state.boatHeading);
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(4.5, 6); ctx.lineTo(-4.5, 6); ctx.closePath(); ctx.fill();
  ctx.restore();
  const [px, py] = map(state.player.x, state.player.z);
  ctx.fillStyle = '#ffb84d';
  ctx.strokeStyle = '#40260a'; ctx.lineWidth = 2;
  ctx.save(); ctx.translate(px, py); ctx.rotate(Math.atan2(Math.sin(state.heading), -Math.cos(state.heading)));
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(5.5, 7); ctx.lineTo(-5.5, 7); ctx.closePath();
  ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.fillText('N', S / 2 - 6, 20);
}

function refreshJournal() {
  const found = Object.keys(state.journal).length;
  $('journalSummary').textContent =
    `${state.catches} fish caught · ${found}/${SPECIES.length} species · 🪙 ${state.coins} · Lv ${state.level} ${levelTitle()}`;
  $('journalGrid').innerHTML = SPECIES.map((s) => {
    const n = state.journal[s.id] || 0;
    return `<div class="fishCell ${n ? '' : 'locked'}">
      <div class="dot" style="background:${s.color}"></div>
      <b>${n ? s.name : '???'}</b>
      <small style="color:${RARITY_COLOR[s.rarity]}">${s.rarity}</small>
      <small>${n ? `×${n} · best ${state.best[s.id].toFixed(2)} kg` : 'Not caught yet'}</small>
    </div>`;
  }).join('');
}

// ---- input ---------------------------------------------------------------------
function pressAction() {
  audio.ensure(); audio.startAmbience();
  if (state.mode === 'title') { startGame(); return; }
  if (state.paused) return;
  if (state.mode === 'explore') {
    if (nearBoat()) boardBoat();
    else if (canFishHere()) startFishing();
  } else if (state.mode === 'boat') {
    if (canFishHere()) startFishing();
  } else if (state.mode === 'fishing' && state.fish) {
    if (state.fish.phase === 'bite' || state.fish.phase === 'wait') strike();
  }
}
function startGame() {
  if (state.mode !== 'title') return;
  state.mode = 'explore';
  $('titlePanel').classList.remove('open');
  audio.ensure(); audio.startAmbience(); audio.click();
  toast('🌅 Amberline Lake', QUESTS[state.quest].text);
  refreshPrompt();
}

addEventListener('keydown', (e) => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  const wasDown = keys[e.code];
  keys[e.code] = true;
  if (wasDown) return;
  audio.ensure();
  if (state.mode === 'title' && (e.code === 'Space' || e.code === 'Enter')) { startGame(); return; }
  if (e.code === 'KeyM') toggleMute();
  if (e.code === 'KeyJ') { refreshJournal(); $('journalPanel').classList.toggle('open'); }
  if (e.code === 'KeyH') $('helpPanel').classList.toggle('open');
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if ($('journalPanel').classList.contains('open')) $('journalPanel').classList.remove('open');
    else if ($('helpPanel').classList.contains('open')) $('helpPanel').classList.remove('open');
    else if (e.code === 'Escape' && state.mode === 'fishing' && state.fish?.phase === 'aim') stopFishing();
    else togglePause();
    return;
  }
  if (state.paused) return;
  if (e.code === 'KeyE') {
    if (state.mode === 'explore' && nearBoat()) boardBoat();
    else if (state.mode === 'boat') leaveBoat();
  }
  if (e.code === 'KeyF') {
    if (state.mode === 'fishing' && state.fish?.phase === 'aim') stopFishing();
    else if (canFishHere()) startFishing();
  }
  if (e.code === 'Space' && state.mode === 'fishing' && state.fish) {
    if (state.fish.phase === 'bite' || state.fish.phase === 'wait') strike();
  }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });

renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true; dragMoved = 0; lastPX = e.clientX; lastPY = e.clientY;
  audio.ensure(); audio.startAmbience();
});
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastPX, dy = e.clientY - lastPY;
  lastPX = e.clientX; lastPY = e.clientY;
  dragMoved += Math.abs(dx) + Math.abs(dy);
  state.camYaw -= dx * 0.0052;
  state.camPitch = THREE.MathUtils.clamp(state.camPitch + dy * 0.004, 0.1, 1.15);
});
addEventListener('pointerup', () => { dragging = false; });
addEventListener('wheel', (e) => {
  state.camDist = THREE.MathUtils.clamp(state.camDist + Math.sign(e.deltaY) * 1.4, 6, 24);
}, { passive: true });
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

let spaceHeldByButton = false;
$('actionBtn').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state.mode === 'fishing') { keys.Space = true; spaceHeldByButton = true; pressAction(); }
  else pressAction();
});
addEventListener('pointerup', () => {
  if (spaceHeldByButton) { keys.Space = false; spaceHeldByButton = false; }
});
$('startBtn').addEventListener('click', startGame);
$('journalBtn').addEventListener('click', () => { refreshJournal(); $('journalPanel').classList.add('open'); });
$('helpBtn').addEventListener('click', () => $('helpPanel').classList.add('open'));
$('catchOk').addEventListener('click', () => {
  $('catchCard').classList.remove('open');
  if (trophyFish) { scene.remove(trophyFish); trophyFish = null; }
  refreshPrompt();
});
document.querySelectorAll('[data-close]').forEach((b) =>
  b.addEventListener('click', () => $(b.dataset.close).classList.remove('open')));
function toggleMute() {
  audio.setMuted(!audio.muted);
  $('soundBtn').textContent = audio.muted ? '🔇' : '🔊';
}
$('soundBtn').addEventListener('click', toggleMute);
function togglePause() {
  state.paused = !state.paused;
  $('pauseBtn').textContent = state.paused ? '▶' : '⏸';
  if (state.paused) toast('⏸ Paused', 'Press P to keep exploring.');
}
$('pauseBtn').addEventListener('click', togglePause);

// ---- screenshot staging + test hooks --------------------------------------------
function stageShot(name) {
  $('titlePanel').classList.remove('open');
  state.mode = 'explore';
  if (name === 'explore') {
    state.player.set(0, DOCK.deckY, 27); state.heading = Math.PI;
    state.camYaw = 0.5; state.camPitch = 0.4; state.camDist = 12.5;
    state.quest = 0;
  } else if (name === 'boat') {
    state.mode = 'boat';
    state.boatPos.set(13, 0, -15); state.boatHeading = -0.55; state.boatSpeed = 3.4;
    state.player.set(13.2, 0.62, -14.7); state.heading = state.boatHeading + Math.PI;
    state.quest = 2; state.coins = 64; state.level = 2;
    state.camYaw = state.boatHeading + 0.38; state.camPitch = 0.4; state.camDist = 14.5;
  } else if (name === 'reel') {
    state.player.set(0, DOCK.deckY, 19.4); state.heading = Math.PI;
    state.quest = 1; state.coins = 38;
    startFishing();
    const f = state.fish;
    f.phase = 'reel'; f.frozen = true; f.species = SPECIES[5]; f.weight = 5.8;
    f.progress = 46; f.tension = 58; f.surgeState = 'warn'; f.surgeCycle = 2.1;
    f.bobberPos.set(1.5, 0.05, 8.5); f.fishPos.set(1.2, 1.15, 10.5);
    bobber.visible = true; shadowFish.visible = true;
    shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.96; o.material.color?.set?.(0xffffff); } });
    shadowFish.position.copy(f.fishPos);
    bobber.position.copy(f.fishPos);
    setMeter('reel', 'It is about to surge…');
    $('catchFill').style.width = '46%'; $('tensionFill').style.width = '58%';
    state.camYaw = 0.62; state.camPitch = 0.36; state.camDist = 11;
  } else if (name === 'island') {
    state.player.set(ISLAND.x - 6, groundHeight(ISLAND.x - 6, ISLAND.z + 6), ISLAND.z + 6);
    state.heading = Math.PI + 0.7;
    state.boatPos.set(ISLAND.x - 15, 0, ISLAND.z + 10); state.boatHeading = 0.7;
    state.quest = 4; state.coins = 212; state.level = 3; state.catches = 4;
    state.journal = { perch: 2, trout: 1, carp: 1 };
    state.best = { perch: 0.9, trout: 1.8, carp: 3.4 };
    state.camYaw = 0.32; state.camPitch = 0.4; state.camDist = 13;
    toast('🏆 Island catch complete!', 'Row home to the dock before dark.');
  }
  refreshQuestHud(); refreshTopHud(); refreshPrompt(); drawMinimap();
  const camTarget = state.mode === 'boat' ? state.boatPos : state.player;
  camera.position.set(
    camTarget.x + Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist,
    camTarget.y + 1.6 + Math.sin(state.camPitch) * state.camDist,
    camTarget.z + Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist);
  camera.lookAt(camTarget.x, camTarget.y + 1.6, camTarget.z);
}
window.__game = {
  state, keys, startGame, startFishing, boardBoat, leaveBoat, pressAction,
  get mode() { return state.mode; },
  get player() { return { x: state.player.x, y: state.player.y, z: state.player.z }; },
  get boat() { return { x: state.boatPos.x, z: state.boatPos.z, speed: state.boatSpeed, heading: state.boatHeading }; },
  get quest() { return state.quest; },
  get fishPhase() { return state.fish?.phase || null; },
  get catches() { return state.catches; },
};

// ---- main loop -------------------------------------------------------------------
refreshQuestHud(); refreshTopHud(); refreshPrompt();
angler.group.position.copy(state.player);
boat.group.position.copy(state.boatPos);
if (shot) stageShot(shot);
$('loading').style.display = 'none';

let last = performance.now(), elapsed = 0, hudAcc = 1, frameAcc = 0, frameCount = 0, qualityStep = 0;
function loop(now) {
  requestAnimationFrame(loop);
  let dt = Math.min(0.14, (now - last) / 1000);
  last = now;
  if (state.paused) { renderer.render(scene, camera); return; }
  elapsed += dt;
  const t = elapsed;
  state.clockMin += dt * 0.55; // a gentle dusk that never quite ends
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) $('toast').classList.remove('show');
  }
  const steps = Math.max(1, Math.ceil(dt / 0.033));
  for (let i = 0; i < steps; i++) {
    const sdt = dt / steps;
    if (state.mode === 'explore') updateExplore(sdt, t);
    else if (state.mode === 'boat') updateBoat(sdt, t);
    else if (state.mode === 'fishing') updateFishing(sdt, t);
    else break;
  }
  if (state.mode === 'title') { angler.setIdle(t); angler.group.position.copy(state.player); angler.group.rotation.y = state.heading; }
  syncBoatIdle(t);
  // quest position goals, checked every frame in any mode
  if (state.quest === 0 && Math.abs(state.player.x) < 3.2 && state.player.z < 20.6) setQuest(1);
  if (state.quest === 2 && Math.hypot(state.boatPos.x - ISLAND.x, state.boatPos.z - ISLAND.z) < 20
      && (state.mode === 'boat' || state.mode === 'fishing')) setQuest(3);
  if (state.quest === 4 && state.mode === 'explore'
      && Math.abs(state.player.x) < 3.2 && state.player.z < 34 && state.player.z > DOCK.zFar) {
    setQuest(5); gainRewards(150, 90);
  }
  const questTarget = QUESTS[state.quest].target;
  if (questTarget) {
    const near = Math.hypot(state.player.x - questTarget.x, state.player.z - questTarget.z) < 4.5;
    world.beam.visible = world.beamGlow.visible = !near;
  }
  if (trophyFish) {
    trophyFish.rotation.y += dt * 1.6;
    trophyFish.position.y = 1.25 + Math.sin(t * 3.4) * 0.14;
    trophyFish.userData.tail.rotation.y = Math.sin(t * 9) * 0.6;
  }
  // particles
  for (let i = 0; i < PMAX; i++) {
    const p = pData[i];
    if (p.life <= 0) { pPos[i * 3 + 1] = -50; continue; }
    p.life -= dt;
    p.vy -= 6.5 * dt;
    pPos[i * 3] += p.vx * dt; pPos[i * 3 + 1] += p.vy * dt; pPos[i * 3 + 2] += p.vz * dt;
    if (pPos[i * 3 + 1] < 0.02) p.life = Math.min(p.life, 0.08);
  }
  pGeo.attributes.position.needsUpdate = true;
  world.update(t, dt);
  updateCamera(dt);
  hudAcc += dt;
  if (hudAcc > 0.12) {
    hudAcc = 0;
    refreshTopHud(); drawMinimap();
    if (state.mode !== 'fishing') refreshPrompt();
    const headingDeg = Math.atan2(Math.sin(state.heading), -Math.cos(state.heading));
    $('compassStrip').style.transform = `translateX(calc(-50% + ${-headingDeg * 57.3 * 0.72}px))`;
  }
  // adaptive quality: protect frame rate on weak GPUs
  frameAcc += dt; frameCount++;
  if (frameCount >= 36) {
    const avg = frameAcc / frameCount;
    frameAcc = 0; frameCount = 0;
    if (avg > 0.03 && qualityStep < 3) {
      qualityStep++;
      renderer.setPixelRatio([1.35, 1.1, 0.85][qualityStep - 1]);
      if (qualityStep === 3) renderer.shadowMap.enabled = false;
    }
  }
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
