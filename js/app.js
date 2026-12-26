// ===== Câmera & Mão =====
// Modos: Estruturas (liga as pontas das duas mãos), Desenhar (pinça),
// Medir (distância) e Objeto 3D (escala/gira com as mãos, gestos controlam).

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

const DICAS = {
  estruturas: "coloca as duas mãos na tela — as pontas se ligam e formam a estrutura",
  desenho: "junta polegar e indicador (pinça) pra desenhar · abre pra soltar",
  medir: "aponta os dois indicadores — a distância aparece entre eles",
  objeto: "duas mãos afastando = cresce · uma mão arrasta e gira · ✊ troca a forma · 🖐 reseta"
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
    else if (modo === "objeto") atualizarObjeto();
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
document.getElementById("btnLimpar").onclick = () => { tracos = []; tracoAtual = null; };
