/* Mathlab — the 3D pet of the pet room («Бэхэн наалт» / ink sticker look, approved prototype 3D-C).
   Loaded lazily by Pet.live (js/pet.js) only when the pet room opens with a kind listed in KINDS; three.js r187 comes
   from vendor/three/r187 with import() at that moment. Every other screen keeps the 2D SVG.
   Three parts:
   - coverage: SHAPES / WEAR say which worn things the builder can draw. Pet.live asks supports(look) first and stays on
     the sticker when anything is missing: a 3D pet never appears with clothes left out.
   - make(THREE): the procedural builder. build(look) returns a rig of rigid parts; every solid is a closed mesh that
     overlaps its neighbours (print friendly), face marks and body patterns are flat decals on the surface. The look is a
     flat fill with one hard shadow step, a navy inverted-hull outline and a white sticker rim, in one draw call per part.
   - stage(env): one canvas and one renderer, the pose loop, the frame-time probe, pause and dispose.
   Safety: the input is Pet.look3d(): numbers and values of the catalogue tables only. Shader sources are the constants
   below; colours and seeds reach the GPU as numbers. Nothing here writes markup, builds a URL or evaluates text. */
(function () {
'use strict';
const MP = globalThis.MP, P3 = MP.Pet3D = {};
P3.KINDS = ['botgo'];
/* drop catalogue shapes (Pet.D type -> shape) and shop ids the botgo builder draws */
P3.SHAPES = { deel: ['deel', 'vest', 'cape'], hat: ['hat', 'crown', 'wreath'], tack: ['scarf', 'bell', 'saddle'], held: ['flag', 'balloon', 'wand'],
  khee: ['spots', 'dots', 'stripes', 'hearts', 'waves', 'ulzii', 'diamonds', 'stars'], aura: ['glow', 'sparkle', 'halo', 'orbit'], base: ['mat', 'stone', 'drum', 'cloud'], col: ['tri'] };
P3.WEAR = ['scarf', 'flower', 'glasses', 'bell', 'hat', 'cape', 'medal', 'deel', 'crown'];
const fin = x => typeof x === 'number' && isFinite(x);
const hexOK = s => typeof s === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(s);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
/* True only when every part of the look can be drawn: kind, growth numbers, colours, each worn shop id and drop shape. */
P3.supports = look => {
  if (!look || typeof look !== 'object' || !P3.KINDS.includes(look.kind)) return false;
  const d = look.dims, c = look.c;
  if (!d || !['hx', 'hy', 'hr', 'bx', 'by', 'brx', 'bry', 'hump', 'lw'].every(k => fin(d[k]) && d[k] > 0)) return false;
  if (!fin(look.t) || !fin(look.seed) || !c || !hexOK(c.body) || !hexOK(c.dark) || !hexOK(c.light)) return false;
  if (!Array.isArray(look.wear) || !look.wear.every(w => P3.WEAR.includes(w))) return false;
  return Array.isArray(look.dd) && look.dd.every(x => x && has(P3.SHAPES, x.ty) && P3.SHAPES[x.ty].includes(x.sh) && [x.c1, x.c2, x.c3, x.tr].every(hexOK) && [x.t, x.s, x.v, x.rs].every(fin));
};
/* live resources, for the leak test: every count returns to zero after stage.dispose() */
P3.live = { geo: 0, mat: 0, gl: 0, on: 0, raf: 0, obs: 0, tm: 0 };
const track = (o, k) => { let on = true; P3.live[k]++; o.addEventListener('dispose', () => { if (on) { on = false; P3.live[k]--; } }); return o; };
P3.T = null;
// The folder name carries the version: vercel.json serves it as immutable for a year, so an upgrade must use a new folder.
P3.load = () => P3.T ? Promise.resolve(P3.T) : import('../vendor/three/r187/three.module.js').then(m => (P3.T = m));

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const INK = '#1b2a6b', RED = '#e0353a', YEL = '#ffc53d', PINK = '#ff8fa3', GOLD = '#f0b429', BLUE = '#2f6fd6', HOOF = '#6b4423', WHITE = '#ffffff', BORTS = '#9a5f38', ZZZ = '#7f8fc4';
const h2 = h => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); };
const mixHex = (a, b, t) => { const A = h2(a), B = h2(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
// same generator as js/pet.js, so seeded patterns land where the sticker has them
const rng = seed => { let a = (seed | 0) || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const EPS = 0.006, HB = 0.2; // decal lift per layer; depth bias that keeps the head in front of the body, like the sticker's layers
const PX = 1 / 80, GROUND = 182; // the sticker's 220 x 200 drawing units -> world units; its ground line

/* Growth: the sticker's own numbers (Pet.look3d().dims, cute variant) turned into world sizes. */
function dimsOf(look) {
  const d = look.dims, a = d.hr * PX, bl = d.brx * PX, bh = d.bry * PX;
  return { t: look.t, F: look.F | 0, polish: look.polish | 0, a, hs: a / 0.6, bl, bh, bw: (0.2 * d.brx + 0.7 * d.bry) * PX, legVis: (GROUND - d.by - d.bry) * PX, lr: d.lw * PX * 0.62,
    hump: d.hump * PX, hx: (d.hx - d.bx) * PX, bodyY: (GROUND - d.by) * PX, headY: (GROUND - d.hy) * PX };
}
/* The back is one contour: two humps and a valley (u = x / bl along the body; peaks and widths follow the sticker's path). */
const HUMPS = [[-0.4, 1], [0.2, 0.92]], HUMP_W = 0.25, VALLEY_U = -0.1;
// flat-topped mounds (a cubic falloff), not spikes; the factor at the end closes the surface exactly at both poles
const humpAt = u => { let s = 0; for (const [c, k] of HUMPS) s += k * Math.exp(-(Math.abs((u - c) / HUMP_W) ** 3)); return s * Math.min(1, (1 - u * u) * 4); };
const VALLEY = humpAt(VALLEY_U);
/* Torso surface: an ellipsoid with its poles on the long axis; ps runs around the body (0 = the top line, + towards +z).
   cap limits the hump height: clothes follow the body up to the valley and let both humps stand out above them. */
function torsoAt(D, u, ps, cap) {
  const r = Math.sqrt(Math.max(0, 1 - u * u)), c = Math.cos(ps); let h = humpAt(u); if (cap != null) h = Math.min(h, cap);
  return [u * D.bl, D.bh * r * c + D.hump * h * (c > 0 ? c * Math.sqrt(c) : 0), D.bw * r * Math.sin(ps)];
}
function torsoPN(D, u, ps, cap) {
  const e = 1e-3, p = torsoAt(D, u, ps, cap), a = torsoAt(D, u + e, ps, cap), b = torsoAt(D, u - e, ps, cap), c = torsoAt(D, u, ps + e, cap), d = torsoAt(D, u, ps - e, cap);
  const ux = a[0] - b[0], uy = a[1] - b[1], uz = a[2] - b[2], vx = c[0] - d[0], vy = c[1] - d[1], vz = c[2] - d[2];
  let n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(n[0], n[1], n[2]) || 1, out = n[1] * Math.cos(ps) + n[2] * Math.sin(ps) < 0 ? -1 : 1;
  n = n.map(q => q / l * out); return { p, n };
}

P3.make = function (THREE) {
  const V3 = THREE.Vector3, M4 = THREE.Matrix4;
  const LIN = {}, lin = h => LIN[h] || (LIN[h] = (c => [c.r, c.g, c.b])(new THREE.Color(h.length === 4 ? mixHex(h, h, 0) : h)));
  const shadeOf = h => mixHex(h, INK, 0.2);

  /* ---------- materials: a tiny two-tone sticker shader (constants only) ---------- */
  const U = { uInk: { value: 0.054 }, uRim: { value: 0.058 }, uInkBias: { value: -0.03 }, uInkCol: { value: new THREE.Color(INK) }, uRimCol: { value: new THREE.Color(WHITE) },
    uLight: { value: new V3(-0.42, 0.8, 0.43).normalize() }, uStep: { value: -0.16 }, uGloss: { value: 1 }, uLayer: { value: 1 } };
  const VS = `
attribute vec3 aShade; attribute vec4 aMeta; attribute vec2 aW;
uniform float uInk, uRim, uInkBias, uLayer;
varying vec3 vCol, vShd, vN; varying vec4 vMeta;
void main() {
  vec3 p = position; float sh = aMeta.x;
  if (sh > 1.5) p += normal * (uInk * aW.x + uRim); else if (sh > 0.5) p += normal * uInk * aW.x;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float bias = aMeta.w * uLayer + (sh > 0.5 ? uInkBias + aW.y : 0.0);
  if (sh > 1.5) gl_Position.z = gl_Position.w * 0.9996;
  else if (bias != 0.0) { vec4 c2 = projectionMatrix * (mv + vec4(0.0, 0.0, bias, 0.0)); gl_Position.z = c2.z / c2.w * gl_Position.w; }
  vN = normalize(normalMatrix * normal); vCol = color; vShd = aShade; vMeta = aMeta;
}`;
  const FS = `
uniform vec3 uInkCol, uRimCol, uLight; uniform float uStep, uGloss;
varying vec3 vCol, vShd, vN; varying vec4 vMeta;
void main() {
  vec3 c; float sh = vMeta.x;
  if (sh > 1.5) c = uRimCol;
  else if (sh > 0.5) c = uInkCol;
  else if (vMeta.z > 0.5) c = vCol;
  else {
    vec3 n = normalize(vN);
    float d = dot(n, uLight), fw = fwidth(d) * 0.8 + 1e-4;
    c = mix(vShd, vCol, smoothstep(uStep - fw, uStep + fw, d));
    if (vMeta.y > 0.5 && n.z > 0.0) {
      float ang = atan(n.y, -n.x);
      float a = clamp(ang, 0.62, 1.34);
      float dist = length(n.xy - 0.74 * vec2(-cos(a), sin(a)));
      float dd = length(n.xy - 0.74 * vec2(-cos(0.34), sin(0.34)));
      float f2 = fwidth(dist) + 1e-4;
      float g = max(1.0 - smoothstep(0.045 - f2, 0.045 + f2, dist), 1.0 - smoothstep(0.04 - f2, 0.04 + f2, dd));
      c = mix(c, mix(vCol, vec3(1.0), 0.66), g * uGloss);
    }
  }
  gl_FragColor = linearToOutputTexel(vec4(c, 1.0));
}`;
  const SHADOW_VS = 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const SHADOW_FS = 'void main(){ gl_FragColor = vec4(vec3(0.106, 0.165, 0.42) * 0.14, 0.14); }'; // premultiplied navy at 14 %, drawn before the pet
  const MAT = {
    ink: (() => { const m = track(new THREE.MeshBasicMaterial({ vertexColors: true }), 'mat'); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U); sh.vertexShader = VS; sh.fragmentShader = FS; }; m.customProgramCacheKey = () => 'mp-ink-1'; return m; })(),
    shadow: (() => { const m = track(new THREE.MeshBasicMaterial({ depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 'mat'); m.onBeforeCompile = sh => { sh.vertexShader = SHADOW_VS; sh.fragmentShader = SHADOW_FS; }; m.customProgramCacheKey = () => 'mp-shadow-1'; return m; })(),
    // Soft lights behind the pet (glow aura, the «Тэнгэрийн» ring): flat translucent colour, never written to depth.
    // Not "transparent": three draws transparent things after the solid ones, i.e. over the pet and its white rim.
    // A custom blend keeps it in the first pass (renderOrder -8), blended for a premultiplied canvas, and the pet is drawn on top.
    glow: track(new THREE.MeshBasicMaterial({ vertexColors: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), 'mat')
  };
  const newGeo = () => track(new THREE.BufferGeometry(), 'geo');

  /* ---------- primitives: { p: [x,y,z,...], i: [a,b,c,...] }, each a closed surface ---------- */
  const spow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  function grid(nr, nc, fn) {
    const p = [], i = [], W = nc + 1;
    for (let r = 0; r <= nr; r++) for (let c = 0; c <= nc; c++) p.push(...fn(r, c));
    for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const a = r * W + c, b = a + 1, d = a + W, e = d + 1; i.push(a, b, d, b, e, d); }
    return { p, i };
  }
  const ellipsoid = (rx, ry, rz, ws = 16, hs = 10, warp) => grid(hs, ws, (r, c) => {
    const ph = r / hs * Math.PI, th = c / ws * Math.PI * 2, s = Math.sin(ph), v = [rx * s * Math.cos(th), ry * Math.cos(ph), rz * s * Math.sin(th)];
    return warp ? warp(v[0], v[1], v[2]) : v;
  });
  const superEll = (a, b, c, n, ws = 24, hs = 14) => { const e = 2 / n; return grid(hs, ws, (r, cc) => { const ph = r / hs * Math.PI, th = cc / ws * Math.PI * 2, s = spow(Math.sin(ph), e); return [a * s * spow(Math.cos(th), e), b * spow(Math.cos(ph), e), c * s * spow(Math.sin(th), e)]; }); };
  const torus = (Rx, Rz, r, seg = 24, tub = 8) => grid(seg, tub, (i, j) => { const th = i / seg * Math.PI * 2, ph = j / tub * Math.PI * 2, k = r * Math.cos(ph); return [(Rx + k) * Math.cos(th), r * Math.sin(ph), (Rz + k) * Math.sin(th)]; });
  const lathe = (prof, seg = 20, sx = 1, sz = 1) => grid(prof.length - 1, seg, (i, j) => { const th = j / seg * Math.PI * 2; return [prof[i][0] * Math.cos(th) * sx, prof[i][1], prof[i][0] * Math.sin(th) * sz]; });
  function tube(pts, rFn, radial = 10, segs = 6, capN = 3) {
    const curve = new THREE.CatmullRomCurve3(pts.map(q => new V3(q[0], q[1], q[2])), false, 'centripetal');
    const fr = curve.computeFrenetFrames(segs, false), rings = [], P0 = curve.getPointAt(0), P1 = curve.getPointAt(1), r0 = rFn(0), r1 = rFn(1);
    for (let k = capN; k >= 1; k--) { const a = k / capN * Math.PI / 2; rings.push({ c: P0.clone().addScaledVector(fr.tangents[0], -r0 * Math.sin(a)), N: fr.normals[0], B: fr.binormals[0], r: k === capN ? 0 : r0 * Math.cos(a) }); }
    for (let i = 0; i <= segs; i++) rings.push({ c: curve.getPointAt(i / segs), N: fr.normals[i], B: fr.binormals[i], r: rFn(i / segs) });
    for (let k = 1; k <= capN; k++) { const a = k / capN * Math.PI / 2; rings.push({ c: P1.clone().addScaledVector(fr.tangents[segs], r1 * Math.sin(a)), N: fr.normals[segs], B: fr.binormals[segs], r: k === capN ? 0 : r1 * Math.cos(a) }); }
    return grid(rings.length - 1, radial, (i, j) => { const R = rings[i], th = j / radial * Math.PI * 2, cs = Math.cos(th) * R.r, sn = Math.sin(th) * R.r; return [R.c.x + cs * R.N.x + sn * R.B.x, R.c.y + cs * R.N.y + sn * R.B.y, R.c.z + cs * R.N.z + sn * R.B.z]; });
  }
  /* closed thick patch over a surface; fn(u, v) -> { p, n }. uv keeps each vertex's patch coordinates for painting hems. */
  function slab(fn, nu, nv, tOut, tIn) {
    const p = [], i = [], uv = [], R = 2 * (nv + 1);
    for (let iu = 0; iu <= nu; iu++) {
      for (let k = 0; k <= nv; k++) { const s = fn(iu / nu, k / nv); p.push(s.p[0] + s.n[0] * tOut, s.p[1] + s.n[1] * tOut, s.p[2] + s.n[2] * tOut); uv.push(iu / nu, k / nv); }
      for (let k = nv; k >= 0; k--) { const s = fn(iu / nu, k / nv); p.push(s.p[0] - s.n[0] * tIn, s.p[1] - s.n[1] * tIn, s.p[2] - s.n[2] * tIn); uv.push(iu / nu, k / nv); }
    }
    for (let iu = 0; iu < nu; iu++) for (let k = 0; k < R; k++) { const a = iu * R + k, b = iu * R + (k + 1) % R, c = a + R, d = b + R; i.push(a, b, c, b, d, c); }
    for (const iu of [0, nu]) for (let k = 0; k < nv; k++) { const o1 = iu * R + k, o2 = o1 + 1, i1 = iu * R + (R - 1 - k), i2 = i1 - 1; i.push(o1, o2, i1, o2, i2, i1); }
    return { p, i, uv };
  }
  /* flat shape with thickness: a polygon that is star-shaped about (cx, cy), extruded along z */
  function prism(poly, depth, cx = 0, cy = 0) {
    const n = poly.length, p = [cx, cy, depth / 2, cx, cy, -depth / 2], i = [];
    for (const q of poly) p.push(q[0], q[1], depth / 2); for (const q of poly) p.push(q[0], q[1], -depth / 2);
    for (let k = 0; k < n; k++) { const a = 2 + k, b = 2 + (k + 1) % n, c = a + n, d = b + n; i.push(0, a, b, 1, d, c, a, c, b, b, c, d); }
    return { p, i };
  }
  const sparkPoly = (r, k = 0.36) => { const o = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, rr = i % 2 ? r * k : r; o.push([Math.sin(a) * rr, Math.cos(a) * rr]); } return o; };
  const starPoly = r => { const o = []; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; o.push([Math.sin(a) * rr, Math.cos(a) * rr]); } return o; };
  const heartPoly = (s, n = 22) => { const o = []; for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 2; o.push([s * Math.pow(Math.sin(t), 3), s * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + s * 0.12]); } return o; };

  /* consistent outward winding + smooth welded normals for one closed part */
  function finalize(P, I) {
    const nv = P.length / 3, id = new Int32Array(nv), map = new Map(); let nid = 0;
    for (let v = 0; v < nv; v++) { const k = Math.round(P[v * 3] * 2500) + ',' + Math.round(P[v * 3 + 1] * 2500) + ',' + Math.round(P[v * 3 + 2] * 2500); let j = map.get(k); if (j === undefined) { j = nid++; map.set(k, j); } id[v] = j; }
    const T = [];
    for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (id[a] === id[b] || id[b] === id[c] || id[a] === id[c]) continue; T.push(a, b, c); }
    const nt = T.length / 3, E = new Map();
    for (let t = 0; t < nt; t++) for (let e = 0; e < 3; e++) { const u = id[T[3 * t + e]], v = id[T[3 * t + (e + 1) % 3]], k = u < v ? u * 100000 + v : v * 100000 + u; let L = E.get(k); if (!L) { L = []; E.set(k, L); } L.push(t, u < v ? 1 : -1); }
    const seen = new Uint8Array(nt), flip = new Uint8Array(nt);
    const vol = t => { const a = T[3 * t] * 3, b = T[3 * t + 1] * 3, c = T[3 * t + 2] * 3; return P[a] * (P[b + 1] * P[c + 2] - P[b + 2] * P[c + 1]) - P[a + 1] * (P[b] * P[c + 2] - P[b + 2] * P[c]) + P[a + 2] * (P[b] * P[c + 1] - P[b + 1] * P[c]); };
    for (let s = 0; s < nt; s++) {
      if (seen[s]) continue; const comp = [s]; seen[s] = 1;
      for (let q = 0; q < comp.length; q++) { const t = comp[q];
        for (let e = 0; e < 3; e++) { const u = id[T[3 * t + e]], v = id[T[3 * t + (e + 1) % 3]], k = u < v ? u * 100000 + v : v * 100000 + u, L = E.get(k), dir = (u < v ? 1 : -1) * (flip[t] ? -1 : 1);
          for (let x = 0; x < L.length; x += 2) { const t2 = L[x]; if (t2 === t || seen[t2]) continue; flip[t2] = L[x + 1] === dir ? 1 : 0; seen[t2] = 1; comp.push(t2); } } }
      let V = 0, cx = 0, cy = 0, cz = 0; // signed volume about the component centroid decides which way is out
      for (const t of comp) for (let e = 0; e < 3; e++) { cx += P[T[3 * t + e] * 3]; cy += P[T[3 * t + e] * 3 + 1]; cz += P[T[3 * t + e] * 3 + 2]; }
      const n3 = comp.length * 3; cx /= n3; cy /= n3; cz /= n3;
      for (let v = 0; v < nv; v++) { P[v * 3] -= cx; P[v * 3 + 1] -= cy; P[v * 3 + 2] -= cz; }
      for (const t of comp) V += vol(t) * (flip[t] ? -1 : 1);
      for (let v = 0; v < nv; v++) { P[v * 3] += cx; P[v * 3 + 1] += cy; P[v * 3 + 2] += cz; }
      if (V < 0) for (const t of comp) flip[t] ^= 1;
    }
    const acc = new Float32Array(nid * 3);
    for (let t = 0; t < nt; t++) {
      if (flip[t]) { const x = T[3 * t + 1]; T[3 * t + 1] = T[3 * t + 2]; T[3 * t + 2] = x; }
      const a = T[3 * t] * 3, b = T[3 * t + 1] * 3, c = T[3 * t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (let e = 0; e < 3; e++) { const j = id[T[3 * t + e]] * 3; acc[j] += nx; acc[j + 1] += ny; acc[j + 2] += nz; }
    }
    const N = new Array(nv * 3);
    for (let v = 0; v < nv; v++) { const j = id[v] * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]) || 1; N[v * 3] = acc[j] / l; N[v * 3 + 1] = acc[j + 1] / l; N[v * 3 + 2] = acc[j + 2] / l; }
    return { n: N, i: T };
  }

  /* front (+z, or -z with side = -1) surface of an ellipsoid, for flat decals */
  function surfEll(a, b, c, n = 2, warp, side = 1, lift = 0) {
    const S = { side,
      z(x, y) { const t = Math.max(1e-4, 1 - Math.pow(Math.abs(x / a), n) - Math.pow(Math.abs(y / b), n)); return side * c * Math.pow(t, 1 / n); },
      at(x, y, k) { const z = S.z(x, y), gx = Math.sign(x) * Math.pow(Math.abs(x / a), n - 1) / a, gy = Math.sign(y) * Math.pow(Math.abs(y / b), n - 1) / b, gz = side * Math.pow(Math.abs(z / c), n - 1) / c;
        const l = Math.hypot(gx, gy, gz) || 1, o = (lift + EPS * k) / l, v = [x + gx * o, y + gy * o, z + gz * o], w = warp ? warp(v[0], v[1], v[2]) : v; return new V3(w[0], w[1], w[2]); } };
    return S;
  }
  /* the flank of the torso as seen from the side: (x, y) in body space -> the point of the humped surface in front of it */
  function surfTorso(D, side, cap, lift = 0) {
    return { side, at(x, y, k) {
      const u = clamp(x / D.bl, -0.97, 0.97), Y = ps => torsoAt(D, u, ps, cap)[1]; let lo = 0.03, hi = Math.PI - 0.03;
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (Y(m) > y) lo = m; else hi = m; }
      const s = torsoPN(D, u, side * (lo + hi) / 2, cap), o = lift + EPS * k; return new V3(s.p[0] + s.n[0] * o, s.p[1] + s.n[1] * o, s.p[2] + s.n[2] * o); } };
  }
  /* a flat plane facing +z at depth z0 (flags, medals, prism faces) */
  const surfFlat = z0 => ({ side: 1, at: (x, y, k) => new V3(x, y, z0 + EPS * k) });
  const qb = (p0, p1, p2, n = 10) => { const o = []; for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]); } return o; };
  const at2 = (pts, x, y) => pts.map(q => [q[0] + x, q[1] + y]);

  /* ---------- Buf: collects one pivot's solids and decals, emits ONE mesh (fill + ink shell + white shell) ---------- */
  class Buf {
    constructor(shades) { this.P = []; this.N = []; this.C = []; this.S = []; this.M = []; this.W = []; this.IB = []; this.IF = []; this.IH = []; this.parts = []; this.shades = shades || {}; }
    solid(part, o = {}) {
      const p = part.p.slice(), base = this.P.length / 3, nv = p.length / 3, v = new V3();
      if (o.m) for (let k = 0; k < nv; k++) { v.set(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]).applyMatrix4(o.m); p[k * 3] = v.x; p[k * 3 + 1] = v.y; p[k * 3 + 2] = v.z; }
      const g = finalize(p, part.i);
      for (let k = 0; k < nv; k++) {
        const hex = o.paint ? o.paint(part.p[k * 3], part.p[k * 3 + 1], part.p[k * 3 + 2], part.uv ? part.uv[k * 2] : 0, part.uv ? part.uv[k * 2 + 1] : 0) : o.col, c = lin(hex), s = lin(o.shade || this.shades[hex] || shadeOf(hex));
        this.P.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); this.N.push(g.n[k * 3], g.n[k * 3 + 1], g.n[k * 3 + 2]);
        this.C.push(c[0], c[1], c[2]); this.S.push(s[0], s[1], s[2]); this.M.push(0, o.gloss ? (typeof o.gloss === 'function' ? o.gloss(part.p[k * 3], part.p[k * 3 + 1], part.p[k * 3 + 2]) : o.gloss) : 0, o.flat || 0, o.bias || 0); this.W.push(o.w === undefined ? 1 : o.w, 0); this.IB.push(o.ink || 0);
      }
      this.parts.push({ at: this.IF.length, n: g.i.length, name: o.name || 'part' }); // index range of this closed solid (print / manifold test)
      for (const x of g.i) this.IF.push(base + x);
      if (o.hull !== false) for (const x of g.i) this.IH.push(base + x);
      return this;
    }
    _decal(verts, tris, hex, bias, flip) {
      const base = this.P.length / 3, c = lin(hex);
      if (flip) { tris = tris.slice(); for (let t = 0; t < tris.length; t += 3) { const x = tris[t + 1]; tris[t + 1] = tris[t + 2]; tris[t + 2] = x; } }
      for (const q of verts) { this.P.push(q.x, q.y, q.z); this.N.push(0, 0, 1); this.C.push(c[0], c[1], c[2]); this.S.push(c[0], c[1], c[2]); this.M.push(0, 0, 1, bias); this.W.push(1, 0); this.IB.push(0); }
      for (const x of tris) this.IF.push(base + x);
    }
    on(S, m, bias = 0) { // decal pen bound to a surface (+ optional matrix)
      const buf = this, map = (x, y, k) => { const q = S.at(x, y, k); return m ? q.applyMatrix4(m) : q; };
      const pen = {
        fan(pts, cx, cy, hex, layer = 1, rings = 2) {
          const n = pts.length, V = [map(cx, cy, layer)], T = [];
          for (let r = 1; r <= rings; r++) for (let k = 0; k < n; k++) V.push(map(cx + (pts[k][0] - cx) * r / rings, cy + (pts[k][1] - cy) * r / rings, layer));
          for (let k = 0; k < n; k++) T.push(0, 1 + k, 1 + (k + 1) % n);
          for (let r = 1; r < rings; r++) for (let k = 0; k < n; k++) { const a = 1 + (r - 1) * n + k, b = 1 + (r - 1) * n + (k + 1) % n, c = a + n, d = b + n; T.push(a, c, b, b, c, d); }
          let area = 0; for (let k = 0; k < n; k++) { const q = pts[k], w = pts[(k + 1) % n]; area += q[0] * w[1] - w[0] * q[1]; }
          buf._decal(V, T, hex, bias, (S.side < 0) !== (area < 0)); return pen;
        },
        disc(cx, cy, rx, ry, rot, hex, layer = 1, rings = 2, seg = 18) {
          const pts = [], cr = Math.cos(rot || 0), sr = Math.sin(rot || 0);
          for (let k = 0; k < seg; k++) { const t = k / seg * Math.PI * 2, x = rx * Math.cos(t), y = ry * Math.sin(t); pts.push([cx + x * cr - y * sr, cy + x * sr + y * cr]); }
          return pen.fan(pts, cx, cy, hex, layer, rings);
        },
        line(pts, w, hex, layer = 1) {
          const n = pts.length, V = [], T = [], h = w / 2, nor = [];
          for (let k = 0; k < n; k++) { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nor.push([-dy / l, dx / l]); }
          for (let k = 0; k < n; k++) V.push(map(pts[k][0] + nor[k][0] * h, pts[k][1] + nor[k][1] * h, layer), map(pts[k][0] - nor[k][0] * h, pts[k][1] - nor[k][1] * h, layer));
          for (let k = 0; k < n - 1; k++) { const a = k * 2; T.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
          buf._decal(V, T, hex, bias, S.side < 0);
          for (const k of [0, n - 1]) pen.disc(pts[k][0], pts[k][1], h, h, 0, hex, layer, 1, 10); // round caps
          return pen;
        },
        ulzii(x, y, k, hex, w, layer) { // the endless knot: a diamond and two crossing bands
          const P = pts => pts.map(q => [x + q[0] * k, y + q[1] * k]);
          pen.line(P([[0, 10], [10, 0], [0, -10], [-10, 0], [0, 10]]), w, hex, layer); pen.line(P([[-6, 2], [-2, 6], [6, -2], [2, -6], [-6, 2]]), w, hex, layer); return pen.line(P([[6, 2], [2, 6], [-6, -2], [-2, -6], [6, 2]]), w, hex, layer);
        }
      };
      return pen;
    }
    mesh() {
      const nF = this.IF.length, P = this.P.slice(), N = this.N.slice(), C = this.C.slice(), S = this.S.slice(), M = this.M.slice(), W = this.W.slice(), I = this.IF.slice();
      if (this.IH.length) for (const shell of [1, 2]) {
        const remap = new Map();
        for (let t = 0; t < this.IH.length; t += 3) for (const v of [this.IH[t], this.IH[t + 2], this.IH[t + 1]]) { // reversed winding
          let j = remap.get(v);
          if (j === undefined) { j = P.length / 3; remap.set(v, j); P.push(this.P[v * 3], this.P[v * 3 + 1], this.P[v * 3 + 2]); N.push(this.N[v * 3], this.N[v * 3 + 1], this.N[v * 3 + 2]); C.push(0, 0, 0); S.push(0, 0, 0); M.push(shell, 0, 0, this.M[v * 4 + 3]); W.push(this.W[v * 2], this.IB[v]); }
          I.push(j);
        }
      }
      const g = newGeo();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('aShade', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('aMeta', new THREE.Float32BufferAttribute(M, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I);
      const mesh = new THREE.Mesh(g, MAT.ink); mesh.frustumCulled = false; mesh.userData.fill = nF; mesh.userData.solids = this.parts; mesh.userData.trisAll = I.length / 3;
      return mesh;
    }
  }
  const T = (x, y, z) => new M4().makeTranslation(x, y, z);
  const RT = (x, y, z, rx, ry, rz) => new M4().makeRotationFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)).setPosition(x, y, z);
  const SC = (m, x, y, z) => m.clone().multiply(new M4().makeScale(x, y, z));
  const grp = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };
  /* The head is modelled at the prototype's size (half width 0.6) and then shrunk into the stage's size: positions are
     baked, so outline and rim keep the same width as on the body. */
  function bake(obj, s) {
    obj.traverse(o => { if (o !== obj) o.position.multiplyScalar(s); if (o.isMesh) { const a = o.geometry.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] *= s; } });
  }
  /* translucent flat discs / rings facing the camera (auras): [[rx0, ry0, rx1, ry1, hex, alpha], ...] */
  function glowMesh(bands) {
    const P = [], C = [], I = [], n = 40;
    for (const [rx0, ry0, rx1, ry1, hex, al] of bands) { const b = P.length / 3, c = lin(hex);
      for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; P.push(Math.cos(a) * rx0, Math.sin(a) * ry0, 0, Math.cos(a) * rx1, Math.sin(a) * ry1, 0); C.push(c[0], c[1], c[2], al, c[0], c[1], c[2], al); }
      for (let k = 0; k < n; k++) { const a = b + k * 2, d = b + ((k + 1) % n) * 2; I.push(a, a + 1, d, a + 1, d + 1, d); } }
    const g = newGeo(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new THREE.Mesh(g, MAT.glow); m.frustumCulled = false; m.renderOrder = -8; m.userData.soft = true; return m;
  }

  /* ---------- worn things, by shape family. Lk: { ty, sh, t (tier 0..4), f (fancy), v, c1, c2, c3, tr, rs } ---------- */
  const trimOf = Lk => Lk.t >= 3 ? GOLD : Lk.tr;
  /* Mongolian hat: brim, pointed crown, band, top knot (hat sits at the origin; s = the head's half width) */
  function addHat(buf, m, s, bias, C) {
    const rb = 0.69 * s, rc = 0.49 * s, hb = 0.27 * s, hc = 0.7 * s;
    buf.solid(lathe([[0, -0.08 * s], [rb * 0.86, -0.08 * s], [rb, 0], [rb * 1.04, hb * 0.5], [rb * 0.97, hb], [rc * 0.8, hb * 1.06], [0, hb * 1.06]], 18), { m, col: C.brim, shade: mixHex(C.brim, INK, 0.4), bias, name: 'hat-brim' });
    buf.solid(lathe([[0, hb * 0.5], [rc, hb * 0.5], [rc, hb + 0.14 * hc], [rc * 0.93, hb + 0.36 * hc], [rc * 0.72, hb + 0.62 * hc], [rc * 0.42, hb + 0.84 * hc], [rc * 0.16, hb + 0.97 * hc], [0, hb + hc]], 16), { m, bias: bias + 0.004, col: C.crown, shade: mixHex(C.crown, INK, 0.22), gloss: C.fancy ? 1 : 0, name: 'hat-crown' });
    buf.solid(lathe([[0, hb + 0.2 * hc], [rc * 0.985 + 0.014, hb + 0.2 * hc], [rc * 0.955 + 0.014, hb + 0.32 * hc], [0, hb + 0.32 * hc]], 16), { m, bias: bias + 0.006, col: C.band, hull: false, name: 'hat-band' });
    if (C.fancy) buf.solid(lathe([[0, hb * 0.62], [rb * 1.05, hb * 0.62], [rb * 1.05, hb * 0.74], [0, hb * 0.74]], 18), { m, bias: bias + 0.006, col: GOLD, hull: false, name: 'hat-stitch' });
    buf.solid(ellipsoid(0.125 * s, 0.125 * s, 0.125 * s, 10, 6), { m: m.clone().multiply(T(0, hb + hc + 0.05 * s, 0)), col: C.knot, bias: bias + 0.008, w: 0.85, name: 'hat-knot' });
    return hb + hc + 0.17 * s;
  }
  /* crown: a band, five points (the front one tallest), three gems on the front */
  function addCrown(buf, m, s, bias, C) {
    const r = 0.46 * s, h = 0.2 * s;
    buf.solid(lathe([[0, -0.04 * s], [r * 0.96, -0.04 * s], [r, 0], [r * 1.06, h], [r * 0.86, h], [0, h * 0.55]], 20), { m, col: C.main, shade: mixHex(C.main, INK, 0.25), bias, gloss: C.fancy ? 1 : 0, name: 'crown-band' });
    for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2, ch = (i === 0 ? 0.36 : 0.27) * s;
      buf.solid(lathe([[0, -0.03 * s], [0.13 * s, -0.03 * s], [0.1 * s, ch * 0.3], [0.035 * s, ch * 0.9], [0, ch]], 8), { m: m.clone().multiply(RT(Math.sin(an) * r * 0.9, h * 0.9, Math.cos(an) * r * 0.9, Math.cos(an) * 0.18, 0, -Math.sin(an) * 0.18)), col: C.main, shade: mixHex(C.main, INK, 0.25), bias: bias + 0.002, name: 'crown-point' }); }
    buf.solid(lathe([[0, h * 0.28], [r * 1.04 + 0.012, h * 0.28], [r * 1.05 + 0.012, h * 0.5], [0, h * 0.5]], 20), { m, bias: bias + 0.004, col: C.band, hull: false, name: 'crown-trim' });
    [[0, 0.065, C.gems[0]], [-0.62, 0.045, C.gems[1]], [0.62, 0.045, C.gems[2]]].forEach(([an, gr, col]) => buf.solid(ellipsoid(gr * s, gr * s, gr * s * 0.7, 8, 5), { m: m.clone().multiply(RT(Math.sin(an) * r * 1.07, h * 0.62, Math.cos(an) * r * 1.07, 0, an, 0)), col, bias: bias + 0.008, w: 0.6, name: 'crown-gem' }));
    return h + 0.4 * s;
  }
  /* flower wreath: seven flowers over the brow from ear to ear, a dot in each */
  function addWreath(buf, a, b, hc, bias, cols, dots, a0) {
    for (let i = 0; i < 7; i++) {
      const an = (a0 + i * 21.7) * Math.PI / 180, z = hc * 0.3, k = Math.sqrt(1 - 0.09), x = Math.cos(an) * a * 0.94 * k, y = -Math.sin(an) * b * 0.9 * k, r = a * 0.16, m = RT(x, y, z, 0, 0, 0);
      buf.solid(ellipsoid(r, r, r * 0.6, 10, 6), { m, col: cols[i % cols.length], bias: bias + 0.012 + i * 0.0004, w: 0.8, name: 'wreath-flower' });
      buf.solid(ellipsoid(r * 0.38, r * 0.38, r * 0.3, 8, 4), { m: m.clone().multiply(T(0, 0, r * 0.5)), col: dots[i % dots.length], bias: bias + 0.02, hull: false, name: 'wreath-dot' });
    }
  }
  /* things around the neck: they hang under the chin, on the head pivot, so they follow every nod */
  function addCollar(buf, a, b, hc, bias, kind, C) {
    const y = -b * 0.74, rx = a * 0.66, rz = hc * 0.66;
    if (kind === 'scarf') {
      buf.solid(torus(rx, rz, 0.085, 20, 6), { m: T(0, y, 0), col: C.main, bias, name: 'scarf-ring' });
      buf.solid(torus(rx, rz, 0.03, 20, 4), { m: T(0, y + 0.07, 0), col: C.trim, bias: bias + 0.004, hull: false, name: 'scarf-stripe' });
      buf.solid(ellipsoid(0.075, 0.17, 0.05, 8, 6), { m: RT(-a * 0.3, y - 0.16, rz * 0.86, 0.1, 0, 0.22), col: mixHex(C.main, INK, 0.25), bias: bias + 0.002, name: 'scarf-tail' });
      buf.solid(ellipsoid(0.09, 0.085, 0.07, 8, 5), { m: T(-a * 0.26, y - 0.02, rz * 0.9), col: C.main, bias: bias + 0.006, name: 'scarf-knot' });
      if (C.fancy) buf.solid(torus(rx, rz, 0.02, 20, 4), { m: T(0, y - 0.065, 0), col: GOLD, bias: bias + 0.004, hull: false, name: 'scarf-stitch' });
      return;
    }
    buf.solid(torus(rx, rz, 0.05, 18, 5), { m: T(0, y, 0), col: C.band, bias, name: 'collar' });
    if (kind === 'bell') {
      buf.solid(lathe([[0, 0.06], [0.045, 0.055], [0.07, 0.01], [0.085, -0.07], [0.1, -0.1], [0, -0.1]], 12), { m: T(0, y - 0.08, rz + 0.05), col: C.main, shade: mixHex(C.main, INK, 0.25), bias: bias + 0.006, gloss: C.fancy ? 1 : 0, w: 0.85, name: 'bell' });
      buf.solid(ellipsoid(0.03, 0.03, 0.03, 8, 4), { m: T(0, y - 0.19, rz + 0.05), col: mixHex(C.main, INK, 0.25), bias: bias + 0.008, w: 0.6, name: 'bell-clapper' });
      if (C.t >= 2 || C.fancy) buf.solid(lathe([[0, -0.03], [0.083, -0.03], [0.09, -0.055], [0, -0.055]], 12), { m: T(0, y - 0.08, rz + 0.05), col: C.fancy ? GOLD : C.trim, bias: bias + 0.008, hull: false, name: 'bell-rim' });
    } else { // medal: a gold disc with a star on a blue ribbon
      const dx = C.dx || 0, mz = rz * Math.sqrt(Math.max(0.2, 1 - (dx / rx) ** 2)), mm = RT(dx, y - 0.2, mz + 0.06, -0.12, 0, 0);
      buf.solid(tube([[dx - 0.1, y - 0.02, mz + 0.02], [dx, y - 0.19, mz + 0.06]], () => 0.03, 6, 2, 1), { col: C.band, bias: bias + 0.002, name: 'medal-ribbon' });
      buf.solid(tube([[dx + 0.1, y - 0.02, mz + 0.02], [dx, y - 0.19, mz + 0.06]], () => 0.03, 6, 2, 1), { col: C.band, bias: bias + 0.002, name: 'medal-ribbon' });
      buf.solid(ellipsoid(0.105, 0.105, 0.035, 14, 6), { m: mm, col: C.main, bias: bias + 0.006, w: 0.85, name: 'medal' });
      buf.on(surfEll(0.105, 0.105, 0.035), mm, bias + 0.006).fan(sparkPoly(0.06), 0, 0, '#c98a00', 1, 1);
    }
  }
  /* cloth over the back: follows the torso from x0 to x1 and pm(u) radians down each side; hem(u, v) paints the trim */
  function addCloth(buf, D, o) {
    const fn = (u, v) => { const x = lerp(o.x0, o.x1, u), pm = typeof o.pm === 'function' ? o.pm(u) : o.pm; return torsoPN(D, x / D.bl, lerp(-pm, pm, v), o.cap); };
    buf.solid(slab(fn, o.nu || 10, o.nv || 14, o.out, 0.05), { bias: o.bias, paint: (x, y, z, u, v) => o.hem(u, v), shade: o.shade, gloss: o.gloss, name: o.name });
  }
  function addDeel(buf, D, C, sh) {
    const cap = VALLEY * 1.05, bl = D.bl, edge = (u, v, e) => Math.min(u, 1 - u) < e * 0.7 || Math.min(v, 1 - v) < e;
    if (sh === 'cape') { // a cloak from the shoulders to the tail, longer at the back, with a clasp at the chest
      addCloth(buf, D, { x0: -bl * 0.62, x1: bl * 0.74, pm: u => lerp(1.5, 0.95, u), cap, out: 0.055, bias: 0.012, name: 'cape', gloss: C.fancy ? 1 : 0, hem: (u, v) => edge(u, v, 0.07) ? C.trim : C.main });
      buf.solid(ellipsoid(0.07, 0.07, 0.06, 10, 6), { m: T(bl * 0.74, torsoAt(D, 0.74, 0, cap)[1] + 0.03, 0), col: C.clasp, bias: 0.02, w: 0.8, name: 'cape-clasp' });
      if (C.fancy) addCloth(buf, D, { x0: -bl * 0.5, x1: bl * 0.62, pm: u => lerp(1.3, 0.8, u), cap, out: 0.062, bias: 0.014, nv: 20, name: 'cape-stitch', hem: (u, v) => Math.min(v, 1 - v) < 0.035 ? GOLD : C.main });
      return;
    }
    const vest = sh === 'vest', x0 = bl * (vest ? -0.08 : -0.62), x1 = bl * (vest ? 0.64 : 0.46), pm = vest ? 1.38 : 1.62;
    addCloth(buf, D, { x0, x1, pm, cap, out: 0.05, bias: 0.012, name: vest ? 'vest' : 'robe', gloss: C.fancy ? 1 : 0, hem: (u, v) => edge(u, v, 0.06) ? C.trim : C.t >= 1 && edge(u, v, 0.085) ? C.line : C.main });
    [1, -1].forEach(side => { // each flank: the seed's emblem on a robe, three buttons on a vest
      const pen = buf.on(surfTorso(D, side, cap, 0.052), null, 0.012), mx = (x0 + x1) / 2 + C.dx * bl, my = D.bh * 0.2, k = D.bh / 30;
      if (vest) { for (let i = 0; i < 3; i++) pen.disc(mx + bl * 0.06, D.bh * (0.34 - i * 0.24), 0.03, 0.03, 0, C.trim, 1, 1, 10); }
      else if (C.v === 1) { for (let i = -1; i <= 1; i++) pen.disc(mx + i * 0.09, my, 0.034, 0.034, 0, C.emb, 1, 1, 10); }
      else if (C.v === 2) pen.line([[mx, my + 0.11], [mx + 0.08, my], [mx, my - 0.11], [mx - 0.08, my], [mx, my + 0.11]], 0.028, C.emb, 1).disc(mx, my, 0.028, 0.028, 0, C.emb, 1, 1, 8);
      else pen.ulzii(mx, my, k, C.emb, 0.026, 1);
      if (C.fancy) pen.line(qb([x0 + 0.07, D.bh * 0.5], [(x0 + x1) / 2, D.bh * 0.64], [x1 - 0.07, D.bh * 0.5], 10), 0.022, GOLD, 1).line(qb([mx - 0.12, D.bh * 0.44], [mx - 0.04, D.bh * 0.52], [mx + 0.06, D.bh * 0.46], 6), 0.02, WHITE, 2);
    });
  }
  /* saddle: a blanket in the valley between the humps, a seat with a raised front and back, a girth and a buckle */
  function addSaddle(buf, D, C, lift) {
    const u0 = VALLEY_U, r = Math.sqrt(1 - u0 * u0), x = u0 * D.bl, top = torsoAt(D, u0, 0)[1] + lift, w = D.bl * 0.3;
    addCloth(buf, D, { x0: x - w, x1: x + w, pm: 0.95, cap: null, out: 0.04 + lift, bias: 0.016, nu: 8, nv: 10, name: 'saddle-blanket', hem: (u, v) => Math.min(v, 1 - v) < 0.14 ? C.trim : C.blanket });
    buf.solid(torus(D.bh * r + 0.012 + lift, D.bw * r + 0.012 + lift, 0.03, 22, 5), { m: RT(x, 0, 0, 0, 0, Math.PI / 2), col: HOOF, bias: 0.014, name: 'saddle-girth' });
    buf.solid(superEll(0.05, 0.065, 0.03, 3, 8, 6), { m: T(x, -D.bh * 0.2, D.bw * r + 0.03 + lift), col: C.stud, bias: 0.022, w: 0.7, name: 'saddle-buckle' });
    const sw = w * 0.86, seat = ellipsoid(sw, 0.075, D.bw * 0.5, 14, 8, (px, py, pz) => [px, py + 0.2 * (px / sw) * (px / sw) * (1 - 0.5 * (pz / (D.bw * 0.5)) ** 2), pz]);
    buf.solid(seat, { m: T(x, top + 0.075, 0), col: C.main, shade: mixHex(C.main, INK, 0.25), bias: 0.02, gloss: C.fancy ? 1 : 0, name: 'saddle-seat' });
    (C.v === 1 ? [-0.6, -0.2, 0.2, 0.6] : C.v === 2 ? [0] : [-0.5, 0, 0.5]).forEach(q => buf.solid(ellipsoid(C.v === 2 ? 0.042 : 0.03, C.v === 2 ? 0.042 : 0.03, 0.025, 8, 4), { m: T(x + q * sw, top + 0.07 + 0.1 * q * q, D.bw * 0.47), col: C.stud, bias: 0.026, w: 0.6, name: 'saddle-stud' }));
    if (C.fancy) addCloth(buf, D, { x0: x - w * 0.86, x1: x + w * 0.86, pm: 0.8, cap: null, out: 0.046 + lift, bias: 0.018, nu: 8, nv: 14, name: 'saddle-stitch', hem: (u, v) => Math.min(v, 1 - v) < 0.06 ? GOLD : C.blanket });
  }
  /* held things stand beside the tail, planted in the ground (the sticker's place for four-legged pets) */
  function buildHeld(D, Lk, shades) {
    const g = grp(-D.bl - 0.34, 0, D.bw * 0.35), b = new Buf(shades), r = rng(Lk.rs), tip = Lk.t >= 3 ? GOLD : YEL;
    if (Lk.sh === 'flag') {
      const H = 1.3, w = 0.44, h = 0.29, wv = (r() - 0.5) * 0.08;
      b.solid(tube([[0, 0.02, 0], [0, H, 0]], () => 0.026, 8, 2, 2), { col: HOOF, name: 'flag-pole' });
      b.solid(ellipsoid(0.055, 0.055, 0.055, 10, 6), { m: T(0, H + 0.05, 0), col: tip, w: 0.8, name: 'flag-knob' });
      // the cloth flies towards the pet; a swallowtail cut on the free edge, a trim stripe through the middle
      const fn = (u, v) => ({ p: [0.01 + u * w * (1 - 0.24 * (1 - Math.abs(2 * v - 1))), H - 0.02 - v * h + Math.sin(u * 3) * wv, Math.sin(u * 4.2) * 0.03], n: [0, 0, 1] });
      b.solid(slab(fn, 10, 8, 0.02, 0.02), { paint: (x, y, z, u, v) => Math.abs(v - 0.5) < 0.1 && u > 0.08 && u < 0.8 ? Lk.tr : Lk.c1, shade: mixHex(Lk.c1, INK, 0.2), bias: 0.004, gloss: Lk.f ? 1 : 0, name: 'flag-cloth' });
      const pen = b.on({ side: 1, at: (x, y, k) => new V3(x, y, Math.sin(clamp((x - 0.01) / w, 0, 1) * 4.2) * 0.03 + 0.02 + EPS * k) }, null, 0.004);
      if (Lk.t >= 2) pen.ulzii(w * 0.42, H - 0.02 - h * 0.5, 0.0075, Lk.t >= 3 ? GOLD : WHITE, 0.02, 2);
      if (Lk.f) pen.line(qb([0.05, H - 0.06], [w * 0.5, H - 0.04 + wv], [w * 0.84, H - 0.07], 8), 0.02, GOLD, 2);
    } else if (Lk.sh === 'balloon') {
      const bx = 0.06 + (r() - 0.5) * 0.08, by = 1.26, rx = 0.19, ry = 0.23;
      b.solid(tube([[0, 0.02, 0], [0.1, by * 0.5, 0], [bx, by - ry - 0.02, 0]], () => 0.014, 6, 6, 1), { col: HOOF, w: 0.6, name: 'balloon-string' });
      b.solid(ellipsoid(rx, ry, rx, 16, 10), { m: T(bx, by, 0), paint: (x, y) => Lk.t >= 1 && Math.abs(y + ry * 0.2) < ry * 0.13 ? Lk.tr : Lk.c1, shade: mixHex(Lk.c1, INK, 0.2), gloss: 1, bias: 0.004, name: 'balloon' });
      b.solid(lathe([[0, 0.05], [0.05, -0.03], [0, -0.03]], 8), { m: T(bx, by - ry - 0.01, 0), col: Lk.t >= 3 ? GOLD : Lk.tr, bias: 0.006, w: 0.7, name: 'balloon-knot' });
      if (Lk.f) b.solid(prism(sparkPoly(0.06), 0.03), { m: T(bx + rx + 0.03, by + ry * 0.75, 0), col: GOLD, flat: 1, w: 0.6, name: 'balloon-spark' });
    } else { // star wand
      const sx = 0.09, sy = 1.02, sr = 0.16, stick = Lk.t >= 3 ? GOLD : Lk.c2;
      b.solid(tube([[0, 0.02, 0], [sx, sy - sr * 0.3, 0]], () => 0.028, 8, 2, 2), { col: stick, name: 'wand-stick' });
      b.solid(prism(starPoly(sr), 0.07), { m: T(sx, sy, 0), col: Lk.c1, shade: mixHex(Lk.c1, INK, 0.2), bias: 0.004, gloss: Lk.f ? 1 : 0, name: 'wand-star' });
      b.on(surfFlat(0.036), T(sx, sy, 0), 0.004).fan(starPoly(sr * 0.45), 0, 0, Lk.t >= 2 ? (Lk.t >= 3 ? GOLD : WHITE) : Lk.tr, 1, 1);
      [[0.2, 0.12], [-0.21, -0.1]].forEach(([dx, dy]) => b.solid(prism(sparkPoly(0.045), 0.03), { m: T(sx + dx + (r() - 0.5) * 0.05, sy + dy, 0), col: Lk.f ? GOLD : Lk.c3, flat: 1, w: 0.5, name: 'wand-spark' }));
    }
    g.add(b.mesh()); return g;
  }
  /* pedestals: their top is the ground line and they reach below it, as on the sticker */
  function buildBase(D, Lk, shades) {
    const g = grp(0.42, 0, 0), b = new Buf(shades), r = rng(Lk.rs), R = 1.0, RZ = 0.5, tr = trimOf(Lk);
    if (Lk.sh === 'mat') {
      b.solid(lathe([[0, 0], [R * 0.86, 0], [R, -0.03], [R, -0.07], [0, -0.07]], 32, 1, RZ), { paint: (x, y, z) => { const q = Math.hypot(x / R, z / (R * RZ)); return q > 0.9 ? Lk.c1 : q > 0.74 ? tr : q > (Lk.f ? 0.68 : 2) ? GOLD : Lk.c1; }, shade: mixHex(Lk.c1, INK, 0.25), name: 'mat' });
    } else if (Lk.sh === 'drum') {
      const side = Lk.t ? Lk.c2 : mixHex(Lk.c1, INK, 0.3);
      b.solid(lathe([[0, 0], [R * 0.93, 0], [R * 0.95, -0.02], [R * 0.95, -0.14], [0, -0.14]], 32, 1, RZ), { paint: (x, y) => y > -0.03 ? Lk.c1 : y < -0.06 && y > -0.1 ? tr : side, shade: mixHex(side, INK, 0.25), gloss: Lk.f ? 1 : 0, name: 'drum' });
      for (let i = 0; i < 5; i++) { const an = (i - 2) * 0.5; b.solid(ellipsoid(0.028, 0.028, 0.02, 8, 4), { m: T(Math.sin(an) * R * 0.95, -0.055, Math.cos(an) * R * 0.95 * RZ), col: Lk.t >= 3 ? GOLD : WHITE, hull: false, name: 'drum-stud' }); }
      if (Lk.f) b.solid(lathe([[0, -0.17], [R * 0.96, -0.17], [R * 0.96, -0.185], [0, -0.185]], 32, 1, RZ), { col: GOLD, hull: false, name: 'drum-stitch' });
    } else if (Lk.sh === 'cloud') {
      [[-0.7, -0.07, 0.26, 0.12], [-0.36, -0.03, 0.33, 0.15], [0.08, -0.02, 0.38, 0.16], [0.5, -0.04, 0.33, 0.14], [0.8, -0.08, 0.22, 0.1]].forEach(([dx, y, rx, ry]) => b.solid(ellipsoid(rx, ry, rx * 0.62, 14, 8), { m: T(dx + (r() - 0.5) * 0.05, y - ry * 0.55, 0), col: Lk.c1, shade: mixHex(Lk.c1, Lk.c2, 0.5), name: 'cloud' }));
      if (Lk.t >= 2 || Lk.f) for (let i = 0; i < 3; i++) b.solid(prism(sparkPoly(0.05), 0.03), { m: T(-0.75 + r() * 1.5, -0.02 + r() * 0.05, 0.36), col: Lk.t >= 3 || Lk.f ? GOLD : WHITE, flat: 1, w: 0.5, name: 'cloud-spark' });
    } else { // stone: a low rock with a seeded outline and a few specks
      const jit = []; for (let i = 0; i < 9; i++) jit.push(1 + (r() - 0.5) * 0.14);
      const k = th => { const q = (th / (Math.PI * 2) * 9 + 9) % 9, i = Math.floor(q), f = q - i; return lerp(jit[i], jit[(i + 1) % 9], f * f * (3 - 2 * f)); };
      b.solid(ellipsoid(R * 0.94, 0.1, R * 0.94 * RZ, 18, 6, (x, y, z) => { const q = k(Math.atan2(z, x)); return [x * q, y * 0.9 - 0.09, z * q]; }), { col: Lk.c1, shade: mixHex(Lk.c1, Lk.c2, 0.6), name: 'stone' });
      for (let i = 0; i < 3; i++) b.solid(ellipsoid(0.03 + r() * 0.02, 0.014, 0.02, 8, 4), { m: T(-0.6 + r() * 1.2, -0.012, 0.1 + r() * 0.2), col: Lk.c2, hull: false, name: 'stone-speck' });
      if (Lk.f) b.solid(torus(R * 0.7, R * 0.7 * RZ, 0.012, 24, 4), { m: T(0, -0.03, 0), col: GOLD, hull: false, name: 'stone-stitch' });
    }
    g.add(b.mesh()); return g;
  }
  /* small flat charms that float around the pet: sparkles, stars, a heart, the sleeping z's */
  function charm(shape, r, hex, flat) {
    const b = new Buf();
    if (shape === 'z') { [[[0, r, 0], [r, r, 0]], [[r, r, 0], [0, 0, 0]], [[0, 0, 0], [r, 0, 0]]].forEach(seg => b.solid(tube(seg, () => r * 0.16, 6, 1, 1), { col: hex, flat: 1, hull: false, name: 'z' })); }
    else b.solid(prism(shape === 'star' ? starPoly(r) : shape === 'heart' ? heartPoly(r) : sparkPoly(r), r * 0.4), { col: hex, flat: flat === false ? 0 : 1, w: 0.55, name: shape });
    const m = b.mesh(), g = grp(); g.add(m); g.userData.charm = true; return g;
  }
  /* auras. They live on the root, never on the print: soft light behind, charms around, a halo over the head. */
  function buildAura(D, Lk, rig) {
    const g = grp(0.42, D.bodyY + 0.2, 0), r = rng(Lk.rs), tr = trimOf(Lk); g.userData.aura = Lk.sh; g.userData.spin = [];
    if (Lk.sh === 'glow') {
      const lite = mixHex(Lk.c1, WHITE, 0.45), bands = [[0, 0, 1.62, 1.16, lite, 0.26], [0, 0, 1.34, 0.95, mixHex(Lk.c3, WHITE, 0.3), 0.24], [0, 0, 1.02, 0.74, lite, 0.3]]; // light, not paint: paler than the item's own colour
      if (Lk.t >= 1) bands.push([1.52, 1.08, 1.57, 1.12, tr, 0.8]); if (Lk.f) bands.push([1.4, 0.99, 1.43, 1.015, GOLD, 0.9]);
      const m = glowMesh(bands); m.userData.face = true; g.add(m);
    } else if (Lk.sh === 'sparkle') {
      const n = 6 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const a = Math.PI * (1.08 + i / (n - 1) * 0.84) + (r() - 0.5) * 0.16, rr = 0.86 + r() * 0.14, c = charm('spark', 0.085 + r() * 0.06, i % 2 ? Lk.c2 : Lk.c1); c.position.set(Math.cos(a) * 1.55 * rr, -Math.sin(a) * 1.3 * rr - 0.2, -0.5); c.userData.tw = i * 1.7; g.add(c); g.userData.spin.push(c); }
      if (Lk.t >= 2) [[-1.5, -0.75], [1.52, -0.7]].forEach(([x, y]) => { const c = charm('spark', 0.065, Lk.t >= 3 ? GOLD : WHITE); c.position.set(x, y, -0.5); c.userData.tw = x; g.add(c); g.userData.spin.push(c); });
      if (Lk.f) { const c = charm('spark', 0.085, GOLD); c.position.set(0, 1.28, -0.5); c.userData.tw = 2; g.add(c); g.userData.spin.push(c); }
    } else if (Lk.sh === 'orbit') { // a tilted ring of beads with a star and a sparkle riding on it
      const ring = grp(), b = new Buf(), N = Lk.t === 2 ? 28 : 16, RX = 1.62, RZ = 1.0;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; b.solid(ellipsoid(Lk.t === 2 ? 0.03 : 0.07, 0.028, 0.028, 8, 4), { m: RT(Math.cos(a) * RX, 0, Math.sin(a) * RZ, 0, -Math.atan2(Math.cos(a) * RZ, -Math.sin(a) * RX), 0), col: Lk.f && i % 2 ? GOLD : Lk.c1, flat: 1, hull: false, name: 'orbit-bead' }); }
      ring.add(b.mesh());
      const a1 = r() * 6.28, a2 = a1 + 2.2 + r() * 1.5, s1 = charm('star', 0.11, Lk.t >= 3 ? GOLD : Lk.c2), s2 = charm('spark', 0.08, Lk.c3);
      s1.position.set(Math.cos(a1) * RX, 0, Math.sin(a1) * RZ); s2.position.set(Math.cos(a2) * RX, 0, Math.sin(a2) * RZ); ring.add(s1, s2);
      ring.rotation.z = (-10 + Math.round((r() - 0.5) * 6)) * Math.PI / 180; ring.rotation.x = 0.16; ring.userData.orbit = true; g.add(ring); g.userData.ring = ring; g.userData.riders = [s1, s2];
    } else { // halo: it belongs to the head, so it nods with it
      const b = new Buf(), y = rig.headTopY > rig.headBareTop + 0.2 ? rig.headTopY - 0.1 : rig.headTopY + 0.16; // over a bare head; around the tip of a tall hat, or the pair would leave the picture
      b.solid(torus(0.36, 0.36, 0.045, 24, 6), { m: T(0, y, 0), col: Lk.c1, shade: mixHex(Lk.c1, INK, 0.15), bias: HB + 0.03, gloss: 1, name: 'halo' });
      if (Lk.f) b.solid(torus(0.36, 0.36, 0.016, 24, 4), { m: T(0, y + 0.04, 0), col: GOLD, bias: HB + 0.034, hull: false, name: 'halo-stitch' });
      const hg = grp(); hg.add(b.mesh()); rig.head.add(hg); // still at the prototype's head size: bake() shrinks it with the head
      if (Lk.t >= 1) { const c = charm('spark', 0.07, Lk.t >= 3 ? GOLD : Lk.c2); c.position.set(0.5, y + 0.08, 0); hg.add(c); }
      if (Lk.f) { const c = charm('spark', 0.06, GOLD); c.position.set(-0.5, y + 0.02, 0); hg.add(c); }
    }
    return g;
  }
  /* «Тэнгэрийн» tier: every such item adds a soft double ring behind the pet and gold charms in front of it */
  function buildSky(D, Lk) {
    const g = grp(0.42, D.bodyY + 0.25, 0), r = rng((Lk.rs ^ 0x5bd1e995) | 0 || 1); g.userData.spin = [];
    const m = glowMesh([[1.58, 1.28, 1.76, 1.44, Lk.c1, 0.28], [1.42, 1.14, 1.56, 1.26, Lk.c3, 0.32], [1.6, 1.29, 1.63, 1.315, GOLD, 0.9]]); m.userData.face = true; g.add(m);
    for (let i = 0; i < 3; i++) { const a = Math.PI * (1.12 + i * 0.38) + (r() - 0.5) * 0.2, c = charm('spark', 0.1, i === 1 ? WHITE : GOLD); c.position.set(Math.cos(a) * 1.48, -Math.sin(a) * 1.22, 0.75); c.userData.tw = i * 2.1; g.add(c); g.userData.spin.push(c); }
    [[-1.55, -0.55], [1.55, -0.48]].forEach(([x, y]) => { const c = charm('star', 0.085, GOLD); c.position.set(x, y, 0.75); c.userData.tw = x; g.add(c); g.userData.spin.push(c); });
    return g;
  }
  /* body patterns: flat marks on both flanks, placed with the sticker's own seeded layout */
  function addKhee(buf, D, Lk, surfCol, isCol) {
    const r = rng(Lk.rs), sc = 0.85 + r() * 0.3, ox = (r() - 0.5) * 0.16, bl = D.bl, bh = D.bh;
    const inBody = (u, v) => u * u + v * v < 0.5;
    const pts = n => { const P = []; let tries = 0; while (P.length < n && tries++ < 80) { const u = r() * 1.7 - 0.85 + ox, v = r() * 1.5 - 0.8; if (inBody(u, v) && P.every(([a, b]) => (a - u) ** 2 + (b - v) ** 2 > 0.07)) P.push([u, v]); } return P; };
    const s0 = Math.min(bl, bh * 1.4) / 26 * sc, col = i => Lk.t >= 3 ? GOLD : Lk.t >= 1 && i % 2 ? Lk.c2 : Lk.c1, ring = Lk.t === 2 ? WHITE : Lk.t >= 3 ? INK : null;
    const draw = []; // [fn(pen, X, Y)] replayed on each flank; v grows downwards on the sticker, y upwards here
    const X = u => u * bl, Y = v => -v * bh, shape = (poly, x, y, hex) => pen => { if (ring) pen.fan(at2(poly.map(q => [q[0] * 1.28, q[1] * 1.28]), x, y), x, y, ring, 1, 1); pen.fan(at2(poly, x, y), x, y, hex, 2, 1); };
    const oval = (rx, ry, rot, n = 14) => { const o = [], c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * rx, y = Math.sin(a) * ry; o.push([x * c - y * s, x * s + y * c]); } return o; };
    if (isCol) { // colourway finishes: dapples from Эрдэнэт, gold sparkles from Домогт, a shine and stitching when fancy
      if (Lk.t >= 2) pts(4).forEach(([u, v]) => draw.push(pen => pen.fan(at2(oval(4.5 * s0, 3.2 * s0, 0), X(u), Y(v)), X(u), Y(v), mixHex(surfCol, Lk.c3, 0.7), 1, 1)));
      if (Lk.t >= 3) pts(3).forEach(([u, v]) => draw.push(pen => pen.fan(at2(sparkPoly(4.6 * s0), X(u), Y(v)), X(u), Y(v), INK, 1, 1).fan(at2(sparkPoly(3.6 * s0), X(u), Y(v)), X(u), Y(v), GOLD, 2, 1)));
    } else if (Lk.sh === 'spots') pts(5).forEach(([u, v], i) => draw.push(shape(oval(6 * s0, 4.6 * s0, -(Math.round(r() * 60 - 30)) * Math.PI / 180), X(u), Y(v), col(i))));
    else if (Lk.sh === 'dots') pts(9).forEach(([u, v], i) => draw.push(shape(oval(2.6 * s0, 2.6 * s0, 0, 10), X(u), Y(v), col(i))));
    else if (Lk.sh === 'stripes') [0, 1, 2, 3].forEach(i => { const u = -0.55 + i * 0.37 + ox, h = Math.sqrt(Math.max(0, 0.5 - u * u)) * 0.82, line = qb([X(u - 0.05), Y(-h)], [X(u + 0.06), 0], [X(u - 0.02), Y(h)], 10); draw.push(pen => pen.line(line, 4.2 * s0, col(i), 1)); });
    else if (Lk.sh === 'waves') for (let i = 0; i < 3; i++) { const v = -0.45 + i * 0.38, w = Math.sqrt(Math.max(0, 0.5 - v * v)) * 0.85, n = Math.max(2, Math.round(2 * w / 0.22)); let line = [];
      for (let j = 0; j < n; j++) { const u0 = -w + 2 * w * j / n, u1 = -w + 2 * w * (j + 1) / n, seg = qb([X(u0), Y(v)], [X((u0 + u1) / 2), Y(v) - (j % 2 ? 4 : -4) * s0], [X(u1), Y(v)], 5); line = line.concat(j ? seg.slice(1) : seg); }
      draw.push(pen => pen.line(line, 3.4 * s0, col(i), 1)); }
    else if (Lk.sh === 'ulzii') pts(3).forEach(([u, v], i) => draw.push(pen => pen.ulzii(X(u), Y(v), 0.42 * s0, INK, 4.6 * 0.42 * s0, 1).ulzii(X(u), Y(v), 0.42 * s0, col(i), 2.4 * 0.42 * s0, 2)));
    else if (Lk.sh === 'stars') pts(5).forEach(([u, v], i) => draw.push(shape(starPoly(4.6 * s0), X(u), Y(v), col(i))));
    else if (Lk.sh === 'hearts') pts(4).forEach(([u, v], i) => draw.push(shape(heartPoly(4.4 * s0, 18), X(u), Y(v), col(i))));
    else if (Lk.sh === 'diamonds') pts(6).forEach(([u, v], i) => draw.push(shape([[0, 5 * s0], [3.6 * s0, 0], [0, -5 * s0], [-3.6 * s0, 0]], X(u), Y(v), col(i))));
    if (!isCol && Lk.t >= 4) pts(2).forEach(([u, v]) => draw.push(pen => pen.fan(at2(sparkPoly(3 * s0), X(u), Y(v)), X(u), Y(v), WHITE, 3, 1)));
    if (Lk.f) { draw.push(pen => pen.line(qb([X(-0.45), Y(-0.62)], [X(-0.2), Y(-0.86)], [X(0.1), Y(-0.7)], 8), 0.022, WHITE, 3));
      if (isCol) draw.push(pen => pen.line(qb([X(-0.5), Y(0.5)], [X(0), Y(0.72)], [X(0.5), Y(0.5)], 10), 0.022, GOLD, 3)); else pts(2).forEach(([u, v]) => draw.push(pen => pen.fan(at2(sparkPoly(4.4 * s0), X(u), Y(v)), X(u), Y(v), INK, 3, 1).fan(at2(sparkPoly(3.4 * s0), X(u), Y(v)), X(u), Y(v), GOLD, 4, 1))); }
    [1, -1].forEach(side => { const pen = buf.on(surfTorso(D, side, null), null, 0); draw.forEach(fn => fn(pen)); });
  }

  /* ======================= BOTGO (camel calf) ======================= */
  function buildBotgo(look) {
    const D = dimsOf(look), c = look.c, W = look.wear, dd = look.dd, wears = id => W.includes(id), drop = ty => dd.find(x => x.ty === ty) || null;
    const shades = { [c.body]: mixHex(c.body, c.dark, 0.5), [c.light]: mixHex(c.light, c.body, 0.42), [c.dark]: mixHex(c.dark, INK, 0.22) };
    const { bl, bh, bw, lr, hs } = D, a = 0.6, b = 0.51, hc = 0.495, es = 0.97; // head numbers are the prototype's; bake() brings them to this stage
    const by = D.bodyY, root = grp(), body = grp(0, by, 0); root.add(body);
    const rig = { kind: 'botgo', D, root, body, bodyY: by, fwd: Math.PI / 2, legs: [], ears: [], extras: [], fx: {} };

    /* torso: ONE closed surface with two humps and a valley; neck and neck mane are separate solids that overlap it */
    const tb = new Buf(shades), NX = 44, NS = 24;
    tb.solid(grid(NX, NS, (i, j) => { const s = i / NX, u = i === 0 ? -1 : i === NX ? 1 : lerp(-Math.cos(Math.PI * s), 2 * s - 1, 0.5); return torsoAt(D, u, j / NS * Math.PI * 2); }),
      { col: c.body, gloss: (x, y) => (y > bh * 0.75 && humpAt(x / bl) > 0.45 ? 1 : 0), name: 'torso' });
    const neckTop = [D.hx - 0.03, D.headY - by - b * hs * 0.5, 0], neck0 = [bl * 0.56, bh * 0.05, 0];
    tb.solid(tube([neck0, [lerp(neck0[0], neckTop[0], 0.62), lerp(neck0[1], neckTop[1], 0.45), 0], neckTop], () => 0.165, 10, 4, 2), { col: c.body, bias: 0.03, name: 'neck' });
    if (D.F >= 2) [[0.18, 0.1], [0.44, 0.095], [0.7, 0.085]].slice(0, D.F).forEach(([u, r]) => tb.solid(ellipsoid(r, r * 1.1, r, 8, 5), { m: T(lerp(neck0[0], neckTop[0], u * 0.8) + 0.16, lerp(neck0[1], neckTop[1], u) - 0.03, 0), col: c.dark, bias: 0.035, w: 0.85, name: 'mane' }));
    /* flank marks: the seed's light patches (sticker layout), patterns, the colourway finish, the grade 11-12 seal */
    if (look.seed) { const r = rng(look.seed), n = 1 + Math.floor(r() * 3), marks = []; for (let i = 0; i < n; i++) { const u = r() * 1.4 - 0.8, v = r() * 0.9 - 0.6; marks.push([u * bl, -v * bh, bh * (0.22 + r() * 0.2), bh * (0.16 + r() * 0.12), -Math.round(r() * 60 - 30) * Math.PI / 180]); }
      [1, -1].forEach(side => { const pen = tb.on(surfTorso(D, side, null), null, 0); marks.forEach(([x, y, rx, ry, rot]) => pen.disc(x, y, rx, ry, rot, mixHex(c.body, c.light, 0.75), 1, 2, 14)); }); }
    const kh = drop('khee'), cl = drop('col'); if (kh) addKhee(tb, D, kh, c.body, false); if (cl && (cl.t >= 2 || cl.f)) addKhee(tb, D, cl, c.body, true);
    if (D.polish >= 1) [1, -1].forEach(side => tb.on(surfTorso(D, side, null), null, 0).disc(-bl * 0.12, bh * 0.18, bh * 0.32, bh * 0.32, 0, INK, 4, 1, 14).disc(-bl * 0.12, bh * 0.18, bh * 0.26, bh * 0.26, 0, GOLD, 5, 1, 12).ulzii(-bl * 0.12, bh * 0.18, bh * 0.015, INK, 0.016, 6)); // between the legs, which are layered over the flank
    /* clothes on the back: a shop cape or blanket, or the drop robe; then the saddle in the valley */
    const dl = drop('deel'), tk = drop('tack'); let lift = 0;
    if (dl) { addDeel(tb, D, { main: dl.c1, trim: trimOf(dl), line: dl.t >= 3 ? dl.c2 : WHITE, clasp: dl.t ? dl.tr : dl.c2, emb: dl.t >= 3 ? GOLD : dl.tr, v: dl.v, t: dl.t, fancy: dl.f === 1, dx: (rng(dl.rs)() - 0.5) * 0.12 }, dl.sh); lift = 0.055; }
    else if (wears('deel')) { addDeel(tb, D, { main: BLUE, trim: YEL, line: RED, emb: YEL, v: 0, t: 1, fancy: false, dx: 0 }, 'deel'); lift = 0.055; }
    else if (wears('cape')) { addDeel(tb, D, { main: BLUE, trim: YEL, clasp: YEL, t: 0, fancy: false, dx: 0 }, 'cape'); lift = 0.06; }
    if (tk && tk.sh === 'saddle') addSaddle(tb, D, { main: tk.c1, blanket: tk.t ? tk.c2 : mixHex(tk.c1, INK, 0.25), trim: trimOf(tk), stud: tk.t >= 3 ? GOLD : YEL, v: tk.v, fancy: tk.f === 1 }, lift);
    rig.torso = tb.mesh(); body.add(rig.torso);

    /* tail: short, with a dark tuft */
    const tp = grp(-bl * 0.93, bh * 0.12, 0), tbuf = new Buf(shades), tl = 0.2 + 0.07 * D.t / 3;
    tbuf.solid(tube([[0.06, 0, 0], [-tl * 0.55, 0.03, 0], [-tl * 0.95, -tl * 0.5, 0]], () => 0.05, 6, 4, 2), { col: c.dark, w: 0.8, name: 'tail' });
    tbuf.solid(ellipsoid(0.075, 0.1, 0.075, 8, 6), { m: T(-tl * 0.97, -tl * 0.62, 0), col: c.dark, w: 0.9, name: 'tail-tuft' });
    tp.add(tbuf.mesh()); body.add(tp); rig.tail = tp;

    /* legs: long for a calf, a round hoof each (gold in grade 12) */
    const hipY = D.legVis + 0.1, gold = D.polish >= 2;
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([fx, sz]) => {
      // The far pair stands a little ahead and is a shade darker, as on the sticker: from this camera it would
      // otherwise hide exactly behind the near pair and the calf would read as two-legged.
      const lb = new Buf(shades), hip = grp(fx * bl * (fx > 0 ? 0.5 : 0.47) + (sz < 0 ? lr * 1.35 : 0), hipY, sz * bw * 0.42), lc = sz > 0 ? c.body : mixHex(c.body, c.dark, 0.5);
      lb.solid(tube([[0, bh * 0.3 - 0.02, 0], [0, -(hipY - 0.13), 0]], () => lr, 8, 2, 3), { col: lc, bias: sz > 0 ? 0.36 : 0, name: 'leg' });
      lb.solid(ellipsoid(lr * 1.22, 0.085, lr * 1.22, 10, 5), { m: T(0.012, 0.082 - hipY, 0), col: gold ? GOLD : HOOF, shade: gold ? mixHex(GOLD, '#b8860b', 0.6) : mixHex(HOOF, INK, 0.3), bias: sz > 0 ? 0.372 : 0.004, name: 'hoof' });
      hip.add(lb.mesh()); root.add(hip); rig.legs.push({ hip, front: fx > 0, side: sz, x0: hip.position.x, y0: hipY, z0: hip.position.z });
    });
    rig.legLen = hipY;

    /* head: the approved «Илүү өхөөрдөм» face — big eyes with two sparkles, lashes, pink cheeks, the w mouth on a pale muzzle */
    const warp = (x, y, z) => { const g = Math.exp(-Math.pow((y / b + 0.36) / 0.44, 2)), tn = Math.max(0, y / b); return [x * (1 + 0.1 * g - 0.05 * tn), y, z * (1 + 0.05 * g)]; };
    const head = grp(), hb = new Buf(shades), S = surfEll(a, b, hc, 2, warp), F = hb.on(S, null, HB);
    hb.solid(ellipsoid(a, b, hc, 24, 14, warp), { col: c.body, gloss: 1, bias: HB, name: 'head' });
    const mrx = 0.27 * es + 0.012, mry = 0.185 * es + 0.008, my = -0.6 * b, mzc = S.z(0, my) - 0.08, mrz = 0.17;
    hb.solid(ellipsoid(mrx, mry, mrz, 12, 7), { m: T(0, my, mzc), col: c.light, bias: HB + 0.004, w: 0.8, ink: 0.13, name: 'muzzle' });
    const ex = 0.5 * a, ey = -0.1 * b, erx = 0.126 * es, ery = 0.16 * es, blush = mixHex(c.body, PINK, 0.7);
    [1, -1].forEach(s => F.disc(s * (ex + 0.085), ey - 0.225 * es, 0.116 * es, 0.076 * es, 0, blush, 1, 2, 16));
    const hd = drop('hat'), hatOn = wears('hat') || wears('crown') || (!!hd && hd.sh !== 'wreath'), HM = RT(0, b * 0.72, -0.02, -0.07, 0, 0);
    let topY = b + 0.12;
    if (hd && hd.sh === 'hat') topY = b * 0.72 + addHat(hb, HM, a * 1.04, HB + 0.01, { crown: hd.c1, brim: hd.t ? hd.c2 : mixHex(hd.c1, INK, 0.45), band: trimOf(hd), knot: hd.t >= 3 ? GOLD : YEL, fancy: hd.f === 1 });
    else if (hd && hd.sh === 'crown') topY = b * 0.78 + addCrown(hb, RT(0, b * 0.78, -0.02, -0.07, 0, 0), a * 1.04, HB + 0.01, { main: hd.c1, band: trimOf(hd), gems: [0, 1, 2].map(i => (i + hd.v) % 3 ? hd.c2 : hd.t >= 3 ? hd.c2 : hd.tr), fancy: hd.f === 1 });
    else if (wears('hat')) topY = b * 0.72 + addHat(hb, HM, a * 1.04, HB + 0.01, { crown: RED, brim: '#24306e', band: YEL, knot: YEL });
    else if (wears('crown')) topY = b * 0.78 + addCrown(hb, RT(0, b * 0.78, -0.02, -0.07, 0, 0), a * 1.04, HB + 0.01, { main: YEL, band: '#c98a00', gems: [RED, BLUE, BLUE] });
    if (hd && hd.sh === 'wreath') { const r = rng(hd.rs), cols = [hd.c1, hd.c2, WHITE, hd.c3], rot = Math.floor(r() * 4), a0 = -155 + (r() - 0.5) * 8; addWreath(hb, a, b, hc, HB, [0, 1, 2, 3].map(i => cols[(i + rot) % 4]), [hd.t >= 3 || hd.f ? GOLD : hd.tr], a0); }
    else if (wears('flower') && !hd) addWreath(hb, a, b, hc, HB, [PINK, YEL, WHITE, '#8fd3ff', PINK, YEL, WHITE], [RED, '#c98a00'], -155);
    /* around the neck: a drop scarf or bell, else the shop's scarf, bell and medal */
    if (tk && tk.sh !== 'saddle') addCollar(hb, a, b, hc, HB + 0.012, tk.sh, tk.sh === 'scarf' ? { main: tk.c1, trim: tk.t ? tk.tr : tk.c2, fancy: tk.f === 1 } : { main: tk.c1, band: tk.t ? tk.c2 : HOOF, trim: tk.tr, t: tk.t, fancy: tk.f === 1 });
    else { if (wears('scarf')) addCollar(hb, a, b, hc, HB + 0.012, 'scarf', { main: RED, trim: YEL }); if (wears('bell')) addCollar(hb, a, b, hc, HB + 0.014, 'bell', { main: YEL, band: HOOF, trim: '#8a5a00', t: 0 }); if (wears('medal')) addCollar(hb, a, b, hc, HB + 0.016, 'medal', { main: YEL, band: BLUE, dx: wears('bell') ? -a * 0.34 : 0 }); } // beside the bell, not under it
    head.add(hb.mesh());
    if (!hatOn) { // forelock (own pivot, bouncy) with the little felt flower
      const tf = grp(0, b * 0.88, 0.07), fb = new Buf(shades);
      [[-0.14, 0.02, 0.115], [0.02, 0.07, 0.14], [0.16, 0.01, 0.1]].forEach(([x, y, r]) => fb.solid(ellipsoid(r, r, r * 0.92, 8, 5), { m: T(x, y, 0), col: c.dark, bias: HB + 0.03, w: 0.9, name: 'forelock' }));
      const FM = RT(0.2, 0.075, 0.125, -0.45, 0.25, 0);
      for (let i = 0; i < 5; i++) { const an = i / 5 * Math.PI * 2 + 0.3; fb.solid(ellipsoid(0.048, 0.048, 0.028, 8, 4), { m: FM.clone().multiply(T(Math.cos(an) * 0.07, Math.sin(an) * 0.07, 0)), col: WHITE, shade: '#dfe5f5', bias: HB + 0.045, w: 0.6, name: 'petal' }); }
      fb.solid(ellipsoid(0.042, 0.042, 0.034, 8, 4), { m: FM.clone().multiply(T(0, 0, 0.024)), col: YEL, bias: HB + 0.05, w: 0.6, name: 'flower-heart' });
      tf.add(fb.mesh()); head.add(tf); rig.tuft = tf;
    }
    [1, -1].forEach(s => { // ears (own pivots)
      const ep = grp(s * a * 0.9, b * 0.34, -0.03), eb = new Buf(shades), el = 0.19, ew = 0.115;
      ep.rotation.z = -s * 1.08; ep.userData.rz = ep.rotation.z; ep.userData.side = s;
      eb.solid(ellipsoid(ew, el, 0.075, 8, 6), { m: T(0, el * 0.72, 0), col: c.body, bias: HB - 0.02, name: 'ear' });
      eb.on(surfEll(ew, el, 0.075), T(0, el * 0.72, 0), HB - 0.02).disc(0, -0.01, ew * 0.52, el * 0.62, 0, mixHex(c.body, PINK, 0.72), 1, 2, 14);
      ep.add(eb.mesh()); head.add(ep); rig.ears.push(ep);
    });
    /* eyes, brows, mouths: small flat meshes that are swapped or squashed by the pose */
    const eye = s => {
      const cpos = S.at(s * ex, ey, 0), m = T(-cpos.x, -cpos.y, -cpos.z), g = grp(cpos.x, cpos.y, cpos.z), mk = fn => { const q = new Buf(); fn(q.on(S, m, HB)); const me = q.mesh(); g.add(me); return me; };
      const lash = pen => pen.line([[s * (ex + erx * 0.74), ey + ery * 0.7], [s * (ex + erx * 0.74 + 0.055), ey + ery * 0.7 + 0.05]], 0.03, INK, 2).line([[s * (ex + erx * 0.98), ey + ery * 0.28], [s * (ex + erx * 0.98 + 0.066), ey + ery * 0.28 + 0.022]], 0.03, INK, 2);
      const open = mk(pen => { pen.disc(s * ex, ey, erx, ery, 0, INK, 2, 3, 22).disc(s * ex - 0.04 * es, ey + 0.058 * es, 0.056 * es, 0.056 * es, 0, WHITE, 3, 1, 12).disc(s * ex + 0.05 * es, ey - 0.068 * es, 0.027 * es, 0.027 * es, 0, WHITE, 3, 1, 10); lash(pen); });
      const happy = mk(pen => pen.line(qb([s * ex - 0.115 * es, ey - 0.03], [s * ex, ey + 0.16 * es], [s * ex + 0.115 * es, ey - 0.03], 12), 0.042, INK, 2));
      const closed = mk(pen => { pen.line(qb([s * ex - 0.11 * es, ey + 0.02], [s * ex, ey - 0.13 * es], [s * ex + 0.11 * es, ey + 0.02], 12), 0.04, INK, 2); lash(pen); });
      head.add(g); return { g, open, happy, closed };
    };
    rig.eyes = { L: eye(-1), R: eye(1) };
    const bb = new Buf(), BP = bb.on(S, null, HB);
    [1, -1].forEach(s => BP.line(qb([s * (ex - 0.1), ey + ery + 0.105], [s * ex, ey + ery + 0.1], [s * (ex + 0.085), ey + ery + 0.062], 6), 0.028, INK, 2));
    rig.brows = bb.mesh(); head.add(rig.brows);
    if (wears('glasses')) { const gb = new Buf(), GP = gb.on(S, null, HB), rr = erx * 1.5, circ = cx => { const o = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI * 2; o.push([cx + Math.cos(t) * rr, ey + Math.sin(t) * rr * 1.1]); } return o; };
      GP.line(circ(-ex), 0.034, INK, 4).line(circ(ex), 0.034, INK, 4).line(qb([-ex + rr, ey + 0.01], [0, ey + 0.07], [ex - rr, ey + 0.01], 6), 0.03, INK, 4); head.add(gb.mesh()); }
    const SM = surfEll(mrx, mry, mrz), MT = T(0, my, mzc), mouth = fn => { const q = new Buf(); fn(q.on(SM, MT, HB + 0.004)); const me = q.mesh(); head.add(me); return me; };
    const nose = pen => pen.line([[-0.06, 0.085], [-0.045, 0.052]], 0.027, INK, 1).line([[0.06, 0.085], [0.045, 0.052]], 0.027, INK, 1);
    rig.mouths = {
      idle: mouth(pen => { nose(pen); pen.line(qb([-0.078, -0.012], [-0.039, -0.085], [0, -0.012], 8).concat(qb([0, -0.012], [0.039, -0.085], [0.078, -0.012], 8).slice(1)), 0.029, INK, 1); }),
      happy: mouth(pen => { nose(pen); const pts = qb([-0.08, -0.005], [0, -0.03], [0.08, -0.005], 6).concat(qb([0.08, -0.005], [0.075, -0.125], [0, -0.13], 6).slice(1), qb([0, -0.13], [-0.075, -0.125], [-0.08, -0.005], 6).slice(1, -1));
        pen.fan(pts.map(q => [q[0] * 1.3, (q[1] + 0.06) * 1.26 - 0.06]), 0, -0.06, INK, 1, 1).fan(pts, 0, -0.06, '#7a2233', 2, 1).disc(0, -0.1, 0.036, 0.022, 0, '#ff7b8f', 3, 1, 10); }),
      sleep: mouth(pen => { nose(pen); pen.line(qb([-0.04, -0.03], [0, -0.068], [0.04, -0.03], 6), 0.027, INK, 1); }),
      o: mouth(pen => { nose(pen); pen.disc(0, -0.05, 0.04, 0.05, 0, INK, 1, 1, 12).disc(0, -0.055, 0.022, 0.028, 0, '#ff7b8f', 2, 1, 10); })
    };
    rig.headTop = grp(0, topY, 0); head.add(rig.headTop); rig.mouthPt = grp(0, my - 0.1, mzc + mrz); head.add(rig.mouthPt); rig.headTopY = topY; rig.headBareTop = b + 0.12;
    rig.head = head;
    const au = drop('aura'); if (au && au.sh === 'halo') rig.aura = buildAura(D, au, rig); // modelled at head scale, before the bake
    bake(head, hs);
    const lean = grp(D.hx, D.headY - by - b * hs * 0.8, 0); head.position.set(0, b * hs * 0.8, 0); lean.add(head); body.add(lean);
    rig.neck = lean; rig.headPos = lean.position.clone(); rig.headR = a * hs; rig.headH = b * hs;
    const collar = drop('tack') && drop('tack').sh !== 'saddle' || wears('scarf') || wears('bell') || wears('medal'); // asleep, the head rests on what hangs under the chin instead of pushing it into the ground
    rig.lieY = bh; rig.headSleepW = new V3(bl * 0.8 + a * hs * 0.35, b * hs * (collar ? 0.36 : 0.2), bw * 0.34); rig.eatYaw = -1.2;
    rig.togA = Math.atan((bw * 0.42 - lr * 0.9) / hipY);

    /* things that stand around the pet: pedestal, held thing, aura, the top tier's lights, mood charms */
    const bs = drop('base'), hl = drop('held'), top = dd.find(x => x.t >= 4);
    if (bs) { rig.base = buildBase(D, bs, shades); root.add(rig.base); }
    if (hl) { rig.held = buildHeld(D, hl, shades); root.add(rig.held); }
    for (const g of [rig.base, rig.held]) if (g) g.userData.at = [g.position.x, g.position.z];
    if (au && au.sh !== 'halo') rig.aura = buildAura(D, au, rig);
    if (rig.aura) root.add(rig.aura);
    if (top) { rig.sky = buildSky(D, top); root.add(rig.sky); }
    const fx = grp(); root.add(fx); rig.fxRoot = fx;
    const add = (k, list) => { rig.fx[k] = list.map(([shape, r, hex, x, y]) => { const m = charm(shape, r, hex); m.userData.at = [x, y]; m.visible = false; fx.add(m); return m; }); };
    add('happy', [['spark', 0.15, YEL, 0.78, 0.5], ['spark', 0.1, YEL, -0.74, 0.62], ['spark', 0.08, WHITE, 0.95, -0.05]]);
    add('cheer', [['heart', 0.16, RED, 0.74, 0.52]]);
    add('sleep', [['z', 0.13, ZZZ, 0.46, 0.66], ['z', 0.09, ZZZ, 0.7, 0.9]]);
    // How high the happy hop may go: a tall hat with a halo on the grown calf must not leave the picture.
    root.updateMatrixWorld(true); let hi = 0; const bx = new THREE.Box3();
    root.traverse(o => { if (o.isMesh && o.userData.solids) { let up = o, skip = false; while (up) { if (up === fx || up === rig.base || up === rig.held) skip = true; up = up.parent; } if (skip) return; o.geometry.computeBoundingBox(); hi = Math.max(hi, bx.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.y); } });
    rig.topY = hi; rig.hopH = clamp(HOP_TOP - hi, 0.06, 0.36);
    return rig;
  }

  /* ---------- food: a red bowl of borts; on a little stool while eating, empty on the ground while hungry ---------- */
  function buildBowl(standH, withFood) {
    const g = grp(), b = new Buf(), h = Math.max(0, standH);
    if (h > 0.05) b.solid(lathe([[0, 0], [0.2, 0], [0.22, 0.04], [0.16, 0.09], [0.15, h - 0.06], [0.24, h - 0.03], [0.24, h], [0, h]], 16), { col: '#c98a5c', shade: '#9a5f38', name: 'stool' });
    b.solid(lathe([[0, 0], [0.15, 0], [0.24, 0.06], [0.27, 0.15], [0.24, 0.165], [0.2, 0.1], [0, 0.085]], 20), { m: T(0, h, 0), col: RED, shade: mixHex(RED, INK, 0.25), bias: 0.01, name: 'bowl' });
    g.add(b.mesh());
    if (withFood) { const f = new Buf();
      [[-0.08, 0, 0.3], [0.07, 0.04, -0.5], [0, -0.07, 1.2], [0.01, 0.07, 2.2]].forEach(([x, z, r], i) => f.solid(superEll(0.075, 0.045, 0.05, 2.6, 10, 6), { m: RT(x, 0.035 + i * 0.012, z, 0.3, r, 0.2), col: BORTS, shade: mixHex(BORTS, INK, 0.3), bias: 0.02, w: 0.75, name: 'borts' }));
      const food = grp(0, h + 0.1, 0); food.add(f.mesh()); g.add(food); g.userData.food = food; }
    return g;
  }
  function buildShadow() {
    const p = [0, 0, 0], i = [], n = 32;
    for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; p.push(Math.cos(a), 0, Math.sin(a)); i.push(0, 1 + (k + 1) % n, 1 + k); }
    const g = newGeo(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i);
    const m = new THREE.Mesh(g, MAT.shadow); m.renderOrder = -5; m.frustumCulled = false; return m;
  }

  /* ---------- poses: what each mood asks of the rig at time t; the stage eases towards it ---------- */
  const P0 = { hop: 0, sq: 1, wig: 0, bodyY: 0, pitch: 0, roll: 0, lie: 0, hYaw: 0, hPitch: 0, hRoll: 0, hDown: 0, hFwd: 0, puff: 0, ear: 0, earBack: 0, tail: 0, tailUp: 0, legA: 0, together: 0, tuck: 0, eyeS: 1 };
  const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));
  const lookYaw = (rig, az) => { const d = wrap(az - rig.fwd), lim = 1.36, ad = Math.abs(d); return ad > 2.2 ? Math.sign(d) * lerp(lim, 0.5, (ad - 2.2) / (Math.PI - 2.2)) : clamp(d, -lim, lim); };
  function hopCurve(c, H) {
    if (c < 0.55) { const u = c / 0.55; return { hop: 0, sq: 1 - 0.17 * u * u, wig: Math.sin(c * Math.PI * 2 * 4.2) * (0.35 + 0.65 * u), tuck: 0 }; }
    if (c < 0.66) { const u = (c - 0.55) / 0.11; return { hop: 0, sq: 0.83 + 0.33 * u, wig: 0, tuck: 0 }; }
    if (c < 1.18) { const u = (c - 0.66) / 0.52; return { hop: H * 4 * u * (1 - u), sq: 1.16 - 0.1 * Math.sin(u * Math.PI), wig: 0, tuck: Math.sin(u * Math.PI) }; }
    if (c < 1.5) { const u = c - 1.18, k = Math.min(1, u / 0.05); return { hop: 0, sq: lerp(1.16, 1 - 0.2 * Math.exp(-u * 8) * Math.cos(u * 24), k), wig: 0, tuck: 0 }; }
    if (c < 1.92) { const u = (c - 1.5) / 0.42; return { hop: H * 0.28 * 4 * u * (1 - u), sq: 1 + 0.05 * Math.sin(u * Math.PI), wig: 0, tuck: 0.3 * Math.sin(u * Math.PI) }; }
    const u = c - 1.92; return { hop: 0, sq: 1 - 0.07 * Math.exp(-u * 9) * Math.cos(u * 22), wig: 0, tuck: 0 };
  }
  function poseFor(rig, mood, t, az, el) {
    const p = Object.assign({}, P0), sin = Math.sin, y = lookYaw(rig, az), TAU = Math.PI * 2;
    p.eL = p.eR = 'open'; p.mouth = 'idle'; p.brows = false; p.blinks = 1; p.hYaw = y; p.hPitch = -el * 0.35; p.tail = 0.3 * sin(t * 2.3); p.tailUp = 0.1;
    if (mood === 'hungry') { // a hopeful look up, front feet together, a small tummy rumble now and then
      p.hPitch = -0.2 + 0.03 * sin(t * 1.3); p.hRoll = 0.1 * sin(t * 0.9); p.together = 1; p.pitch = 0.07; p.bodyY = -0.012; p.ear = -0.32; p.earBack = 0.25; p.tail = 0.14 * sin(t * 1.4); p.tailUp = -0.25; p.eyeS = 1.08; p.brows = true; p.blinks = 0.5; p.mouth = 'o';
      const ph = t % 3.1, rum = ph < 0.55 ? sin(ph / 0.55 * Math.PI) : 0; p.sq = 1 + 0.012 * rum * sin(t * 30); p.legA = 0.1 + 0.1 * rum;
    } else if (mood === 'eat') { // the head dips to the bowl and chews for as long as the app keeps the mood
      const e = sstep(0.05, 0.4, t), ch = 0.5 + 0.5 * sin(Math.max(0, t - 0.4) * TAU * 2.4);
      p.hYaw = lerp(y, rig.eatYaw, e); p.hPitch = lerp(p.hPitch, 0.16, e); p.hDown = e * rig.headH * 0.3; p.hFwd = e * 0.06; p.pitch = -0.1 * e; p.bodyY = -0.03 * e; // a small dip: the face stays towards the child
      if (t > 0.4) { p.puff = 0.55 + 0.45 * ch; p.eL = p.eR = 'happy'; p.ear = 0.25 + 0.2 * ch; p.tail = 0.5 * sin(t * 7); p.sq = 1 + 0.015 * ch; } else { p.ear = 0.7; p.eyeS = 1.1; }
    } else if (mood === 'happy') {
      const h = hopCurve(t % 2.9, rig.hopH); Object.assign(p, h); p.eL = p.eR = 'happy'; p.mouth = 'happy';
      p.hRoll = 0.1 * sin(t * 3.1) + h.wig * 0.05; p.hPitch -= 0.08 * h.tuck; p.ear = 0.35 + 0.4 * h.tuck; p.tail = 0.6 * sin(t * 9); p.tailUp = 0.45;
    } else if (mood === 'cheer') { // "never mind, try again": a wink, a raised front foot, a heart
      p.eR = 'happy'; p.hRoll = -0.15 + 0.035 * sin(t * 2.1); p.hPitch -= 0.05; p.bodyY = 0.022 * Math.abs(sin(t * 2.4)); p.sq = 1 + 0.02 * sin(t * 4.8);
      p.legA = 0.62 + 0.2 * sin(t * 5.2); p.ear = 0.45; p.tail = 0.4 * sin(t * 4); p.tailUp = 0.3; p.blinks = 0;
    } else if (mood === 'sleep') { // curled up, slow breath
      p.lie = 1; p.hYaw = -1.05; p.hRoll = 0.24; p.hPitch = 0.06; p.sq = 1 + 0.028 * sin(TAU * t / 4.4); p.ear = -0.5; p.earBack = 0.3; p.tail = 0.95; p.tailUp = -0.35; p.eL = p.eR = 'closed'; p.mouth = 'sleep';
    } else if (mood === 'wash') { // a happy shake
      const k = Math.exp(-t * 1.6); p.wig = sin(t * 26) * 0.9 * k; p.eL = p.eR = 'happy'; p.mouth = 'happy'; p.ear = 0.5 * sin(t * 26) * k; p.tail = 0.7 * sin(t * 20) * k; p.sq = 1 + 0.03 * sin(t * 13) * k;
    } else { // idle: a little bounce and curious head tilts
      const c = t % 6.6; p.bodyY = 0.016 * sin(TAU * t / 1.7); p.sq = 1 + 0.022 * sin(TAU * t / 1.7 + 0.7);
      p.hRoll = 0.17 * (sstep(1.9, 2.3, c) - sstep(3.9, 4.3, c)) - 0.12 * (sstep(4.9, 5.2, c) - sstep(6.0, 6.3, c)); p.hYaw = y + 0.07 * sin(t * 0.6); p.hPitch += 0.03 * sin(t * 0.8); p.ear = 0.5 * Math.max(0, sin(t * 1.9 + 1)) ** 10;
    }
    return p;
  }
  const _v = new V3(), _a = new V3(), _b = new V3(), _q = new THREE.Quaternion();
  /* st: { sp: springs, blink, mood (for the charms), cam } */
  function applyPose(rig, p, t, st) {
    const D = rig.D, lie = p.lie, sp = st.sp, inv = 1 / Math.sqrt(p.sq);
    rig.root.position.y = p.hop; rig.root.scale.set(inv, p.sq, inv);
    rig.body.position.y = lerp(rig.bodyY, rig.lieY, lie) + p.bodyY; rig.body.rotation.set(p.roll + p.wig * 0.06, p.wig * 0.12, p.pitch);
    const fold = Math.min(0.7, D.bl * 0.5 / rig.legLen); // asleep: legs tucked under the body, hooves meeting in the middle
    for (const L of rig.legs) { const h = L.hip;
      h.position.set(L.x0, lerp(L.y0, D.lr + 0.03, lie), L.z0 * (1 - lie * 0.5));
      let rz = (L.front ? -1 : 1) * lie * 1.44 + (L.front ? 1 : -1) * p.tuck * 0.42; h.scale.setScalar(lerp(1, fold, lie));
      if (L.front && L.side === 1) rz += p.legA * 1.15;
      h.rotation.set(L.front ? L.side * p.together * rig.togA : 0, 0, rz); }
    const yawAbs = rig.fwd + p.hYaw, ln = 0.08 * (1 - lie) + p.hFwd;
    _v.copy(rig.headSleepW); _v.y -= rig.lieY;
    rig.neck.position.lerpVectors(rig.headPos, _v, lie); rig.neck.position.x += Math.sin(yawAbs) * ln; rig.neck.position.z += Math.cos(yawAbs) * ln; rig.neck.position.y -= p.hDown;
    rig.neck.rotation.order = 'YXZ'; rig.neck.rotation.set(p.hPitch, yawAbs, p.hRoll);
    rig.head.scale.set(1 + p.puff * 0.09, 1 - p.puff * 0.045, 1 + p.puff * 0.05);
    rig.ears.forEach(e => { const s = e.userData.side; e.rotation.z = e.userData.rz + s * (p.ear * 0.45 + sp.ear.x); e.rotation.y = -s * p.earBack * 0.5; });
    if (rig.tuft) { rig.tuft.rotation.z = sp.tuft.x; rig.tuft.scale.y = 1 + sp.hump.x * 0.8; }
    rig.tail.rotation.set(0, p.tail, -(p.tailUp + sp.tail.x));
    for (const k of ['L', 'R']) { const E = rig.eyes[k], mode = k === 'L' ? p.eL : p.eR; E.open.visible = mode === 'open'; E.happy.visible = mode === 'happy'; E.closed.visible = mode === 'closed'; E.g.scale.set(p.eyeS, p.eyeS * (mode === 'open' ? st.blink : 1), 1); }
    for (const k in rig.mouths) rig.mouths[k].visible = k === p.mouth;
    rig.brows.visible = !!p.brows;
    // pedestals stay flat on the ground while the pet hops and squashes on them
    for (const g of [rig.base, rig.held]) if (g) { const o = g.userData.at; g.position.set(o[0] / inv, -p.hop / p.sq, o[1] / inv); g.scale.set(1 / inv, 1 / p.sq, 1 / inv); }
    if (rig.held) rig.held.rotation.z = 0.03 * Math.sin(t * 1.3);
    // lights and charms: they face the camera, twinkle, and follow the head where the sticker puts them by the head
    const q = st.cam ? st.cam.quaternion : null, tw = (g, i) => { const s = 0.82 + 0.18 * Math.sin(t * 3 + (g.userData.tw || i)); g.scale.setScalar(s); if (q) g.quaternion.copy(q); };
    for (const g of [rig.aura, rig.sky]) { if (!g) continue; g.children.forEach(m => { if (m.userData.face && q) m.quaternion.copy(q); }); (g.userData.spin || []).forEach(tw); }
    if (rig.aura && rig.aura.userData.ring) { const R = rig.aura.userData.ring; R.rotation.y = t * 0.5; if (q) { R.updateMatrixWorld(true); R.getWorldQuaternion(_q).invert(); rig.aura.userData.riders.forEach(m => m.quaternion.copy(_q).multiply(q)); } }
    rig.root.updateMatrixWorld(true); rig.fxRoot.worldToLocal(rig.head.getWorldPosition(_a)); const hk = rig.headR / 0.6;
    for (const k in rig.fx) rig.fx[k].forEach((m, i) => { m.visible = st.mood === k; if (!m.visible) return; const [x, y] = m.userData.at, bob = k === 'sleep' ? 0.05 * Math.sin(t * 1.2 + i) : 0;
      m.position.set(_a.x + x * hk * 1.2, _a.y + y * hk * 1.1 + bob, 0.9); tw(m, i); if (k !== 'happy') m.scale.setScalar(k === 'cheer' ? 1 + 0.12 * Math.sin(t * 6) : 1); });
  }
  /* where the head is in front of the body it is layered over it, like the sticker; behind the body it is not */
  function setLayer(rig, cam) {
    cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    rig.head.getWorldPosition(_a).applyMatrix4(cam.matrixWorldInverse); rig.body.getWorldPosition(_b).applyMatrix4(cam.matrixWorldInverse);
    U.uLayer.value = sstep(-0.35, 0.05, _a.z - _b.z);
  }
  const disposeTree = obj => obj.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  return {
    build(look) { const rig = buildBotgo(look); rig.root.userData.rig = rig; return rig; },
    buildBowl, buildShadow, poseFor, applyPose, setLayer, lookYaw, P0, disposeTree,
    dispose() { for (const k in MAT) MAT[k].dispose(); }
  };
};

/* ---------- the stage: one canvas, one renderer, one loop ----------
   env: { reduce, slowMs, probe, onFail(why), onGone() (it freed itself: its room left the page), T (three, for tests), renderer(canvas) (tests), now() }.
   The stage owns everything it creates and gives all of it back in dispose(). */
// Camera: fixed for every stage, so growth shows. The canvas covers the room's whole scene (400 x 300, index.html
// .pet-wrap .p3) and the 3D calf stands exactly where the sticker under it stands, at the sticker's size, so nothing
// jumps when the canvas takes over. The sticker is a 220 x 200 drawing shown 216 scene units wide, moved by (10, -6),
// body centre at x 85, ground at y 182; one world unit is 80 sticker units = 78.5 scene units:
//   VIEW_H = 300 / 78.5, ground = (9 + 24 * 0.982) / 300 of the height, view centre = (110 - 95) / 80 right of the body.
const AZ = 0.2, EL = 0.1, VIEW_H = 3.82, GROUND_AT = 0.1087, CENTER_X = 0.19, HOP_TOP = 3.0;
P3.VIEW = { AZ, EL, FOV: 22, ASPECT: 400 / 300 };
P3.place = camera => { // also used by the framing test: nothing the pet wears may leave this view
  const d = VIEW_H / 2 / Math.tan(11 * Math.PI / 180), ty = VIEW_H * (0.5 - GROUND_AT), c = Math.cos(EL);
  camera.position.set(CENTER_X + Math.sin(AZ) * d * c, ty + Math.sin(EL) * d, Math.cos(AZ) * d * c); camera.lookAt(CENTER_X, ty, 0); camera.updateMatrixWorld();
};
const STATIC_T = { eat: 1.0, happy: 0.92, sleep: 1.1 };                       // the still frame of each mood (reduced motion)
const ACTS = { eat: ['eat', 1.5], dance: ['happy', 2.9], love: ['cheer', 1.6], wash: ['wash', 1.4] }; // the room's button gestures
const KZ = { lie: [34, 0.95], hDown: [60, 0.8], hFwd: [60, 0.8], hYaw: [70, 0.62], together: [60, 0.7] }, DIRECT = { hop: 1, sq: 1, wig: 1, puff: 1, tail: 1 };
P3.stage = function (env) {
  env = env || {};
  const THREE = env.T || P3.T, B = P3.make(THREE), doc = globalThis.document, now = env.now || (() => performance.now());
  const canvas = doc.createElement('canvas'); canvas.className = 'p3'; canvas.setAttribute('role', 'img');
  const renderer = env.renderer ? env.renderer(canvas) : new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  P3.live.gl++;
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2)); // never more than 2: a 3x phone would shade 2.25 times the pixels for nothing
  if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(P3.VIEW.FOV, 1, 1, 60), shadow = B.buildShadow(); shadow.position.y = 0.004; scene.add(shadow);
  const S = { dead: false, host: null, key: '', look: null, rig: null, bowl: null, dish: null, mood: 'idle', t: 0, act: null, raf: 0, last: 0, w: 0, h: 0, hidden: !!doc.hidden, gone: 0,
    cur: Object.assign({}, B.P0), vel: {}, modes: { eL: 'open', eR: 'open', mouth: 'idle', brows: false, blinks: 1 }, sp: null, blink: 1, blinkAt: 1.6, blinkDur: 0.15, prev: null, probe: [], probed: false };
  const stats = { first: 0, median: 0, frames: 0, tris: 0, calls: 0, reduce: !!env.reduce };
  const newSprings = () => ({ ear: { x: 0, v: 0 }, tuft: { x: 0, v: 0 }, hump: { x: 0, v: 0 }, tail: { x: 0, v: 0 } });
  const spring = (o, target, K, Z, dt) => { o.v += (K * (target - o.x) - 2 * Z * Math.sqrt(K) * o.v) * dt; o.x += o.v * dt; };
  S.sp = newSprings();
  const listeners = [];
  const on = (target, type, fn) => { target.addEventListener(type, fn); listeners.push([target, type, fn]); P3.live.on++; };
  const fail = why => { if (!S.dead && env.onFail) env.onFail(why); };
  on(canvas, 'webglcontextlost', e => { if (e && e.preventDefault) e.preventDefault(); fail('lost'); });
  // A stage whose room has left the page gives everything back. The frame loop notices that by itself; a still
  // (reduced-motion) stage has no loop, so a slow timer and every tab switch look instead.
  const gone = () => { api.dispose(); if (env.onGone) env.onGone(); }; // tell the owner, so it stops listening for this stage
  const orphan = () => { if (!S.dead && S.host && !canvas.isConnected) { gone(); return true; } return false; };
  on(doc, 'visibilitychange', () => { if (orphan()) return; S.hidden = !!doc.hidden; S.probe.length = 0; S.last = 0; if (!S.hidden) kick(); });
  if (env.reduce && globalThis.setInterval) { S.poll = setInterval(orphan, 1500); S.polling = true; P3.live.tm++; }
  let ro = null;
  if (globalThis.ResizeObserver) { ro = new ResizeObserver(() => { if (layout()) draw(); }); ro.observe(canvas); P3.live.obs++; }

  const mood = () => (S.act ? S.act[0] : S.mood);
  function layout() {
    const w = canvas.clientWidth | 0, h = canvas.clientHeight | 0; if (!w || !h) return false;
    if (w !== S.w || h !== S.h) { S.w = w; S.h = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); P3.place(camera); }
    return true;
  }
  const state = () => ({ sp: S.sp, blink: S.blink, mood: mood(), cam: camera });
  function setPoseNow(t) { const p = B.poseFor(S.rig, mood(), t, AZ, EL); for (const n in B.P0) { S.cur[n] = p[n]; S.vel[n] = 0; } Object.assign(S.modes, { eL: p.eL, eR: p.eR, mouth: p.mouth, brows: p.brows, blinks: p.blinks }); S.sp = newSprings(); S.prev = null; }
  function free(k) { if (S[k]) { scene.remove(S[k].root || S[k]); B.disposeTree(S[k].root || S[k]); S[k] = null; } }
  function rebuild(look) {
    free('rig'); free('bowl'); free('dish');
    const rig = S.rig = B.build(look); scene.add(rig.root);
    // the bowl stands where the mouth comes down to in the eating pose; an empty one waits on the ground while hungry
    B.applyPose(rig, Object.assign(B.poseFor(rig, 'eat', STATIC_T.eat, AZ, EL)), STATIC_T.eat, { sp: newSprings(), blink: 1, mood: 'eat', cam: camera });
    const m = rig.mouthPt.getWorldPosition(new THREE.Vector3());
    S.bowl = B.buildBowl(Math.max(0, m.y - 0.2), true); S.bowl.position.set(m.x, 0, m.z); S.bowl.visible = false; scene.add(S.bowl);
    S.dish = B.buildBowl(0, false); S.dish.position.set(rig.D.hx + rig.headR * 1.25, 0, 0.12); S.dish.visible = false; scene.add(S.dish);
    shadow.scale.set(rig.D.bl + 0.75, 1, Math.max(rig.D.bw * 0.9, 0.34)); shadow.position.x = CENTER_X - 0.02; shadow.visible = !rig.base;
    let tris = 0; scene.traverse(o => { if (o.isMesh) tris += o.userData.trisAll || 0; }); stats.tris = tris;
    setPoseNow(env.reduce ? STATIC_T[mood()] || 1 : S.t);
  }
  function show() { // pose -> scene
    const m = mood(); B.applyPose(S.rig, Object.assign({}, S.cur, S.modes), S.t, state());
    S.bowl.visible = m === 'eat'; S.dish.visible = m === 'hungry';
    if (S.bowl.visible) { const pop = Math.min(1, S.t / 0.3); S.bowl.scale.setScalar(env.reduce ? 1 : 0.5 + 0.5 * Math.sin(pop * Math.PI / 2)); S.bowl.userData.food.scale.setScalar(env.reduce ? 0.7 : Math.max(0.3, 1 - S.t / 4)); }
  }
  function draw() { if (S.dead || !S.rig || !S.w) return; show(); B.setLayer(S.rig, camera); renderer.render(scene, camera); stats.frames++; if (renderer.info && renderer.info.render) stats.calls = renderer.info.render.calls; }
  function step(dt) {
    S.t += dt; if (S.act && S.t >= S.act[1]) { S.act = null; S.t = 0; }
    const target = B.poseFor(S.rig, mood(), S.t, AZ, EL), cur = S.cur, vel = S.vel;
    for (const n in B.P0) { if (DIRECT[n]) { cur[n] = target[n]; continue; } const kz = KZ[n] || [130, 0.5]; vel[n] = (vel[n] || 0) + (kz[0] * (target[n] - cur[n]) - 2 * kz[1] * Math.sqrt(kz[0]) * (vel[n] || 0)) * dt; cur[n] += vel[n] * dt; }
    Object.assign(S.modes, { eL: target.eL, eR: target.eR, mouth: target.mouth, brows: target.brows, blinks: target.blinks });
    if (S.modes.blinks > 0) { // mostly quick blinks, every third one slow and sleepy
      if (S.t > S.blinkAt + S.blinkDur || S.t < S.blinkAt - 6) { const n = Math.floor(S.t * 7.3) % 3; S.blinkDur = n === 0 ? 0.55 : 0.15; S.blinkAt = S.t + (2.0 + ((S.t * 7919) % 2.4)) / S.modes.blinks; }
      const u = (S.t - S.blinkAt) / S.blinkDur; S.blink = u > 0 && u < 1 ? 1 - 0.9 * Math.sin(u * Math.PI) ** (S.blinkDur > 0.3 ? 0.6 : 1) : 1;
    } else S.blink = 1;
    // overlap: ears, forelock and tail drag a little behind the head and the body
    const rig = S.rig, headY = cur.hop + (lerp(rig.bodyY, rig.lieY, cur.lie) + cur.bodyY + rig.headPos.y - cur.hDown) * cur.sq, nowP = { y: headY, yaw: cur.hYaw, roll: cur.hRoll + cur.wig * 0.3 };
    if (S.prev) { const vy = (nowP.y - S.prev.y) / dt, vyaw = (nowP.yaw - S.prev.yaw) / dt, vroll = (nowP.roll - S.prev.roll) / dt;
      spring(S.sp.ear, clamp(-vy * 0.32, -0.6, 0.6), 95, 0.32, dt); spring(S.sp.tuft, clamp(-vroll * 0.14 + vyaw * 0.06, -0.5, 0.5), 75, 0.28, dt); spring(S.sp.hump, clamp(-vy * 0.1, -0.2, 0.2), 120, 0.28, dt); spring(S.sp.tail, clamp(vy * 0.5, -0.7, 0.7), 60, 0.35, dt); }
    S.prev = nowP;
  }
  function frame(ts) {
    S.raf = 0; P3.live.raf = Math.max(0, P3.live.raf - 1);
    if (S.dead) return;
    // Safety net for a room that vanished without telling us (a dialog closed by Escape): a canvas outside the document
    // for a second means nobody is looking, so everything is given back.
    if (!canvas.isConnected) { if (++S.gone > 60) return gone(); return kick(); } S.gone = 0;
    if (S.hidden || !S.rig) return;
    kick();
    const dtMs = S.last ? ts - S.last : 0;
    if (S.probed && dtMs && dtMs < 1000 / 30 - 2) return; // after the probe: 30 fps is plenty for this look and halves the battery cost
    S.last = ts;
    if (!layout()) return;
    step(Math.min(0.05, dtMs / 1000 || 0.033)); draw();
    // The device has to keep up: the median gap between the first frames (the very first one, which compiles the
    // shaders, is left out) must stay under slowMs, or the room goes back to the sticker for this session.
    if (!S.probed && dtMs) { S.probe.push(dtMs); if (S.probe.length >= (env.probe || 60)) { S.probed = true; const a = S.probe.slice().sort((x, y) => x - y); stats.median = a[a.length >> 1]; if (stats.median > (env.slowMs || 34)) fail('slow'); } }
  }
  function kick() { if (S.dead || S.raf || env.reduce || S.hidden || !S.rig) return; S.raf = requestAnimationFrame(frame); P3.live.raf++; }

  const api = {
    canvas, stats, dead: () => S.dead,
    /* Show `look` inside `host` (the room's pet box). The canvas moves there; the geometry is rebuilt only when the
       look changed, a new mood only changes the pose the springs ease towards. */
    mount(host, look) {
      if (S.dead) return false; const t0 = now();
      const key = JSON.stringify([look.t, look.polish, look.seed, look.c, look.wear, look.dd.map(x => [x.id, x.s, x.f])]);
      const turned = look.mood !== S.mood; S.mood = look.mood; if (turned) S.t = 0; // a new mood starts its own clock; new clothes keep the current one
      if (key !== S.key) { rebuild(look); S.key = key; } else if (turned && env.reduce) setPoseNow(STATIC_T[mood()] || 1);
      S.look = look; canvas.setAttribute('aria-label', look.label);
      if (canvas.parentNode !== host) host.appendChild(canvas);
      S.host = host; S.w = 0; layout(); draw();
      host.classList.add('p3-on'); // only now is the sticker under it hidden: a frame is on the canvas
      if (!stats.first) stats.first = now() - t0;
      kick(); return true;
    },
    /* a button gesture of the room (feed, play, talk, wash): a short mood on top of the current one */
    act(name) { if (S.dead || env.reduce || !has(ACTS, name) || S.mood === 'sleep') return; S.act = ACTS[name].slice(); S.t = 0; },
    dispose() {
      if (S.dead) return; S.dead = true;
      if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; P3.live.raf = Math.max(0, P3.live.raf - 1); }
      listeners.forEach(([t, ty, fn]) => { t.removeEventListener(ty, fn); P3.live.on--; }); listeners.length = 0;
      if (ro) { ro.disconnect(); ro = null; P3.live.obs--; }
      if (S.polling) { clearInterval(S.poll); S.polling = false; P3.live.tm--; }
      free('rig'); free('bowl'); free('dish'); shadow.geometry.dispose(); B.dispose();
      // Release the GL context now instead of at some later garbage collection: browsers allow only a handful at once.
      try { renderer.dispose(); if (renderer.forceContextLoss) renderer.forceContextLoss(); } catch (e) { /* a lost context cannot be lost again */ }
      P3.live.gl--;
      if (S.host && S.host.classList) S.host.classList.remove('p3-on');
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      S.host = null;
    }
  };
  return api;
};
})();
