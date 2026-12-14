// Procedural canvas textures: wood, grass, rock, sand, bark, leaves, cloth, scales.
// Everything is painted in code at load time, so the game ships no image assets.

function makeCanvas(size, painter) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  painter(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let seed = 1234567;
function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function speckle(ctx, size, count, colors, rMin, rMax, alpha) {
  for (let i = 0; i < count; i++) {
    ctx.globalAlpha = alpha * (0.4 + rnd() * 0.6);
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    const r = rMin + rnd() * (rMax - rMin);
    ctx.beginPath();
    ctx.ellipse(rnd() * size, rnd() * size, r, r * (0.5 + rnd()), rnd() * 3.2, 0, 6.3);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function woodTexture(base = '#8a5a33', dark = '#5d3a1e', light = '#b07c46') {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 3) {
      const w = Math.sin(y * 0.11) * 6 + Math.sin(y * 0.023) * 12;
      ctx.strokeStyle = rnd() > 0.5 ? dark : light;
      ctx.globalAlpha = 0.16 + rnd() * 0.22;
      ctx.lineWidth = 1 + rnd() * 2;
      ctx.beginPath();
      for (let x = 0; x <= s; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + w) * 2.2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 5; i++) { // knots
      const x = rnd() * s, y = rnd() * s;
      for (let r = 9; r > 1; r -= 2) {
        ctx.strokeStyle = dark; ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.ellipse(x, y, r * 1.5, r, 0.3, 0, 6.3); ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    speckle(ctx, s, 500, [dark, light], 0.6, 2.2, 0.25);
  });
}

export function grassTexture() {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#4a7a38'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 2600, ['#3c662c', '#5c8f45', '#6fa653', '#2f5524', '#87b364'], 1, 4.5, 0.55);
    ctx.lineWidth = 1;
    for (let i = 0; i < 1500; i++) { // blades
      const x = rnd() * s, y = rnd() * s, h = 4 + rnd() * 8;
      ctx.strokeStyle = ['#5c8f45', '#77aa58', '#3c662c'][(rnd() * 3) | 0];
      ctx.globalAlpha = 0.5 + rnd() * 0.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (rnd() - 0.5) * 4, y - h * 0.6, x + (rnd() - 0.5) * 7, y - h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

export function sandTexture() {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#cdb287'; ctx.fillRect(0, 0, s, s);
    speckle(ctx, s, 3200, ['#bfa273', '#e2cda0', '#a98f5f', '#efe0bb'], 0.5, 2.4, 0.6);
    for (let i = 0; i < 26; i++) { // ripple arcs
      ctx.strokeStyle = '#b39a68'; ctx.globalAlpha = 0.25; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(rnd() * s, rnd() * s, 14 + rnd() * 30, rnd() * 3, rnd() * 3 + 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

export function rockTexture() {
  return makeCanvas(512, (ctx, s) => {
    // layered stone: broad mineral bands, fractured facets, moss in the
    // crevices, pale lichen and wet darkening toward the base
    const base = ctx.createLinearGradient(0, 0, 0, s);
    base.addColorStop(0, '#7c828a'); base.addColorStop(0.55, '#666c73');
    base.addColorStop(1, '#4e545b');
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    for (let band = 0; band < 26; band++) { // sedimentary strata
      const y = rnd() * s, h = 5 + rnd() * 22;
      ctx.fillStyle = ['#596068', '#848b94', '#70767e', '#5d665f'][(rnd() * 4) | 0];
      ctx.globalAlpha = 0.2 + rnd() * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= s; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + band) * 5);
      ctx.lineTo(s, y + h); ctx.lineTo(0, y + h); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // fractured facet patches with a lit top edge and shadowed bottom edge
    for (let i = 0; i < 210; i++) {
      const x = rnd() * s, y = rnd() * s, r = 12 + rnd() * 42;
      const pts = [];
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * 6.3 + rnd() * 0.5;
        pts.push([x + Math.cos(a) * r * (0.6 + rnd() * 0.6),
          y + Math.sin(a) * r * (0.45 + rnd() * 0.5)]);
      }
      ctx.fillStyle = ['#757c85', '#5f666f', '#8a919a', '#686f78'][(rnd() * 4) | 0];
      ctx.globalAlpha = 0.34 + rnd() * 0.3;
      ctx.beginPath();
      pts.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.5; ctx.strokeStyle = '#3d4249'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.globalAlpha = 0.4; ctx.strokeStyle = '#aeb6bf';
      ctx.beginPath(); ctx.moveTo(pts[4][0], pts[4][1]); ctx.lineTo(pts[5][0], pts[5][1]);
      ctx.lineTo(pts[0][0], pts[0][1]); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, s, 1500, ['#4c5157', '#959da6', '#7e858d'], 0.7, 3.2, 0.5);
    // moss settling into cracks and the lower, damper stone
    for (let i = 0; i < 260; i++) {
      const x = rnd() * s, y = s * 0.35 + rnd() * s * 0.65, r = 3 + rnd() * 13;
      ctx.fillStyle = ['#4d6b3a', '#5f7f45', '#3c5a2e'][(rnd() * 3) | 0];
      ctx.globalAlpha = 0.18 + rnd() * 0.4;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.5, rnd() * 3, 0, 6.3); ctx.fill();
    }
    speckle(ctx, s, 240, ['#b9c0ae', '#98a48c'], 1, 4.5, 0.4); // lichen
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 52; i++) { // branching cracks
      let x = rnd() * s, y = rnd() * s;
      ctx.strokeStyle = '#343a41'; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let k = 0; k < 6; k++) { x += (rnd() - 0.5) * 52; y += rnd() * 34; ctx.lineTo(x, y); }
      ctx.stroke();
      ctx.strokeStyle = '#9aa2ab'; ctx.globalAlpha = 0.28;
      ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + 2, y - 26); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  });
}

export function barkTexture() {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = '#5a4030'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 5) {
      ctx.strokeStyle = rnd() > 0.5 ? '#42301f' : '#75563e';
      ctx.globalAlpha = 0.35 + rnd() * 0.4; ctx.lineWidth = 2 + rnd() * 4;
      ctx.beginPath();
      for (let y = 0; y <= s; y += 18) ctx.lineTo(x + Math.sin(y * 0.06 + x) * 3.4, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    speckle(ctx, s, 500, ['#42301f', '#86664a'], 1, 4, 0.4);
  });
}

export function leafTexture(deep = '#2e5d2a', mid = '#47793c', hi = '#6ea557') {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = deep; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 900; i++) {
      const x = rnd() * s, y = rnd() * s, r = 4 + rnd() * 9, a = rnd() * 6.3;
      ctx.fillStyle = [deep, mid, hi][(rnd() * 3) | 0];
      ctx.globalAlpha = 0.55 + rnd() * 0.45;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.45, a, 0, 6.3);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

export function clothTexture(base = '#4d6f8f') {
  return makeCanvas(128, (ctx, s) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, s, s);
    ctx.globalAlpha = 0.16;
    for (let i = 0; i < s; i += 3) {
      ctx.fillStyle = i % 6 ? '#000' : '#fff';
      ctx.fillRect(i, 0, 1, s); ctx.fillRect(0, i, s, 1);
    }
    ctx.globalAlpha = 1;
    speckle(ctx, s, 260, ['#00000022', '#ffffff22'], 0.5, 1.6, 0.5);
  });
}

export function scaleTexture(tint = '#7fb6c9') {
  return makeCanvas(512, (ctx, s) => {
    ctx.fillStyle = tint; ctx.fillRect(0, 0, s, s);
    const r = 17;
    for (let row = 0; row < s / r + 2; row++) {
      for (let col = -1; col < s / r + 1; col++) {
        const x = col * r * 1.35 + (row % 2) * r * 0.67, y = row * r * 0.82;
        const g = ctx.createRadialGradient(x, y - r * 0.4, 2, x, y, r * 1.25);
        g.addColorStop(0, 'rgba(255,255,255,0.5)');
        g.addColorStop(0.65, 'rgba(255,255,255,0.05)');
        g.addColorStop(1, 'rgba(0,20,30,0.42)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(x, y, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
        ctx.strokeStyle = 'rgba(0,25,40,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
      }
    }
  });
}

export function cloudSprite() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 42; i++) {
    const x = 34 + rnd() * 188, y = 46 + rnd() * 38, r = 15 + rnd() * 30;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, 'rgba(255,244,230,0.34)');
    g.addColorStop(1, 'rgba(255,244,230,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function glowSprite(inner = 'rgba(255,220,150,1)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, 'rgba(255,205,120,0.42)');
  g.addColorStop(1, 'rgba(255,205,120,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
