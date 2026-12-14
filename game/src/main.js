// Amberline Explore — walk the shore, row the boat, fish the spots, finish the quest.
// State machine: title -> explore <-> boat, explore/boat -> fishing -> back. No softlocks:
// every mode has an exit (E ashore, F/Esc stop fishing, respawn if somehow in deep water).

import { buildWorld, populateWorld, groundHeight, isWalkable, isBoatWater,
  placeName, SPAWN, DOCK, ISLAND, ISLETS, ALL_ISLANDS, REEDS, SPOTS } from './world.js';
import { buildAngler, buildBoat, buildFish, buildBobber } from './angler.js';
import { drawFishPortrait } from './fishArt.js';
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
shadowFish.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.42; o.material.color?.set?.(0x0a1c24); } });
shadowFish.visible = false;
scene.add(shadowFish);
let trophyFish = null;

// fishing line
const lineGeo = new THREE.BufferGeometry();
lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(26 * 3), 3));
const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xf4f7f2, transparent: true, opacity: 0.85 }));
line.visible = false; line.frustumCulled = false;
scene.add(line);

// cast aim indicator: a ring on the water where the cast will land, with a
// dotted guide from the angler — WASD rotates it before casting
const aimMarker = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.12, 36),
  new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.9,
    side: THREE.DoubleSide, depthWrite: false }));
aimMarker.rotation.x = -Math.PI / 2;
aimMarker.renderOrder = 5;
aimMarker.visible = false;
scene.add(aimMarker);
const aimDotGeo = new THREE.BufferGeometry();
aimDotGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(14 * 3), 3));
const aimDots = new THREE.Points(aimDotGeo, new THREE.PointsMaterial({
  color: 0xffd98a, size: 0.3, transparent: true, opacity: 0.9, depthWrite: false }));
aimDots.frustumCulled = false;
aimDots.visible = false;
scene.add(aimDots);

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
  boatPos: new THREE.Vector3(5.6, 0, 24), boatHeading: 0, boatSpeed: 0, rowPhase: 0,
  camYaw: 0, camPitch: 0.42, camDist: 11.5,
  coins: 0, xp: 0, level: 1, catches: 0,
  journal: {}, best: {},
  quest: 0, questFlags: {},
  fish: null, // fishing sub-state
  clockMin: 18 * 60 + 20,
  weather: 'sunny', weatherTimer: 110,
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
const WEATHERS = ['sunny', 'cloudy', 'rain', 'windy'];
const WEATHER_LABEL = { sunny: '☀️ Sunny', cloudy: '⛅ Cloudy', rain: '🌧️ Rain', windy: '🌬️ Windy' };
function dayPhaseLabel(hour) {
  if (hour < 5.5 || hour >= 21) return '🌙 Night';
  if (hour < 8.5) return '🌅 Morning';
  if (hour < 16.5) return '☀️ Midday';
  if (hour < 19.8) return '🌇 Dusk';
  return '🌆 Evening';
}
function applyEnvironment() {
  worldCtx.setEnvironment(state.clockMin, state.weather);
  audio.setRain?.(state.weather === 'rain');
}
function refreshTopHud() {
  $('coinsPill').textContent = `🪙 ${state.coins}`;
  $('levelPill').textContent = `Lv ${state.level} · ${levelTitle()}`;
  const hour = ((state.clockMin / 60) % 24 + 24) % 24;
  const hh = String(Math.floor(hour)).padStart(2, '0');
  const mm = String(Math.floor(state.clockMin % 60)).padStart(2, '0');
  $('clockPill').textContent = `${dayPhaseLabel(hour)} ${hh}:${mm} · ${WEATHER_LABEL[state.weather]}`;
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
  const rowing = Math.abs(state.boatSpeed) > 0.55;
  // One stroke phase drives oars, arms, torso and splashes together.
  // phase 0 = catch (blades dip in), 0..pi pull, pi finish, pi..2pi recovery.
  if (rowing) {
    const prevPhase = state.rowPhase % (Math.PI * 2);
    state.rowPhase += dt * (2.1 + Math.abs(state.boatSpeed) * 0.34)
      * Math.sign(state.boatSpeed || 1);
    if (prevPhase > Math.PI * 1.7 && state.rowPhase % (Math.PI * 2) < Math.PI * 0.3) {
      audio.rowStroke();
      for (const oar of boat.oars) {
        const tip = new THREE.Vector3();
        oar.userData.bladeTip.getWorldPosition(tip);
        spawnParticles(tip.x, 0.14, tip.z, 7, 0.9, 1.1);
      }
    }
  }
  const sweep = rowing ? Math.cos(state.rowPhase) * 0.42 : 0;
  const dip = rowing ? 0.3 + Math.sin(state.rowPhase) * 0.18 : 0.2;
  boat.oars.forEach((oar) => {
    const s = oar.userData.side;
    oar.rotation.y = s * sweep;       // both blades sweep bow->stern through the pull
    oar.rotation.z = -s * dip;        // blade down in the water, handle up to hands
    oar.rotation.x = 0;
  });
  if (rowing && rng() > 0.6) {
    const back = state.boatPos.clone().addScaledVector(f, -2.3);
    spawnParticles(back.x + (rng() - 0.5) * 1.5, 0.12, back.z + (rng() - 0.5) * 1.5,
      2, 0.8, 0.7);
  }
  // seated angler follows the boat
  const seat = state.boatPos.clone().addScaledVector(f, -0.35);
  state.player.set(seat.x, 0.06 + bob, seat.z);
  state.heading = state.boatHeading + Math.PI;
  angler.group.position.copy(state.player);
  angler.group.rotation.y = state.heading;
  angler.setSit(t, rowing, state.rowPhase, boat.group);
  // glue palms to the oar handles for the whole stroke (CCD reach)
  boat.group.updateMatrixWorld(true);
  const gripL = new THREE.Vector3(), gripR = new THREE.Vector3();
  // rower faces the stern, so their left hand holds the starboard oar
  boat.oars[1].userData.grip.getWorldPosition(gripL);
  boat.oars[0].userData.grip.getWorldPosition(gripR);
  angler.reachHand(angler.armL, gripL);
  angler.reachHand(angler.armR, gripR);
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
  worldCtx.sun.position.copy(target).addScaledVector(worldCtx.env.sunDir, 115);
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
  for (const isl of ALL_ISLANDS) {
    if (Math.hypot(state.player.x - isl.x, state.player.z - isl.z) < isl.r) return true;
  }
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
// Step ashore exactly where the boat stopped: the nearest dry edge point to
// the hull — dock deck beside the boat, island rim on the boat's side, or the
// south beach at the boat's x. Never a random spot across the island.
function disembarkTarget() {
  const b = state.boatPos;
  const candidates = [];
  // dock deck, at the boat's own z
  if (Math.abs(b.x) < 9 && b.z > DOCK.zFar - 3 && b.z < DOCK.zNear + 3) {
    candidates.push({ x: 0, z: THREE.MathUtils.clamp(b.z, DOCK.zFar + 0.6, DOCK.zNear) });
  }
  // every island: rim point on the side facing the boat
  for (const isl of ALL_ISLANDS) {
    const dx = b.x - isl.x, dz = b.z - isl.z, d = Math.hypot(dx, dz);
    if (d < isl.r + 9 && d > 0.01) {
      candidates.push({
        x: isl.x + (dx / d) * isl.r * 0.88,
        z: isl.z + (dz / d) * isl.r * 0.88,
      });
    }
  }
  // south beach at the boat's x
  if (b.z > 22) candidates.push({ x: THREE.MathUtils.clamp(b.x, -88, 88), z: 37.2 });
  const dry = candidates
    .filter((c) => isWalkable(c.x, c.z) && groundHeight(c.x, c.z) > 0.05)
    .sort((a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z));
  return dry[0] || null;
}

function boardBoat() {
  angler.resetPose();
  state.mode = 'boat';
  state.boatSpeed = 0;
  audio.board();
  toast('🚤 On the boat', 'WASD to row · E to step ashore near land');
  refreshPrompt();
}
function leaveBoat() {
  const target = disembarkTarget();
  if (!target) { toast('Too deep here', 'Row closer to the dock, island, or south shore.'); return; }
  angler.resetPose();
  state.mode = 'explore';
  state.boatSpeed = 0;
  state.player.set(target.x, groundHeight(target.x, target.z), target.z);
  // face inland, the way we just stepped
  state.heading = Math.atan2(target.x - state.boatPos.x, target.z - state.boatPos.z);
  audio.board();
  refreshPrompt();
}

// ---- fishing ------------------------------------------------------------------
function pickSpecies(spotId) {
  const pool = SPECIES.filter((s) => s.spots.includes(spotId));
  const hour = ((state.clockMin / 60) % 24 + 24) % 24;
  const night = hour < 5.5 || hour >= 20.5;
  const weights = pool.map((s) => {
    let w = { COMMON: 34, UNCOMMON: 20, RARE: 9, EPIC: 3.6, LEGENDARY: 0.9 }[s.rarity];
    if (night && (s.id === 'carp' || s.id === 'leviathan' || s.id === 'koi')) w *= 2.6;
    if (!night && hour > 8 && hour < 16 && (s.id === 'perch' || s.id === 'minnow')) w *= 1.7;
    if (state.weather === 'rain' && (s.id === 'trout' || s.id === 'pike')) w *= 2.1;
    if (state.weather === 'windy' && s.id === 'tuna') w *= 1.9;
    return w;
  });
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll <= 0) return pool[i]; }
  return pool[0];
}

// Choose the cast direction the moment F is pressed: the open-water
// direction closest to where the player/camera is already looking, so the
// body turns to face the cast — never backwards or sideways into land.
// From the boat it is the nearer side of the hull.
function chooseCastFace(fromBoat) {
  const look = new THREE.Vector3(-Math.sin(state.camYaw), 0, -Math.cos(state.camYaw));
  const body = new THREE.Vector3(Math.sin(state.heading), 0, Math.cos(state.heading));
  const prefer = look.multiplyScalar(0.65).add(body.multiplyScalar(0.35)).normalize();
  let candidates = [];
  if (fromBoat) {
    const f = boatForward();
    candidates = [new THREE.Vector3(-f.z, 0, f.x), new THREE.Vector3(f.z, 0, -f.x)];
  } else {
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      candidates.push(new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
    }
  }
  let best = null, bestScore = -1e9;
  for (const dir of candidates) {
    // Judge the water where the cast lands (6-18m out), not the first steps
    // over the dock or beach the angler is standing on.
    let waterHits = 0, landBlock = 0;
    for (let d = 6; d <= 18; d += 2) {
      const x = state.player.x + dir.x * d, z = state.player.z + dir.z * d;
      const onDock = Math.abs(x) <= DOCK.halfWidth && z >= DOCK.zFar && z <= DOCK.zNear + 1;
      if (!onDock && groundHeight(x, z) < -0.25) waterHits++;
      else if (!onDock && groundHeight(x, z) > 0.18) landBlock++;
    }
    if (waterHits < 3) continue;
    let score = dir.dot(prefer) * 7 + waterHits * 2.2 - landBlock * 3;
    if (!fromBoat) {
      // near a marked spot, face the spot's water first
      const { spot, dist } = nearestSpot();
      if (dist > 1.2 && dist < 11) {
        const toSpot = new THREE.Vector3(spot.x - state.player.x, 0,
          spot.z - state.player.z).normalize();
        score += dir.dot(toSpot) * 11;
      }
    }
    if (score > bestScore) { bestScore = score; best = dir; }
  }
  return best || prefer;
}

function startFishing() {
  if (!canFishHere()) return;
  angler.resetPose();
  const fromBoat = state.mode === 'boat';
  const face = chooseCastFace(fromBoat);
  const turnFrom = state.heading;
  const turnTo = Math.atan2(face.x, face.z);
  if (fromBoat) {
    // stand amidships, facing the side we will cast over
    state.player.set(state.boatPos.x, 0.2, state.boatPos.z);
  }
  state.mode = 'fishing';
  state.fish = {
    phase: 'aim', t: 0, power: 0, chargeDir: 1, fromBoat,
    spotId: currentSpotId(), face, turnFrom, turnTo, turnT: 0,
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
  angler.resetPose();
  state.mode = returnMode || (state.fish?.fromBoat ? 'boat' : 'explore');
  state.fish = null;
  bobber.visible = false; shadowFish.visible = false; line.visible = false;
  aimMarker.visible = false; aimDots.visible = false;
  $('meters').style.display = 'none';
  refreshPrompt();
}
function setMeter(phase, label) {
  $('powerBar').style.display = phase === 'aim' || phase === 'charge' ? 'block' : 'none';
  $('catchBar').style.display = phase === 'reel' ? 'block' : 'none';
  $('tensionBar').style.display = phase === 'reel' ? 'block' : 'none';
  $('meterLabel').textContent = label || {
    aim: 'WASD aim your cast · hold SPACE to charge',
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
    f.detail = false; // still only a dark silhouette under the surface
    shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.45; o.material.color?.set?.(0x0a1c24); } });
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
  drawFishPortrait($('catchFish'), s);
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
  // body turns smoothly to face the cast direction chosen at F-press
  f.turnT = Math.min(1, f.turnT + dt * 7.5);
  const ease = f.turnT * f.turnT * (3 - 2 * f.turnT);
  state.heading = angleLerp(f.turnFrom, f.turnTo, ease);
  const space = keys.Space;
  // Before casting (aim or charge), WASD steers the cast direction: A/D
  // swing the aim, W/S trim it the other way. Body, rod and the aim ring
  // all follow, on the bank and from the boat alike.
  if (f.phase === 'aim' || f.phase === 'charge') {
    const turn = ((keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0)) * 1.55
      + ((keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0)) * 0.75;
    if (turn) {
      const a = Math.atan2(f.face.x, f.face.z) + turn * dt;
      f.face.set(Math.sin(a), 0, Math.cos(a));
      f.turnFrom = f.turnTo = a; f.turnT = 1;
      state.heading = a;
    }
    const aimDist = f.phase === 'charge' ? 6.5 + f.power * 13.5 : 13;
    const target = state.player.clone().addScaledVector(f.face, aimDist);
    aimMarker.visible = true; aimDots.visible = true;
    aimMarker.position.set(target.x, 0.1, target.z);
    aimMarker.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
    const dp = aimDotGeo.attributes.position;
    for (let i = 0; i < 14; i++) {
      const k = (i + 1) / 15;
      const p = state.player.clone().lerp(target, k);
      dp.setXYZ(i, p.x, 0.35 + Math.sin(k * Math.PI) * 1.5, p.z);
    }
    dp.needsUpdate = true;
  } else { aimMarker.visible = false; aimDots.visible = false; }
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
      shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.42; o.material.color?.set?.(0x0a1c24); } });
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
    if (f.phase === 'bite') {
      // strike pull: bobber dragged down and sideways toward the fish,
      // tilting hard, ring bursting outward — unmistakable bite moment
      const pull = Math.min(1, f.t * 9);
      bobber.position.addScaledVector(f.face, 0.38 * pull);
      bobber.position.y = 0.05 - 0.24 * pull + Math.sin(t * 26) * 0.02;
      bobber.rotation.set(f.face.z * 0.85 * pull, 0, -f.face.x * 0.85 * pull);
      bobber.userData.ring.scale.setScalar(1 + pull * 2.6);
      if (rng() > 0.45) spawnParticles(bobber.position.x, 0.14, bobber.position.z, 2, 0.9, 1.3);
    } else {
      const nibbleDip = f.nibbled && f.t > f.biteAt - 0.55
        ? Math.max(0, Math.sin((f.t - (f.biteAt - 0.55)) * 16)) * 0.07 : 0;
      bobber.position.y = 0.05 + Math.sin(t * 2.6) * 0.045 - nibbleDip;
      bobber.rotation.set(Math.sin(t * 2.2) * 0.12, 0, Math.cos(t * 1.9) * 0.12);
      bobber.userData.ring.scale.setScalar(1 + Math.sin(t * 3.2) * 0.35 + nibbleDip * 4);
    }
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
    const nearBoat = f.progress > 52; // close enough to break the surface
    if (nearBoat !== !!f.detail) {
      f.detail = nearBoat;
      shadowFish.traverse((o) => { if (o.material) {
        o.material.opacity = nearBoat ? 0.97 : 0.45;
        o.material.color?.set?.(nearBoat ? 0xffffff : 0x0a1c24);
      } });
      if (nearBoat) spawnParticles(f.fishPos.x, 0.25, f.fishPos.z, 24, 1.8, 2.8);
    }
    const jumping = nearBoat && (f.surgeState === 'surge' || f.jumpT > 0);
    if (f.jumpT < -1.6) f.jumpT = 0.55;
    f.fishPos.y = jumping ? 0.35 + Math.abs(Math.sin(t * 5.2)) * 0.85
      : nearBoat ? -0.12 + Math.sin(t * 3.4) * 0.08 : -0.42;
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
  const S = cv.width, SC = 1.02, map = (x, z) => [S / 2 + x * SC, S / 2 + (z + 16) * SC];
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#2a5d74'; ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = '#4a7a38';
  ctx.fillRect(0, map(0, 35)[1], S, S); // south shore
  ctx.fillStyle = '#cdb287';
  ctx.fillRect(0, map(0, 33)[1], S, 6);
  for (const isl of ALL_ISLANDS) {
    const [ix, iy] = map(isl.x, isl.z);
    ctx.fillStyle = '#cdb287'; ctx.beginPath(); ctx.arc(ix, iy, isl.r * SC, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#4a7a38'; ctx.beginPath(); ctx.arc(ix, iy, (isl.r - 1.6) * SC, 0, 6.3); ctx.fill();
  }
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
      <canvas width="360" height="180" data-fish="${s.id}"></canvas>
      <b>${n ? s.name : '???'}</b>
      <small style="color:${RARITY_COLOR[s.rarity]}">${s.rarity}</small>
      <small>${n ? `×${n} · best ${state.best[s.id].toFixed(2)} kg` : 'Not caught yet'}</small>
    </div>`;
  }).join('');
  document.querySelectorAll('#journalGrid canvas[data-fish]').forEach((cv) => {
    const s = SPECIES.find((sp) => sp.id === cv.dataset.fish);
    drawFishPortrait(cv, s, !(state.journal[s.id] > 0));
  });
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
  if (e.code === 'KeyT') { // jump the clock: morning -> midday -> dusk -> night
    const hour = ((state.clockMin / 60) % 24 + 24) % 24;
    const next = [7, 12.5, 18.4, 22.5].find((h) => h > hour + 0.2) ?? 7;
    state.clockMin = next * 60;
    applyEnvironment(); refreshTopHud();
    toast(dayPhaseLabel(next), 'Time of day changed (T). Weather with C.');
  }
  if (e.code === 'KeyC') { // cycle weather
    state.weather = WEATHERS[(WEATHERS.indexOf(state.weather) + 1) % WEATHERS.length];
    state.weatherTimer = 110;
    applyEnvironment(); refreshTopHud();
    toast(WEATHER_LABEL[state.weather], 'Weather changed (C). Time of day with T.');
  }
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
    state.clockMin = 7.6 * 60; state.weather = 'sunny';
    // wide lake view: dock foreground, islets and island across the water
    state.player.set(0, DOCK.deckY, 24); state.heading = Math.PI;
    state.camYaw = 0.42; state.camPitch = 0.34; state.camDist = 17;
    state.quest = 0;
  } else if (name === 'boat') {
    state.clockMin = 12.4 * 60; state.weather = 'sunny';
    state.mode = 'boat';
    state.boatPos.set(16, 0, -18); state.boatHeading = -0.55; state.boatSpeed = 3.6;
    state.rowPhase = 1.35; // mid-pull: blades in the water, arms drawing in
    state.player.set(16.2, 0.24, -17.7); state.heading = state.boatHeading + Math.PI;
    state.quest = 2; state.coins = 64; state.level = 2;
    boat.group.position.set(state.boatPos.x, 0, state.boatPos.z);
    boat.group.rotation.y = state.boatHeading;
    state.camYaw = state.boatHeading + 1.15; state.camPitch = 0.34; state.camDist = 11.5;
  } else if (name === 'reel') {
    state.clockMin = 18.4 * 60; state.weather = 'sunny';
    // catch card with the species portrait, trophy fish beside the angler
    state.player.set(0, DOCK.deckY, 20.5); state.heading = Math.PI;
    state.quest = 2; state.coins = 148; state.level = 2; state.catches = 3;
    state.journal = { perch: 2, tuna: 1 };
    state.best = { perch: 0.9, tuna: 5.8 };
    const s = SPECIES[5];
    drawFishPortrait($('catchFish'), s);
    $('catchName').textContent = s.name;
    $('catchRarity').textContent = s.rarity;
    $('catchRarity').style.color = RARITY_COLOR[s.rarity];
    $('catchNote').textContent = s.note;
    $('catchStats').innerHTML =
      '<span class="pill">⚖️ 5.80 kg</span><span class="pill">🪙 +92</span>' +
      '<span class="pill">⭐ +50 XP</span><span class="pill">📖 2/10 species</span>';
    $('catchCard').classList.add('open');
    trophyFish = buildFish(s, 1.05);
    trophyFish.position.set(1.7, 1.3, 18.2);
    trophyFish.rotation.y = Math.PI + 0.7;
    scene.add(trophyFish);
    state.camYaw = 0.5; state.camPitch = 0.34; state.camDist = 11;
  } else if (name === 'island') {
    state.clockMin = 21.6 * 60; state.weather = 'cloudy';
    // fishing from the boat beside a small islet, body facing the cast side
    state.mode = 'boat';
    state.boatPos.set(ISLETS[1].x - 13, 0, ISLETS[1].z + 6);
    state.boatHeading = -0.9; state.boatSpeed = 0;
    state.player.set(state.boatPos.x, 0.24, state.boatPos.z);
    state.heading = state.boatHeading + Math.PI;
    state.camYaw = state.boatHeading + 2.2; state.camPitch = 0.36; state.camDist = 12;
    boat.group.position.set(state.boatPos.x, 0, state.boatPos.z);
    boat.group.rotation.y = state.boatHeading;
    state.quest = 3; state.coins = 212; state.level = 3; state.catches = 4;
    state.journal = { perch: 2, trout: 1, carp: 1 };
    state.best = { perch: 0.9, trout: 1.8, carp: 3.4 };
    startFishing();
    const f = state.fish;
    f.phase = 'reel'; f.frozen = true; f.species = SPECIES[6]; f.weight = 3.1;
    f.progress = 52; f.tension = 44; f.surgeState = 'calm';
    f.turnT = 1; state.heading = f.turnTo;
    f.fishPos.copy(state.player).addScaledVector(f.face, 6.5); f.fishPos.y = 1.0;
    f.bobberPos.copy(f.fishPos);
    bobber.visible = true; shadowFish.visible = true;
    shadowFish.traverse((o) => { if (o.material) { o.material.opacity = 0.96; o.material.color?.set?.(0xffffff); } });
    shadowFish.position.copy(f.fishPos);
    bobber.position.copy(f.fishPos);
    setMeter('reel', 'Hold SPACE to reel — release on surge!');
    $('catchFill').style.width = '52%'; $('tensionFill').style.width = '44%';
  }
  applyEnvironment();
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
  get fishState() { return state.fish ? { phase: state.fish.phase, progress: state.fish.progress, tension: state.fish.tension, surge: state.fish.surgeState } : null; },
  get catches() { return state.catches; },
  get heading() { return state.heading; },
  get face() { return state.fish ? { x: state.fish.face.x, z: state.fish.face.z } : null; },
  get rowPhase() { return state.rowPhase; },
  get clockMin() { return state.clockMin; },
  get weather() { return state.weather; },
  get aimVisible() { return aimMarker.visible; },
  gripDistances() {
    boat.group.updateMatrixWorld(true);
    const gl = new THREE.Vector3(), gr = new THREE.Vector3();
    const hl = new THREE.Vector3(), hr = new THREE.Vector3();
    boat.oars[1].userData.grip.getWorldPosition(gl);
    boat.oars[0].userData.grip.getWorldPosition(gr);
    angler.handWorld(angler.armL, hl);
    angler.handWorld(angler.armR, hr);
    return { left: hl.distanceTo(gl), right: hr.distanceTo(gr) };
  },
  groundHeight, disembarkTarget,
  jointAngles: () => angler.jointAngles(),
  setBoat(x, z, heading = 0) {
    state.boatPos.set(x, 0, z); state.boatHeading = heading; state.boatSpeed = 0;
  },
  setPlayer(x, z, heading) {
    state.player.set(x, groundHeight(x, z), z);
    if (heading !== undefined) state.heading = heading;
  },
  setCamYaw(yaw) { state.camYaw = yaw; },
  // deterministic simulation step for headless tests on software rendering
  step(seconds) {
    const n = Math.max(1, Math.round(seconds * 30));
    for (let i = 0; i < n; i++) {
      const sdt = seconds / n;
      if (state.mode === 'explore') updateExplore(sdt, elapsed);
      else if (state.mode === 'boat') updateBoat(sdt, elapsed);
      else if (state.mode === 'fishing') updateFishing(sdt, elapsed);
      elapsed += sdt;
    }
    world.update(elapsed, seconds, camera.position);
    updateCamera(0.5);
    refreshTopHud(); refreshPrompt();
  },
};

// ---- main loop -------------------------------------------------------------------
applyEnvironment();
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
  // living clock: a full day in ~24 minutes; weather turns every ~110s
  if (!shot) {
    state.clockMin += dt * 1.0;
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      state.weatherTimer = 95 + rng() * 60;
      const options = WEATHERS.filter((w) => w !== state.weather);
      state.weather = options[(rng() * options.length) | 0];
      toast(WEATHER_LABEL[state.weather], 'The weather over the lake is changing…');
    }
    applyEnvironment();
  }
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
  world.update(t, dt, camera.position);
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
