// ===== Câmera & Mão =====
// Modos: Estruturas, Desenhar, Medir, Objeto 3D, Portal, Gravidade,
// Espelho do tempo, Teclado no ar, Sombra viva, Dobrar a tela,
// Relógio do corpo e Chuva na mão.

const video = document.getElementById("video");
const canvas = document.getElementById("cam");
const ctx = canvas.getContext("2d");
const dica = document.getElementById("dica");

let modo = "estruturas";
let maos = [];
let tracos = [], tracoAtual = null;

const OSSOS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17]
];
const PONTAS = [4, 8, 12, 16, 20];
const px = p => (1 - p.x) * canvas.width;
const py = p => p.y * canvas.height;
const dist = (a, b) => Math.hypot(px(a) - px(b), py(a) - py(b));
const centroMao = mao => ({ x: px(mao[9]), y: py(mao[9]) });

// dedo esticado? ponta mais longe do pulso que a junta do meio
function dedoAberto(mao, ponta, junta) {
  return dist(mao[ponta], mao[0]) > dist(mao[junta], mao[0]) * 1.15;
}
function gesto(mao) {
  const abertos = [8, 12, 16, 20].filter((p, i) =>
    dedoAberto(mao, p, [6, 10, 14, 18][i])).length;
  if (abertos === 0) return "punho";
  if (abertos === 4) return "palma";
  return "outro";
}

// ---------- detecção ----------
const hands = new Hands({
  locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
});
hands.setOptions({
  maxNumHands: 2, modelComplexity: 1,
  minDetectionConfidence: 0.6, minTrackingConfidence: 0.6
});
hands.onResults(r => { maos = r.multiHandLandmarks || []; });

new Camera(video, {
  onFrame: async () => { await hands.send({ image: video }); },
  width: 1280, height: 720
}).start().catch(() => {
  dica.textContent = "não consegui ligar a câmera — confere a permissão no navegador";
});

// ---------- objeto 3D (Three.js, canvas transparente por cima) ----------
const cena = new THREE.Scene();
const camera3d = new THREE.PerspectiveCamera(45, 1280 / 720, 0.1, 100);
camera3d.position.z = 6;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setSize(1280, 720);
renderer.domElement.id = "tresd";
document.getElementById("palco").appendChild(renderer.domElement);

const formas = [
  () => new THREE.IcosahedronGeometry(1.15, 0),
  () => new THREE.TorusKnotGeometry(0.85, 0.28, 140, 20),
  () => new THREE.BoxGeometry(1.6, 1.6, 1.6),
  () => new THREE.SphereGeometry(1.15, 36, 36)
];
let formaAtual = 0;
const material = new THREE.MeshStandardMaterial({
  color: 0x981415, metalness: 0.55, roughness: 0.25, flatShading: true
});
const objeto = new THREE.Mesh(formas[0](), material);
const arame = new THREE.LineSegments(
  new THREE.EdgesGeometry(objeto.geometry),
  new THREE.LineBasicMaterial({ color: 0xff6b5e })
);
objeto.add(arame);
cena.add(objeto);
cena.add(new THREE.AmbientLight(0xffffff, 0.55));
const luz = new THREE.PointLight(0xff8a75, 60);
luz.position.set(3, 3, 4);
cena.add(luz);
const luz2 = new THREE.PointLight(0xffffff, 25);
luz2.position.set(-4, -2, 3);
cena.add(luz2);

let escalaAlvo = 1, rotX = 0.4, rotY = 0.6, ultimoCentro = null;
let gestoAnterior = "", ultimoTroca = 0;

function trocarForma() {
  formaAtual = (formaAtual + 1) % formas.length;
  objeto.geometry.dispose();
  objeto.geometry = formas[formaAtual]();
  arame.geometry.dispose();
  arame.geometry = new THREE.EdgesGeometry(objeto.geometry);
}

function atualizarObjeto() {
  // gestos: punho troca a forma, palma aberta reseta tamanho/rotação
  const agora = performance.now();
  if (maos.length) {
    const g = gesto(maos[0]);
    if (g !== gestoAnterior && agora - ultimoTroca > 900) {
      if (g === "punho") { trocarForma(); ultimoTroca = agora; }
      if (g === "palma") { escalaAlvo = 1; rotX = 0.4; rotY = 0.6; ultimoTroca = agora; }
    }
    gestoAnterior = g;
  }

  if (maos.length >= 2) {
    // duas mãos: distância entre elas = tamanho; meio = posição
    const a = centroMao(maos[0]), b = centroMao(maos[1]);
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    escalaAlvo = Math.max(0.35, Math.min(2.6, d / 330));
    objeto.position.x = (((a.x + b.x) / 2) / canvas.width - 0.5) * 7.2;
    objeto.position.y = -(((a.y + b.y) / 2) / canvas.height - 0.5) * 4.05;
    ultimoCentro = null;
  } else if (maos.length === 1) {
    // uma mão: arrasta pra girar
    const c = centroMao(maos[0]);
    if (ultimoCentro) {
      rotY += (c.x - ultimoCentro.x) * 0.012;
      rotX += (c.y - ultimoCentro.y) * 0.012;
    }
    ultimoCentro = c;
  } else {
    ultimoCentro = null;
    rotY += 0.008; // gira sozinho sem mão
  }

  const s = objeto.scale.x + (escalaAlvo - objeto.scale.x) * 0.12;
  objeto.scale.setScalar(s);
  objeto.rotation.x += (rotX - objeto.rotation.x) * 0.15;
  objeto.rotation.y += (rotY - objeto.rotation.y) * 0.15;
  renderer.render(cena, camera3d);
}

// ---------- desenho 2D ----------
function linha(a, b, cor, largura) {
  ctx.strokeStyle = cor; ctx.lineWidth = largura;
  ctx.shadowColor = cor; ctx.shadowBlur = 10;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.shadowBlur = 0;
}
function ponto(x, y, raio, cor) {
  ctx.fillStyle = cor; ctx.shadowColor = cor; ctx.shadowBlur = 12;
  ctx.beginPath(); ctx.arc(x, y, raio, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
}
function rotulo(texto, x, y) {
  ctx.font = "600 17px 'Segoe UI', sans-serif";
  const w = ctx.measureText(texto).width;
  ctx.fillStyle = "rgba(10,4,5,.78)";
  ctx.beginPath(); ctx.roundRect(x - w/2 - 10, y - 15, w + 20, 30, 15); ctx.fill();
  ctx.strokeStyle = "rgba(255,120,110,.4)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(texto, x, y + 1);
}
function desenharMaos() {
  for (const mao of maos) {
    for (const [a, b] of OSSOS)
      linha({x: px(mao[a]), y: py(mao[a])}, {x: px(mao[b]), y: py(mao[b])},
            "rgba(255,255,255,.35)", 2);
    for (const i of PONTAS) ponto(px(mao[i]), py(mao[i]), 6, "#e0342f");
    ponto(px(mao[0]), py(mao[0]), 5, "#fff");
  }
}
function desenharEstruturas() {
  if (maos.length < 2) return;
  const [a, b] = maos;
  const lig = PONTAS.map(i => ({ x1: px(a[i]), y1: py(a[i]), x2: px(b[i]), y2: py(b[i]) }));
  ctx.beginPath();
  lig.forEach((l, i) => i ? ctx.lineTo(l.x1, l.y1) : ctx.moveTo(l.x1, l.y1));
  [...lig].reverse().forEach(l => ctx.lineTo(l.x2, l.y2));
  ctx.closePath();
  ctx.fillStyle = "rgba(224,52,47,.14)"; ctx.fill();
  for (const l of lig)
    linha({x: l.x1, y: l.y1}, {x: l.x2, y: l.y2}, "rgba(224,52,47,.95)", 3);
  rotulo(Math.round(dist(a[8], b[8])) + " px",
         (lig[1].x1 + lig[1].x2) / 2, (lig[1].y1 + lig[1].y2) / 2 - 26);
}
function desenharMedida() {
  const par = maos.length >= 2 ? [maos[0][8], maos[1][8]]
            : maos.length === 1 ? [maos[0][4], maos[0][8]] : null;
  if (!par) return;
  const [a, b] = par;
  linha({x: px(a), y: py(a)}, {x: px(b), y: py(b)}, "#ffd166", 3);
  rotulo(Math.round(dist(a, b)) + " px", (px(a) + px(b)) / 2, (py(a) + py(b)) / 2 - 28);
}
function atualizarDesenho() {
  if (!maos.length) { tracoAtual = null; return; }
  const mao = maos[0];
  const meio = { x: (px(mao[4]) + px(mao[8])) / 2, y: (py(mao[4]) + py(mao[8])) / 2 };
  if (dist(mao[4], mao[8]) < 55) {
    if (!tracoAtual) { tracoAtual = []; tracos.push(tracoAtual); }
    tracoAtual.push(meio);
    ponto(meio.x, meio.y, 8, "#ffd166");
  } else {
    tracoAtual = null;
    ponto(meio.x, meio.y, 5, "rgba(255,209,102,.6)");
  }
}
function desenharTracos() {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const traco of tracos) {
    if (traco.length < 2) continue;
    ctx.strokeStyle = "#e0342f"; ctx.lineWidth = 5;
    ctx.shadowColor = "rgba(224,52,47,.9)"; ctx.shadowBlur = 14;
    ctx.beginPath();
    traco.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
}

// ---------- buffer de frames (compartilhado: Tempo, Sombra e Relógio) ----------
// Guarda ~7 segundos de vídeo em canvases pequenos (320x180), um a cada 150ms.
const BUF_W = 320, BUF_H = 180, BUF_MAX = 48, BUF_INTERVALO = 150;
const bufferFrames = [];
let ultimoFrame = 0;

function capturarFrame(agora) {
  if (agora - ultimoFrame < BUF_INTERVALO) return;
  ultimoFrame = agora;
  let item;
  if (bufferFrames.length >= BUF_MAX) {
    item = bufferFrames.shift(); // reaproveita o canvas mais antigo
  } else {
    const c = document.createElement("canvas");
    c.width = BUF_W; c.height = BUF_H;
    item = { c, t: 0 };
  }
  item.t = agora;
  const bctx = item.c.getContext("2d");
  bctx.save();
  bctx.translate(BUF_W, 0); bctx.scale(-1, 1); // espelhado, igual à tela
  bctx.drawImage(video, 0, 0, BUF_W, BUF_H);
  bctx.restore();
  bufferFrames.push(item);
}

// frame mais próximo de "segundos atrás" (null se o buffer ainda está vazio)
function frameAtraso(segundos) {
  if (!bufferFrames.length) return null;
  const alvo = performance.now() - segundos * 1000;
  let melhor = bufferFrames[0];
  for (const f of bufferFrames)
    if (Math.abs(f.t - alvo) < Math.abs(melhor.t - alvo)) melhor = f;
  return melhor.c;
}

// ---------- 🌀 Portal: rasgo entre as mãos mostrando o mundo invertido ----------
const portalParticulas = Array.from({ length: 70 }, () => ({
  ang: Math.random() * Math.PI * 2,
  vel: 0.008 + Math.random() * 0.02,
  desvio: (Math.random() - 0.5) * 26,
  tam: 1.5 + Math.random() * 3
}));

function desenharPortal(agora) {
  if (maos.length < 2) return;
  const a = centroMao(maos[0]), b = centroMao(maos[1]);
  const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
  const raio = Math.max(40, Math.min(380, Math.hypot(a.x - b.x, a.y - b.y) / 2));
  const pulso = 1 + Math.sin(agora * 0.004) * 0.03; // leve distorção viva

  // dentro do portal: o vídeo de cabeça pra baixo, recortado em círculo
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI + Math.sin(agora * 0.0016) * 0.05);
  ctx.scale(-pulso, pulso);
  ctx.drawImage(video, -canvas.width / 2, -canvas.height / 2,
                canvas.width, canvas.height);
  ctx.globalAlpha = 0.3; // segunda camada deslocada = sensação de distorção
  ctx.scale(1.05, 1.05);
  ctx.drawImage(video, -canvas.width / 2, -canvas.height / 2,
                canvas.width, canvas.height);
  ctx.restore();

  // sombra interna na borda do rasgo
  const sombra = ctx.createRadialGradient(cx, cy, raio * 0.72, cx, cy, raio);
  sombra.addColorStop(0, "rgba(0,0,0,0)");
  sombra.addColorStop(1, "rgba(20,2,4,.55)");
  ctx.fillStyle = sombra;
  ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.fill();

  // anel brilhante vinho + arcos girando
  ctx.strokeStyle = "#e0342f"; ctx.lineWidth = 4;
  ctx.shadowColor = "rgba(224,52,47,.95)"; ctx.shadowBlur = 26;
  ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,170,150,.9)"; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const inicio = agora * 0.0012 + i * (Math.PI * 2 / 3);
    ctx.beginPath(); ctx.arc(cx, cy, raio + 7, inicio, inicio + 1.1); ctx.stroke();
  }
  ctx.shadowBlur = 0;

  // partículas orbitando a borda
  for (const p of portalParticulas) {
    p.ang += p.vel;
    const r = raio + p.desvio + Math.sin(agora * 0.005 + p.ang * 3) * 5;
    ponto(cx + Math.cos(p.ang) * r, cy + Math.sin(p.ang) * r,
          p.tam, "rgba(255,140,120,.85)");
  }
}

// ---------- 🪐 Gravidade: partículas orbitando as mãos; punho = buraco negro ----------
const gravParticulas = Array.from({ length: 400 }, () => ({
  x: Math.random() * canvas.width, y: Math.random() * canvas.height,
  vx: 0, vy: 0
}));

function renascerTopo(p) {
  p.x = Math.random() * canvas.width;
  p.y = -10 - Math.random() * 60;
  p.vx = 0; p.vy = 1 + Math.random() * 2;
}

function desenharGravidade(agora) {
  const planetas = maos.map(mao => ({
    ...centroMao(mao), buraco: gesto(mao) === "punho"
  }));

  // física + rastro (linha curta da posição anterior até a atual)
  ctx.lineWidth = 2; ctx.lineCap = "round";
  for (let cor = 0; cor < 2; cor++) {
    ctx.strokeStyle = cor ? "rgba(255,240,230,.5)" : "rgba(255,120,100,.55)";
    ctx.beginPath();
    gravParticulas.forEach((p, i) => {
      if (i % 2 !== cor) return;
      const ox = p.x, oy = p.y;
      p.vy += 0.025; // gravidade do mundo, caindo devagar
      for (const pl of planetas) {
        const dx = pl.x - p.x, dy = pl.y - p.y;
        const d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
        const forca = (pl.buraco ? 30000 : 5600) / (d2 + 2600);
        p.vx += (dx / d) * forca - (dy / d) * forca * 0.55; // atrai + orbita
        p.vy += (dy / d) * forca + (dx / d) * forca * 0.55;
        if (pl.buraco && d < 38) renascerTopo(p); // engolida pelo buraco negro
      }
      p.vx *= 0.995; p.vy *= 0.995;
      const vel = Math.hypot(p.vx, p.vy);
      if (vel > 15) { p.vx *= 15 / vel; p.vy *= 15 / vel; }
      p.x += p.vx; p.y += p.vy;
      if (p.y > canvas.height + 12 || p.x < -30 || p.x > canvas.width + 30)
        renascerTopo(p);
      ctx.moveTo(ox, oy); ctx.lineTo(p.x, p.y);
    });
    ctx.stroke();
  }

  // as mãos viram planeta (ou buraco negro com disco de acreção)
  for (const pl of planetas) {
    if (pl.buraco) {
      const halo = ctx.createRadialGradient(pl.x, pl.y, 30, pl.x, pl.y, 95);
      halo.addColorStop(0, "rgba(224,52,47,.5)");
      halo.addColorStop(1, "rgba(152,20,21,0)");
      ctx.fillStyle = halo;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, 95, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#000";
      ctx.beginPath(); ctx.arc(pl.x, pl.y, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffb59e"; ctx.lineWidth = 3;
      ctx.shadowColor = "rgba(224,52,47,.95)"; ctx.shadowBlur = 18;
      for (let i = 0; i < 3; i++) {
        const inicio = agora * 0.004 + i * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.ellipse(pl.x, pl.y, 58, 20, -0.35, inicio, inicio + 1.6);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    } else {
      const grad = ctx.createRadialGradient(pl.x, pl.y, 4, pl.x, pl.y, 52);
      grad.addColorStop(0, "rgba(255,220,200,.95)");
      grad.addColorStop(0.45, "rgba(224,52,47,.75)");
      grad.addColorStop(1, "rgba(152,20,21,0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, 52, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// ---------- 🪞 Espelho do tempo: fatias da tela com atrasos diferentes ----------
const ESPELHO_FATIAS = 6;
const ESPELHO_ATRASOS = [0, 0.8, 1.6, 2.4, 3.2, 4.0]; // segundos, esq. -> dir.
const fatiaTocada = new Array(ESPELHO_FATIAS).fill(0);
// rachadura fixa (zigue-zague) de cada fronteira entre fatias
const rachaduras = Array.from({ length: ESPELHO_FATIAS - 1 }, () =>
  Array.from({ length: 13 }, () => (Math.random() - 0.5) * 22));

function desenharEspelho(agora) {
  const largFatia = canvas.width / ESPELHO_FATIAS;
  // dedo indicador tocando uma fatia traz ela pro presente por 1,2s
  for (const mao of maos) {
    const i = Math.floor(px(mao[8]) / largFatia);
    if (i >= 0 && i < ESPELHO_FATIAS) fatiaTocada[i] = agora;
  }
  for (let i = 0; i < ESPELHO_FATIAS; i++) {
    const atraso = agora - fatiaTocada[i] < 1200 ? 0 : ESPELHO_ATRASOS[i];
    const frame = frameAtraso(atraso);
    if (frame)
      ctx.drawImage(frame, i * BUF_W / ESPELHO_FATIAS, 0,
                    BUF_W / ESPELHO_FATIAS, BUF_H,
                    i * largFatia, 0, largFatia + 1, canvas.height);
    rotulo(atraso === 0 ? "agora" : "-" + atraso.toFixed(1).replace(".", ",") + "s",
           i * largFatia + largFatia / 2, canvas.height - 34);
  }
  // linhas de rachadura brilhantes entre as fatias
  ctx.strokeStyle = "rgba(255,170,150,.85)"; ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(224,52,47,.9)"; ctx.shadowBlur = 12;
  rachaduras.forEach((pontos, i) => {
    const xBase = (i + 1) * largFatia;
    ctx.beginPath();
    pontos.forEach((desvio, j) => {
      const y = j * canvas.height / (pontos.length - 1);
      j ? ctx.lineTo(xBase + desvio, y) : ctx.moveTo(xBase + desvio, y);
    });
    ctx.stroke();
  });
  ctx.shadowBlur = 0;
}

// ---------- ⌨️ Teclado no ar: encosta o indicador e segura pra digitar ----------
const TECLAS = [];
{
  const fileiras = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM⌫"];
  const kw = 92, kh = 60, gap = 12, y0 = 330;
  fileiras.forEach((fileira, r) => {
    const larguraTotal = fileira.length * (kw + gap) - gap;
    const x0 = (canvas.width - larguraTotal) / 2;
    [...fileira].forEach((ch, c) =>
      TECLAS.push({ ch, x: x0 + c * (kw + gap), y: y0 + r * (kh + gap), w: kw, h: kh }));
  });
  TECLAS.push({ ch: " ", rotuloTecla: "espaço",
                x: canvas.width / 2 - 210, y: y0 + 3 * (kh + gap), w: 420, h: kh });
}
let palavra = "";
let teclaAtual = null, teclaDesde = 0, teclaTravada = null;
let ultimoApagar = 0;
const letrasFlutuantes = []; // letra digitada subindo e virando fumaça
const fumaca = [];

function digitar(tecla) {
  if (tecla.ch === "⌫") palavra = palavra.slice(0, -1);
  else if (palavra.length < 24) palavra += tecla.ch;
  letrasFlutuantes.push({
    ch: tecla.ch === " " ? "␣" : tecla.ch,
    x: tecla.x + tecla.w / 2, y: tecla.y,
    vy: -2.4, alpha: 1, tam: 64
  });
}

function desenharTeclado(agora) {
  // qual tecla o indicador (de qualquer mão) está encostando
  let encostada = null;
  for (const mao of maos) {
    if (encostada) break;
    const fx = px(mao[8]), fy = py(mao[8]);
    encostada = TECLAS.find(t =>
      fx >= t.x && fx <= t.x + t.w && fy >= t.y && fy <= t.y + t.h) || null;
  }
  if (encostada !== teclaAtual) { teclaAtual = encostada; teclaDesde = agora; }
  if (!encostada) teclaTravada = null;
  const progresso = encostada && encostada !== teclaTravada
    ? Math.min(1, (agora - teclaDesde) / 400) : 0;
  if (progresso >= 1) { digitar(encostada); teclaTravada = encostada; }

  // punho apaga a palavra
  if (maos.length && gesto(maos[0]) === "punho" && agora - ultimoApagar > 900) {
    palavra = ""; ultimoApagar = agora;
  }

  // teclas de vidro fosco
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const t of TECLAS) {
    ctx.fillStyle = "rgba(20,8,10,.55)";
    ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 14); ctx.fill();
    if (t === encostada && progresso > 0) { // enche enquanto segura
      ctx.save();
      ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 14); ctx.clip();
      ctx.fillStyle = "rgba(224,52,47,.75)";
      ctx.fillRect(t.x, t.y + t.h * (1 - progresso), t.w, t.h * progresso);
      ctx.restore();
    }
    ctx.strokeStyle = t === encostada
      ? "rgba(255,170,150,.95)" : "rgba(255,120,110,.28)";
    ctx.lineWidth = t === encostada ? 2.5 : 1.2;
    ctx.beginPath(); ctx.roundRect(t.x, t.y, t.w, t.h, 14); ctx.stroke();
    ctx.fillStyle = "#f2e9e9";
    ctx.font = "600 26px 'Segoe UI', sans-serif";
    ctx.fillText(t.rotuloTecla || t.ch, t.x + t.w / 2, t.y + t.h / 2 + 1);
  }

  // palavra formada, flutuando no topo
  if (palavra) {
    ctx.font = "700 44px 'Segoe UI', sans-serif";
    const w = ctx.measureText(palavra).width;
    ctx.fillStyle = "rgba(10,4,5,.72)";
    ctx.beginPath();
    ctx.roundRect(canvas.width / 2 - w / 2 - 26, 92, w + 52, 68, 34);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,120,110,.45)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(224,52,47,.8)"; ctx.shadowBlur = 16;
    ctx.fillText(palavra, canvas.width / 2, 128);
    ctx.shadowBlur = 0;
  }

  // letras digitadas subindo e se desfazendo em fumaça
  for (let i = letrasFlutuantes.length - 1; i >= 0; i--) {
    const l = letrasFlutuantes[i];
    l.y += l.vy; l.alpha -= 0.012; l.tam += 0.7;
    if (Math.random() < 0.7)
      fumaca.push({ x: l.x + (Math.random() - 0.5) * 40, y: l.y,
                    vx: (Math.random() - 0.5) * 0.8, vy: -0.7 - Math.random(),
                    vida: 1, r: 8 + Math.random() * 16 });
    if (l.alpha <= 0) { letrasFlutuantes.splice(i, 1); continue; }
    ctx.font = `700 ${l.tam}px 'Segoe UI', sans-serif`;
    ctx.fillStyle = `rgba(255,235,225,${l.alpha})`;
    ctx.shadowColor = `rgba(224,52,47,${l.alpha})`; ctx.shadowBlur = 24;
    ctx.fillText(l.ch, l.x, l.y);
    ctx.shadowBlur = 0;
  }
  for (let i = fumaca.length - 1; i >= 0; i--) {
    const f = fumaca[i];
    f.x += f.vx; f.y += f.vy; f.vida -= 0.016; f.r += 0.35;
    if (f.vida <= 0) { fumaca.splice(i, 1); continue; }
    ctx.fillStyle = `rgba(200,170,170,${f.vida * 0.16})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
  }
}

// ---------- 👥 Sombra viva: o eu de 1,2s atrás, escuro e deslocado ----------
// Escolha: frame antigo em 'multiply' (escurece onde a pessoa estava, lê como
// sombra) + um passe 'screen' vinho bem leve pra dar a borda fantasma.
function desenharSombra() {
  const frame = frameAtraso(1.2);
  if (!frame) return;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = 0.92;
  ctx.filter = "brightness(1.12) saturate(0.55)";
  ctx.drawImage(frame, 28 - 30, 16 - 18, canvas.width + 60, canvas.height + 36);
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = 0.10;
  ctx.filter = "brightness(0.5) sepia(1) saturate(4) hue-rotate(-35deg)";
  ctx.drawImage(frame, 30 - 30, 16 - 18, canvas.width + 60, canvas.height + 36);
  ctx.restore();
}

// ---------- 📄 Dobrar a tela: pinça pega a imagem e entorta como papel ----------
const telaCanvas = document.createElement("canvas");
telaCanvas.width = canvas.width; telaCanvas.height = canvas.height;
const telaCtx = telaCanvas.getContext("2d");
const dobra = { pegou: false, inicio: { x: 640, y: 360 }, puxao: { x: 0, y: 0 } };

function atualizarDobra() {
  let pinca = null;
  for (const mao of maos)
    if (dist(mao[4], mao[8]) < 55)
      pinca = { x: (px(mao[4]) + px(mao[8])) / 2, y: (py(mao[4]) + py(mao[8])) / 2 };
  if (pinca && !dobra.pegou) { dobra.pegou = true; dobra.inicio = pinca; }
  if (pinca) {
    dobra.puxao = { x: pinca.x - dobra.inicio.x, y: pinca.y - dobra.inicio.y };
  } else {
    dobra.pegou = false;
    dobra.puxao.x *= 0.82; dobra.puxao.y *= 0.82; // volta suave ao soltar
  }
  return dobra.pegou || Math.hypot(dobra.puxao.x, dobra.puxao.y) > 2;
}

function desenharDobra(agora) {
  telaCtx.save();
  telaCtx.translate(canvas.width, 0); telaCtx.scale(-1, 1);
  telaCtx.drawImage(video, 0, 0, canvas.width, canvas.height);
  telaCtx.restore();

  ctx.fillStyle = "#0a0506";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const fatias = 72, largFatia = canvas.width / fatias;
  const forca = Math.hypot(dobra.puxao.x, dobra.puxao.y);
  for (let i = 0; i < fatias; i++) {
    const cxFatia = i * largFatia + largFatia / 2;
    // quanto mais perto do ponto pego, mais a fatia acompanha o puxão
    const queda = Math.exp(-Math.pow((cxFatia - dobra.inicio.x) / 430, 2));
    const dx = dobra.puxao.x * queda;
    const dy = dobra.puxao.y * queda
      + Math.sin(cxFatia * 0.02 + agora * 0.004) * queda * Math.min(18, forca * 0.05);
    ctx.drawImage(telaCanvas, i * largFatia, 0, largFatia + 1, canvas.height,
                  i * largFatia + dx, dy, largFatia + 1, canvas.height);
    // sombreado da dobra: escurece onde o papel "curva"
    const sombra = queda * Math.min(0.35, Math.abs(dobra.puxao.x) / 900);
    if (sombra > 0.01) {
      ctx.fillStyle = `rgba(0,0,0,${sombra})`;
      ctx.fillRect(i * largFatia + dx, dy, largFatia + 1, canvas.height);
    }
  }
  if (dobra.pegou)
    ponto(dobra.inicio.x + dobra.puxao.x, dobra.inicio.y + dobra.puxao.y,
          9, "#ffd166");
}

// ---------- ⏰ Relógio do corpo: girar a mão avança/volta no tempo ----------
let tempoPos = 0;          // segundos no passado (0 = agora)
let anguloAnterior = null;

function desenharRelogio() {
  if (maos.length) {
    const mao = maos[0];
    // ângulo pulso -> base do dedo médio, nas coordenadas da tela
    const ang = Math.atan2(py(mao[9]) - py(mao[0]), px(mao[9]) - px(mao[0]));
    if (anguloAnterior !== null) {
      let delta = ang - anguloAnterior;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      // horário avança pro presente; anti-horário volta no tempo
      tempoPos = Math.max(0, Math.min(6, tempoPos - delta * 2.2));
    }
    anguloAnterior = ang;
  } else {
    anguloAnterior = null;
    tempoPos = Math.max(0, tempoPos - 0.02); // sem mão, desliza de volta
  }

  const frame = frameAtraso(tempoPos);
  if (frame) ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
  // tinta sépia/vinho conforme o passado aprofunda
  ctx.fillStyle = `rgba(70,25,10,${tempoPos * 0.045})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // mostrador: arco + tempo
  const cx = canvas.width - 130, cy = 130, r = 74;
  ctx.fillStyle = "rgba(10,4,5,.66)";
  ctx.beginPath(); ctx.arc(cx, cy, r + 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,120,110,.3)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  for (let i = 0; i <= 6; i++) { // marcas de segundo
    const a = -Math.PI / 2 + i / 6 * Math.PI * 2;
    linha({ x: cx + Math.cos(a) * (r - 9), y: cy + Math.sin(a) * (r - 9) },
          { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r },
          "rgba(255,200,185,.8)", 2.5);
  }
  const angPonteiro = -Math.PI / 2 + tempoPos / 6 * Math.PI * 2;
  ctx.strokeStyle = "#e0342f"; ctx.lineWidth = 5; ctx.lineCap = "round";
  ctx.shadowColor = "rgba(224,52,47,.9)"; ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(angPonteiro) * (r - 14),
             cy + Math.sin(angPonteiro) * (r - 14));
  ctx.stroke();
  ctx.shadowBlur = 0;
  ponto(cx, cy, 6, "#fff");
  rotulo(tempoPos < 0.05 ? "agora"
        : "-" + tempoPos.toFixed(1).replace(".", ",") + "s", cx, cy + r + 42);
}

// ---------- 🌧 Chuva na mão: só chove dentro do círculo ao redor da mão ----------
const CHUVA_RAIO = 195;
const gotas = Array.from({ length: 450 }, () => ({
  x: Math.random() * canvas.width, y: Math.random() * canvas.height,
  v: 11 + Math.random() * 9, comp: 16 + Math.random() * 22
}));
const respingos = [];

function desenharChuva() {
  const circulos = maos.map(centroMao);
  for (const g of gotas) {
    g.y += g.v; g.x += 1.6; // vento leve
    if (g.y > canvas.height + 30) { g.y = -30; g.x = Math.random() * canvas.width; }
    if (g.x > canvas.width + 30) g.x = -30;
    // respingo ao bater no fundo do círculo da mão
    for (const c of circulos) {
      const dx = g.x - c.x;
      if (Math.abs(dx) < CHUVA_RAIO) {
        const fundo = c.y + Math.sqrt(CHUVA_RAIO ** 2 - dx ** 2);
        if (g.y > fundo - 8 && g.y < fundo + 14) {
          for (let i = 0; i < 3 && respingos.length < 600; i++)
            respingos.push({ x: g.x, y: fundo,
              vx: (Math.random() - 0.5) * 3.4, vy: -1.5 - Math.random() * 2.4,
              vida: 1 });
          g.y = c.y - CHUVA_RAIO - Math.random() * 120;
          g.x = c.x + (Math.random() - 0.5) * CHUVA_RAIO * 1.7;
        }
      }
    }
  }

  if (circulos.length) {
    ctx.save();
    ctx.beginPath();
    for (const c of circulos) ctx.arc(c.x, c.y, CHUVA_RAIO, 0, Math.PI * 2);
    ctx.clip(); // fora do círculo, o mundo tá seco
    ctx.fillStyle = "rgba(30,45,80,.20)"; // ar molhado dentro do círculo
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(170,205,255,.65)";
    ctx.lineWidth = 2; ctx.lineCap = "round";
    ctx.beginPath();
    for (const g of gotas) {
      ctx.moveTo(g.x, g.y);
      ctx.lineTo(g.x - 2.5, g.y - g.comp);
    }
    ctx.stroke();
    // respingos
    ctx.strokeStyle = "rgba(190,220,255,.85)";
    ctx.beginPath();
    for (let i = respingos.length - 1; i >= 0; i--) {
      const r = respingos[i];
      r.x += r.vx; r.y += r.vy; r.vy += 0.35; r.vida -= 0.07;
      if (r.vida <= 0) { respingos.splice(i, 1); continue; }
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - r.vx * 1.6, r.y - r.vy * 1.6);
    }
    ctx.stroke();
    ctx.restore();

    for (const c of circulos) {
      ctx.strokeStyle = "rgba(140,180,255,.4)"; ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(120,170,255,.7)"; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.arc(c.x, c.y, CHUVA_RAIO, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }
}

const DICAS = {
  estruturas: "coloca as duas mãos na tela — as pontas se ligam e formam a estrutura",
  desenho: "junta polegar e indicador (pinça) pra desenhar · abre pra soltar",
  medir: "aponta os dois indicadores — a distância aparece entre eles",
  objeto: "duas mãos afastando = cresce · uma mão arrasta e gira · ✊ troca a forma · 🖐 reseta",
  portal: "coloca as duas mãos na tela — o portal abre entre elas, afasta pra crescer",
  gravidade: "tua mão é um planeta e as partículas orbitam · ✊ punho vira buraco negro",
  espelho: "cada fatia é um passado diferente · toca numa fatia pra trazer ela pro agora",
  teclado: "encosta o indicador numa tecla e segura pra digitar · ✊ apaga a palavra",
  sombra: "mexe o corpo — tua sombra de 1 segundo atrás tenta te imitar",
  dobra: "faz pinça pra pegar a tela e arrasta — ela entorta como papel",
  relogio: "gira a mão: anti-horário volta no tempo · horário avança · parada congela",
  chuva: "só chove dentro do círculo da tua mão — move a mão e leva a chuva junto"
};

function loop() {
  if (video.readyState >= 2) {
    const agora = performance.now();
    capturarFrame(agora);

    // Espelho, Relógio e Dobrar desenham a própria base (sem o vídeo puro)
    const dobraAtiva = modo === "dobra" && atualizarDobra();
    if (modo !== "espelho" && modo !== "relogio" && !dobraAtiva) {
      ctx.save(); ctx.translate(canvas.width, 0); ctx.scale(-1, 1);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    desenharTracos();
    if (modo === "estruturas") desenharEstruturas();
    else if (modo === "medir") desenharMedida();
    else if (modo === "desenho") atualizarDesenho();
    else if (modo === "objeto") atualizarObjeto();
    else if (modo === "portal") desenharPortal(agora);
    else if (modo === "gravidade") desenharGravidade(agora);
    else if (modo === "espelho") desenharEspelho(agora);
    else if (modo === "teclado") desenharTeclado(agora);
    else if (modo === "sombra") desenharSombra();
    else if (modo === "dobra" && dobraAtiva) desenharDobra(agora);
    else if (modo === "relogio") desenharRelogio();
    else if (modo === "chuva") desenharChuva();
    desenharMaos();

    dica.textContent = maos.length ? DICAS[modo]
      : "levanta a mão na frente da câmera";
  }
  requestAnimationFrame(loop);
}
loop();

// ---------- botões ----------
document.querySelectorAll("#barra button[data-modo]").forEach(b => b.onclick = () => {
  modo = b.dataset.modo;
  document.querySelectorAll("#barra button[data-modo]").forEach(x =>
    x.classList.toggle("ativo", x === b));
  renderer.domElement.style.display = modo === "objeto" ? "block" : "none";
});
renderer.domElement.style.display = "none";
document.getElementById("btnLimpar").onclick = () => {
  tracos = []; tracoAtual = null; palavra = "";
};
