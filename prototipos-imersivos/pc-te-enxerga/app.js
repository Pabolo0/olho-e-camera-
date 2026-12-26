"use strict";
/* ============================================================
   👁 O PC te enxerga — papel de parede vivo que percebe você.
   MediaPipe FaceMesh (468 landmarks) + canvas 2D.
   Sem câmera: o mouse simula o rosto, clique = surpresa.
   ============================================================ */

const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const video = document.getElementById("cam");
const statusEl = document.getElementById("status");
const statusText = document.getElementById("statusText");
const hintEl = document.getElementById("hint");
const camCard = document.getElementById("camCard");
const panel = {
  dist: document.getElementById("pDist"),
  dir: document.getElementById("pDir"),
  mouth: document.getElementById("pMouth"),
  eyes: document.getElementById("pEyes"),
  tilt: document.getElementById("pTilt"),
};

let W = 0, H = 0;
function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize);
resize();

/* ---------------- utilidades ---------------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const dist2d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function mixColor(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
}
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

const COL = {
  wine: [152, 20, 21],     // #981415
  red: [224, 52, 47],      // #e0342f
  gold: [232, 163, 61],    // surpresa
  goldLight: [255, 210, 122],
  cold: [43, 58, 85],      // longe / frio
  warm: [255, 110, 64],    // perto / quente
};

/* ---------------- estado percebido (suavizado) ----------------
   target = o que a câmera/mouse diz agora
   state  = o que está na tela (lerp em direção ao target)     */
const target = {
  faceX: 0.5, faceY: 0.45,   // rosto projetado na tela (0..1, já espelhado)
  closeness: 0.4,            // 0 = longe, 1 = colado na câmera
  roll: 0,                   // inclinação da cabeça (rad, sentido da tela)
  mouthOpen: 0,              // 0..1
  smile: 0,                  // 0..1
  userBlink: 0,              // 0..1 (pálpebras do usuário)
  faceW: 0.28,               // largura do rosto na imagem (p/ moldura)
};
const state = { ...target, surprise: 0, happy: 0, blink: 0 };

let mode = "loading";        // loading | camera | mouse
let faceSeen = false;
let lastFaceAt = 0;
let surprisePulseUntil = 0;  // clique no modo mouse
let lastBurstAt = 0;
let wasMouthWide = false;

/* ---------------- partículas ---------------- */
const MAX_PARTICLES = 90;
const MAX_BURST = 150;
const particles = [];
const bursts = [];

function spawnParticle(anywhere) {
  return {
    x: Math.random() * W,
    y: anywhere ? Math.random() * H : H + 10,
    vx: (Math.random() - 0.5) * 0.25,
    vy: -(0.12 + Math.random() * 0.35),
    r: 1 + Math.random() * 2.6,
    phase: Math.random() * Math.PI * 2,
    gold: Math.random() < 0.22,
  };
}
for (let i = 0; i < MAX_PARTICLES; i++) particles.push(spawnParticle(true));

function explode(x, y, n) {
  const now = performance.now();
  if (now - lastBurstAt < 900) return; // cooldown p/ não virar metralhadora
  lastBurstAt = now;
  for (let i = 0; i < n && bursts.length < MAX_BURST; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.2 + Math.random() * 4.2;
    bursts.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 0.8,
      r: 1.4 + Math.random() * 3,
      life: 1,
      decay: 0.008 + Math.random() * 0.014,
      gold: Math.random() < 0.65,
    });
  }
}

/* ---------------- piscada automática ---------------- */
let nextAutoBlink = performance.now() + 1800;
let autoBlinkStart = -1e9;
function autoBlinkAmount(now) {
  if (now >= nextAutoBlink) {
    autoBlinkStart = now;
    nextAutoBlink = now + 2400 + Math.random() * 2800;
    if (Math.random() < 0.18) nextAutoBlink = now + 420; // piscada dupla
  }
  const t = (now - autoBlinkStart) / 240; // 240ms fecha+abre
  if (t < 0 || t > 1) return 0;
  return Math.sin(t * Math.PI);
}

/* ============================================================
   MediaPipe FaceMesh
   Landmarks usados:
     1 nariz · 234/454 laterais do rosto (largura = distância)
     olhos (EAR): 33,160,158,133,153,144 e 362,385,387,263,373,380
     boca: 13 lábio sup. · 14 lábio inf. · 61/291 cantos
   ============================================================ */
function eyeAspectRatio(lm, idx) {
  const [p1, p2, p3, p4, p5, p6] = idx.map((i) => lm[i]);
  return (dist2d(p2, p6) + dist2d(p3, p5)) / (2 * dist2d(p1, p4) + 1e-6);
}

function onFaceResults(results) {
  if (mode !== "camera") setMode("camera");
  const faces = results.multiFaceLandmarks;
  if (!faces || faces.length === 0) {
    faceSeen = false;
    return;
  }
  const lm = faces[0];
  faceSeen = true;
  lastFaceAt = performance.now();

  // posição: espelha o x pra casar com a miniatura (scaleX(-1))
  target.faceX = clamp(1 - lm[1].x, 0.02, 0.98);
  target.faceY = clamp(lm[1].y, 0.02, 0.98);

  // distância: largura do rosto na imagem
  const faceW = dist2d(lm[234], lm[454]);
  target.faceW = faceW;
  target.closeness = clamp((faceW - 0.13) / (0.46 - 0.13), 0, 1);

  // inclinação (roll): vetor entre os centros dos olhos.
  // No vídeo cru o olho direito do usuário fica à esquerda da imagem,
  // então o sinal inverte pra bater com a tela espelhada.
  const eyeA = { x: (lm[33].x + lm[133].x) / 2, y: (lm[33].y + lm[133].y) / 2 };
  const eyeB = { x: (lm[362].x + lm[263].x) / 2, y: (lm[362].y + lm[263].y) / 2 };
  target.roll = clamp(-Math.atan2(eyeB.y - eyeA.y, eyeB.x - eyeA.x), -0.6, 0.6);

  // boca aberta: abertura vertical / largura da boca
  const mouthW = dist2d(lm[61], lm[291]) + 1e-6;
  const mouthRatio = dist2d(lm[13], lm[14]) / mouthW;
  target.mouthOpen = clamp((mouthRatio - 0.12) / 0.38, 0, 1);

  // sorriso: cantos da boca sobem em relação ao centro dos lábios
  const lipCenterY = (lm[13].y + lm[14].y) / 2;
  const cornerY = (lm[61].y + lm[291].y) / 2;
  const lift = (lipCenterY - cornerY) / mouthW;
  target.smile = clamp((lift - 0.04) / 0.16, 0, 1) * (1 - target.mouthOpen * 0.7);

  // piscada do usuário: EAR baixo = olho fechado
  const ear = (eyeAspectRatio(lm, [33, 160, 158, 133, 153, 144]) +
               eyeAspectRatio(lm, [362, 385, 387, 263, 373, 380])) / 2;
  target.userBlink = clamp((0.27 - ear) / 0.11, 0, 1);

  // surpresa: boca bem aberta (borda de subida) explode partículas
  const wide = target.mouthOpen > 0.55;
  if (wide && !wasMouthWide) {
    explode(target.faceX * W, target.faceY * H, 70);
  }
  wasMouthWide = wide;
}

function startCamera() {
  if (typeof FaceMesh === "undefined" || typeof Camera === "undefined") {
    setMode("mouse");
    return;
  }
  let faceMesh;
  try {
    faceMesh = new FaceMesh({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${file}`,
    });
  } catch (e) {
    setMode("mouse");
    return;
  }
  faceMesh.setOptions({
    maxNumFaces: 1,
    refineLandmarks: false,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5,
  });
  faceMesh.onResults(onFaceResults);

  let busy = false;
  const camera = new Camera(video, {
    onFrame: async () => {
      if (busy) return;
      busy = true;
      try { await faceMesh.send({ image: video }); } catch (e) { /* frame perdido */ }
      busy = false;
    },
    width: 640,
    height: 480,
  });
  camera.start().catch(() => setMode("mouse"));

  // se em 8s nenhum resultado chegou (permissão negada / sem webcam),
  // cai pro modo mouse — se a câmera acordar depois, ela assume sozinha.
  setTimeout(() => { if (mode === "loading") setMode("mouse"); }, 8000);
}

/* ---------------- modo mouse (fallback) ---------------- */
let mouseCloseness = 0.45;
window.addEventListener("mousemove", (e) => {
  if (mode === "camera") return;
  target.faceX = e.clientX / W;
  target.faceY = e.clientY / H;
  target.closeness = mouseCloseness;
  target.faceW = 0.16 + mouseCloseness * 0.3;
  target.roll = (target.faceX - 0.5) * 0.55;
  faceSeen = true;
  lastFaceAt = performance.now();
});
window.addEventListener("wheel", (e) => {
  if (mode === "camera") return;
  mouseCloseness = clamp(mouseCloseness - Math.sign(e.deltaY) * 0.08, 0.05, 1);
  target.closeness = mouseCloseness;
  target.faceW = 0.16 + mouseCloseness * 0.3;
}, { passive: true });
window.addEventListener("click", (e) => {
  if (mode === "camera") return;
  if (e.target.closest("a,button")) return;
  surprisePulseUntil = performance.now() + 900;
  explode(e.clientX, e.clientY, 80);
});
window.addEventListener("touchmove", (e) => {
  if (mode === "camera" || !e.touches[0]) return;
  const t = e.touches[0];
  target.faceX = t.clientX / W;
  target.faceY = t.clientY / H;
  target.closeness = mouseCloseness;
  target.roll = (target.faceX - 0.5) * 0.55;
  faceSeen = true;
  lastFaceAt = performance.now();
}, { passive: true });

function setMode(next) {
  mode = next;
  statusEl.classList.remove("seeing", "mouse");
  if (next === "camera") {
    statusEl.classList.add("seeing");
    statusText.textContent = "te vendo 👀";
    camCard.style.display = "";
    camCard.classList.remove("hidden");
    document.getElementById("showCam").classList.remove("visible");
  } else if (next === "mouse") {
    statusEl.classList.add("mouse");
    statusText.textContent = "sem câmera — o mouse é seu rosto (clique = surpresa, rodinha = distância)";
    camCard.style.display = "none";
    document.getElementById("showCam").classList.remove("visible");
    hintEl.innerHTML = "<b>move o mouse</b> · <b>clica</b> pra assustar ele · <b>rodinha</b> chega perto / afasta";
  }
}

/* esconder / mostrar miniatura */
document.getElementById("hideCam").addEventListener("click", () => {
  camCard.classList.add("hidden");
  document.getElementById("showCam").classList.add("visible");
});
document.getElementById("showCam").addEventListener("click", () => {
  camCard.classList.remove("hidden");
  document.getElementById("showCam").classList.remove("visible");
});

/* ============================================================
   Desenho
   ============================================================ */
function ambientColor() {
  // longe = frio/escuro · perto = quente · surpresa = dourado
  let c = mixColor(COL.cold, COL.wine, clamp(state.closeness * 1.6, 0, 1));
  c = mixColor(c, COL.warm, clamp((state.closeness - 0.55) / 0.45, 0, 1) * 0.55);
  c = mixColor(c, COL.gold, state.surprise * 0.85);
  return c;
}

function drawBackground(now, glow) {
  const breathe = 0.5 + 0.5 * Math.sin(now * 0.00055);
  const intensity = 0.35 + state.closeness * 0.65 + state.surprise * 0.5;

  const base = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, Math.max(W, H) * 0.85);
  base.addColorStop(0, "#160709");
  base.addColorStop(0.55, "#0b0406");
  base.addColorStop(1, "#050203");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, W, H);

  // halo que respira atrás dos olhos
  const haloR = Math.max(W, H) * (0.42 + breathe * 0.05 + state.closeness * 0.1);
  const halo = ctx.createRadialGradient(W / 2, H * 0.46, 0, W / 2, H * 0.46, haloR);
  halo.addColorStop(0, rgba(glow, 0.34 * intensity));
  halo.addColorStop(0.5, rgba(glow, 0.13 * intensity));
  halo.addColorStop(1, rgba(glow, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);

  // luz que segue o rosto projetado na tela
  if (faceSeen) {
    const fx = state.faceX * W, fy = state.faceY * H;
    const fr = 240 + state.closeness * 260;
    const fl = ctx.createRadialGradient(fx, fy, 0, fx, fy, fr);
    fl.addColorStop(0, rgba(mixColor(glow, COL.goldLight, state.surprise * 0.6), 0.16 * intensity));
    fl.addColorStop(1, rgba(glow, 0));
    ctx.fillStyle = fl;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawParticles(now, glow) {
  const fx = state.faceX * W, fy = state.faceY * H;
  const fleeR = 170 + state.closeness * 90;

  for (const p of particles) {
    p.phase += 0.008;
    p.x += p.vx + Math.sin(p.phase) * 0.22;
    p.y += p.vy + Math.cos(p.phase * 0.8) * 0.12;

    if (faceSeen) {
      const dx = p.x - fx, dy = p.y - fy;
      const d = Math.hypot(dx, dy) || 1;
      if (d < fleeR) {
        const push = (1 - d / fleeR) * 1.5;
        p.x += (dx / d) * push - (dy / d) * push * 0.45; // foge + orbita
        p.y += (dy / d) * push + (dx / d) * push * 0.45;
      }
    }
    if (p.y < -12 || p.x < -12 || p.x > W + 12) Object.assign(p, spawnParticle(false));

    const c = p.gold ? mixColor(COL.gold, COL.goldLight, state.surprise) : glow;
    const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(now * 0.002 + p.phase * 3));
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = rgba(c, 0.55 * tw);
    ctx.shadowColor = rgba(c, 0.9);
    ctx.shadowBlur = 8;
    ctx.fill();
  }
  ctx.shadowBlur = 0;

  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.x += b.vx; b.y += b.vy;
    b.vx *= 0.96; b.vy = b.vy * 0.96 + 0.03;
    b.life -= b.decay;
    if (b.life <= 0) { bursts.splice(i, 1); continue; }
    const c = b.gold ? COL.goldLight : COL.red;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * b.life, 0, Math.PI * 2);
    ctx.fillStyle = rgba(c, b.life * 0.95);
    ctx.shadowColor = rgba(c, 1);
    ctx.shadowBlur = 12;
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

/* moldurinha de rastreio no rosto projetado */
function drawFaceFrame(glow) {
  if (!faceSeen) return;
  const fx = state.faceX * W, fy = state.faceY * H;
  const s = clamp(state.faceW * W * 0.62, 46, 300);
  const len = s * 0.28;
  ctx.strokeStyle = rgba(mixColor(glow, COL.goldLight, state.surprise), 0.4);
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  ctx.beginPath();
  for (const [sx, sy] of corners) {
    ctx.moveTo(fx + sx * s - sx * len, fy + sy * s);
    ctx.lineTo(fx + sx * s, fy + sy * s);
    ctx.lineTo(fx + sx * s, fy + sy * s - sy * len);
  }
  ctx.stroke();
}

function almondPath(cx, cy, w, h, lid, happy) {
  const topH = h * (0.06 + 0.94 * lid) * (1 - happy * 0.55);
  const botH = h * (0.10 + 0.62 * lid) * (1 - happy * 0.45);
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.quadraticCurveTo(cx, cy - topH * 2, cx + w / 2, cy);
  ctx.quadraticCurveTo(cx, cy + botH * 2, cx - w / 2, cy);
  ctx.closePath();
  return { topH, botH };
}

function drawEye(cx, cy, w, h, side, glow) {
  const lid = clamp(1 - state.blink, 0.02, 1);
  const happy = state.happy;
  const gazeX = clamp((state.faceX - 0.5) * 2, -1, 1);
  const gazeY = clamp((state.faceY - 0.45) * 2, -1, 1);

  // brilho atrás do olho
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.72);
  bg.addColorStop(0, rgba(glow, 0.28 + state.surprise * 0.2));
  bg.addColorStop(1, rgba(glow, 0));
  ctx.fillStyle = bg;
  ctx.fillRect(cx - w * 0.72, cy - w * 0.72, w * 1.44, w * 1.44);

  // sobrancelha (sobe na surpresa, relaxa no sorriso)
  const browY = cy - h * 1.02 - state.surprise * h * 0.38 + happy * h * 0.08;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.40, browY + h * 0.16 - side * h * 0.02);
  ctx.quadraticCurveTo(cx, browY - h * 0.30, cx + w * 0.40, browY + h * 0.10 + side * h * 0.02);
  ctx.strokeStyle = "rgba(24,9,10,0.92)";
  ctx.lineWidth = h * 0.15;
  ctx.lineCap = "round";
  ctx.shadowColor = rgba(glow, 0.55);
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // globo ocular
  const { topH } = almondPath(cx, cy, w, h, lid, happy);
  const sclera = ctx.createRadialGradient(cx, cy, h * 0.2, cx, cy, w * 0.55);
  sclera.addColorStop(0, "#fff7ef");
  sclera.addColorStop(0.7, "#f3e2d6");
  sclera.addColorStop(1, "#cdb0a4");
  ctx.fillStyle = sclera;
  ctx.fill();

  ctx.save();
  almondPath(cx, cy, w, h, lid, happy);
  ctx.clip();

  // íris vinho/vermelha (dourada na surpresa)
  const irisCx = cx + gazeX * w * 0.17;
  const irisCy = cy + gazeY * h * 0.30 * lid;
  const irisR = h * 0.60;
  const irisInner = mixColor(COL.red, COL.goldLight, state.surprise * 0.8);
  const irisMid = mixColor(COL.wine, COL.gold, state.surprise * 0.8);
  const iris = ctx.createRadialGradient(irisCx, irisCy, irisR * 0.1, irisCx, irisCy, irisR);
  iris.addColorStop(0, rgba(irisInner, 1));
  iris.addColorStop(0.55, rgba(irisMid, 1));
  iris.addColorStop(0.88, "#4a060a");
  iris.addColorStop(1, "#24030a");
  ctx.beginPath();
  ctx.arc(irisCx, irisCy, irisR, 0, Math.PI * 2);
  ctx.fillStyle = iris;
  ctx.fill();

  // fibras da íris
  ctx.strokeStyle = rgba(mixColor(COL.goldLight, [255, 255, 255], 0.3), 0.20);
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + side;
    ctx.moveTo(irisCx + Math.cos(a) * irisR * 0.42, irisCy + Math.sin(a) * irisR * 0.42);
    ctx.lineTo(irisCx + Math.cos(a) * irisR * 0.94, irisCy + Math.sin(a) * irisR * 0.94);
  }
  ctx.stroke();

  // pupila: dilata quando você chega perto (e na surpresa)
  const pupilR = irisR * clamp(0.36 + state.closeness * 0.24 + state.surprise * 0.10, 0.3, 0.68);
  ctx.beginPath();
  ctx.arc(irisCx, irisCy, pupilR, 0, Math.PI * 2);
  ctx.fillStyle = "#070203";
  ctx.fill();

  // brilhos
  ctx.beginPath();
  ctx.arc(irisCx - irisR * 0.34, irisCy - irisR * 0.38, irisR * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(irisCx + irisR * 0.30, irisCy + irisR * 0.34, irisR * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,235,220,0.65)";
  ctx.fill();

  // sombra da pálpebra superior
  const lidShadow = ctx.createLinearGradient(0, cy - topH, 0, cy + h * 0.2);
  lidShadow.addColorStop(0, "rgba(60,10,14,0.38)");
  lidShadow.addColorStop(1, "rgba(60,10,14,0)");
  ctx.fillStyle = lidShadow;
  ctx.fillRect(cx - w / 2, cy - h, w, h * 1.3);
  ctx.restore();

  // linha dos cílios (topo) + cílios no canto externo
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, cy);
  ctx.quadraticCurveTo(cx, cy - topH * 2, cx + w / 2, cy);
  ctx.strokeStyle = "rgba(18,5,7,0.95)";
  ctx.lineWidth = Math.max(3, h * 0.075);
  ctx.lineCap = "round";
  ctx.shadowColor = rgba(glow, 0.6);
  ctx.shadowBlur = 8;
  ctx.stroke();
  ctx.shadowBlur = 0;

  if (lid > 0.35) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const t = 0.82 + i * 0.07;
      const lx = cx + side * w * (t - 0.5);
      const ly = cy - topH * 2 * (1 - Math.pow(2 * t - 1, 2)) * 0.5 - h * 0.02;
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + side * w * 0.045, ly - h * (0.16 - i * 0.03));
    }
    ctx.strokeStyle = "rgba(18,5,7,0.9)";
    ctx.lineWidth = Math.max(2, h * 0.045);
    ctx.stroke();
  }

  // olho feliz "^^": arco por cima, aparece com o sorriso
  if (happy > 0.03) {
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.42, cy + h * 0.18);
    ctx.quadraticCurveTo(cx, cy - h * 0.95, cx + w * 0.42, cy + h * 0.18);
    ctx.strokeStyle = `rgba(255,240,230,${happy * 0.95})`;
    ctx.lineWidth = h * 0.11;
    ctx.lineCap = "round";
    ctx.shadowColor = rgba(mixColor(COL.red, COL.gold, happy), 0.9);
    ctx.shadowBlur = 16 * happy;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // bochecha corada
    const cheek = ctx.createRadialGradient(cx, cy + h * 0.85, 0, cx, cy + h * 0.85, w * 0.4);
    cheek.addColorStop(0, `rgba(224,52,47,${happy * 0.30})`);
    cheek.addColorStop(1, "rgba(224,52,47,0)");
    ctx.fillStyle = cheek;
    ctx.fillRect(cx - w * 0.4, cy + h * 0.45, w * 0.8, w * 0.8);
  }
}

function drawEyes(glow) {
  const eyeW = Math.min(430, W * 0.40);
  const eyeH = eyeW * 0.50 * (1 + state.surprise * 0.30); // arregala na surpresa
  const gap = eyeW * 0.30;
  const gazeX = clamp((state.faceX - 0.5) * 2, -1, 1);
  const gazeY = clamp((state.faceY - 0.45) * 2, -1, 1);
  const cx = W / 2 + gazeX * 26;
  const cy = H * 0.46 + gazeY * 14;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.roll * 0.85); // inclina junto com a cabeça
  ctx.translate(-cx, -cy);
  drawEye(cx - eyeW / 2 - gap / 2, cy, eyeW, eyeH, -1, glow);
  drawEye(cx + eyeW / 2 + gap / 2, cy, eyeW, eyeH, 1, glow);
  ctx.restore();
}

/* ---------------- painel ---------------- */
let lastPanelAt = 0;
function updatePanel(now) {
  if (now - lastPanelAt < 120) return;
  lastPanelAt = now;

  if (!faceSeen) {
    panel.dist.textContent = mode === "camera" ? "rosto não encontrado" : "—";
    panel.dir.textContent = "—";
    panel.mouth.textContent = "—";
    panel.eyes.textContent = "—";
    panel.tilt.textContent = "—";
    return;
  }
  // cm aproximado a partir da largura do rosto (estimativa grosseira)
  const cm = Math.round(clamp(18 / Math.max(state.faceW, 0.05), 22, 220));
  const distLabel = cm < 45 ? "perto" : cm <= 85 ? "médio" : "longe";
  panel.dist.textContent = `${distLabel} · ~${cm} cm`;

  const dirX = state.faceX < 0.38 ? "esquerda" : state.faceX > 0.62 ? "direita" : "centro";
  const dirY = state.faceY < 0.36 ? "cima" : state.faceY > 0.64 ? "baixo" : "meio";
  panel.dir.textContent = `${dirX} · ${dirY}`;

  panel.mouth.textContent =
    state.surprise > 0.45 ? "aberta 😮" :
    state.happy > 0.45 ? "sorrindo 😊" :
    state.mouthOpen > 0.25 ? "entreaberta" : "fechada";
  panel.eyes.textContent = target.userBlink > 0.55 ? "fechados" : "abertos";

  const deg = Math.round(state.roll * 180 / Math.PI);
  panel.tilt.textContent = Math.abs(deg) < 3 ? "reta (0°)" :
    `${Math.abs(deg)}° p/ ${deg > 0 ? "direita" : "esquerda"}`;
}

/* ---------------- loop principal ---------------- */
function frame(now) {
  // sem rosto há um tempo: olhar vagueia, ambiente esfria
  if (mode === "camera" && now - lastFaceAt > 900) {
    faceSeen = false;
    target.faceX = 0.5 + Math.sin(now * 0.00045) * 0.28;
    target.faceY = 0.45 + Math.sin(now * 0.0007) * 0.14;
    target.closeness = 0.22;
    target.roll = Math.sin(now * 0.0003) * 0.08;
    target.mouthOpen = 0;
    target.smile = 0;
    target.userBlink = 0;
  }

  // surpresa: boca aberta ou clique (modo mouse)
  const surpriseTarget = clamp(
    Math.max((target.mouthOpen - 0.35) / 0.5, now < surprisePulseUntil ? 1 : 0), 0, 1);
  const happyTarget = target.smile > 0.35 ? clamp((target.smile - 0.35) / 0.5, 0, 1) : 0;

  // suavização (lerp) de tudo — nada treme
  const k = 0.09, kFast = 0.22;
  state.faceX = lerp(state.faceX, target.faceX, k);
  state.faceY = lerp(state.faceY, target.faceY, k);
  state.closeness = lerp(state.closeness, target.closeness, 0.05);
  state.roll = lerp(state.roll, target.roll, k);
  state.mouthOpen = lerp(state.mouthOpen, target.mouthOpen, kFast);
  state.smile = lerp(state.smile, target.smile, k);
  state.faceW = lerp(state.faceW, target.faceW, 0.06);
  state.surprise = lerp(state.surprise, surpriseTarget, surpriseTarget > state.surprise ? 0.16 : 0.045);
  state.happy = lerp(state.happy, happyTarget, happyTarget > state.happy ? 0.14 : 0.05);

  // piscada: a dele + a automática, a maior manda
  const blinkTarget = Math.max(target.userBlink, autoBlinkAmount(now));
  state.blink = lerp(state.blink, blinkTarget, blinkTarget > state.blink ? 0.55 : 0.35);

  const glow = ambientColor();
  drawBackground(now, glow);
  drawParticles(now, glow);
  drawFaceFrame(glow);
  drawEyes(glow);
  updatePanel(now);

  requestAnimationFrame(frame);
}

startCamera();
requestAnimationFrame(frame);
