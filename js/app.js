// ===== Câmera & Mão =====
// Detecta a mão com MediaPipe Hands (roda no navegador, grátis)
// e desenha efeitos seguindo os dedos em tempo real.

const video = document.getElementById("video");
const canvas = document.getElementById("cam");
const ctx = canvas.getContext("2d", { willReadFrequently: true });
const dica = document.getElementById("dica");
let efeito = "trilha";
let maos = [];               // última detecção (até 2 mãos, 21 pontos cada)
let particulas = [];         // trilha de luz
const RAMPA = " .:-=+*#%@";

// ligações entre os 21 pontos da mão (ossos)
const OSSOS = [
  [0,1],[1,2],[2,3],[3,4],        // polegar
  [0,5],[5,6],[6,7],[7,8],        // indicador
  [5,9],[9,10],[10,11],[11,12],   // médio
  [9,13],[13,14],[14,15],[15,16], // anelar
  [13,17],[17,18],[18,19],[19,20],// mindinho
  [0,17]
];
const PONTAS = [4, 8, 12, 16, 20];

// ponto da mão -> pixel no canvas (espelhado, efeito selfie)
const px = p => (1 - p.x) * canvas.width;
const py = p => p.y * canvas.height;

// ---------- detecção ----------
const hands = new Hands({
  locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`
});
hands.setOptions({
  maxNumHands: 2,
  modelComplexity: 1,
  minDetectionConfidence: 0.6,
  minTrackingConfidence: 0.6
});
hands.onResults(r => {
  maos = r.multiHandLandmarks || [];
  dica.textContent = maos.length
    ? (maos.length > 1 ? "duas mãos detectadas ✋✋" : "mão detectada ✋")
    : "levanta a mão na frente da câmera";
});

const camera = new Camera(video, {
  onFrame: async () => { await hands.send({ image: video }); },
  width: 1280, height: 720
});
camera.start().catch(() => {
  dica.textContent = "não consegui ligar a câmera — confere a permissão no navegador";
});

// ---------- desenho ----------
function desenharVideo() {
  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function desenharEsqueleto() {
  for (const mao of maos) {
    ctx.strokeStyle = "rgba(224,52,47,.9)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "rgba(224,52,47,.8)";
    ctx.shadowBlur = 12;
    for (const [a, b] of OSSOS) {
      ctx.beginPath();
      ctx.moveTo(px(mao[a]), py(mao[a]));
      ctx.lineTo(px(mao[b]), py(mao[b]));
      ctx.stroke();
    }
    ctx.fillStyle = "#fff";
    for (const p of mao) {
      ctx.beginPath();
      ctx.arc(px(p), py(p), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

function desenharTrilha() {
  // nasce partícula em cada ponta de dedo
  for (const mao of maos) {
    for (const i of PONTAS) {
      particulas.push({
        x: px(mao[i]), y: py(mao[i]),
        vx: (Math.random() - .5) * 1.6,
        vy: (Math.random() - .5) * 1.6 - .6,
        vida: 1, tamanho: 3 + Math.random() * 5
      });
    }
  }
  particulas = particulas.filter(p => p.vida > 0);
  for (const p of particulas) {
    p.x += p.vx; p.y += p.vy; p.vida -= .022;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.tamanho * 3);
    grad.addColorStop(0, `rgba(255,220,200,${p.vida})`);
    grad.addColorStop(.4, `rgba(224,52,47,${p.vida * .8})`);
    grad.addColorStop(1, "rgba(152,20,21,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.tamanho * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  desenharEsqueleto();
}

function desenharLetras(matrix) {
  const cw = 12, ch = 16;
  const cols = Math.floor(canvas.width / cw), rows = Math.floor(canvas.height / ch);
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `bold ${ch}px ui-monospace, monospace`;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = ((r * ch + 8) * canvas.width + c * cw + 6) * 4;
    const lum = (img[i] * .3 + img[i+1] * .59 + img[i+2] * .11) / 255;
    if (matrix) {
      ctx.fillStyle = `rgba(0,255,70,${lum})`;
      ctx.fillText("ﾊﾐﾋｰｳｼﾅﾓﾆｻﾜﾂｵﾘｱﾎﾃﾏｹﾒｴｶｷﾑﾕﾗｾﾈｽﾀﾇﾍ"[Math.floor(Math.random() * 30)], c * cw, r * ch + ch);
    } else {
      ctx.fillStyle = `rgb(${img[i]},${img[i+1]},${img[i+2]})`;
      ctx.fillText(RAMPA[Math.floor(lum * (RAMPA.length - 1))], c * cw, r * ch + ch);
    }
  }
  desenharEsqueleto();
}

function desenharGlitch() {
  for (let k = 0; k < 14; k++) {
    const y = Math.random() * canvas.height, h = 4 + Math.random() * 26;
    ctx.drawImage(canvas, 0, y, canvas.width, h, (Math.random() - .5) * 70, y, canvas.width, h);
  }
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = .35;
  ctx.drawImage(canvas, 6, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  desenharEsqueleto();
}

function loop() {
  if (video.readyState >= 2) {
    desenharVideo();
    if (efeito === "trilha") desenharTrilha();
    else if (efeito === "esqueleto") desenharEsqueleto();
    else if (efeito === "ascii") desenharLetras(false);
    else if (efeito === "matrix") desenharLetras(true);
    else if (efeito === "glitch") desenharGlitch();
  }
  requestAnimationFrame(loop);
}
loop();

// ---------- botões ----------
document.querySelectorAll("#barra button").forEach(b => b.onclick = () => {
  efeito = b.dataset.efeito;
  document.querySelectorAll("#barra button").forEach(x =>
    x.classList.toggle("ativo", x === b));
});
