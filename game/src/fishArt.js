// Procedural fish portraits: every species gets its own silhouette, fins,
// pattern and palette, drawn on canvas for the catch card and the journal.
// No image assets — each portrait is painted from the species data.

const SHAPES = {
  // len: body length, hgt: body depth, snout: pointiness, tail: fork depth,
  // dorsal: fin height, pattern: stripes|spots|patches|plain, extra features
  perch:     { len: 0.78, hgt: 0.42, snout: 0.35, tail: 0.5, dorsal: 0.5, pattern: 'stripes' },
  minnow:    { len: 0.62, hgt: 0.26, snout: 0.55, tail: 0.65, dorsal: 0.3, pattern: 'plain' },
  trout:     { len: 0.88, hgt: 0.36, snout: 0.6, tail: 0.55, dorsal: 0.38, pattern: 'spots' },
  pike:      { len: 1.0, hgt: 0.27, snout: 0.95, tail: 0.5, dorsal: 0.22, pattern: 'spots', jaw: true },
  carp:      { len: 0.84, hgt: 0.5, snout: 0.2, tail: 0.45, dorsal: 0.42, pattern: 'scales', whiskers: true },
  tuna:      { len: 0.96, hgt: 0.4, snout: 0.8, tail: 0.95, dorsal: 0.34, pattern: 'plain', crescent: true },
  koi:       { len: 0.86, hgt: 0.44, snout: 0.25, tail: 0.7, dorsal: 0.3, pattern: 'patches', whiskers: true },
  sturgeon:  { len: 1.0, hgt: 0.3, snout: 0.85, tail: 0.8, dorsal: 0.26, pattern: 'plates', whiskers: true },
  leviathan: { len: 0.98, hgt: 0.48, snout: 0.5, tail: 0.75, dorsal: 0.62, pattern: 'stripes', horns: true },
  goby:      { len: 0.6, hgt: 0.44, snout: 0.1, tail: 0.35, dorsal: 0.55, pattern: 'spots', round: true },
  darter:    { len: 0.66, hgt: 0.24, snout: 0.7, tail: 0.8, dorsal: 0.62, pattern: 'stripes' },
  salmon:    { len: 0.95, hgt: 0.38, snout: 0.72, tail: 0.62, dorsal: 0.34, pattern: 'spots', jaw: true },
  eel:       { len: 1.05, hgt: 0.17, snout: 0.45, tail: 0.18, dorsal: 0.16, pattern: 'plain' },
  catfish:   { len: 0.9, hgt: 0.34, snout: 0.12, tail: 0.55, dorsal: 0.4, pattern: 'spots', whiskers: true },
  lanternfish:{ len: 0.72, hgt: 0.46, snout: 0.3, tail: 0.7, dorsal: 0.72, pattern: 'spots', horns: true },
  rainveil:  { len: 0.9, hgt: 0.4, snout: 0.62, tail: 0.78, dorsal: 0.5, pattern: 'patches' },
};

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f),
    b = Math.min(255, (n & 255) * f);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawFishPortrait(canvas, species, locked = false) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  const sh = SHAPES[species.id] || SHAPES.perch;
  const body = locked ? '#33505e' : species.color;
  const fin = locked ? '#223842' : species.fin;
  const cx = W * 0.52, cy = H * 0.54;
  const L = W * 0.42 * sh.len;          // half length
  const D = H * 0.34 * (sh.hgt / 0.42); // half depth

  // soft water backdrop
  const bg = ctx.createRadialGradient(cx, cy, 8, cx, cy, W * 0.62);
  bg.addColorStop(0, 'rgba(120,200,220,0.34)');
  bg.addColorStop(1, 'rgba(120,200,220,0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(190,230,240,0.4)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, cy + D * 1.25 + i * 5, L * (0.55 + i * 0.22), 5 + i * 2.4, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  const noseX = cx + L, tailX = cx - L * 0.82;
  // tail fin (forked by species)
  ctx.fillStyle = shade(fin.startsWith('#') ? fin : '#445566', 1);
  ctx.beginPath();
  ctx.moveTo(tailX + L * 0.12, cy);
  ctx.quadraticCurveTo(tailX - L * 0.34, cy - D * (0.7 + sh.tail * 0.75),
    tailX - L * 0.42, cy - D * (0.95 + sh.tail * 0.55));
  ctx.quadraticCurveTo(tailX - L * 0.2, cy, tailX - L * 0.42, cy + D * (0.95 + sh.tail * 0.55));
  ctx.quadraticCurveTo(tailX - L * 0.34, cy + D * (0.7 + sh.tail * 0.75), tailX + L * 0.12, cy);
  ctx.fill();

  // dorsal + anal fins
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.moveTo(cx - L * 0.45, cy - D * 0.82);
  ctx.quadraticCurveTo(cx - L * 0.05, cy - D * (1.05 + sh.dorsal * 0.85), cx + L * 0.34, cy - D * 0.88);
  ctx.quadraticCurveTo(cx - L * 0.05, cy - D * 0.98, cx - L * 0.45, cy - D * 0.82);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - L * 0.5, cy + D * 0.8);
  ctx.quadraticCurveTo(cx - L * 0.18, cy + D * 1.28, cx + L * 0.1, cy + D * 0.9);
  ctx.quadraticCurveTo(cx - L * 0.2, cy + D * 0.95, cx - L * 0.5, cy + D * 0.8);
  ctx.fill();
  ctx.globalAlpha = 1;

  // body silhouette: pointed snout to round head by species
  const bodyPath = new Path2D();
  const snoutY = sh.jaw ? D * 0.12 : 0;
  bodyPath.moveTo(noseX, cy + snoutY);
  bodyPath.bezierCurveTo(
    cx + L * (0.72 - sh.snout * 0.18), cy - D * (1.02 - sh.snout * 0.22),
    cx + L * 0.18, cy - D * 1.06,
    cx - L * 0.3, cy - D * 0.86);
  bodyPath.bezierCurveTo(cx - L * 0.66, cy - D * 0.66, tailX, cy - D * 0.34, tailX, cy);
  bodyPath.bezierCurveTo(tailX, cy + D * 0.34, cx - L * 0.66, cy + D * 0.66, cx - L * 0.3, cy + D * 0.86);
  bodyPath.bezierCurveTo(
    cx + L * 0.18, cy + D * 1.06,
    cx + L * (0.72 - sh.snout * 0.18), cy + D * (1.02 - sh.snout * 0.22),
    noseX, cy + snoutY);

  const grad = ctx.createLinearGradient(0, cy - D, 0, cy + D);
  grad.addColorStop(0, shade(body, 0.72));
  grad.addColorStop(0.42, shade(body, 1.12));
  grad.addColorStop(0.78, shade(body, 1.3));
  grad.addColorStop(1, locked ? '#3d5a68' : '#f2ead8');
  ctx.fillStyle = grad;
  ctx.fill(bodyPath);

  // pattern, clipped to the body
  ctx.save();
  ctx.clip(bodyPath);
  if (!locked) {
    if (sh.pattern === 'stripes') {
      ctx.fillStyle = shade(fin, 0.9);
      ctx.globalAlpha = 0.55;
      for (let i = 0; i < 6; i++) {
        const x = cx + L * 0.55 - i * L * 0.24;
        ctx.beginPath();
        ctx.ellipse(x, cy, L * 0.055, D * 1.05, 0.22, 0, 6.3);
        ctx.fill();
      }
    } else if (sh.pattern === 'spots') {
      ctx.fillStyle = shade(fin, 0.8);
      ctx.globalAlpha = 0.6;
      let s = species.id.length * 37 + 11;
      const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let i = 0; i < 46; i++) {
        ctx.beginPath();
        ctx.arc(cx + (rnd() - 0.62) * L * 1.5, cy + (rnd() - 0.5) * D * 1.5,
          1.6 + rnd() * D * 0.09, 0, 6.3);
        ctx.fill();
      }
    } else if (sh.pattern === 'patches') {
      const cols = ['#ffffff', '#c93a22', '#f6c453'];
      let s = 4242;
      const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = cols[i % 3];
        ctx.globalAlpha = 0.88;
        ctx.beginPath();
        ctx.ellipse(cx + (rnd() - 0.55) * L * 1.45, cy + (rnd() - 0.5) * D * 1.25,
          L * (0.1 + rnd() * 0.16), D * (0.24 + rnd() * 0.3), rnd() * 3, 0, 6.3);
        ctx.fill();
      }
    } else if (sh.pattern === 'scales' || sh.pattern === 'plates') {
      ctx.strokeStyle = 'rgba(20,35,45,0.4)';
      ctx.lineWidth = 1.6;
      const r = D * (sh.pattern === 'plates' ? 0.34 : 0.24);
      for (let row = -3; row < 4; row++) {
        for (let col = -4; col < 5; col++) {
          ctx.beginPath();
          ctx.arc(cx + col * r * 1.5 + (row % 2) * r * 0.75, cy + row * r * 0.95, r, 0.2, Math.PI - 0.2);
          ctx.stroke();
        }
      }
      if (sh.pattern === 'plates') {
        ctx.fillStyle = 'rgba(230,238,240,0.75)';
        for (let i = 0; i < 7; i++) {
          ctx.beginPath();
          ctx.arc(cx + L * 0.5 - i * L * 0.2, cy - D * 0.55, 2.6, 0, 6.3);
          ctx.fill();
        }
      }
    }
    // lateral shine
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tailX + 4, cy + D * 0.08);
    ctx.quadraticCurveTo(cx, cy - D * 0.12, noseX - L * 0.18, cy);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(12,30,40,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke(bodyPath);

  // pectoral fin
  ctx.fillStyle = shade(fin, 1);
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx + L * 0.34, cy + D * 0.34);
  ctx.quadraticCurveTo(cx + L * 0.1, cy + D * 0.95, cx - L * 0.08, cy + D * 0.98);
  ctx.quadraticCurveTo(cx + L * 0.12, cy + D * 0.55, cx + L * 0.34, cy + D * 0.34);
  ctx.fill();
  ctx.globalAlpha = 1;

  // gill curve, eye, mouth
  ctx.strokeStyle = 'rgba(12,30,40,0.5)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx + L * 0.52, cy, D * 0.78, -1.15, 1.15);
  ctx.stroke();
  const eyeX = cx + L * 0.68, eyeY = cy - D * 0.3, eyeR = Math.max(4, D * 0.17);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, eyeR, 0, 6.3); ctx.fill();
  ctx.fillStyle = locked ? '#1c2c34' : '#241a10';
  ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.18, eyeY, eyeR * 0.58, 0, 6.3); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX + eyeR * 0.36, eyeY - eyeR * 0.32, eyeR * 0.2, 0, 6.3); ctx.fill();
  ctx.strokeStyle = 'rgba(12,30,40,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (sh.jaw) { // pike: long toothy jaw line
    ctx.moveTo(noseX, cy + D * 0.14);
    ctx.quadraticCurveTo(cx + L * 0.6, cy + D * 0.3, cx + L * 0.42, cy + D * 0.34);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) {
      const x = noseX - i * L * 0.09;
      ctx.beginPath();
      ctx.moveTo(x, cy + D * (0.16 + i * 0.03));
      ctx.lineTo(x - 3, cy + D * (0.3 + i * 0.03));
      ctx.lineTo(x - 6, cy + D * (0.16 + i * 0.03));
      ctx.fill();
    }
  } else {
    ctx.arc(noseX - L * 0.07, cy + D * 0.16, L * 0.075, -0.5, 1.5);
    ctx.stroke();
  }
  if (sh.whiskers && !locked) {
    ctx.strokeStyle = shade(fin, 0.9);
    ctx.lineWidth = 2;
    for (const dy of [0.1, 0.26]) {
      ctx.beginPath();
      ctx.moveTo(noseX - L * 0.05, cy + D * dy);
      ctx.quadraticCurveTo(noseX + L * 0.1, cy + D * (dy + 0.22), noseX + L * 0.02, cy + D * (dy + 0.5));
      ctx.stroke();
    }
  }
  if (sh.horns && !locked) {
    ctx.fillStyle = '#f6d98a';
    for (const dy of [-0.62, -0.4]) {
      ctx.beginPath();
      ctx.moveTo(cx + L * 0.6, cy + D * dy);
      ctx.quadraticCurveTo(cx + L * 0.44, cy + D * (dy - 0.42), cx + L * 0.3, cy + D * (dy - 0.5));
      ctx.quadraticCurveTo(cx + L * 0.48, cy + D * (dy - 0.16), cx + L * 0.52, cy + D * (dy + 0.1));
      ctx.fill();
    }
  }
  if (locked) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `800 ${Math.round(H * 0.34)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('?', cx, cy + H * 0.12);
  }
}
