"use strict";
/* ============================================================
   🪟 Janela pra outro lugar
   Paisagem em camadas desenhada no canvas (sem imagem externa),
   parallax pela cabeça via MediaPipe FaceMesh (ponta do nariz,
   landmark 1), com fallback pro mouse.
   ============================================================ */

const cena = document.getElementById("cena");
const gotasCanvas = document.getElementById("gotas");
const vidro = document.getElementById("vidro");
const ctx = cena.getContext("2d");
const gtx = gotasCanvas.getContext("2d");
const chip = document.getElementById("chip");
const chipTexto = document.getElementById("chipTexto");
const previa = document.getElementById("previa");
const narizDot = document.getElementById("nariz");
const relogioEl = document.getElementById("relogio");

let W = 0, H = 0, DPR = 1;
function redimensionar() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const r = vidro.getBoundingClientRect();
  W = Math.max(320, r.width); H = Math.max(240, r.height);
  for (const c of [cena, gotasCanvas]) {
    c.width = Math.round(W * DPR); c.height = Math.round(H * DPR);
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  gtx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", redimensionar);

/* ---------- utilidades ---------- */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
// aleatório com semente: a paisagem é a mesma a cada visita
function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function hexParaRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const css = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a === undefined ? 1 : a})`;

/* ---------- paletas por hora do dia ----------
   Cada cor vira [r,g,b] e a paleta atual desliza até a alvo,
   então trocar a hora é uma transição suave, não um corte. */
const PALETAS = {
  manha: {
    ceu: ["#6fa8d8", "#b9d9ee", "#ffe3b3"], sol: "#fff3c4", brilhoSol: "#ffd98a",
    solX: 0.20, solY: 0.60, solR: 42, lua: 0, estrelas: 0,
    nuvem: "#ffffff", nuvemAlfa: 0.85,
    longe: "#7d9cc0", meio: "#4d6f96", perto: "#2c4a63", arvore: "#16283a",
    agua: ["#a8cbe4", "#5d8ab0"], mar: ["#7fb6cf", "#3f7ea6"], areia: "#ecd9ae",
    chao: "#33513d", luzes: 0, vazamento: "rgba(255,190,110,.22)"
  },
  tarde: {
    ceu: ["#2b74c9", "#6fb7ec", "#d8f1ff"], sol: "#fffbe8", brilhoSol: "#fff0a8",
    solX: 0.72, solY: 0.20, solR: 46, lua: 0, estrelas: 0,
    nuvem: "#ffffff", nuvemAlfa: 0.95,
    longe: "#6d97bd", meio: "#40688c", perto: "#24455e", arvore: "#122636",
    agua: ["#9fd0ea", "#4a86b4"], mar: ["#4fb3c9", "#1f6f96"], areia: "#f4e3b2",
    chao: "#2e5c3a", luzes: 0, vazamento: "rgba(160,210,255,.18)"
  },
  pordosol: {
    ceu: ["#2b1b4d", "#93355c", "#ff8c42"], sol: "#ffb347", brilhoSol: "#ff7a3c",
    solX: 0.56, solY: 0.66, solR: 62, lua: 0, estrelas: 0.25,
    nuvem: "#ffb59a", nuvemAlfa: 0.75,
    longe: "#6b4a72", meio: "#472c52", perto: "#2a1836", arvore: "#150a20",
    agua: ["#c96a5e", "#4a2c50"], mar: ["#b85a63", "#3d2a52"], areia: "#d9a877",
    chao: "#2c2138", luzes: 0.7, vazamento: "rgba(255,120,60,.30)"
  },
  noite: {
    ceu: ["#04070f", "#0d1b33", "#1d3350"], sol: "#eef3ff", brilhoSol: "#a9c4ff",
    solX: 0.78, solY: 0.22, solR: 34, lua: 1, estrelas: 1,
    nuvem: "#24344d", nuvemAlfa: 0.55,
    longe: "#22344e", meio: "#16263c", perto: "#0d1a2a", arvore: "#050d16",
    agua: ["#1d3350", "#0a1626"], mar: ["#16304a", "#081626"], areia: "#5d5a52",
    chao: "#0b1c14", luzes: 1, vazamento: "rgba(120,160,255,.14)"
  }
};
function numerizar(p) {
  const o = {};
  for (const k in p) {
    const v = p[k];
    if (typeof v === "number") o[k] = v;
    else if (Array.isArray(v)) o[k] = v.map(hexParaRgb);
    else if (v[0] === "#") o[k] = hexParaRgb(v);
    else o[k] = v;
  }
  return o;
}
function deslizarPaleta(atual, alvo, t) {
  for (const k in alvo) {
    const a = atual[k], b = alvo[k];
    if (typeof b === "number") atual[k] = lerp(a, b, t);
    else if (Array.isArray(b) && Array.isArray(b[0])) {
      for (let i = 0; i < b.length; i++)
        for (let j = 0; j < 3; j++) a[i][j] = lerp(a[i][j], b[i][j], t);
    } else if (Array.isArray(b)) {
      for (let j = 0; j < 3; j++) a[j] = lerp(a[j], b[j], t);
    }
  }
}

/* ---------- estado ---------- */
const estado = {
  horaModo: "auto",        // auto | manha | tarde | pordosol | noite
  horaAtual: "tarde",
  clima: "limpo",          // limpo | chuva | neve
  lugar: "montanha",       // montanha | praia | floresta
  chuvaAmt: 0, neveAmt: 0, // 0..1, deslizam pra transição suave
  alvoX: 0, alvoY: 0,      // -1..1 (cabeça ou mouse)
  suaveX: 0, suaveY: 0,    // depois do lerp
  ultimoRosto: 0,          // timestamp do último rosto visto
  cameraOk: false
};
function horaDoRelogio() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return "manha";
  if (h >= 11 && h < 17) return "tarde";
  if (h >= 17 && h < 20) return "pordosol";
  return "noite";
}
estado.horaAtual = horaDoRelogio();
let paleta = numerizar(PALETAS[estado.horaAtual]);
let paletaAlvo = numerizar(PALETAS[estado.horaAtual]);
function aplicarHora() {
  estado.horaAtual = estado.horaModo === "auto" ? horaDoRelogio() : estado.horaModo;
  paletaAlvo = numerizar(PALETAS[estado.horaAtual]);
  document.getElementById("janela").style.setProperty(
    "--vazamento", PALETAS[estado.horaAtual].vazamento);
}

/* ---------- cenário fixo (sementes) ---------- */
// cordilheiras: pontos [x01, altura01] gerados uma vez
function cordilheira(seed, picos, alturaMin, alturaMax) {
  const r = rng(seed), pts = [];
  for (let i = 0; i <= picos; i++) {
    const x = i / picos;
    const base = Math.sin(x * Math.PI) * 0.35 + 0.65; // mais alto no meio
    pts.push([x, lerp(alturaMin, alturaMax, r()) * base]);
  }
  return pts;
}
const SERRAS = {
  longe: cordilheira(11, 14, 0.16, 0.42),
  meio: cordilheira(23, 11, 0.10, 0.30),
  perto: cordilheira(37, 8, 0.05, 0.18)
};
const ESTRELAS = (() => {
  const r = rng(99), arr = [];
  for (let i = 0; i < 220; i++)
    arr.push({ x: r(), y: r() * 0.62, r: 0.5 + r() * 1.4, fase: r() * 6.28 });
  return arr;
})();
const NUVENS = (() => {
  const r = rng(7), arr = [];
  for (let i = 0; i < 9; i++)
    arr.push({ x: r(), y: 0.05 + r() * 0.30, esc: 0.55 + r() * 1.15, vel: 0.004 + r() * 0.010, semente: r() * 100 });
  return arr;
})();
const PINHEIROS_FRENTE = (() => {
  const r = rng(55), arr = [];
  for (let i = 0; i < 26; i++) {
    const lado = i % 2 === 0 ? r() * 0.30 : 0.70 + r() * 0.30; // concentra nas bordas
    arr.push({ x: lado, h: 0.16 + r() * 0.30, atraso: r() });
  }
  return arr.sort((a, b) => a.h - b.h);
})();
const LINHA_ARVORES = (() => {
  const r = rng(71), arr = [];
  for (let i = 0; i < 90; i++) arr.push({ x: r(), h: 0.05 + r() * 0.09, tipo: r() });
  return arr;
})();
const VAGA_LUMES = (() => {
  const r = rng(123), arr = [];
  for (let i = 0; i < 42; i++)
    arr.push({ x: r(), y: 0.45 + r() * 0.5, fase: r() * 6.28, vel: 0.3 + r() * 0.7 });
  return arr;
})();
const LUZINHAS = (() => { // janelinhas acesas do vilarejo / cabana
  const r = rng(31), arr = [];
  for (let i = 0; i < 26; i++) arr.push({ x: 0.08 + r() * 0.84, y: r(), fase: r() * 6.28 });
  return arr;
})();

/* ---------- desenho: peças básicas ---------- */
const MARGEM = 150; // folga lateral pra camada andar sem mostrar a borda
function desloc(profundidade) {
  return {
    x: -estado.suaveX * profundidade,
    y: -estado.suaveY * profundidade * 0.5
  };
}

function desenharCeu(t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, css(paleta.ceu[0]));
  g.addColorStop(0.55, css(paleta.ceu[1]));
  g.addColorStop(1, css(paleta.ceu[2]));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // estrelas (à noite / comecinho do pôr do sol)
  if (paleta.estrelas > 0.02) {
    const d = desloc(4);
    for (const e of ESTRELAS) {
      const cintila = 0.55 + 0.45 * Math.sin(t * 1.7 + e.fase);
      ctx.globalAlpha = paleta.estrelas * cintila * (1 - e.y);
      ctx.fillStyle = "#eaf1ff";
      ctx.beginPath();
      ctx.arc(e.x * (W + 40) - 20 + d.x, e.y * H + d.y, e.r, 0, 6.29);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // sol ou lua, com halo
  const d = desloc(7);
  const sx = paleta.solX * W + d.x, sy = paleta.solY * H + d.y, sr = paleta.solR;
  const halo = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, sr * 5.2);
  halo.addColorStop(0, css(paleta.brilhoSol, 0.55));
  halo.addColorStop(0.35, css(paleta.brilhoSol, 0.18));
  halo.addColorStop(1, css(paleta.brilhoSol, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(sx - sr * 5.2, sy - sr * 5.2, sr * 10.4, sr * 10.4);
  ctx.fillStyle = css(paleta.sol);
  ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.29); ctx.fill();
  if (paleta.lua > 0.03) { // crateras + sombra pra virar lua
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.29); ctx.clip();
    ctx.globalAlpha = paleta.lua;
    ctx.fillStyle = "rgba(160,175,205,.55)";
    for (const [cx, cy, cr] of [[-0.35, -0.2, 0.20], [0.25, 0.3, 0.15], [0.05, -0.45, 0.11], [-0.15, 0.45, 0.12]]) {
      ctx.beginPath(); ctx.arc(sx + cx * sr, sy + cy * sr, cr * sr, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = css(paleta.ceu[0], 0.88);
    ctx.beginPath(); ctx.arc(sx + sr * 0.85, sy - sr * 0.25, sr * 0.92, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  return { sx, sy, sr };
}

function desenharNuvens(t, escurecer) {
  const d = desloc(15);
  ctx.fillStyle = css(paleta.nuvem);
  for (const n of NUVENS) {
    const largura = 190 * n.esc;
    let x = ((n.x + t * n.vel * 0.016) % 1.3) * (W + largura * 2) - largura + d.x;
    const y = n.y * H + d.y;
    ctx.globalAlpha = paleta.nuvemAlfa * (escurecer || 1) * 0.9;
    const r = rng(Math.floor(n.semente));
    for (let i = 0; i < 6; i++) {
      const bx = x + (i - 2.5) * largura * 0.16 + (r() - 0.5) * 14;
      const by = y + Math.abs(i - 2.5) * 5 + (r() - 0.5) * 7;
      const br = largura * (0.20 - Math.abs(i - 2.5) * 0.028);
      ctx.beginPath();
      ctx.ellipse(bx, by, br, br * 0.52, 0, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function desenharPassaros(t) {
  if (paleta.lua > 0.6) return;
  const d = desloc(20);
  ctx.strokeStyle = css(paleta.arvore, 0.75);
  ctx.lineWidth = 2; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) {
    const px = ((t * 0.014 + i * 0.19) % 1.25) * (W + 200) - 100 + d.x;
    const py = H * (0.16 + (i % 3) * 0.045) + Math.sin(t * 1.3 + i * 2) * 7 + d.y;
    const asa = 6 + Math.sin(t * 7 + i * 1.7) * 3.4;
    ctx.beginPath();
    ctx.moveTo(px - 10, py - asa * 0.4);
    ctx.quadraticCurveTo(px - 4, py + asa * 0.5, px, py);
    ctx.quadraticCurveTo(px + 4, py + asa * 0.5, px + 10, py - asa * 0.4);
    ctx.stroke();
  }
}

// cordilheira preenchida até a base; neve nos picos altos
function desenharSerra(pts, baseY, cor, profundidade, neve) {
  const d = desloc(profundidade);
  const larguraTotal = W + MARGEM * 2;
  const px = pts.map(p => [-MARGEM + p[0] * larguraTotal + d.x, baseY - p[1] * H + d.y]);
  ctx.fillStyle = css(cor);
  ctx.beginPath();
  ctx.moveTo(-MARGEM + d.x, H + 4);
  ctx.lineTo(px[0][0], px[0][1]);
  for (let i = 1; i < px.length - 1; i++) {
    const mx = (px[i][0] + px[i + 1][0]) / 2, my = (px[i][1] + px[i + 1][1]) / 2;
    ctx.quadraticCurveTo(px[i][0], px[i][1], mx, my);
  }
  ctx.lineTo(px[px.length - 1][0], px[px.length - 1][1]);
  ctx.lineTo(W + MARGEM + d.x, H + 4);
  ctx.closePath(); ctx.fill();

  if (neve) {
    ctx.fillStyle = `rgba(240,246,255,${neve})`;
    for (let i = 1; i < px.length - 1; i++) {
      if (pts[i][1] < 0.24) continue;
      const [x, y] = px[i], larg = 16 + pts[i][1] * 46;
      ctx.beginPath();
      ctx.moveTo(x - larg, y + larg * 0.72);
      ctx.lineTo(x - larg * 0.45, y + larg * 0.42);
      ctx.lineTo(x - larg * 0.15, y + larg * 0.62);
      ctx.lineTo(x + larg * 0.18, y + larg * 0.40);
      ctx.lineTo(x + larg * 0.5, y + larg * 0.60);
      ctx.lineTo(x + larg, y + larg * 0.78);
      ctx.lineTo(x, y - 2);
      ctx.closePath(); ctx.fill();
    }
  }
}

function pinheiro(x, baseY, h, cor) {
  const larg = h * 0.34;
  ctx.fillStyle = css(cor);
  ctx.fillRect(x - h * 0.022, baseY - h * 0.14, h * 0.045, h * 0.14);
  for (let i = 0; i < 3; i++) {
    const yBase = baseY - h * (0.10 + i * 0.26);
    const yTopo = baseY - h * (0.48 + i * 0.26);
    const l = larg * (1 - i * 0.24);
    ctx.beginPath();
    ctx.moveTo(x - l, yBase);
    ctx.quadraticCurveTo(x - l * 0.35, yBase - h * 0.10, x, yTopo);
    ctx.quadraticCurveTo(x + l * 0.35, yBase - h * 0.10, x + l, yBase);
    ctx.quadraticCurveTo(x, yBase + h * 0.045, x - l, yBase);
    ctx.fill();
  }
}
function arvoreRedonda(x, baseY, h, cor) {
  ctx.fillStyle = css(cor);
  ctx.fillRect(x - h * 0.03, baseY - h * 0.42, h * 0.06, h * 0.42);
  for (const [cx, cy, cr] of [[0, -0.72, 0.34], [-0.26, -0.55, 0.24], [0.26, -0.55, 0.24], [0, -0.48, 0.27]]) {
    ctx.beginPath();
    ctx.arc(x + cx * h, baseY + cy * h, cr * h, 0, 6.29);
    ctx.fill();
  }
}
// fileira de árvores numa profundidade (margem extra dos dois lados)
function fileiraArvores(baseY, profundidade, cor, escala, semente) {
  const d = desloc(profundidade);
  const r = rng(semente);
  const n = Math.ceil((W + MARGEM * 2) / 34);
  for (let i = 0; i <= n; i++) {
    const x = -MARGEM + i * 34 + (r() - 0.5) * 18 + d.x;
    const h = H * escala * (0.7 + r() * 0.65);
    if (r() < 0.72) pinheiro(x, baseY + d.y + r() * 6, h, cor);
    else arvoreRedonda(x, baseY + d.y + r() * 6, h * 0.9, cor);
  }
}
// pinheiros grandes em silhueta na frente (maior parallax)
function frentePinheiros() {
  const d = desloc(96);
  for (const p of PINHEIROS_FRENTE) {
    const x = -MARGEM + p.x * (W + MARGEM * 2) + d.x;
    pinheiro(x, H + 14 + d.y, p.h * H * 1.25, paleta.arvore);
  }
}
// reflexo tremulante do sol/lua na água
function reflexoAgua(sx, topoY, t, profundidade) {
  const d = desloc(profundidade);
  const r = rng(2024);
  ctx.fillStyle = css(paleta.brilhoSol);
  for (let i = 0; i < 46; i++) {
    const f = i / 46;
    const y = topoY + 6 + f * (H - topoY - 14) + d.y * f;
    const tremida = Math.sin(t * 2.2 + i * 1.9) * (4 + f * 16);
    const larg = (10 + f * 120) * (0.35 + r() * 0.65);
    ctx.globalAlpha = (0.5 - f * 0.32) * (0.65 + 0.35 * Math.sin(t * 3 + i * 2.7));
    ctx.fillRect(sx + d.x + tremida - larg / 2, y, larg, 2.2 + f * 2.4);
  }
  ctx.globalAlpha = 1;
}
function luzinhasAcesas(baseY, profundidade, espalhaY) {
  if (paleta.luzes < 0.03) return;
  const d = desloc(profundidade);
  for (const l of LUZINHAS) {
    const x = -MARGEM + l.x * (W + MARGEM * 2) + d.x;
    const y = baseY + l.y * espalhaY + d.y;
    const a = paleta.luzes * (0.7 + 0.3 * Math.sin(performance.now() / 900 + l.fase));
    const g = ctx.createRadialGradient(x, y, 0, x, y, 13);
    g.addColorStop(0, `rgba(255,196,110,${0.85 * a})`);
    g.addColorStop(1, "rgba(255,180,90,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - 13, y - 13, 26, 26);
    ctx.fillStyle = `rgba(255,220,160,${a})`;
    ctx.fillRect(x - 1.6, y - 2.2, 3.2, 4.4);
  }
}

/* ---------- lugares ---------- */
function lugarMontanha(t, sol) {
  const horizonte = H * 0.70;
  desenharSerra(SERRAS.longe, horizonte, paleta.longe, 24, 0.9 - paleta.lua * 0.45);
  desenharSerra(SERRAS.meio, horizonte + H * 0.03, paleta.meio, 42, 0.55 - paleta.lua * 0.3);
  // névoa entre as serras
  const dn = desloc(34);
  const nevoa = ctx.createLinearGradient(0, horizonte - H * 0.16, 0, horizonte + 8);
  nevoa.addColorStop(0, css(paleta.ceu[2], 0));
  nevoa.addColorStop(1, css(paleta.ceu[2], 0.34));
  ctx.fillStyle = nevoa;
  ctx.fillRect(-MARGEM + dn.x, horizonte - H * 0.16 + dn.y, W + MARGEM * 2, H * 0.16 + 8);

  // lago
  const d = desloc(58);
  const g = ctx.createLinearGradient(0, horizonte, 0, H);
  g.addColorStop(0, css(paleta.agua[0]));
  g.addColorStop(1, css(paleta.agua[1]));
  ctx.fillStyle = g;
  ctx.fillRect(-MARGEM + d.x, horizonte + d.y, W + MARGEM * 2, H - horizonte + 60);
  // sombra das serras refletida no lago
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, horizonte + d.y, W, H - horizonte);
  ctx.clip();
  ctx.globalAlpha = 0.20;
  ctx.translate(0, horizonte * 1.5 + d.y);
  ctx.scale(1, -0.5);
  desenharSerra(SERRAS.meio, horizonte, paleta.meio, 42, 0);
  ctx.restore();
  reflexoAgua(sol.sx, horizonte, t, 58);
  // ondinhas
  ctx.strokeStyle = "rgba(255,255,255,.28)";
  ctx.lineWidth = 1.4;
  const r = rng(88);
  for (let i = 0; i < 26; i++) {
    const y = horizonte + 10 + r() * (H - horizonte - 24) + d.y;
    const x = -MARGEM + r() * (W + MARGEM * 2) + d.x + Math.sin(t * 0.9 + i * 2.4) * 9;
    const larg = 16 + r() * 42;
    ctx.globalAlpha = 0.12 + r() * 0.2;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + larg, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // margem perto + vilarejo aceso à noite
  desenharSerra(SERRAS.perto, H * 1.02, paleta.perto, 74, 0);
  luzinhasAcesas(H * 0.86, 74, H * 0.10);
  frentePinheiros();
}

function palmeira(x, baseY, h, cor, inclina) {
  ctx.strokeStyle = css(cor); ctx.fillStyle = css(cor);
  ctx.lineCap = "round";
  const topoX = x + inclina * h * 0.34, topoY = baseY - h;
  ctx.lineWidth = h * 0.045;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.quadraticCurveTo(x + inclina * h * 0.06, baseY - h * 0.6, topoX, topoY);
  ctx.stroke();
  ctx.lineWidth = h * 0.028;
  for (let i = 0; i < 7; i++) {
    const ang = Math.PI * (0.06 + i * 0.145); // leque de folhas
    const comp = h * (0.42 + (i % 3) * 0.05);
    const fimX = topoX + Math.cos(ang) * comp * (inclina >= 0 ? 1 : -1) * (i < 3.5 ? 1 : 1);
    const fimY = topoY - Math.sin(ang) * comp * 0.55 + comp * 0.34;
    ctx.beginPath();
    ctx.moveTo(topoX, topoY);
    ctx.quadraticCurveTo(
      topoX + (fimX - topoX) * 0.55, topoY - comp * 0.30,
      fimX, fimY);
    ctx.stroke();
  }
  for (const [cx, cy] of [[-0.05, 0.03], [0.05, 0.05], [0, 0.08]]) {
    ctx.beginPath(); ctx.arc(topoX + cx * h, topoY + cy * h, h * 0.035, 0, 6.29); ctx.fill();
  }
}

function lugarPraia(t, sol) {
  const horizonte = H * 0.56;
  // morros distantes nas pontas
  desenharSerra(SERRAS.perto, horizonte + H * 0.02, paleta.longe, 26, 0);
  // mar
  const d = desloc(52);
  const g = ctx.createLinearGradient(0, horizonte, 0, H * 0.86);
  g.addColorStop(0, css(paleta.mar[0]));
  g.addColorStop(1, css(paleta.mar[1]));
  ctx.fillStyle = g;
  ctx.fillRect(-MARGEM + d.x, horizonte + d.y, W + MARGEM * 2, H * 0.34);
  reflexoAgua(sol.sx, horizonte, t, 52);
  // espuma das ondas chegando
  for (let i = 0; i < 5; i++) {
    const f = ((t * 0.07 + i / 5) % 1);
    const y = horizonte + H * 0.10 + f * H * 0.20 + d.y;
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - f)})`;
    ctx.lineWidth = 2 + f * 3;
    ctx.beginPath();
    for (let x = -MARGEM; x <= W + MARGEM; x += 26) {
      const yy = y + Math.sin(x * 0.012 + t * 1.6 + i) * 4;
      if (x === -MARGEM) ctx.moveTo(x + d.x, yy); else ctx.lineTo(x + d.x, yy);
    }
    ctx.stroke();
  }
  // areia com curva de praia
  const da = desloc(80);
  ctx.fillStyle = css(paleta.areia);
  ctx.beginPath();
  ctx.moveTo(-MARGEM + da.x, H + 40);
  ctx.lineTo(-MARGEM + da.x, H * 0.90 + da.y);
  ctx.quadraticCurveTo(W * 0.5 + da.x, H * 0.78 + da.y, W + MARGEM + da.x, H * 0.92 + da.y);
  ctx.lineTo(W + MARGEM + da.x, H + 40);
  ctx.closePath(); ctx.fill();
  // faixa molhada + espuma na beira
  ctx.strokeStyle = "rgba(255,255,255,.75)";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-MARGEM + da.x, H * 0.90 + da.y);
  ctx.quadraticCurveTo(W * 0.5 + da.x, H * 0.78 + da.y, W + MARGEM + da.x, H * 0.92 + da.y);
  ctx.stroke();
  // barquinho longe, com luzinha à noite
  const db = desloc(34);
  const bx = W * 0.30 + Math.sin(t * 0.24) * 16 + db.x, by = horizonte + H * 0.045 + db.y + Math.sin(t * 1.4) * 2;
  ctx.fillStyle = css(paleta.arvore);
  ctx.beginPath();
  ctx.moveTo(bx - 20, by); ctx.lineTo(bx + 20, by); ctx.lineTo(bx + 12, by + 8); ctx.lineTo(bx - 12, by + 8);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(bx, by - 2); ctx.lineTo(bx, by - 30); ctx.lineTo(bx + 15, by - 3); ctx.closePath();
  ctx.fillStyle = paleta.lua > 0.5 ? "rgba(200,212,235,.9)" : "rgba(255,252,244,.95)";
  ctx.fill();
  if (paleta.luzes > 0.03) {
    const lg = ctx.createRadialGradient(bx, by - 32, 0, bx, by - 32, 15);
    lg.addColorStop(0, `rgba(255,205,120,${0.9 * paleta.luzes})`);
    lg.addColorStop(1, "rgba(255,190,100,0)");
    ctx.fillStyle = lg; ctx.fillRect(bx - 15, by - 47, 30, 30);
  }
  // palmeiras em silhueta nas bordas (frente)
  const dp = desloc(98);
  palmeira(-MARGEM + W * 0.10 + dp.x, H + 16 + dp.y, H * 0.62, paleta.arvore, 1);
  palmeira(-MARGEM + W * 0.20 + dp.x, H + 16 + dp.y, H * 0.44, paleta.arvore, 1);
  palmeira(W + MARGEM - W * 0.10 + dp.x, H + 16 + dp.y, H * 0.58, paleta.arvore, -1);
  palmeira(W + MARGEM - W * 0.21 + dp.x, H + 16 + dp.y, H * 0.40, paleta.arvore, -1);
}

function lugarFloresta(t, sol) {
  // fileiras de árvores, da longe pra perto
  fileiraArvores(H * 0.66, 26, paleta.longe, 0.20, 301);
  // névoa no meio da mata
  const dn = desloc(36);
  const nevoa = ctx.createLinearGradient(0, H * 0.52, 0, H * 0.74);
  nevoa.addColorStop(0, css(paleta.ceu[2], 0));
  nevoa.addColorStop(0.6, css(paleta.ceu[2], 0.30));
  nevoa.addColorStop(1, css(paleta.ceu[2], 0));
  ctx.fillStyle = nevoa;
  ctx.fillRect(-MARGEM + dn.x, H * 0.52 + dn.y, W + MARGEM * 2, H * 0.22);
  fileiraArvores(H * 0.80, 48, paleta.meio, 0.30, 302);
  // chão da clareira
  const dc = desloc(66);
  const g = ctx.createLinearGradient(0, H * 0.78, 0, H);
  g.addColorStop(0, css(paleta.chao));
  g.addColorStop(1, css(paleta.arvore));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-MARGEM + dc.x, H + 40);
  ctx.lineTo(-MARGEM + dc.x, H * 0.86 + dc.y);
  ctx.quadraticCurveTo(W * 0.5 + dc.x, H * 0.74 + dc.y, W + MARGEM + dc.x, H * 0.87 + dc.y);
  ctx.lineTo(W + MARGEM + dc.x, H + 40);
  ctx.closePath(); ctx.fill();
  // caminho de luz no chão (sol/lua vazando entre as árvores)
  ctx.save();
  ctx.globalAlpha = 0.20 + paleta.lua * 0.10;
  const luz = ctx.createRadialGradient(sol.sx, H * 0.92, 10, sol.sx, H * 0.92, W * 0.34);
  luz.addColorStop(0, css(paleta.brilhoSol, 0.9));
  luz.addColorStop(1, css(paleta.brilhoSol, 0));
  ctx.fillStyle = luz;
  ctx.fillRect(0, H * 0.7, W, H * 0.3);
  ctx.restore();
  fileiraArvores(H * 0.99, 78, paleta.perto, 0.42, 303);
  // troncos gigantes nas bordas + copa por cima
  const dt = desloc(104);
  ctx.fillStyle = css(paleta.arvore);
  for (const lado of [0, 1]) {
    const x = (lado === 0 ? -MARGEM + W * 0.07 : W + MARGEM - W * 0.07) + dt.x;
    ctx.beginPath();
    ctx.moveTo(x - 26, H + 30);
    ctx.quadraticCurveTo(x - 14, H * 0.45 + dt.y, x - 9, -30);
    ctx.lineTo(x + 12, -30);
    ctx.quadraticCurveTo(x + 16, H * 0.45 + dt.y, x + 30, H + 30);
    ctx.closePath(); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + (lado === 0 ? 1 : -1) * i * 34, -6 + (i % 2) * 26 + dt.y, 58 - i * 7, 0, 6.29);
      ctx.fill();
    }
  }
  // vaga-lumes à noite (e um pouquinho no pôr do sol)
  const forca = Math.max(paleta.lua, paleta.luzes * 0.55);
  if (forca > 0.04) {
    const dv = desloc(88);
    for (const v of VAGA_LUMES) {
      const x = v.x * W + Math.sin(t * v.vel + v.fase) * 34 + dv.x;
      const y = v.y * H + Math.cos(t * v.vel * 0.8 + v.fase * 1.7) * 20 + dv.y;
      const pisca = Math.max(0, Math.sin(t * 1.4 + v.fase * 3));
      const a = forca * pisca * pisca;
      if (a < 0.02) continue;
      const gg = ctx.createRadialGradient(x, y, 0, x, y, 11);
      gg.addColorStop(0, `rgba(255,240,170,${0.95 * a})`);
      gg.addColorStop(0.35, `rgba(210,255,150,${0.4 * a})`);
      gg.addColorStop(1, "rgba(190,255,140,0)");
      ctx.fillStyle = gg;
      ctx.fillRect(x - 11, y - 11, 22, 22);
    }
  }
}

/* ---------- clima: chuva e neve lá fora ---------- */
const GOTAS_CHUVA = (() => {
  const r = rng(500), arr = [];
  for (let i = 0; i < 170; i++)
    arr.push({ x: r(), y: r(), vel: 0.55 + r() * 0.5, comp: 12 + r() * 16 });
  return arr;
})();
const FLOCOS = (() => {
  const r = rng(600), arr = [];
  for (let i = 0; i < 150; i++)
    arr.push({ x: r(), y: r(), vel: 0.03 + r() * 0.05, r: 1.2 + r() * 2.8, fase: r() * 6.28 });
  return arr;
})();
function desenharClima(t, dt) {
  if (estado.chuvaAmt > 0.02) {
    // céu fecha um pouco
    ctx.fillStyle = `rgba(28,36,52,${0.30 * estado.chuvaAmt})`;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(190,215,240,.55)";
    ctx.lineWidth = 1.3; ctx.lineCap = "round";
    ctx.beginPath();
    const n = Math.floor(GOTAS_CHUVA.length * estado.chuvaAmt);
    for (let i = 0; i < n; i++) {
      const g = GOTAS_CHUVA[i];
      g.y += g.vel * dt; g.x += g.vel * dt * 0.16;
      if (g.y > 1.02) { g.y = -0.02; g.x = Math.random(); }
      const x = g.x * (W + 80) - 40, y = g.y * H;
      ctx.moveTo(x, y);
      ctx.lineTo(x - g.comp * 0.16, y + g.comp);
    }
    ctx.stroke();
  }
  if (estado.neveAmt > 0.02) {
    ctx.fillStyle = `rgba(220,232,248,${0.13 * estado.neveAmt})`;
    ctx.fillRect(0, 0, W, H);
    const n = Math.floor(FLOCOS.length * estado.neveAmt);
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < n; i++) {
      const f = FLOCOS[i];
      f.y += f.vel * dt;
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      const x = f.x * W + Math.sin(t * 0.9 + f.fase) * 22;
      ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2 + f.fase);
      ctx.beginPath(); ctx.arc(x, f.y * H, f.r, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // neve acumulando no canto de baixo do vidro
    const dn = desloc(30);
    ctx.fillStyle = `rgba(245,249,255,${0.85 * estado.neveAmt})`;
    ctx.beginPath();
    ctx.moveTo(-20, H + 4);
    ctx.quadraticCurveTo(W * 0.25 + dn.x, H - 26, W * 0.5 + dn.x, H - 8);
    ctx.quadraticCurveTo(W * 0.78 + dn.x, H - 30, W + 20, H + 4);
    ctx.closePath(); ctx.fill();
  }
}

/* ---------- gotas escorrendo no vidro (canvas por cima da cena) ---------- */
const GOTAS_VIDRO = (() => {
  const r = rng(700), arr = [];
  for (let i = 0; i < 110; i++)
    arr.push({
      x: r(), y: r(), r: 1.4 + r() * 3.6,
      desliza: r() < 0.16, vel: 0.02 + r() * 0.10, espera: r() * 6
    });
  return arr;
})();
function desenharGotasVidro(t, dt) {
  gtx.clearRect(0, 0, W, H);
  if (estado.chuvaAmt < 0.03) return;
  // embaçado leve
  gtx.fillStyle = `rgba(200,220,240,${0.07 * estado.chuvaAmt})`;
  gtx.fillRect(0, 0, W, H);
  const n = Math.floor(GOTAS_VIDRO.length * estado.chuvaAmt);
  for (let i = 0; i < n; i++) {
    const g = GOTAS_VIDRO[i];
    if (g.desliza) {
      g.espera -= dt;
      if (g.espera <= 0) {
        g.y += g.vel * dt * (0.7 + 0.6 * Math.sin(t * 3 + i));
        g.x += Math.sin(t * 2.2 + i * 3) * 0.00035;
        if (g.y > 1.03) { g.y = -0.02; g.x = Math.random(); g.espera = 2 + Math.random() * 7; }
      }
    }
    const x = g.x * W, y = g.y * H;
    // rastro da gota que escorre
    if (g.desliza && g.espera <= 0) {
      gtx.strokeStyle = "rgba(220,238,255,.30)";
      gtx.lineWidth = g.r * 0.85; gtx.lineCap = "round";
      gtx.beginPath(); gtx.moveTo(x, y - g.r * 7); gtx.lineTo(x, y); gtx.stroke();
    }
    const grad = gtx.createRadialGradient(x - g.r * 0.35, y - g.r * 0.4, g.r * 0.15, x, y, g.r * 1.25);
    grad.addColorStop(0, "rgba(255,255,255,.95)");
    grad.addColorStop(0.45, "rgba(205,228,250,.55)");
    grad.addColorStop(1, "rgba(160,195,230,.12)");
    gtx.fillStyle = grad;
    gtx.beginPath(); gtx.arc(x, y, g.r * 1.25, 0, 6.29); gtx.fill();
  }
}

/* ---------- laço principal ---------- */
let ultimoT = performance.now();
function quadro(agora) {
  const dt = Math.min(0.05, (agora - ultimoT) / 1000);
  ultimoT = agora;
  const t = agora / 1000;

  // suavização do parallax (lerp) — é isso que dá a sensação de vidro/depth
  estado.suaveX = lerp(estado.suaveX, estado.alvoX, 0.055);
  estado.suaveY = lerp(estado.suaveY, estado.alvoY, 0.055);
  // transições suaves de hora e clima
  deslizarPaleta(paleta, paletaAlvo, 0.035);
  estado.chuvaAmt = lerp(estado.chuvaAmt, estado.clima === "chuva" ? 1 : 0, 0.03);
  estado.neveAmt = lerp(estado.neveAmt, estado.clima === "neve" ? 1 : 0, 0.03);

  const sol = desenharCeu(t);
  desenharNuvens(t, estado.clima === "limpo" ? 1 : 0.55);
  desenharPassaros(t);
  if (estado.lugar === "montanha") lugarMontanha(t, sol);
  else if (estado.lugar === "praia") lugarPraia(t, sol);
  else lugarFloresta(t, sol);
  desenharClima(t, dt);
  desenharGotasVidro(t, dt);

  requestAnimationFrame(quadro);
}

/* ---------- controles ---------- */
document.querySelectorAll(".grupo").forEach(grupo => {
  const nome = grupo.dataset.grupo;
  grupo.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      grupo.querySelectorAll("button").forEach(b => b.classList.remove("ativo"));
      btn.classList.add("ativo");
      const valor = btn.dataset.valor;
      if (nome === "hora") { estado.horaModo = valor; aplicarHora(); }
      if (nome === "clima") estado.clima = valor;
      if (nome === "lugar" && valor !== estado.lugar) {
        vidro.classList.add("trocando"); // piscadinha suave na troca de lugar
        setTimeout(() => { estado.lugar = valor; vidro.classList.remove("trocando"); }, 280);
      }
    });
  });
});

// relógio + hora automática acompanhando o computador
const NOMES_HORA = { manha: "manhã", tarde: "tarde", pordosol: "pôr do sol", noite: "noite" };
function atualizarRelogio() {
  const agora = new Date();
  const hh = String(agora.getHours()).padStart(2, "0");
  const mm = String(agora.getMinutes()).padStart(2, "0");
  relogioEl.textContent = estado.horaModo === "auto"
    ? `${hh}:${mm} · ${NOMES_HORA[horaDoRelogio()]}`
    : `${hh}:${mm}`;
  if (estado.horaModo === "auto" && horaDoRelogio() !== estado.horaAtual) aplicarHora();
}
setInterval(atualizarRelogio, 15000);

/* ---------- fallback: mouse ---------- */
let mouseMexeu = false;
window.addEventListener("pointermove", e => {
  mouseMexeu = true;
  // só manda se não houver rosto sendo visto agora
  if (performance.now() - estado.ultimoRosto < 1600) return;
  estado.alvoX = clamp((e.clientX / window.innerWidth - 0.5) * 2, -1, 1);
  estado.alvoY = clamp((e.clientY / window.innerHeight - 0.5) * 2, -1, 1);
});

/* ---------- câmera: FaceMesh seguindo a ponta do nariz ---------- */
const video = document.getElementById("video");
let centroCabeca = null;      // posição de repouso (calibrada no 1º rosto)
let amostrasCentro = 0;
document.getElementById("btnCentro").addEventListener("click", () => {
  centroCabeca = null; amostrasCentro = 0; // recalibra com a cabeça onde está
});

function aoVerRosto(resultados) {
  const rostos = resultados.multiFaceLandmarks;
  if (!rostos || rostos.length === 0) return;
  const nariz = rostos[0][1]; // landmark 1 = ponta do nariz
  estado.ultimoRosto = performance.now();
  estado.cameraOk = true;

  // calibração: média das primeiras amostras vira o "centro"
  if (!centroCabeca) centroCabeca = { x: nariz.x, y: nariz.y };
  if (amostrasCentro < 24) {
    amostrasCentro++;
    centroCabeca.x = lerp(centroCabeca.x, nariz.x, 1 / amostrasCentro);
    centroCabeca.y = lerp(centroCabeca.y, nariz.y, 1 / amostrasCentro);
  }

  // deslocamento da cabeça em relação ao centro.
  // (a câmera vê espelhado: mexer pra direita diminui o x do nariz,
  //  e é exatamente isso que faz a cena andar como numa janela de verdade)
  const dx = (nariz.x - centroCabeca.x) * 5.2;
  const dy = (nariz.y - centroCabeca.y) * 6.4;
  const zonaMorta = v => Math.abs(v) < 0.035 ? 0 : v;
  estado.alvoX = clamp(zonaMorta(dx), -1, 1);
  estado.alvoY = clamp(zonaMorta(dy), -1, 1);

  // pontinho na mini prévia (espelhada, igual ao vídeo)
  narizDot.style.left = `${(1 - nariz.x) * 100}%`;
  narizDot.style.top = `${nariz.y * 100}%`;
}

function atualizarChip() {
  const vendo = performance.now() - estado.ultimoRosto < 1600;
  if (vendo) {
    chip.className = "chip-olho vendo";
    chipTexto.textContent = "👁 te vendo";
    previa.classList.add("ativa");
  } else {
    chip.className = "chip-olho mouse";
    chipTexto.textContent = estado.cameraOk ? "🖱 modo mouse (cadê você?)" : "🖱 modo mouse";
    previa.classList.remove("ativa");
  }
}
setInterval(atualizarChip, 400);

async function ligarCamera() {
  if (typeof FaceMesh === "undefined" || typeof Camera === "undefined") {
    chipTexto.textContent = "🖱 modo mouse";
    return;
  }
  try {
    const faceMesh = new FaceMesh({
      locateFile: arquivo =>
        `https://cdn.jsdelivr.net/npm/@mediapipe/face_mesh/${arquivo}`
    });
    faceMesh.setOptions({
      maxNumFaces: 1,
      refineLandmarks: false,
      minDetectionConfidence: 0.55,
      minTrackingConfidence: 0.55
    });
    faceMesh.onResults(aoVerRosto);
    const camera = new Camera(video, {
      onFrame: async () => { await faceMesh.send({ image: video }); },
      width: 640, height: 480
    });
    await camera.start();
  } catch (erro) {
    // câmera negada/indisponível: o mouse já está assumindo
    estado.cameraOk = false;
    chip.className = "chip-olho mouse";
    chipTexto.textContent = "🖱 modo mouse";
  }
}

/* ---------- partida ---------- */
redimensionar();
aplicarHora();
atualizarRelogio();
requestAnimationFrame(quadro);
ligarCamera();
