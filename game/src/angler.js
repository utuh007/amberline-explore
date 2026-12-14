// Character, boat, fish and bobber models. The angler is a normal person in a
// hoodie, jeans, sneakers and a cap, seen mostly from behind while exploring.

import { clothTexture, woodTexture, scaleTexture } from './textures.js';

function mat(color, rough = 0.85, map = null) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, map });
}
function part(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function buildAngler() {
  const skin = mat(0xe8b48c, 0.62);
  const hoodie = mat(0xffffff, 0.95, clothTexture('#4d6f8f'));
  const hoodieDark = mat(0x3d5a76, 0.95);
  const jeans = mat(0xffffff, 0.95, clothTexture('#3c4f74'));
  const shoe = mat(0xe8e6df, 0.7);
  const shoeAccent = mat(0xc9553e, 0.7);
  const hairMat = mat(0x3a2a1c, 0.9);
  const capMat = mat(0x2e4460, 0.85);

  const g = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.98; g.add(hips);
  const pelvis = part(new THREE.SphereGeometry(0.27, 18, 14), jeans, 0, 0.02, 0);
  pelvis.scale.set(1.05, 0.72, 0.82); hips.add(pelvis);

  function leg(side) {
    const hip = new THREE.Group(); hip.position.set(0.15 * side, -0.02, 0); hips.add(hip);
    const thigh = part(new THREE.CylinderGeometry(0.105, 0.085, 0.48, 12), jeans, 0, -0.24, 0);
    hip.add(thigh);
    const knee = new THREE.Group(); knee.position.y = -0.48; hip.add(knee);
    const shin = part(new THREE.CylinderGeometry(0.08, 0.062, 0.44, 12), jeans, 0, -0.22, 0);
    knee.add(shin);
    const foot = part(new THREE.BoxGeometry(0.13, 0.09, 0.3), shoe, 0, -0.46, 0.06);
    knee.add(foot);
    const toe = part(new THREE.BoxGeometry(0.135, 0.055, 0.1), shoeAccent, 0, -0.475, 0.19);
    knee.add(toe);
    return { hip, knee };
  }
  const legL = leg(-1), legR = leg(1);

  const torso = new THREE.Group(); torso.position.y = 0.1; hips.add(torso);
  const chest = part(new THREE.CylinderGeometry(0.255, 0.3, 0.62, 18), hoodie, 0, 0.32, 0);
  chest.scale.z = 0.78; torso.add(chest);
  const shoulders = part(new THREE.SphereGeometry(0.29, 18, 14), hoodie, 0, 0.6, 0);
  shoulders.scale.set(1.22, 0.62, 0.8); torso.add(shoulders);
  const pocket = part(new THREE.BoxGeometry(0.34, 0.2, 0.07), hoodieDark, 0, 0.14, 0.21);
  pocket.rotation.x = 0.16; torso.add(pocket);
  const zipper = part(new THREE.BoxGeometry(0.035, 0.52, 0.02), mat(0xd8dde2, 0.4), 0, 0.36, 0.235);
  torso.add(zipper);
  const hood = part(new THREE.TorusGeometry(0.19, 0.085, 10, 20), hoodieDark, 0, 0.68, -0.1);
  hood.rotation.x = 1.15; torso.add(hood);
  for (const s of [-1, 1]) { // drawstrings
    const str = part(new THREE.CylinderGeometry(0.014, 0.014, 0.24, 6), mat(0xf0ead8, 0.9), 0.07 * s, 0.5, 0.24);
    str.rotation.z = 0.1 * s; torso.add(str);
  }

  function arm(side) {
    const shoulder = new THREE.Group(); shoulder.position.set(0.34 * side, 0.58, 0); torso.add(shoulder);
    const upper = part(new THREE.CylinderGeometry(0.095, 0.08, 0.4, 12), hoodie, 0, -0.2, 0);
    shoulder.add(upper);
    const elbow = new THREE.Group(); elbow.position.y = -0.4; shoulder.add(elbow);
    const fore = part(new THREE.CylinderGeometry(0.072, 0.06, 0.36, 12), hoodie, 0, -0.18, 0);
    elbow.add(fore);
    const cuff = part(new THREE.CylinderGeometry(0.068, 0.068, 0.09, 12), hoodieDark, 0, -0.34, 0);
    elbow.add(cuff);
    const hand = part(new THREE.SphereGeometry(0.075, 12, 10), skin, 0, -0.44, 0.01);
    hand.scale.set(0.85, 1.15, 0.95); elbow.add(hand);
    for (let i = 0; i < 4; i++) { // fingers curled around a grip
      const f = part(new THREE.CylinderGeometry(0.017, 0.015, 0.09, 6), skin,
        -0.045 + i * 0.03, -0.5, 0.045);
      f.rotation.x = 1.15; elbow.add(f);
    }
    return { shoulder, elbow, hand, side };
  }
  const armL = arm(-1), armR = arm(1);

  const neck = part(new THREE.CylinderGeometry(0.075, 0.09, 0.16, 12), skin, 0, 0.78, 0);
  torso.add(neck);
  const head = new THREE.Group(); head.position.y = 0.98; torso.add(head);
  const skull = part(new THREE.SphereGeometry(0.205, 24, 20), skin, 0, 0.05, 0);
  skull.scale.set(0.92, 1.08, 0.98); head.add(skull);
  const jaw = part(new THREE.SphereGeometry(0.15, 18, 14), skin, 0, -0.09, 0.035);
  jaw.scale.set(0.88, 0.8, 0.9); head.add(jaw);
  for (const s of [-1, 1]) {
    const ear = part(new THREE.SphereGeometry(0.045, 10, 8), skin, 0.185 * s, 0.03, 0);
    ear.scale.set(0.45, 1, 0.7); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), mat(0x2a1c12, 0.35));
    eye.position.set(0.072 * s, 0.075, 0.185); head.add(eye);
    const brow = part(new THREE.BoxGeometry(0.075, 0.016, 0.02), hairMat, 0.074 * s, 0.125, 0.19);
    brow.rotation.z = -0.08 * s; head.add(brow);
  }
  const nose = part(new THREE.SphereGeometry(0.038, 12, 10), skin, 0, 0.005, 0.2);
  nose.scale.set(0.8, 1.25, 0.9); head.add(nose);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 8, 18, Math.PI * 0.85),
    mat(0xa9604f, 0.6));
  mouth.position.set(0, -0.085, 0.172);
  mouth.rotation.z = Math.PI * 1.07;
  head.add(mouth);
  const hair = part(new THREE.SphereGeometry(0.212, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat, 0, 0.075, -0.012);
  hair.scale.set(0.94, 1.05, 1); head.add(hair);
  const capTop = part(new THREE.SphereGeometry(0.225, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.46), capMat, 0, 0.11, 0.005);
  capTop.scale.set(0.96, 0.92, 1.02); head.add(capTop);
  const brim = part(new THREE.CylinderGeometry(0.21, 0.23, 0.025, 24, 1, false, -0.75, 1.5), capMat, 0, 0.145, 0.1);
  brim.scale.set(1, 1, 1.35); brim.rotation.x = 0.1; head.add(brim);
  const capButton = part(new THREE.SphereGeometry(0.035, 10, 8), mat(0xc9553e, 0.7), 0, 0.315, 0.005);
  head.add(capButton);

  // fishing rod gripped in the right hand: the rod group lives at the hand
  // itself, so the grip can never drift away from the palm while moving.
  const rodGroup = new THREE.Group();
  rodGroup.position.set(0, -0.44, 0.03);
  armR.elbow.add(rodGroup);
  const grip = part(new THREE.CylinderGeometry(0.028, 0.032, 0.34, 10), mat(0x8a5a33, 0.8), 0, 0.1, 0);
  rodGroup.add(grip);
  const reel = part(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), mat(0x39434e, 0.35), 0.02, 0.02, 0.07);
  reel.rotation.z = Math.PI / 2; rodGroup.add(reel);
  const spool = part(new THREE.CylinderGeometry(0.052, 0.052, 0.065, 16), mat(0xc8ccd2, 0.3), 0.02, 0.02, 0.07);
  spool.rotation.z = Math.PI / 2; rodGroup.add(spool);
  const rodMat = mat(0x2e4a56, 0.45);
  let prev = new THREE.Vector3(0, 0.24, 0);
  const rodSegs = [];
  for (let i = 0; i < 6; i++) {
    const len = 0.52 - i * 0.045;
    const seg = part(new THREE.CylinderGeometry(0.016 - i * 0.0018, 0.019 - i * 0.0018, len, 8), rodMat);
    seg.position.copy(prev).y += len / 2;
    rodGroup.add(seg); rodSegs.push(seg);
    prev = prev.clone(); prev.y += len;
    const guide = new THREE.Mesh(new THREE.TorusGeometry(0.03 - i * 0.003, 0.006, 6, 14),
      mat(0xb9c0c8, 0.35));
    guide.position.copy(prev); guide.position.z += 0.025;
    rodGroup.add(guide);
  }
  const rodTip = new THREE.Object3D();
  rodTip.position.copy(prev);
  rodGroup.add(rodTip);

  const api = { group: g, hips, torso, head, legL, legR, armL, armR, rodGroup, rodTip, spool };
  // Point the rod at a pitch in torso space (0 = straight up, + = tipped
  // forward toward facing +z), compensating shoulder+elbow so the rod angle
  // stays natural whatever the arm is doing. Grip stays in the palm.
  api.holdRod = (pitch, roll = 0) => {
    if (rodGroup.parent !== armR.elbow) {
      armR.elbow.add(rodGroup);
      rodGroup.position.set(0, -0.44, 0.03);
    }
    rodGroup.rotation.set(
      pitch - armR.shoulder.rotation.x - armR.elbow.rotation.x, 0, roll);
  };
  // Lay the rod flat inside the boat while rowing: butt by the stern seat,
  // tip toward the bow, resting along the starboard floorboards. It is a
  // visible object in the boat, never in the rower's hands.
  api.stowRod = (boatGroup) => {
    const parent = boatGroup || torso;
    if (rodGroup.parent !== parent) parent.add(rodGroup);
    if (boatGroup) {
      rodGroup.position.set(0.58, 0.3, 1.95);
      rodGroup.rotation.set(-Math.PI / 2 + 0.04, 0, 0.06);
    } else {
      rodGroup.position.set(0.44, 0.02, 0.55);
      rodGroup.rotation.set(1.62, 0, -0.1);
    }
  };
  // Analytic two-bone IK with a fixed elbow pole (out, down, slightly back).
  // Unlike iterative CCD this can never flip or wind the arm through 360
  // degrees: the elbow always lands on the same human side of the
  // shoulder->hand line, and joint angles stay inside human ranges.
  const _target = new THREE.Vector3(), _shoulderW = new THREE.Vector3();
  const _elbowW = new THREE.Vector3(), _pole = new THREE.Vector3();
  const _dir = new THREE.Vector3(), _bend = new THREE.Vector3();
  const _qUpper = new THREE.Quaternion(), _qFore = new THREE.Quaternion();
  const _qParent = new THREE.Quaternion(), _down = new THREE.Vector3(0, -1, 0);
  const L1 = 0.4, L2 = 0.44; // shoulder->elbow, elbow->palm
  api.reachHand = (arm, targetWorld) => {
    g.updateMatrixWorld(true);
    arm.shoulder.getWorldPosition(_shoulderW);
    _target.copy(targetWorld);
    _dir.copy(_target).sub(_shoulderW);
    // clamp reach so the elbow keeps a human bend (never straight-locked,
    // never folded back on itself)
    const dist = THREE.MathUtils.clamp(_dir.length(), 0.2, L1 + L2 - 0.045);
    _dir.normalize();
    _target.copy(_shoulderW).addScaledVector(_dir, dist);
    // elbow position from the law of cosines, offset toward the pole
    const along = (L1 * L1 - L2 * L2 + dist * dist) / (2 * dist);
    const lift = Math.sqrt(Math.max(0, L1 * L1 - along * along));
    _pole.set(arm.side * 0.85, -1, -0.38).applyQuaternion(g.quaternion).normalize();
    _bend.copy(_pole).addScaledVector(_dir, -_pole.dot(_dir));
    if (_bend.lengthSq() < 1e-6) _bend.set(arm.side, 0, 0).applyQuaternion(g.quaternion);
    _bend.normalize();
    _elbowW.copy(_shoulderW).addScaledVector(_dir, along).addScaledVector(_bend, lift);
    // aim upper arm (local -Y) at the elbow, forearm (local -Y) at the palm
    _qUpper.setFromUnitVectors(_down,
      _elbowW.clone().sub(_shoulderW).normalize());
    _qFore.setFromUnitVectors(_down,
      _target.clone().sub(_elbowW).normalize());
    arm.shoulder.parent.getWorldQuaternion(_qParent);
    arm.shoulder.quaternion.copy(_qParent.clone().invert().multiply(_qUpper));
    arm.elbow.quaternion.copy(_qUpper.clone().invert().multiply(_qFore));
    g.updateMatrixWorld(true);
  };
  // Clean pose reset for every mode transition (board, step ashore, start /
  // stop fishing) so no IK rotation can leak into walking or fishing poses.
  api.resetPose = () => {
    for (const arm of [armL, armR]) {
      arm.shoulder.rotation.set(0, 0, arm.side * -0.08);
      arm.elbow.rotation.set(-0.25, 0, 0);
    }
    for (const leg of [legL, legR]) {
      leg.hip.rotation.set(0, 0, 0);
      leg.knee.rotation.set(0, 0, 0);
    }
    torso.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0);
    hips.position.y = 0.98;
  };
  // Joint angles in degrees for tests: elbow bend + shoulder swing.
  api.jointAngles = () => {
    const bend = (arm) => {
      const a = new THREE.Vector3(0, -1, 0).applyQuaternion(arm.shoulder.quaternion);
      const b = new THREE.Vector3(0, -1, 0)
        .applyQuaternion(arm.shoulder.quaternion.clone().multiply(arm.elbow.quaternion));
      return THREE.MathUtils.radToDeg(a.angleTo(b));
    };
    const swing = (arm) => THREE.MathUtils.radToDeg(
      new THREE.Vector3(0, -1, 0).applyQuaternion(arm.shoulder.quaternion)
        .angleTo(new THREE.Vector3(0, -1, 0)));
    return {
      elbowL: bend(armL), elbowR: bend(armR),
      shoulderL: swing(armL), shoulderR: swing(armR),
    };
  };
  api.handWorld = (arm, out) => arm.hand.getWorldPosition(out);
  api.setWalk = (phase, amount) => {
    const s = Math.sin(phase) * amount;
    legL.hip.rotation.set(s * 0.72, 0, 0); legR.hip.rotation.set(-s * 0.72, 0, 0);
    legL.knee.rotation.set(Math.max(0, -Math.cos(phase)) * amount * 0.85, 0, 0);
    legR.knee.rotation.set(Math.max(0, Math.cos(phase)) * amount * 0.85, 0, 0);
    // left arm swings free; right arm stays bent, carrying the rod steady
    armL.shoulder.rotation.set(-s * 0.55, 0, 0.1);
    armR.shoulder.rotation.set(-0.34 + s * 0.1, 0, -0.14);
    armL.elbow.rotation.set(-0.35 - Math.max(0, s) * 0.4, 0, 0);
    armR.elbow.rotation.set(-0.78 + Math.cos(phase) * 0.05 * amount, 0, 0);
    hips.position.y = 0.98 + Math.abs(Math.cos(phase)) * 0.045 * amount;
    torso.rotation.set(0.07 * amount, s * 0.09, 0);
    api.holdRod(0.62 + Math.sin(phase * 2) * 0.035 * amount, -0.06);
  };
  api.setIdle = (t) => {
    for (const leg of [legL, legR]) { leg.hip.rotation.set(leg.hip.rotation.x * 0.8, 0, 0); leg.knee.rotation.set(leg.knee.rotation.x * 0.8, 0, 0); }
    armL.shoulder.rotation.set(-0.42 + Math.sin(t * 1.4) * 0.03, 0, 0.42); // left hand rests on the reel
    armR.shoulder.rotation.set(-0.3, 0, -0.14);
    armL.elbow.rotation.set(-0.85, 0, 0); armR.elbow.rotation.set(-0.78, 0, 0);
    hips.position.y = 0.98 + Math.sin(t * 1.7) * 0.008;
    torso.rotation.set(0.02, Math.sin(t * 0.5) * 0.04, 0);
    api.holdRod(0.58 + Math.sin(t * 1.7) * 0.015, -0.05);
  };
  // rowPhase is the SAME phase that drives the oars in main.js, so hands,
  // handles and blades move as one stroke: catch (lean fwd, arms reach,
  // blades dip) -> pull (lean back, elbows draw in) -> recovery (blades lift).
  api.setSit = (t, rowing, rowPhase = 0, boatGroup = null) => {
    legL.hip.rotation.set(-1.35, 0, 0); legR.hip.rotation.set(-1.35, 0, 0);
    legL.knee.rotation.set(1.25, 0, 0); legR.knee.rotation.set(1.25, 0, 0);
    // phase 0 = catch (lean fwd, arms reach, blades dip), pi = finish
    // (lean back, elbows drawn in, blades lift), then recovery swings back.
    const reach = rowing ? Math.cos(rowPhase) : 0;
    const pull = rowing ? Math.max(0, Math.sin(rowPhase)) : 0;
    torso.rotation.set(0.08 + reach * 0.18, 0, 0);
    armL.shoulder.rotation.set(-0.95 - reach * 0.3, 0, 0.1);
    armR.shoulder.rotation.set(-0.95 - reach * 0.3, 0, -0.1);
    armL.elbow.rotation.set(-0.3 - pull * 0.62, 0, 0);
    armR.elbow.rotation.set(-0.3 - pull * 0.62, 0, 0);
    hips.position.y = 0.62;
    api.stowRod(boatGroup);
  };
  api.setFishing = (phase, amount) => {
    // phase: 'aim' | 'charge' | 'wait' | 'reel'; amount 0..1
    legL.hip.rotation.set(0.16, 0, 0); legR.hip.rotation.set(-0.2, 0, 0);
    legL.knee.rotation.set(0.1, 0, 0); legR.knee.rotation.set(0.16, 0, 0);
    hips.position.y = 0.96;
    if (phase === 'charge') {
      torso.rotation.set(-0.16 - amount * 0.22, 0, 0);
      armR.shoulder.rotation.set(-0.7 - amount * 1.15, 0, -0.14);
      armL.shoulder.rotation.set(-0.5 - amount * 0.8, 0, 0.42);
      armR.elbow.rotation.set(-0.5, 0, 0); armL.elbow.rotation.set(-0.7, 0, 0);
      api.holdRod(0.95 - amount * 1.9); // wind back over the shoulder
    } else if (phase === 'reel') {
      torso.rotation.set(-0.1 - amount * 0.24, 0, 0);
      armR.shoulder.rotation.set(-0.95, 0, -0.14);
      armL.shoulder.rotation.set(-0.75 + Math.sin(performance.now() * 0.02) * 0.16, 0, 0.46); // left hand cranks the reel
      armR.elbow.rotation.set(-0.62, 0, 0); armL.elbow.rotation.set(-0.9, 0, 0);
      api.holdRod(0.98 - amount * 0.42); // loaded rod bends back under tension
      spool.rotation.x += 0.35;
    } else {
      torso.rotation.set(0.03, 0, 0);
      armR.shoulder.rotation.set(-0.82, 0, -0.14);
      armL.shoulder.rotation.set(-0.55, 0, 0.44);
      armR.elbow.rotation.set(-0.58, 0, 0); armL.elbow.rotation.set(-0.78, 0, 0);
      api.holdRod(0.95);
    }
  };
  return api;
}

export function buildBoat() {
  const wood = mat(0xffffff, 0.82, woodTexture());
  const woodDark = mat(0xffffff, 0.88, woodTexture('#6e4525', '#472a12', '#8f5f36'));
  const paint = mat(0x35606e, 0.55);
  const paintTrim = mat(0xd8c9a3, 0.6);
  const g = new THREE.Group();

  // Natural lake rowboat hull: lofted from cross-sections, bow (-z) tapering
  // to a stem, stern transom, flared sides, keel, gunwale following the sheer.
  const sections = [
    // z, halfWidth, keelY, sheerY
    [-2.45, 0.06, 0.52, 1.02], [-2.1, 0.42, 0.18, 0.94], [-1.5, 0.78, 0.02, 0.86],
    [-0.6, 0.96, -0.08, 0.82], [0.5, 1.0, -0.1, 0.82], [1.5, 0.96, -0.04, 0.84],
    [2.25, 0.84, 0.14, 0.9],
  ];
  function hullPoint(sec, t) { // t -1..1 across, port sheer -> keel -> starboard sheer
    const [z, hw, keelY, sheerY] = sec;
    const a = Math.abs(t);
    const x = Math.sign(t) * hw * Math.pow(Math.sin(a * Math.PI / 2), 0.72);
    const y = keelY + (sheerY - keelY) * Math.pow(a, 1.65);
    return [x, y, z];
  }
  {
    const across = 13, positions = [], uvs = [], index = [];
    sections.forEach((sec, si) => {
      for (let i = 0; i < across; i++) {
        const t = -1 + (i / (across - 1)) * 2;
        positions.push(...hullPoint(sec, t));
        uvs.push((t + 1) * 1.6, si * 0.85);
      }
    });
    for (let si = 0; si < sections.length - 1; si++) {
      for (let i = 0; i < across - 1; i++) {
        const a = si * across + i, b = a + across;
        index.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const hull = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      map: woodTexture('#7d5a38', '#54381c', '#a67c4e'), roughness: 0.72,
      metalness: 0.02, side: THREE.DoubleSide }));
    hull.castShadow = hull.receiveShadow = true;
    g.add(hull);
    // painted outer band along the sheer + keel strip
    for (const s of [-1, 1]) {
      const pts = sections.map((sec) => {
        const [x, y, z] = hullPoint(sec, s);
        return new THREE.Vector3(x * 1.01, y + 0.015, z);
      });
      const rail = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.055, 8), paintTrim);
      rail.castShadow = true;
      g.add(rail);
      const stripePts = sections.map((sec) => {
        const [x, y, z] = hullPoint(sec, s * 0.86);
        return new THREE.Vector3(x * 1.015, y, z);
      });
      const stripe = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stripePts), 32, 0.045, 8), paint);
      g.add(stripe);
    }
    const keelPts = sections.map((sec) => new THREE.Vector3(0, sec[2] - 0.035, sec[0]));
    const keel = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(keelPts), 24, 0.05, 8), woodDark);
    g.add(keel);
  }
  // transom stern, floor boards, ribs, thwart seats, bow deck
  const transom = part(new THREE.BoxGeometry(1.62, 0.78, 0.09), wood, 0, 0.52, 2.27);
  transom.rotation.x = 0.1; g.add(transom);
  for (let i = 0; i < 5; i++) {
    const board = part(new THREE.BoxGeometry(0.26, 0.05, 3.7), i % 2 ? wood : woodDark,
      -0.56 + i * 0.28, 0.16, 0.25);
    g.add(board);
  }
  for (const z of [-1.35, -0.35, 0.72, 1.7]) {
    for (const s of [-1, 1]) {
      const rib = part(new THREE.BoxGeometry(0.07, 0.62, 0.09), woodDark, s * 0.8, 0.48, z);
      rib.rotation.z = -s * 0.5;
      g.add(rib);
    }
  }
  for (const [z, w] of [[-1.15, 1.34], [0.35, 1.72], [1.55, 1.6]]) {
    const seat = part(new THREE.BoxGeometry(w, 0.08, 0.44), wood, 0, 0.68, z);
    g.add(seat);
    for (const s of [-1, 1]) {
      const leg = part(new THREE.BoxGeometry(0.08, 0.5, 0.36), woodDark, s * (w / 2 - 0.14), 0.4, z);
      g.add(leg);
    }
  }
  const bowDeck = part(new THREE.CylinderGeometry(0.62, 0.3, 0.07, 3), wood, 0, 0.9, -1.95);
  bowDeck.rotation.y = Math.PI; bowDeck.scale.set(1, 1, 1.5);
  g.add(bowDeck);
  const bowPost = part(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 8), woodDark, 0, 1.08, -2.38);
  bowPost.rotation.x = 0.42; g.add(bowPost);
  const lanternBall = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
  lanternBall.position.set(0, 1.44, -2.48); g.add(lanternBall);
  const boatLight = new THREE.PointLight(0xffbe78, 1.15, 12, 1.8);
  boatLight.position.copy(lanternBall.position); g.add(boatLight);
  // Oars pivot on oarlocks at the gunwale beside the rowing thwart (z=0.35).
  // Handles reach inboard to the rower's hands; blades reach the water.
  const oars = [];
  for (const s of [-1, 1]) {
    const oar = new THREE.Group();
    oar.position.set(s * 0.98, 0.88, 0.35);
    const shaft = part(new THREE.CylinderGeometry(0.026, 0.034, 3.15, 9), wood, s * 0.7, 0, 0);
    shaft.rotation.z = Math.PI / 2;
    oar.add(shaft);
    const grip = part(new THREE.CylinderGeometry(0.042, 0.042, 0.46, 9),
      mat(0x5d3a1e, 0.85), s * -0.72, 0, 0);
    grip.rotation.z = Math.PI / 2;
    oar.add(grip);
    const blade = part(new THREE.BoxGeometry(0.82, 0.03, 0.26), woodDark, s * 2.45, 0, 0);
    oar.add(blade);
    const bladeTip = new THREE.Object3D();
    bladeTip.position.set(s * 2.8, 0, 0);
    oar.add(bladeTip);
    const lock = part(new THREE.TorusGeometry(0.07, 0.02, 6, 14), mat(0x39434e, 0.4), 0, 0, 0);
    lock.rotation.y = Math.PI / 2;
    oar.add(lock);
    const lockPost = part(new THREE.CylinderGeometry(0.025, 0.03, 0.18, 7), mat(0x39434e, 0.4), 0, -0.1, 0);
    oar.add(lockPost);
    oar.userData = { side: s, bladeTip, grip };
    g.add(oar); oars.push(oar);
  }
  const crate = part(new THREE.BoxGeometry(0.58, 0.46, 0.58), wood, -0.4, 0.44, 1.78);
  crate.rotation.y = 0.3; g.add(crate);
  const bucket = part(new THREE.CylinderGeometry(0.23, 0.18, 0.38, 14), mat(0xb9c0c8, 0.4), 0.46, 0.38, 1.74);
  g.add(bucket);
  return { group: g, oars, boatLight };
}

export function buildFish(species, size = 1) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    map: scaleTexture(species.color), color: 0xffffff, roughness: 0.32, metalness: 0.22 });
  const finMat = new THREE.MeshStandardMaterial({
    color: species.fin, roughness: 0.5, transparent: true, opacity: 0.82, side: THREE.DoubleSide });
  const body = part(new THREE.SphereGeometry(0.5, 22, 16), bodyMat);
  body.scale.set(0.52, 0.78, 1.55);
  g.add(body);
  const belly = part(new THREE.SphereGeometry(0.46, 18, 12), mat(0xf2ead8, 0.45), 0, -0.14, 0.05);
  belly.scale.set(0.46, 0.6, 1.4); g.add(belly);
  const head = part(new THREE.SphereGeometry(0.34, 18, 14), bodyMat, 0, 0.02, 0.62);
  head.scale.set(0.72, 0.88, 0.95); g.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mat(0x14100c, 0.25));
    eye.position.set(0.19 * s, 0.13, 0.82); g.add(eye);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    glint.position.set(0.215 * s, 0.165, 0.865); g.add(glint);
    const pec = part(new THREE.ConeGeometry(0.17, 0.42, 8), finMat, 0.3 * s, -0.16, 0.34);
    pec.scale.set(0.22, 1, 0.75);
    pec.rotation.z = s * 1.15; pec.rotation.x = 0.5;
    g.add(pec);
  }
  const dorsal = part(new THREE.ConeGeometry(0.3, 0.55, 8), finMat, 0, 0.48, -0.08);
  dorsal.scale.set(0.16, 1, 1.5); dorsal.rotation.x = -0.35; g.add(dorsal);
  const tailPivot = new THREE.Group(); tailPivot.position.z = -0.72; g.add(tailPivot);
  for (const s of [-1, 1]) {
    const lobe = part(new THREE.ConeGeometry(0.26, 0.62, 8), finMat, 0, 0.17 * s, -0.26);
    lobe.scale.set(0.14, 1, 0.8);
    lobe.rotation.x = Math.PI / 2 + s * 0.55;
    tailPivot.add(lobe);
  }
  if (species.stripes) {
    for (let i = 0; i < 4; i++) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.4 - Math.abs(i - 1.5) * 0.045, 0.035, 8, 22),
        mat(species.fin, 0.5));
      band.position.z = 0.42 - i * 0.3;
      band.scale.set(0.68, 1, 1);
      g.add(band);
    }
  }
  g.scale.setScalar(size);
  g.userData.tail = tailPivot;
  return g;
}

export function buildBobber() {
  const g = new THREE.Group();
  const lower = part(new THREE.SphereGeometry(0.11, 14, 10), mat(0xf4f1e8, 0.4), 0, -0.03, 0);
  const upper = part(new THREE.SphereGeometry(0.105, 14, 10), mat(0xd8433a, 0.4), 0, 0.045, 0);
  upper.scale.y = 0.75;
  const stem = part(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 6), mat(0xffd166, 0.5), 0, 0.19, 0);
  g.add(lower, upper, stem);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.3, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = -0.06;
  g.add(ring);
  g.userData.ring = ring;
  return g;
}
