// ===== Câmera & Mão — estruturas =====
// Detecta as duas mãos (MediaPipe Hands) e deixa criar estruturas
// com os dedos: ligando pontas das duas mãos, ou desenhando no ar
// com a pinça (polegar + indicador). Mede distâncias em tempo real.

const video = document.getElementById("video");
const canvas = document.getElementById("cam");
const ctx = canvas.getContext("2d");
const dica = document.getElementById("dica");

let modo = "estruturas";   // estruturas | desenho | medir
let maos = [];             // até 2 mãos, 21 pontos cada
let tracos = [];           // desenhos salvos (listas de pontos)
let tracoAtual = null;     // traço sendo desenhado agora

const OSSOS = [
  [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
  [5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],
  [13,17],[17,18],[18,19],[19,20],[0,17]
];
const PONTAS = [4, 8, 12, 16, 20];

const px = p => (1 - p.x) * canvas.width;
const py = p => p.y * canvas.height;
const dist = (a, b) => Math.hypot(px(a) - px(b), py(a) - py(b));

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

// ---------- desenho ----------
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

// estruturas: liga cada ponta de uma mão com a mesma ponta da outra
function desenharEstruturas() {
  if (maos.length < 2) return;
  const [a, b] = maos;
  const ligacoes = PONTAS.map(i => ({ x1: px(a[i]), y1: py(a[i]), x2: px(b[i]), y2: py(b[i]) }));
  // forma preenchida ligando as pontas em ordem
  ctx.beginPath();
  ligacoes.forEach((l, i) => i ? ctx.lineTo(l.x1, l.y1) : ctx.moveTo(l.x1, l.y1));
  [...ligacoes].reverse().forEach(l => ctx.lineTo(l.x2, l.y2));
  ctx.closePath();
  ctx.fillStyle = "rgba(224,52,47,.14)"; ctx.fill();
  for (const l of ligacoes)
    linha({x: l.x1, y: l.y1}, {x: l.x2, y: l.y2}, "rgba(224,52,47,.95)", 3);
  // distância entre os indicadores, no meio da ligação
  const meio = { x: (ligacoes[1].x1 + ligacoes[1].x2) / 2,
                 y: (ligacoes[1].y1 + ligacoes[1].y2) / 2 };
  rotulo(Math.round(dist(a[8], b[8])) + " px", meio.x, meio.y - 26);
}

// medir: distância entre os dois indicadores (ou pinça de uma mão só)
function desenharMedida() {
  if (maos.length >= 2) {
    const a = maos[0][8], b = maos[1][8];
    linha({x: px(a), y: py(a)}, {x: px(b), y: py(b)}, "#ffd166", 3);
    rotulo(Math.round(dist(a, b)) + " px", (px(a) + px(b)) / 2, (py(a) + py(b)) / 2 - 28);
  } else if (maos.length === 1) {
    const a = maos[0][4], b = maos[0][8];
    linha({x: px(a), y: py(a)}, {x: px(b), y: py(b)}, "#ffd166", 3);
    rotulo(Math.round(dist(a, b)) + " px", (px(a) + px(b)) / 2, (py(a) + py(b)) / 2 - 28);
  }
}

// desenho: pinça (polegar+indicador juntos) desenha; abrir solta
function atualizarDesenho() {
  if (!maos.length) { tracoAtual = null; return; }
  const mao = maos[0];
  const pinca = dist(mao[4], mao[8]);
  const meio = { x: (px(mao[4]) + px(mao[8])) / 2, y: (py(mao[4]) + py(mao[8])) / 2 };
  if (pinca < 55) {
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

const DICAS = {
  estruturas: "coloca as duas mãos na tela — as pontas se ligam e formam a estrutura",
  desenho: "junta polegar e indicador (pinça) pra desenhar · abre pra soltar",
  medir: "aponta os dois indicadores — a distância aparece entre eles"
};

function loop() {
  if (video.readyState >= 2) {
    ctx.save(); ctx.translate(canvas.width, 0); ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    desenharTracos();
    if (modo === "estruturas") desenharEstruturas();
    else if (modo === "medir") desenharMedida();
    else if (modo === "desenho") atualizarDesenho();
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
});
document.getElementById("btnLimpar").onclick = () => { tracos = []; tracoAtual = null; };
