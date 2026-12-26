"use strict";
/* ============================================================
   🪞 Espelho de outro eu — VTuber mínimo anime
   Avatar vetorial em canvas que imita você via MediaPipe
   FaceMesh. Sem câmera: segue o mouse, clique abre a boca.
   ============================================================ */

const canvas = document.getElementById("cena");
const ctx = canvas.getContext("2d");
const video = document.getElementById("webcam");
const statusTexto = document.getElementById("statusTexto");

let W = 0, H = 0, DPR = 1;
function redimensionar() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
}
window.addEventListener("resize", redimensionar);
redimensionar();

/* ---------------- personalização ---------------- */
const estilo = {
  cenario: "ceu",
  cabeloEstilo: "longo",
  cabeloCor: "preto",
  olhoCor: "vinho",
  acessorio: "nenhum",
};

const CABELOS = {
  preto: { base: "#2b2433", escuro: "#14101b", claro: "#574b66", brilho: "#9a8bb0" },
  loiro: { base: "#f2c14e", escuro: "#c07f24", claro: "#ffe29a", brilho: "#fff6d8" },
  vinho: { base: "#a1161b", escuro: "#5d0a0e", claro: "#e0342f", brilho: "#ff9a8a" },
  azul:  { base: "#2f6fe4", escuro: "#173a7d", claro: "#7db8ff", brilho: "#d6ecff" },
  rosa:  { base: "#f78fb8", escuro: "#d14d85", claro: "#ffc7dd", brilho: "#fff0f6" },
};
const OLHOS = {
  vinho: { base: "#c81e22", escuro: "#5d0a0e", claro: "#ff8a6b" },
  azul:  { base: "#2563eb", escuro: "#122f6e", claro: "#8fd0ff" },
  verde: { base: "#17a34a", escuro: "#075e28", claro: "#9df0b4" },
  roxo:  { base: "#7c3aed", escuro: "#3b1478", claro: "#d3b3ff" },
  ambar: { base: "#e08a00", escuro: "#7a4700", claro: "#ffd97a" },
};

document.querySelectorAll("#controles .grupo").forEach((grupo) => {
  const chave = grupo.dataset.grupo;
  grupo.querySelectorAll("button").forEach((btn) => {
    btn.addEventListener("click", () => {
      estilo[chave] = btn.dataset.valor;
      grupo.querySelectorAll("button").forEach((b) => b.classList.toggle("ativo", b === btn));
    });
  });
});

const camBox = document.getElementById("camBox");
const btnCam = document.getElementById("btnCam");
btnCam.addEventListener("click", () => {
  const oculto = camBox.classList.toggle("oculto");
  btnCam.textContent = oculto ? "mostrar câmera" : "esconder câmera";
});

/* ---------------- estado do rosto ----------------
   alvo = o que a câmera/mouse pede; atual = suavizado (lerp) */
const alvo  = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, boca: 0, sorriso: 0.25, pisca: 0, sobrancelha: 0 };
const atual = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, boca: 0, sorriso: 0.25, pisca: 0, sobrancelha: 0 };
let balanco = 0, balancoVel = 0;          // mola do cabelo
let ultimoRosto = 0, cameraAtiva = false, cameraFalhou = false;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mapa = (v, a, b, c, d) => c + (clamp(v, a, b) - a) / (b - a) * (d - c);

/* piscar independente ocasional */
let proximoPiscaAuto = performance.now() + 1800, piscaAutoInicio = -1e9;
function piscaAutomatico(agora) {
  if (agora >= proximoPiscaAuto) {
    piscaAutoInicio = agora;
    proximoPiscaAuto = agora + 2400 + Math.random() * 2800;
  }
  const t = (agora - piscaAutoInicio) / 220;      // fecha e abre em 220ms
  return t >= 0 && t <= 1 ? Math.sin(t * Math.PI) : 0;
}

/* ---------------- fallback: mouse ---------------- */
let mouseDentro = false, mousePressionado = false, ultimoMouse = 0;
window.addEventListener("pointermove", (e) => {
  mouseDentro = true; ultimoMouse = performance.now();
  if (cameraAtiva && performance.now() - ultimoRosto < 1500) return;
  const nx = (e.clientX / W) * 2 - 1, ny = (e.clientY / H) * 2 - 1;
  alvo.x = nx * 0.75; alvo.y = ny * 0.45;
  alvo.yaw = nx * 0.85; alvo.pitch = ny * 0.6;
  alvo.roll = nx * 0.10;
  alvo.sorriso = 0.35;
});
window.addEventListener("pointerdown", (e) => {
  if (e.target.closest("#controles, #hud, #voltar, #btnCam")) return;
  mousePressionado = true;
});
window.addEventListener("pointerup", () => { mousePressionado = false; });

/* ---------------- MediaPipe FaceMesh ---------------- */
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function razaoOlho(p, i) {  // EAR: cai quando o olho fecha
  return (dist(p[i[1]], p[i[5]]) + dist(p[i[2]], p[i[4]])) / (2 * dist(p[i[0]], p[i[3]]) + 1e-6);
}

function processarRosto(p) {
  const bochechaE = p[234], bochechaD = p[454], topo = p[10], queixo = p[152], nariz = p[1];
  const cx = (bochechaE.x + bochechaD.x) / 2, cy = (topo.y + queixo.y) / 2;
  const largura = Math.max(dist(bochechaE, bochechaD), 1e-4);
  const altura = Math.max(dist(topo, queixo), 1e-4);

  // espelhado: mover pra sua direita move o avatar pra direita da tela
  alvo.x = clamp((0.5 - cx) * 2.4, -1, 1);
  alvo.y = clamp((cy - 0.46) * 2.2, -1, 1);
  alvo.yaw = clamp(((cx - nariz.x) / largura) * 3.4, -1, 1);
  const olhoYE = (p[33].y + p[133].y) / 2, olhoYD = (p[362].y + p[263].y) / 2;
  alvo.pitch = clamp(((nariz.y - (olhoYE + olhoYD) / 2) / altura - 0.30) * 3.2, -1, 1);
  alvo.roll = clamp(-Math.atan2(p[263].y - p[33].y, p[263].x - p[33].x), -0.6, 0.6);

  // boca: abertura lábio a lábio + sorriso pelos cantos
  const abertura = dist(p[13], p[14]) / altura;
  alvo.boca = mapa(abertura, 0.012, 0.16, 0, 1);
  const cantoY = (p[61].y + p[291].y) / 2;
  const larguraBoca = dist(p[61], p[291]) / largura;
  alvo.sorriso = clamp(mapa((p[14].y - cantoY) / altura, 0.01, 0.09, 0, 0.8)
                       + mapa(larguraBoca, 0.34, 0.52, 0, 0.45), 0, 1);

  // olhos: EAR dos dois, média (um olho só = piscadela parcial)
  const ear = (razaoOlho(p, [33, 160, 158, 133, 153, 144])
             + razaoOlho(p, [362, 385, 387, 263, 373, 380])) / 2;
  alvo.pisca = mapa(ear, 0.24, 0.13, 0, 1);

  // sobrancelhas: distância sobrancelha→olho + boca de surpresa
  const sobDist = ((dist(p[105], p[159]) + dist(p[334], p[386])) / 2) / altura;
  alvo.sobrancelha = clamp(mapa(sobDist, 0.085, 0.15, 0, 1) * 0.8
                           + (alvo.boca > 0.62 ? 0.45 : 0), 0, 1);
}

function iniciarCamera() {
  if (typeof FaceMesh === "undefined" || typeof Camera === "undefined") {
    cameraFalhou = true;
    statusTexto.textContent = "sem câmera — ela segue seu mouse (clique abre a boca)";
    return;
  }
  const faceMesh = new FaceMesh({
    locateFile: (f) => "https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/" + f,
  });
  faceMesh.setOptions({
    maxNumFaces: 1, refineLandmarks: true,
    minDetectionConfidence: 0.55, minTrackingConfidence: 0.55,
  });
  faceMesh.onResults((res) => {
    if (res.multiFaceLandmarks && res.multiFaceLandmarks.length) {
      if (!cameraAtiva) statusTexto.textContent = "te achei! ela é você agora ✨";
      cameraAtiva = true;
      ultimoRosto = performance.now();
      processarRosto(res.multiFaceLandmarks[0]);
    }
  });
  const cam = new Camera(video, {
    onFrame: async () => { await faceMesh.send({ image: video }); },
    width: 640, height: 480,
  });
  cam.start().catch(() => {
    cameraFalhou = true;
    statusTexto.textContent = "sem câmera — ela segue seu mouse (clique abre a boca)";
  });
  setTimeout(() => {
    if (!cameraAtiva && !cameraFalhou)
      statusTexto.textContent = "permita a câmera… ou mexa o mouse pra brincar";
  }, 5000);
}
iniciarCamera();

/* ============================================================
   DESENHO
   ============================================================ */
function elipse(x, y, rx, ry, rot) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot || 0, 0, Math.PI * 2);
}
function gradienteVertical(y0, y1, paradas) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  paradas.forEach(([p, c]) => g.addColorStop(p, c));
  return g;
}
function estrela(x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const raio = i % 2 ? r * 0.45 : r, a = rot + i * Math.PI / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * raio, py = y + Math.sin(a) * raio;
    i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
  }
  ctx.closePath();
}

/* ---------- partículas (pétalas / brilhos) ---------- */
const particulas = Array.from({ length: 44 }, () => ({
  x: Math.random(), y: Math.random(), s: 4 + Math.random() * 8,
  v: 0.12 + Math.random() * 0.3, fase: Math.random() * Math.PI * 2,
  giro: Math.random() * Math.PI * 2, vGiro: (Math.random() - 0.5) * 1.6,
}));
function desenharParticulas(t, dt, cor) {
  particulas.forEach((p) => {
    p.y += p.v * dt / H * 60; p.giro += p.vGiro * dt;
    if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
    const x = p.x * W + Math.sin(t * 0.9 + p.fase) * 26, y = p.y * H;
    ctx.save(); ctx.translate(x, y); ctx.rotate(p.giro);
    ctx.fillStyle = cor;
    ctx.beginPath();  // pétala: duas curvas
    ctx.moveTo(0, -p.s);
    ctx.quadraticCurveTo(p.s * 0.85, -p.s * 0.2, 0, p.s);
    ctx.quadraticCurveTo(-p.s * 0.85, -p.s * 0.2, 0, -p.s);
    ctx.fill(); ctx.restore();
  });
}

/* ---------- cenários ---------- */
function cenarioCeu(t) {
  ctx.fillStyle = gradienteVertical(0, H, [[0, "#2b1440"], [0.42, "#7c1d3f"], [0.72, "#c93a3a"], [1, "#f59e5c"]]);
  ctx.fillRect(0, 0, W, H);
  // sol baixo com halo
  const sx = W * 0.72, sy = H * 0.66, sr = Math.min(W, H) * 0.13;
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr * 3.4);
  halo.addColorStop(0, "rgba(255,190,110,.75)"); halo.addColorStop(1, "rgba(255,140,80,0)");
  ctx.fillStyle = halo; ctx.fillRect(sx - sr * 3.4, sy - sr * 3.4, sr * 6.8, sr * 6.8);
  ctx.fillStyle = gradienteVertical(sy - sr, sy + sr, [[0, "#ffe9b0"], [1, "#ff9a52"]]);
  elipse(sx, sy, sr, sr); ctx.fill();
  // estrelas no topo
  ctx.fillStyle = "rgba(255,240,230,.8)";
  for (let i = 0; i < 46; i++) {
    const x = ((i * 173.3) % W), y = ((i * 97.7) % (H * 0.4));
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.4 + i));
    ctx.globalAlpha = tw * (1 - y / (H * 0.45));
    elipse(x, y, 1.6, 1.6); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // nuvens rosadas à deriva
  for (let i = 0; i < 7; i++) {
    const baseY = H * (0.10 + i * 0.085), esc = 0.7 + (i % 3) * 0.45;
    const x = ((i * 0.23 + t * 0.006 * (1 + i * 0.15)) % 1.25 - 0.12) * W;
    ctx.fillStyle = i % 2 ? "rgba(255,170,160,.34)" : "rgba(255,205,190,.42)";
    [[0, 0, 74], [58, 8, 52], [-60, 10, 48], [18, -16, 46]].forEach(([dx, dy, r]) => {
      elipse(x + dx * esc, baseY + dy * esc, r * esc, r * 0.36 * esc); ctx.fill();
    });
  }
  // colinas + cidadezinha silhueta
  ctx.fillStyle = "#40142c";
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, H * 0.86 - Math.sin(x * 0.004 + 2) * H * 0.035);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2a0d20";
  for (let i = 0; i < 26; i++) {
    const bw = 26 + (i * 37) % 44, bh = 34 + (i * 53) % 84, bx = (i / 26) * W + ((i * 29) % 18);
    ctx.fillRect(bx, H - bh, bw, bh);
    ctx.fillStyle = "rgba(255,205,120,.9)";
    for (let j = 0; j < 4; j++)
      if ((i * 7 + j * 3) % 3) ctx.fillRect(bx + 5 + (j % 2) * 13, H - bh + 8 + Math.floor(j / 2) * 16, 5, 7);
    ctx.fillStyle = "#2a0d20";
  }
}

function cenarioQuarto(t) {
  ctx.fillStyle = gradienteVertical(0, H, [[0, "#3d1a2e"], [0.7, "#55203a"], [1, "#2c1220"]]);
  ctx.fillRect(0, 0, W, H);
  const chaoY = H * 0.82;
  ctx.fillStyle = gradienteVertical(chaoY, H, [[0, "#5a2c33"], [1, "#33161e"]]);
  ctx.fillRect(0, chaoY, W, H - chaoY);
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(0, chaoY + i * i * 1.7); ctx.lineTo(W, chaoY + i * i * 1.7); ctx.stroke(); }
  // tapete
  ctx.fillStyle = "rgba(152,20,21,.55)"; elipse(W / 2, H * 0.94, W * 0.30, H * 0.055); ctx.fill();
  ctx.strokeStyle = "rgba(255,180,160,.35)"; ctx.lineWidth = 3;
  elipse(W / 2, H * 0.94, W * 0.25, H * 0.042); ctx.stroke();

  // janela com entardecer (esquerda)
  const jx = W * 0.07, jy = H * 0.13, jw = Math.min(W * 0.24, 300), jh = H * 0.52;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, 14); ctx.clip();
  ctx.fillStyle = gradienteVertical(jy, jy + jh, [[0, "#43205c"], [0.55, "#c93a3a"], [1, "#ffb066"]]);
  ctx.fillRect(jx, jy, jw, jh);
  ctx.fillStyle = "#ffe3a3"; elipse(jx + jw * 0.68, jy + jh * 0.72, jw * 0.16, jw * 0.16); ctx.fill();
  ctx.fillStyle = "rgba(255,200,190,.5)";
  elipse(jx + jw * 0.3 + Math.sin(t * 0.3) * 8, jy + jh * 0.3, jw * 0.3, jh * 0.05); ctx.fill();
  elipse(jx + jw * 0.75, jy + jh * 0.45, jw * 0.26, jh * 0.045); ctx.fill();
  ctx.fillStyle = "#2c1024";
  ctx.beginPath(); ctx.moveTo(jx, jy + jh);
  ctx.quadraticCurveTo(jx + jw * 0.5, jy + jh * 0.78, jx + jw, jy + jh * 0.92);
  ctx.lineTo(jx + jw, jy + jh); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = "#1d0c16"; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.roundRect(jx, jy, jw, jh, 14); ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(jx + jw / 2, jy); ctx.lineTo(jx + jw / 2, jy + jh); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(jx, jy + jh * 0.45); ctx.lineTo(jx + jw, jy + jh * 0.45); ctx.stroke();
  // cortinas vinho
  ctx.fillStyle = "rgba(120,16,22,.92)";
  [-1, 1].forEach((lado) => {
    const cx0 = lado < 0 ? jx - 8 : jx + jw + 8;
    ctx.beginPath(); ctx.moveTo(cx0, jy - 14);
    ctx.quadraticCurveTo(cx0 + lado * -34, jy + jh * 0.5, cx0 + lado * -6, jy + jh + 26);
    ctx.quadraticCurveTo(cx0 + lado * 26, jy + jh * 0.5, cx0 + lado * 22, jy - 14);
    ctx.closePath(); ctx.fill();
  });

  // pôster + prateleira (direita)
  const px = W * 0.80, py = H * 0.14, pw = Math.min(W * 0.13, 160), ph = pw * 1.35;
  ctx.fillStyle = "#f3e2d3"; ctx.beginPath(); ctx.roundRect(px, py, pw, ph, 8); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.roundRect(px + 8, py + 8, pw - 16, ph - 16, 5); ctx.clip();
  ctx.fillStyle = gradienteVertical(py, py + ph, [[0, "#241038"], [1, "#981415"]]);
  ctx.fillRect(px, py, pw, ph);
  ctx.fillStyle = "#ffe9b0"; elipse(px + pw * 0.66, py + ph * 0.3, pw * 0.17, pw * 0.17); ctx.fill();
  ctx.fillStyle = "#241038"; elipse(px + pw * 0.74, py + ph * 0.25, pw * 0.15, pw * 0.15); ctx.fill();
  ctx.fillStyle = "#fff3e0";
  [[0.25, 0.22], [0.4, 0.5], [0.72, 0.62], [0.3, 0.78]].forEach(([fx, fy], i) => {
    estrela(px + pw * fx, py + ph * fy, 7 + i * 1.6, t * 0.4 + i); ctx.fill();
  });
  ctx.restore();
  const prY = py + ph + H * 0.09;
  ctx.fillStyle = "#24101a"; ctx.fillRect(px - 14, prY, pw + 52, 10);
  const livros = ["#981415", "#e0342f", "#f2c14e", "#2f6fe4", "#f78fb8"];
  livros.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(px - 4 + i * 17, prY - 44 - (i % 3) * 6, 13, 44 + (i % 3) * 6);
  });
  // plantinha
  ctx.fillStyle = "#c96f4a";
  ctx.beginPath(); ctx.moveTo(px + pw + 2, prY); ctx.lineTo(px + pw + 6, prY - 22);
  ctx.lineTo(px + pw + 30, prY - 22); ctx.lineTo(px + pw + 34, prY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#3fae6a"; ctx.lineWidth = 4; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.45 + Math.sin(t * 1.3 + i) * 0.05;
    ctx.beginPath(); ctx.moveTo(px + pw + 18, prY - 22);
    ctx.quadraticCurveTo(px + pw + 18 + Math.cos(a) * 18, prY - 22 + Math.sin(a) * 18,
                         px + pw + 18 + Math.cos(a) * 30, prY - 22 + Math.sin(a) * 30);
    ctx.stroke();
  }
  // pisca-pisca no topo
  ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 26);
  ctx.quadraticCurveTo(W / 2, 96, W, 26); ctx.stroke();
  for (let i = 0; i <= 18; i++) {
    const f = i / 18, x = f * W, y = 26 + Math.sin(f * Math.PI) * 52;
    const cores = ["#ffd97a", "#ff8a7a", "#ffc7dd"];
    const aceso = 0.55 + 0.45 * Math.sin(t * 2.4 + i * 1.7);
    ctx.fillStyle = cores[i % 3]; ctx.globalAlpha = aceso;
    elipse(x, y + 8, 5, 7); ctx.fill();
    const g = ctx.createRadialGradient(x, y + 8, 1, x, y + 8, 26);
    g.addColorStop(0, "rgba(255,200,130,.5)"); g.addColorStop(1, "rgba(255,200,130,0)");
    ctx.fillStyle = g; elipse(x, y + 8, 26, 26); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // abajur aceso (canto esquerdo baixo)
  const lx = W * 0.10, ly = chaoY;
  const glow = ctx.createRadialGradient(lx, ly - 120, 8, lx, ly - 120, 190);
  glow.addColorStop(0, "rgba(255,190,110,.5)"); glow.addColorStop(1, "rgba(255,190,110,0)");
  ctx.fillStyle = glow; ctx.fillRect(lx - 190, ly - 310, 380, 380);
  ctx.strokeStyle = "#1d0c16"; ctx.lineWidth = 7; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx, ly - 104); ctx.stroke();
  ctx.fillStyle = "#ffb066";
  ctx.beginPath(); ctx.moveTo(lx - 42, ly - 100); ctx.lineTo(lx - 24, ly - 152);
  ctx.lineTo(lx + 24, ly - 152); ctx.lineTo(lx + 42, ly - 100); ctx.closePath(); ctx.fill();
}

function cenarioNeon(t) {
  ctx.fillStyle = gradienteVertical(0, H, [[0, "#0b0618"], [0.6, "#1c0b2e"], [1, "#12041c"]]);
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.46, R = Math.min(W, H) * 0.40;
  const halo = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.7);
  halo.addColorStop(0, "rgba(224,52,47,.34)"); halo.addColorStop(0.6, "rgba(152,20,21,.16)");
  halo.addColorStop(1, "rgba(152,20,21,0)");
  ctx.fillStyle = halo; ctx.fillRect(cx - R * 1.7, cy - R * 1.7, R * 3.4, R * 3.4);
  // arcos neon pulsando
  for (let i = 0; i < 3; i++) {
    const r = R * (0.82 + i * 0.17), pulso = 0.65 + 0.35 * Math.sin(t * 2.2 - i * 0.9);
    ctx.strokeStyle = i === 1 ? "rgba(255,120,200," + pulso + ")" : "rgba(255,70,60," + pulso + ")";
    ctx.lineWidth = 5 - i; ctx.shadowColor = "#e0342f"; ctx.shadowBlur = 22 * pulso;
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  // holofotes varrendo
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  [[W * 0.08, 0.5], [W * 0.92, -0.5]].forEach(([ox, fase], i) => {
    const alvoX = cx + Math.sin(t * 0.7 + fase * 4) * W * 0.22;
    const g = ctx.createLinearGradient(ox, 0, alvoX, H * 0.92);
    g.addColorStop(0, i ? "rgba(255,110,190,.30)" : "rgba(255,90,70,.32)");
    g.addColorStop(1, "rgba(255,90,70,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(ox, -10);
    ctx.lineTo(alvoX - W * 0.085, H * 0.92); ctx.lineTo(alvoX + W * 0.085, H * 0.92);
    ctx.closePath(); ctx.fill();
  });
  ctx.restore();
  // chão grade synthwave
  const chaoY = H * 0.84;
  ctx.strokeStyle = "rgba(255,80,90,.5)"; ctx.lineWidth = 2;
  for (let i = 0; i <= 16; i++) {
    const xTopo = cx + (i - 8) * W * 0.035, xBase = cx + (i - 8) * W * 0.16;
    ctx.beginPath(); ctx.moveTo(xTopo, chaoY); ctx.lineTo(xBase, H); ctx.stroke();
  }
  for (let i = 0; i < 6; i++) {
    const f = ((i / 6 + t * 0.14) % 1), y = chaoY + f * f * (H - chaoY);
    ctx.globalAlpha = 0.25 + f * 0.6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // equalizadores nas laterais
  [W * 0.055, W * 0.945].forEach((bx) => {
    for (let i = 0; i < 7; i++) {
      const alt = (0.35 + 0.65 * Math.abs(Math.sin(t * 3.1 + i * 1.35 + bx))) * H * 0.16;
      ctx.fillStyle = i % 2 ? "rgba(255,110,190,.75)" : "rgba(224,52,47,.85)";
      ctx.beginPath(); ctx.roundRect(bx + (i - 3) * 15 - 5, chaoY - alt, 10, alt, 5); ctx.fill();
    }
  });
  // notinhas flutuando
  ctx.fillStyle = "rgba(255,190,220,.8)"; ctx.font = "700 26px 'Segoe UI', sans-serif";
  for (let i = 0; i < 8; i++) {
    const x = ((i * 0.137 + 0.04) % 1) * W + Math.sin(t + i * 2) * 14;
    const y = H * 0.75 - ((t * 26 + i * 90) % (H * 0.62));
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t + i));
    ctx.fillText(i % 2 ? "♪" : "♫", x, y);
  }
  ctx.globalAlpha = 1;
}

/* ---------- avatar ---------- */
function caminhoRosto(escX) {
  // rosto anime: testa larga, bochechas suaves, queixo pontudinho
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(72 * escX, -128, 106 * escX, -84, 104 * escX, -18);
  ctx.bezierCurveTo(102 * escX, 42, 78 * escX, 92, 34 * escX, 114);
  ctx.quadraticCurveTo(0, 128, -34 * escX, 114);
  ctx.bezierCurveTo(-78 * escX, 92, -102 * escX, 42, -104 * escX, -18);
  ctx.bezierCurveTo(-106 * escX, -84, -72 * escX, -128, 0, -128);
  ctx.closePath();
}

function desenharOlho(x, y, larg, alt, pisca, cor, lado) {
  const aberto = clamp(1 - pisca, 0, 1);
  const h = Math.max(alt * aberto, 2.5);
  ctx.save(); ctx.translate(x, y);
  if (aberto > 0.10) {
    // branco do olho (amêndoa)
    ctx.beginPath();
    ctx.moveTo(-larg / 2, 2);
    ctx.quadraticCurveTo(-larg * 0.18, -h * 0.62, larg * 0.16, -h * 0.58);
    ctx.quadraticCurveTo(larg / 2, -h * 0.30, larg / 2, 4);
    ctx.quadraticCurveTo(larg * 0.1, h * 0.52, -larg * 0.28, h * 0.42);
    ctx.quadraticCurveTo(-larg / 2, h * 0.26, -larg / 2, 2);
    ctx.closePath();
    ctx.fillStyle = "#fff8f4"; ctx.fill();
    ctx.save(); ctx.clip();
    // íris grande com gradiente
    const ir = alt * 0.40, iy = -h * 0.06;
    const g = ctx.createRadialGradient(0, iy - ir * 0.5, ir * 0.15, 0, iy, ir * 1.15);
    g.addColorStop(0, cor.claro); g.addColorStop(0.45, cor.base); g.addColorStop(1, cor.escuro);
    ctx.fillStyle = g; elipse(0, iy, ir * 0.82, ir); ctx.fill();
    ctx.strokeStyle = cor.escuro; ctx.lineWidth = 3;
    elipse(0, iy, ir * 0.82, ir); ctx.stroke();
    // pupila + brilhos
    ctx.fillStyle = "#1c0a10"; elipse(0, iy, ir * 0.34, ir * 0.46); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.96)";
    elipse(-ir * 0.30, iy - ir * 0.42, ir * 0.24, ir * 0.30, -0.4); ctx.fill();
    elipse(ir * 0.34, iy + ir * 0.38, ir * 0.13, ir * 0.13); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    elipse(0, iy + ir * 0.72, ir * 0.55, ir * 0.20); ctx.fill();  // reflexo inferior
    // sombra da pálpebra superior
    ctx.fillStyle = "rgba(120,40,50,.28)";
    ctx.fillRect(-larg / 2, -h * 0.66, larg, h * 0.20);
    ctx.restore();
    // linha inferior delicada
    ctx.strokeStyle = "rgba(140,70,70,.55)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-larg * 0.34, h * 0.40);
    ctx.quadraticCurveTo(0, h * 0.58, larg * 0.40, h * 0.34);
    ctx.stroke();
  }
  // cílios superiores grossos com pontinha (wing) pra fora
  ctx.strokeStyle = "#2a1218"; ctx.lineCap = "round";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-larg / 2 - 2, 3);
  ctx.quadraticCurveTo(-larg * 0.15, -h * 0.72 - 4, larg * 0.30, -h * 0.62 - 3);
  ctx.quadraticCurveTo(larg / 2 + 3, -h * 0.42, larg / 2 + 9 * lado, -h * 0.55 - 6);
  ctx.stroke();
  // 2 ciliozinhos externos
  ctx.lineWidth = 4;
  for (let i = 0; i < 2; i++) {
    const fx = lado * (larg / 2 - 2 - i * 9);
    ctx.beginPath(); ctx.moveTo(fx, -h * 0.40 + i * 3);
    ctx.lineTo(fx + lado * (8 - i * 2), -h * 0.40 - 9 + i * 4); ctx.stroke();
  }
  // dobra da pálpebra
  ctx.strokeStyle = "rgba(170,95,95,.6)"; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-larg * 0.36, -h * 0.78 - 8);
  ctx.quadraticCurveTo(0, -h * 0.98 - 11, larg * 0.38, -h * 0.74 - 8);
  ctx.stroke();
  ctx.restore();
}

function desenharBoca(x, y, boca, sorriso) {
  const surpresa = boca > 0.6 && sorriso < 0.45;
  const larg = lerp(30 + sorriso * 30, surpresa ? 26 : 44, boca);
  const alt = boca * 52;
  ctx.save(); ctx.translate(x, y);
  if (boca < 0.07) {
    // fechada: sorrisinho (cantos sobem com o sorriso)
    ctx.strokeStyle = "#b84a52"; ctx.lineWidth = 4.5; ctx.lineCap = "round";
    const sobe = 3 + sorriso * 9;
    ctx.beginPath();
    ctx.moveTo(-larg / 2, -sobe * 0.55);
    ctx.quadraticCurveTo(0, 5 + sorriso * 6, larg / 2, -sobe * 0.55);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,150,150,.5)";  // brilho do lábio inferior
    elipse(0, 9 + sorriso * 5, larg * 0.20, 3.2); ctx.fill();
  } else {
    // aberta: interior, língua, dentinhos
    const sobe = sorriso * 8;
    ctx.beginPath();
    ctx.moveTo(-larg / 2, -sobe);
    ctx.quadraticCurveTo(0, -7 - boca * 4, larg / 2, -sobe);
    ctx.quadraticCurveTo(larg * 0.36, alt * 0.95, 0, alt);
    ctx.quadraticCurveTo(-larg * 0.36, alt * 0.95, -larg / 2, -sobe);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, -8, 0, alt);
    g.addColorStop(0, "#6e1420"); g.addColorStop(1, "#a52a38");
    ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    ctx.fillStyle = "#ff8fa0";  // língua
    elipse(0, alt * 0.98, larg * 0.34, alt * 0.42); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.92)";  // dentes superiores
    ctx.beginPath(); ctx.roundRect(-larg * 0.36, -10, larg * 0.72, 11 + boca * 5, 5); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "#a83a44"; ctx.lineWidth = 3.6; ctx.lineJoin = "round"; ctx.stroke();
  }
  ctx.restore();
}

function mechas(x0, y0, x1, y1, curva, cor, larg, alfa) {
  ctx.strokeStyle = cor; ctx.globalAlpha = alfa; ctx.lineWidth = larg; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo((x0 + x1) / 2 + curva, (y0 + y1) / 2, x1, y1); ctx.stroke();
  ctx.globalAlpha = 1;
}

function desenharAvatar(t) {
  const cab = CABELOS[estilo.cabeloCor], olho = OLHOS[estilo.olhoCor];
  const k = Math.min(W / 780, H / 660) * 1.06;
  const respiro = Math.sin(t * 1.7) * 4;
  const cx = W / 2 + atual.x * W * 0.17;
  const cy = H * 0.47 + atual.y * H * 0.10 + respiro;
  const yaw = atual.yaw, fx = yaw * 30, fy = atual.pitch * 17;
  const escX = 1 - Math.abs(yaw) * 0.13;
  const sway = balanco * 26;  // balanço do cabelo (mola)

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(atual.roll * 0.75);
  ctx.scale(k, k);

  /* ----- cabelo de trás ----- */
  const gradCabelo = gradienteVertical(-170, 300, [[0, cab.claro], [0.35, cab.base], [1, cab.escuro]]);
  ctx.fillStyle = gradCabelo;
  if (estilo.cabeloEstilo === "longo") {
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.bezierCurveTo(118, -168, 152, -96, 146, 10);
    ctx.bezierCurveTo(142, 110, 158 + sway, 210, 128 + sway, 292);
    ctx.lineTo(96 + sway * 0.8, 238); ctx.lineTo(66 + sway * 0.6, 300);
    ctx.lineTo(30, 244); ctx.lineTo(-6, 306); ctx.lineTo(-42, 244);
    ctx.lineTo(-78 - sway * 0.6, 300); ctx.lineTo(-104 - sway * 0.8, 236);
    ctx.lineTo(-132 - sway, 290);
    ctx.bezierCurveTo(-158 - sway, 200, -142, 100, -146, 8);
    ctx.bezierCurveTo(-152, -96, -118, -168, 0, -168);
    ctx.closePath(); ctx.fill();
  } else if (estilo.cabeloEstilo === "curto") {
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.bezierCurveTo(120, -168, 154, -92, 148, 6);
    ctx.bezierCurveTo(144, 78, 152 + sway * 0.5, 128, 124 + sway * 0.5, 168);
    ctx.lineTo(92, 128); ctx.lineTo(58, 172); ctx.lineTo(24, 132);
    ctx.lineTo(-14, 174); ctx.lineTo(-50, 130); ctx.lineTo(-86, 170);
    ctx.lineTo(-118 - sway * 0.5, 126);
    ctx.bezierCurveTo(-150 - sway * 0.5, 110, -144, 60, -148, 4);
    ctx.bezierCurveTo(-154, -92, -120, -168, 0, -168);
    ctx.closePath(); ctx.fill();
  } else {  // rabo de cavalo: base presa + rabo balançando
    ctx.beginPath();
    ctx.moveTo(0, -168);
    ctx.bezierCurveTo(116, -168, 148, -94, 142, -6);
    ctx.bezierCurveTo(138, 62, 128, 108, 104, 140);
    ctx.lineTo(70, 104); ctx.lineTo(38, 142); ctx.lineTo(4, 106);
    ctx.lineTo(-34, 140); ctx.lineTo(-70, 102); ctx.lineTo(-102, 138);
    ctx.bezierCurveTo(-128, 100, -138, 50, -142, -8);
    ctx.bezierCurveTo(-148, -94, -116, -168, 0, -168);
    ctx.closePath(); ctx.fill();
    // o rabo em si (lado direito da tela, balança com a mola)
    const rx = 118 + sway * 1.5;
    ctx.beginPath();
    ctx.moveTo(84, -142);
    ctx.bezierCurveTo(158 + sway, -128, 176 + sway * 1.6, -30, rx + 34, 120);
    ctx.bezierCurveTo(rx + 22, 196, rx - 6, 252, rx - 26, 292);
    ctx.lineTo(rx - 34, 214); ctx.lineTo(rx - 52, 272);
    ctx.bezierCurveTo(rx - 66, 170, 66 + sway * 0.7, -40, 62, -118);
    ctx.closePath(); ctx.fill();
    mechas(108, -120, rx - 22, 250, 34 + sway, cab.escuro, 5, 0.35);
    mechas(126, -104, rx - 4, 236, 40 + sway, cab.brilho, 4, 0.4);
    // prendedor vinho
    ctx.fillStyle = "#981415"; elipse(92 + sway * 0.3, -136, 19, 15, 0.5); ctx.fill();
    ctx.fillStyle = "#e0342f"; elipse(87 + sway * 0.3, -141, 8, 6, 0.5); ctx.fill();
  }
  // fios do cabelo de trás
  [-118, -88, 88, 118].forEach((x) => {
    const fimY = estilo.cabeloEstilo === "longo" ? 262 : 138;
    mechas(x * 0.72, -128, x + sway * Math.sign(x) * 0.7, fimY, Math.sign(x) * 16, cab.escuro, 4.5, 0.30);
    mechas(x * 0.60, -140, x * 0.9 + sway * Math.sign(x) * 0.5, fimY - 46, Math.sign(x) * 12, cab.brilho, 3.4, 0.32);
  });

  /* ----- pescoço e roupa ----- */
  ctx.fillStyle = "#ffd9c2";
  ctx.beginPath(); ctx.roundRect(-23 + fx * 0.3, 88, 46, 72, 16); ctx.fill();
  ctx.fillStyle = "rgba(214,130,105,.55)";  // sombra do queixo no pescoço
  ctx.beginPath(); ctx.roundRect(-23 + fx * 0.3, 88, 46, 30, 14); ctx.fill();
  // ombros / suéter vinho
  const gradRoupa = gradienteVertical(140, 330, [[0, "#b01a20"], [0.5, "#981415"], [1, "#5d0a0e"]]);
  ctx.fillStyle = gradRoupa;
  ctx.beginPath();
  ctx.moveTo(-168, 330);
  ctx.bezierCurveTo(-166, 226, -128, 172, -62, 150);
  ctx.quadraticCurveTo(0, 136, 62, 150);
  ctx.bezierCurveTo(128, 172, 166, 226, 168, 330);
  ctx.closePath(); ctx.fill();
  // gola alta canelada
  ctx.fillStyle = "#7c1013";
  ctx.beginPath(); ctx.roundRect(-42 + fx * 0.3, 132, 84, 40, 18); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.30)"; ctx.lineWidth = 3;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath(); ctx.moveTo(i * 11 + fx * 0.3, 138); ctx.lineTo(i * 11 + fx * 0.3, 166); ctx.stroke();
  }
  ctx.strokeStyle = "rgba(255,170,150,.35)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-40 + fx * 0.3, 136); ctx.quadraticCurveTo(fx * 0.3, 126, 40 + fx * 0.3, 136); ctx.stroke();
  // listras do suéter + coraçãozinho bordado
  ctx.fillStyle = "rgba(255,220,205,.85)";
  ctx.fillRect(-168, 262, 336, 9); ctx.fillRect(-168, 282, 336, 5);
  ctx.fillStyle = "#ffd9d4";
  ctx.save(); ctx.translate(74, 216); ctx.scale(1, 1);
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-20, -4, -12, -20, 0, -9);
  ctx.bezierCurveTo(12, -20, 20, -4, 0, 12);
  ctx.fill(); ctx.restore();
  // colar com pingente estrela
  ctx.strokeStyle = "rgba(255,215,150,.9)"; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-30 + fx * 0.3, 152);
  ctx.quadraticCurveTo(fx * 0.3, 196, 30 + fx * 0.3, 152); ctx.stroke();
  ctx.fillStyle = "#ffd97a";
  estrela(fx * 0.3, 192, 10, Math.sin(t * 2) * 0.25); ctx.fill();

  /* ----- orelhas + rosto ----- */
  ctx.fillStyle = "#ffdcC6";
  elipse(-104 * escX + fx * 0.4, 16 + fy * 0.4, 15, 21); ctx.fill();
  elipse(104 * escX + fx * 0.4, 16 + fy * 0.4, 15, 21); ctx.fill();
  ctx.fillStyle = "rgba(240,150,130,.6)";
  elipse(-104 * escX + fx * 0.4, 18 + fy * 0.4, 7, 12); ctx.fill();
  elipse(104 * escX + fx * 0.4, 18 + fy * 0.4, 7, 12); ctx.fill();

  ctx.save(); ctx.translate(fx * 0.35, fy * 0.3);
  caminhoRosto(escX);
  const gradPele = ctx.createRadialGradient(0, -40, 30, 0, 10, 190);
  gradPele.addColorStop(0, "#fff0e2"); gradPele.addColorStop(0.65, "#ffe0cb"); gradPele.addColorStop(1, "#ffd2b4");
  ctx.fillStyle = gradPele; ctx.fill();
  ctx.restore();

  /* ----- feições (deslocam com o yaw = "virar" estilizado) ----- */
  const olhoY = 6 + fy, olhoDX = 49 * escX;
  const largPerto = 47, largLonge = 47 * (1 - Math.abs(yaw) * 0.30);
  const largE = yaw > 0 ? largLonge : largPerto;   // olho do lado pra onde virou encolhe
  const largD = yaw > 0 ? largPerto : largLonge;
  desenharOlho(fx - olhoDX, olhoY, largE, 60, atual.pisca, olho, -1);
  desenharOlho(fx + olhoDX, olhoY, largD, 60, atual.pisca, olho, 1);

  // blush
  [-1, 1].forEach((lado) => {
    const bx = fx + lado * 72 * escX, by = 50 + fy;
    const g = ctx.createRadialGradient(bx, by, 2, bx, by, 27);
    g.addColorStop(0, "rgba(255,120,130,.55)"); g.addColorStop(1, "rgba(255,120,130,0)");
    ctx.fillStyle = g; elipse(bx, by, 27, 15, lado * -0.25); ctx.fill();
    ctx.strokeStyle = "rgba(240,100,115,.5)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(bx - 11 + i * 10, by + 4);
      ctx.lineTo(bx - 6 + i * 10, by - 5);
      ctx.stroke();
    }
  });

  // narizinho
  ctx.strokeStyle = "rgba(205,125,100,.85)"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(fx + yaw * 6, 38 + fy);
  ctx.quadraticCurveTo(fx + 5 + yaw * 6, 50 + fy, fx - 1 + yaw * 6, 54 + fy);
  ctx.stroke();

  desenharBoca(fx + yaw * 5, 80 + fy, atual.boca, atual.sorriso);

  /* ----- franja + mechas da frente ----- */
  ctx.fillStyle = gradCabelo;
  ctx.beginPath();
  ctx.moveTo(-118 * escX, -52);
  ctx.bezierCurveTo(-124, -142, -66, -178, 2, -178);
  ctx.bezierCurveTo(74, -178, 126, -140, 118 * escX, -50);
  // pontas da franja (zigue-zague suave, desloca com yaw)
  const pontas = [[104, -58], [84, -30], [62, -56], [40, -26], [18, -52],
                  [-4, -24], [-26, -54], [-48, -28], [-70, -56], [-92, -32], [-110, -60]];
  pontas.forEach(([px, py]) => ctx.lineTo(px * escX + fx * 0.55, py + fy * 0.35));
  ctx.closePath(); ctx.fill();
  // brilho em arco no topo do cabelo
  ctx.strokeStyle = cab.brilho; ctx.globalAlpha = 0.55; ctx.lineWidth = 11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(fx * 0.3, -58, 96, Math.PI * 1.18, Math.PI * 1.72); ctx.stroke();
  ctx.globalAlpha = 0.30; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(fx * 0.3, -52, 108, Math.PI * 1.24, Math.PI * 1.60); ctx.stroke();
  ctx.globalAlpha = 1;
  // fios da franja
  [-72, -38, 0, 38, 72].forEach((x) => {
    mechas(x * escX + fx * 0.3, -158, x * 1.06 * escX + fx * 0.55, -48, x * 0.10, cab.escuro, 3.6, 0.30);
  });
  // mechas laterais emoldurando o rosto
  const fimMecha = estilo.cabeloEstilo === "longo" ? 196 : estilo.cabeloEstilo === "rabo" ? 128 : 96;
  [-1, 1].forEach((lado) => {
    const bx = lado * 108 * escX, pontaX = lado * 92 * escX + sway * lado * 0.55;
    ctx.fillStyle = gradCabelo;
    ctx.beginPath();
    ctx.moveTo(bx - lado * 22, -96);
    ctx.bezierCurveTo(bx + lado * 26, -60, bx + lado * 20, 40, pontaX + lado * 8, fimMecha - 34);
    ctx.lineTo(pontaX - lado * 4, fimMecha);
    ctx.lineTo(pontaX - lado * 20, fimMecha - 52);
    ctx.bezierCurveTo(bx - lado * 30, 30, bx - lado * 34, -50, bx - lado * 22, -96);
    ctx.closePath(); ctx.fill();
    mechas(bx, -70, pontaX - lado * 2, fimMecha - 26, lado * 10, cab.escuro, 3.6, 0.32);
    mechas(bx - lado * 12, -80, pontaX - lado * 14, fimMecha - 60, lado * 8, cab.brilho, 3, 0.35);
  });
  // fiozinho rebelde (ahoge) balançando
  ctx.strokeStyle = cab.base; ctx.lineWidth = 6; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(fx * 0.3, -172);
  ctx.quadraticCurveTo(6 + sway * 0.9, -214, 40 + sway * 1.5, -202 + Math.sin(t * 2.6) * 5);
  ctx.stroke();

  /* ----- sobrancelhas (por cima da franja, estilo anime) ----- */
  const sobY = -34 + fy - atual.sobrancelha * 13;
  ctx.strokeStyle = cab.escuro; ctx.globalAlpha = 0.82; ctx.lineWidth = 5.5; ctx.lineCap = "round";
  [-1, 1].forEach((lado) => {
    const bx = fx + lado * olhoDX;
    const inclina = atual.sobrancelha * -4 * lado;
    ctx.beginPath();
    ctx.moveTo(bx - 24, sobY + 4 - inclina);
    ctx.quadraticCurveTo(bx, sobY - 9 - atual.sobrancelha * 4, bx + 24, sobY + 2 + inclina);
    ctx.stroke();
  });
  ctx.globalAlpha = 1;

  /* ----- acessórios ----- */
  if (estilo.acessorio === "fone") {
    ctx.strokeStyle = "#1c1218"; ctx.lineWidth = 17; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(fx * 0.3, -34, 132, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.strokeStyle = "#981415"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(fx * 0.3, -34, 141, Math.PI * 1.14, Math.PI * 1.86); ctx.stroke();
    [-1, 1].forEach((lado) => {
      const ex = lado * 122 * escX + fx * 0.35, ey = 8 + fy * 0.4;
      ctx.fillStyle = "#24141c";
      ctx.beginPath(); ctx.roundRect(ex - 25, ey - 44, 50, 90, 24); ctx.fill();
      ctx.fillStyle = "#981415";
      ctx.beginPath(); ctx.roundRect(ex - 17, ey - 36, 34, 74, 17); ctx.fill();
      ctx.strokeStyle = "rgba(255,120,110," + (0.6 + 0.4 * Math.sin(t * 3.4)) + ")";
      ctx.lineWidth = 3.5;
      elipse(ex, ey, 11, 20); ctx.stroke();
      ctx.fillStyle = "#ffd9d4"; estrela(ex, ey, 7, t * 0.8); ctx.fill();
    });
    // microfone até perto da boca
    ctx.strokeStyle = "#1c1218"; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(120 * escX, 44);
    ctx.quadraticCurveTo(108, 96 + fy * 0.4, 58 + fx * 0.7, 98 + fy);
    ctx.stroke();
    ctx.fillStyle = "#e0342f"; elipse(54 + fx * 0.7, 98 + fy, 10, 8, -0.4); ctx.fill();
  } else if (estilo.acessorio === "laco") {
    ctx.save();
    ctx.translate(84 * escX + fx * 0.4, -138); ctx.rotate(0.32 + sway * 0.006);
    const gradLaco = gradienteVertical(-34, 34, [[0, "#e0342f"], [1, "#7c1013"]]);
    ctx.fillStyle = gradLaco;
    [-1, 1].forEach((lado) => {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(lado * 34, -34, lado * 66, -26, lado * 62, 0);
      ctx.bezierCurveTo(lado * 66, 26, lado * 34, 34, 0, 0);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();  // rabinhos do laço
      ctx.moveTo(lado * 6, 8);
      ctx.quadraticCurveTo(lado * 26, 38, lado * 20, 62);
      ctx.lineTo(lado * 8, 50); ctx.lineTo(lado * 2, 64);
      ctx.quadraticCurveTo(lado * 2, 32, lado * 6, 8);
      ctx.fill();
    });
    ctx.strokeStyle = "rgba(90,8,12,.55)"; ctx.lineWidth = 3;
    [-1, 1].forEach((lado) => {
      ctx.beginPath(); ctx.moveTo(lado * 8, 0);
      ctx.quadraticCurveTo(lado * 34, -12, lado * 56, -4); ctx.stroke();
    });
    ctx.fillStyle = "#a1161b"; elipse(0, 0, 15, 13); ctx.fill();
    ctx.fillStyle = "#ffd97a"; estrela(0, 0, 8, t * 0.6); ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/* ============================================================
   LOOP
   ============================================================ */
let ultimoTempo = performance.now();
function quadro(agora) {
  const dt = Math.min((agora - ultimoTempo) / 1000, 0.05);
  ultimoTempo = agora;
  const t = agora / 1000;

  // sem rosto há um tempo → volta pro centro devagarinho (ou mouse manda)
  const rostoRecente = cameraAtiva && agora - ultimoRosto < 1500;
  if (!rostoRecente && (!mouseDentro || agora - ultimoMouse > 4000)) {
    alvo.x = Math.sin(t * 0.5) * 0.18; alvo.y = Math.cos(t * 0.4) * 0.10;
    alvo.yaw = Math.sin(t * 0.5) * 0.35; alvo.pitch = Math.sin(t * 0.33) * 0.2;
    alvo.roll = Math.sin(t * 0.45) * 0.05; alvo.sorriso = 0.4;
  }
  if (!rostoRecente) {
    alvo.boca = mousePressionado ? 0.85 : 0;
    alvo.sobrancelha = mousePressionado ? 0.7 : 0;
    alvo.pisca = 0;
  }

  // suavização orgânica (cada coisa com sua velocidade)
  const velAntes = atual.x;
  atual.x = lerp(atual.x, alvo.x, 0.075);
  atual.y = lerp(atual.y, alvo.y, 0.075);
  atual.yaw = lerp(atual.yaw, alvo.yaw, 0.11);
  atual.pitch = lerp(atual.pitch, alvo.pitch, 0.11);
  atual.roll = lerp(atual.roll, alvo.roll, 0.10);
  atual.boca = lerp(atual.boca, alvo.boca, 0.38);
  atual.sorriso = lerp(atual.sorriso, alvo.sorriso, 0.12);
  atual.sobrancelha = lerp(atual.sobrancelha, alvo.sobrancelha, 0.16);
  const piscaAlvo = Math.max(alvo.pisca, piscaAutomatico(agora));
  atual.pisca = lerp(atual.pisca, piscaAlvo, piscaAlvo > atual.pisca ? 0.55 : 0.34);

  // mola do cabelo: reage à velocidade lateral + yaw
  const velocidadeX = (atual.x - velAntes) * 60;
  const balancoAlvo = clamp(-velocidadeX * 0.55 - atual.yaw * 0.35, -1.2, 1.2);
  balancoVel += (balancoAlvo - balanco) * 0.045;
  balancoVel *= 0.86;
  balanco += balancoVel;

  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (estilo.cenario === "ceu") cenarioCeu(t);
  else if (estilo.cenario === "quarto") cenarioQuarto(t);
  else cenarioNeon(t);

  // sombra suave sob o avatar
  const k = Math.min(W / 780, H / 660);
  ctx.fillStyle = "rgba(10,2,6,.35)";
  elipse(W / 2 + atual.x * W * 0.17, H * 0.47 + 330 * k * 1.06, 190 * k, 26 * k);
  ctx.fill();

  desenharAvatar(t);
  desenharParticulas(t, dt, estilo.cenario === "neon"
    ? "rgba(255,150,200,.65)" : "rgba(255,183,197,.8)");

  // vinheta cinematográfica
  const vin = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.42, W / 2, H / 2, Math.max(W, H) * 0.78);
  vin.addColorStop(0, "rgba(0,0,0,0)"); vin.addColorStop(1, "rgba(8,2,5,.5)");
  ctx.fillStyle = vin; ctx.fillRect(0, 0, W, H);

  requestAnimationFrame(quadro);
}
requestAnimationFrame(quadro);
