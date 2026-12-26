"use strict";
/* ============================================================
   🎙 Mundo que nasce da tua voz
   Cenário 3D procedural gerado a partir de uma descrição
   (texto ou voz). Three.js via CDN, sem build.
   ============================================================ */

const $ = (id) => document.getElementById(id);
const canvas = $("cena"), fadeEl = $("fade"), input = $("descricao");
const tagsEl = $("etiquetas"), nomeEl = $("nome-mundo"), avisoEl = $("aviso");
const btnVoo = $("voo"), btnMic = $("mic");

/* ---------------- renderer / cena / câmera ---------------- */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 7, 0);

const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x2c2118, 0.9);
scene.add(hemi);
const sol = new THREE.DirectionalLight(0xffffff, 1.1);
scene.add(sol); scene.add(sol.target);

/* ---------------- utilidades ---------------- */
const R = (a, b) => a + Math.random() * (b - a);
const RI = (a, b) => Math.floor(R(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c;
}
function texturaCanvas(w, h, desenhar) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  desenhar(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/* ---------------- céu, sol/lua, estrelas ---------------- */
const ceuMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    topo: { value: new THREE.Color(0x050914) },
    base: { value: new THREE.Color(0x14213d) },
    brilho: { value: new THREE.Color(0x000000) },
    dirSol: { value: new THREE.Vector3(0, 0.3, -1) }
  },
  vertexShader: `
    varying vec3 vDir;
    void main(){
      vDir = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 topo; uniform vec3 base; uniform vec3 brilho; uniform vec3 dirSol;
    varying vec3 vDir;
    void main(){
      float h = clamp(vDir.y * 1.6 + 0.22, 0.0, 1.0);
      vec3 cor = mix(base, topo, pow(h, 0.75));
      float s = max(dot(normalize(vDir), normalize(dirSol)), 0.0);
      cor += brilho * (pow(s, 18.0) * 0.85 + pow(s, 3.0) * 0.28);
      gl_FragColor = vec4(cor, 1.0);
    }`
});
const ceu = new THREE.Mesh(new THREE.SphereGeometry(430, 24, 16), ceuMat);
scene.add(ceu);

const texGlow = texturaCanvas(128, 128, (g) => {
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,.45)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
});
function fazerAstro(corDisco, corGlow, escala) {
  const grupo = new THREE.Group();
  const disco = new THREE.Mesh(
    new THREE.CircleGeometry(14, 32),
    new THREE.MeshBasicMaterial({ color: corDisco, fog: false })
  );
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texGlow, color: corGlow, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  }));
  glow.scale.setScalar(escala);
  grupo.add(disco, glow);
  scene.add(grupo);
  return grupo;
}
const astroSol = fazerAstro(0xfff3c4, 0xffb84d, 190);
const astroLua = fazerAstro(0xf2f4ff, 0x8fa8ff, 105);

const N_ESTRELAS = 900;
const posEstrelas = new Float32Array(N_ESTRELAS * 3);
for (let i = 0; i < N_ESTRELAS; i++) {
  const a = R(0, Math.PI * 2), e = Math.asin(R(0.04, 1)), r = 400;
  posEstrelas[i * 3] = Math.cos(a) * Math.cos(e) * r;
  posEstrelas[i * 3 + 1] = Math.sin(e) * r;
  posEstrelas[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
}
const geoEstrelas = new THREE.BufferGeometry();
geoEstrelas.setAttribute("position", new THREE.BufferAttribute(posEstrelas, 3));
const matEstrelas = new THREE.PointsMaterial({
  color: 0xdfe8ff, size: 1.7, sizeAttenuation: false, transparent: true,
  opacity: 0, fog: false, depthWrite: false
});
const estrelas = new THREE.Points(geoEstrelas, matEstrelas);
scene.add(estrelas);

/* ---------------- partículas de clima + vaga-lumes ---------------- */
function fazerParticulas(n, tamanho, cor, opacidade, mapa) {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = R(-48, 48); pos[i * 3 + 1] = R(0, 36); pos[i * 3 + 2] = R(-70, 14);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: cor, size: tamanho, transparent: true, opacity: opacidade,
    depthWrite: false, map: mapa || null,
    blending: mapa ? THREE.AdditiveBlending : THREE.NormalBlending
  });
  const pontos = new THREE.Points(geo, mat);
  pontos.visible = false;
  scene.add(pontos);
  return pontos;
}
const chuva = fazerParticulas(1300, 0.16, 0xa9ccff, 0.65);
const neveCaindo = fazerParticulas(900, 0.34, 0xffffff, 0.9);
const vagalumes = fazerParticulas(150, 0.55, 0xd8ff7a, 0.9, texGlow);
vagalumes.geometry.attributes.position.array.forEach((v, i, arr) => {
  if (i % 3 === 1) arr[i] = R(0.4, 4.2);          // altura baixa
  if (i % 3 === 2) arr[i] = R(-150, 10);          // espalhados à frente
});

/* ============================================================
   INTERPRETAÇÃO DA DESCRIÇÃO (palavras-chave)
   ============================================================ */
function normalizar(s) {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}
function interpretar(fraseOriginal) {
  const f = " " + normalizar(fraseOriginal) + " ";
  const tem = (...palavras) => palavras.some((p) => f.includes(p));

  // --- bioma ---
  let bioma = null;
  if (tem("cidade", "neon", "urbano", "metropole", "predio", "rua", "avenida")) bioma = "cidade";
  else if (tem("praia", "oceano", "ilha", "mar ", "litoral", "palmeira")) bioma = "praia";
  else if (tem("deserto", "duna", "cacto", "oasis", "sahara")) bioma = "deserto";
  else if (tem("montanha", "neve", "gelo", "alpes", "pico", "inverno")) bioma = "neve";
  else if (tem("floresta", "mata", "selva", "bosque", "arvore", "rio", "lago", "campo")) bioma = "floresta";
  if (!bioma) bioma = "floresta";

  // --- hora do dia ---
  let hora = null;
  if (tem("por do sol", "por-do-sol", "entardecer", "crepusculo", "fim de tarde")) hora = "por-do-sol";
  else if (tem("madrugada")) hora = "madrugada";
  else if (tem("manha", "amanhecer", "nascer do sol", "cedo")) hora = "manha";
  else if (tem("noite", "noturno", "escuro", "meia-noite")) hora = "noite";
  else if (tem("dia", "meio-dia", "sol forte", "ensolarado")) hora = "dia";
  if (!hora) {
    if (tem("neon", "vaga-lume", "vagalume", "lua", "estrela")) hora = "noite";
    else hora = { floresta: "dia", deserto: "por-do-sol", cidade: "noite", neve: "manha", praia: "por-do-sol" }[bioma];
  }

  // --- clima ---
  let clima = "limpo";
  if (tem("chuva", "chovendo", "temporal", "tempestade", "garoa")) clima = "chuva";
  else if (tem("nevoa", "neblina", "cerracao", "nublado")) clima = "nevoa";
  else if (bioma === "neve" && tem("nevando", "neve caindo", "com neve", "flocos")) clima = "neve";

  // --- extras ---
  const extras = {
    rio: tem("rio", "lago", "cachoeira", "riacho"),
    lua: tem("lua"),
    estrelas: tem("estrela"),
    vagalumes: tem("vaga-lume", "vagalume") || (bioma === "floresta" && hora === "noite"),
    neon: tem("neon") || (bioma === "cidade" && (hora === "noite" || hora === "madrugada"))
  };

  const rotulos = {
    bioma: { floresta: "🌲 floresta", deserto: "🏜 deserto", cidade: "🌆 cidade", neve: "🏔 montanha nevada", praia: "🏖 praia" },
    hora: { dia: "☀ dia", manha: "🌅 manhã", "por-do-sol": "🌇 pôr do sol", noite: "🌙 noite", madrugada: "🌌 madrugada" },
    clima: { chuva: "🌧 chuva", neve: "❄ neve caindo", nevoa: "🌫 névoa" }
  };
  const tags = [rotulos.bioma[bioma], rotulos.hora[hora]];
  if (clima !== "limpo") tags.push(rotulos.clima[clima]);
  if (extras.rio) tags.push("💧 rio");
  if (extras.lua) tags.push("🌕 lua");
  if (extras.estrelas) tags.push("✨ estrelas");
  if (extras.vagalumes) tags.push("🪲 vaga-lumes");
  if (extras.neon) tags.push("💜 neon");

  return { bioma, hora, clima, extras, tags };
}

/* ============================================================
   PALETAS POR HORA DO DIA
   ============================================================ */
const PALETAS = {
  "dia":        { topo: 0x2e6fc2, base: 0xcfe9f7, fog: 0xbcd9ea, brilho: 0xffe9a8,
                  hemiCeu: 0xcfe6ff, hemiChao: 0x5a6b4a, hemiInt: 1.05,
                  solCor: 0xfff2d8, solInt: 1.5, elev: 0.85, escuro: 1.0, estrelas: 0 },
  "manha":      { topo: 0x5b8fc4, base: 0xf7dcba, fog: 0xe8d3b4, brilho: 0xffcf8a,
                  hemiCeu: 0xd8e8ff, hemiChao: 0x6b5a44, hemiInt: 0.95,
                  solCor: 0xffe3b0, solInt: 1.35, elev: 0.32, escuro: 0.92, estrelas: 0 },
  "por-do-sol": { topo: 0x2b1b4d, base: 0xff7b3f, fog: 0xc96a4a, brilho: 0xff8c3a,
                  hemiCeu: 0x8a6bb8, hemiChao: 0x4a2c22, hemiInt: 0.75,
                  solCor: 0xff9a4d, solInt: 1.25, elev: 0.10, escuro: 0.78, estrelas: 0.25 },
  "noite":      { topo: 0x04060f, base: 0x14213d, fog: 0x0a1120, brilho: 0x2a3d66,
                  hemiCeu: 0x33456e, hemiChao: 0x0e1410, hemiInt: 0.55,
                  solCor: 0x9db8ff, solInt: 0.45, elev: 0.55, escuro: 0.42, estrelas: 1 },
  "madrugada":  { topo: 0x0a1030, base: 0x3d4478, fog: 0x232a4a, brilho: 0x5a6bb0,
                  hemiCeu: 0x46548a, hemiChao: 0x141820, hemiInt: 0.62,
                  solCor: 0xaFC2ff, solInt: 0.5, elev: 0.38, escuro: 0.52, estrelas: 0.7 }
};

/* ============================================================
   CONSTRUÇÃO DO MUNDO
   ============================================================ */
let mundo = null;          // grupo do mundo atual
let reciclaveis = [];      // objetos que voltam pra frente (voo infinito)
let seguidores = [];       // planos que acompanham a câmera (chão, rio, rua, mar)
let texturasMundo = [];    // pra descartar ao trocar de mundo
let aguasAnimadas = [];    // texturas de água pra animar o offset
let espuma = null;
let alturaVoo = 7;
const ALCANCE = 430;       // comprimento do corredor de cenário

function registrar(obj) { reciclaveis.push(obj); mundo.add(obj); return obj; }
function zAleatorio() { return R(12, 12 - ALCANCE); }
function xLateral(min, max) { return (Math.random() < 0.5 ? -1 : 1) * R(min, max); }

function texturaChao(corBase, manchas) {
  const t = texturaCanvas(256, 256, (g) => {
    g.fillStyle = corBase; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = pick(manchas);
      g.globalAlpha = R(0.08, 0.35);
      const s = R(2, 9);
      g.fillRect(R(0, 256), R(0, 256), s, s * R(0.4, 1));
    }
    g.globalAlpha = 1;
  });
  texturasMundo.push(t);
  return t;
}
function fazerChao(corBase, manchas, escuro) {
  const tex = texturaChao(corBase, manchas);
  tex.repeat.set(30, 46);
  const mat = new THREE.MeshLambertMaterial({ map: tex, color: shade(0xffffff, escuro) });
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(360, 540), mat);
  chao.rotation.x = -Math.PI / 2;
  mundo.add(chao);
  seguidores.push({ obj: chao, passo: 540 / 46, recuo: 190 });
  return chao;
}
function fazerAgua(x, largura, cor, opacidade) {
  const tex = texturaCanvas(128, 256, (g) => {
    g.fillStyle = cor; g.fillRect(0, 0, 128, 256);
    for (let i = 0; i < 130; i++) {
      g.strokeStyle = "rgba(255,255,255," + R(0.12, 0.5).toFixed(2) + ")";
      g.lineWidth = R(1, 2.6);
      const y = R(0, 256), x0 = R(0, 110);
      g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + R(10, 34), y + R(-2, 2)); g.stroke();
    }
  });
  tex.repeat.set(1, 26);
  texturasMundo.push(tex); aguasAnimadas.push(tex);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, opacity: opacidade == null ? 0.92 : opacidade
  });
  const agua = new THREE.Mesh(new THREE.PlaneGeometry(largura, 540), mat);
  agua.rotation.x = -Math.PI / 2;
  agua.position.set(x, 0.06, 0);
  mundo.add(agua);
  seguidores.push({ obj: agua, passo: 540 / 26, recuo: 190, xFixo: x });
  return agua;
}

/* ---------- peças reutilizáveis ---------- */
const geoTronco = new THREE.CylinderGeometry(0.16, 0.3, 2.4, 6);
const geoCopa = new THREE.IcosahedronGeometry(1.6, 0);
const geoCone = new THREE.ConeGeometry(1.5, 3.4, 7);
const geoPedra = new THREE.DodecahedronGeometry(0.8, 0);
const matTronco = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
const matPedra = new THREE.MeshLambertMaterial({ color: 0x6d7278, flatShading: true });

function arvore(coresCopa, escuro) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(geoTronco, matTronco);
  tronco.position.y = 1.2;
  g.add(tronco);
  const mat = new THREE.MeshLambertMaterial({ color: shade(pick(coresCopa), escuro), flatShading: true });
  const n = RI(2, 3);
  for (let i = 0; i < n; i++) {
    const copa = new THREE.Mesh(geoCopa, mat);
    copa.position.set(R(-0.7, 0.7), 2.9 + i * 1.05, R(-0.7, 0.7));
    copa.scale.setScalar(R(0.85, 1.35) - i * 0.16);
    copa.rotation.set(R(0, 3), R(0, 3), R(0, 3));
    g.add(copa);
  }
  g.scale.setScalar(R(0.9, 1.9));
  g.rotation.y = R(0, Math.PI * 2);
  return g;
}
function pinheiro(corFolha, escuro, nevado) {
  const g = new THREE.Group();
  const tronco = new THREE.Mesh(geoTronco, matTronco);
  tronco.position.y = 1.0; tronco.scale.y = 0.8;
  g.add(tronco);
  const mat = new THREE.MeshLambertMaterial({ color: shade(corFolha, escuro), flatShading: true });
  for (let i = 0; i < 3; i++) {
    const cone = new THREE.Mesh(geoCone, mat);
    cone.position.y = 2.4 + i * 1.55;
    cone.scale.set(1.15 - i * 0.28, 1, 1.15 - i * 0.28);
    g.add(cone);
  }
  if (nevado) {
    const topo = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 7),
      new THREE.MeshLambertMaterial({ color: shade(0xffffff, Math.max(escuro, 0.75)), flatShading: true }));
    topo.position.y = 6.6;
    g.add(topo);
  }
  g.scale.setScalar(R(0.9, 1.8));
  g.rotation.y = R(0, Math.PI * 2);
  return g;
}
function pedra(escuro, escalaMax) {
  const p = new THREE.Mesh(geoPedra,
    new THREE.MeshLambertMaterial({ color: shade(pick([0x6d7278, 0x7d8288, 0x5d646c]), escuro), flatShading: true }));
  p.scale.set(R(0.5, escalaMax || 1.6), R(0.4, 1.1), R(0.5, escalaMax || 1.6));
  p.position.y = 0.25;
  p.rotation.set(R(0, 3), R(0, 3), R(0, 3));
  return p;
}

/* ---------- biomas ---------- */
function construirFloresta(spec, pal) {
  fazerChao("#1d3a1e", ["#2c5527", "#142b15", "#3a6b31", "#0f2412"], pal.escuro);
  if (spec.extras.rio) fazerAgua(15, 10, "#1b4d6e");
  const cores = [0x2e6b2a, 0x3a7d33, 0x24551f, 0x478c3a, 0x1e4a24];
  for (let i = 0; i < 150; i++) {
    let x = xLateral(7, 85);
    if (spec.extras.rio && x > 7 && x < 23) x = 24 + R(0, 40);
    const t = Math.random() < 0.3 ? pinheiro(0x1e4a2e, pal.escuro, false) : arvore(cores, pal.escuro);
    t.position.set(x, 0, zAleatorio());
    registrar(t);
  }
  for (let i = 0; i < 42; i++) {
    const p = pedra(pal.escuro);
    p.position.x = xLateral(5, 60); p.position.z = zAleatorio();
    registrar(p);
  }
  // arbustos baixos perto do corredor
  const matArbusto = new THREE.MeshLambertMaterial({ color: shade(0x2c5c28, pal.escuro), flatShading: true });
  for (let i = 0; i < 50; i++) {
    const a = new THREE.Mesh(geoCopa, matArbusto);
    a.scale.set(R(0.4, 0.9), R(0.3, 0.55), R(0.4, 0.9));
    a.position.set(xLateral(4.5, 30), 0.35, zAleatorio());
    registrar(a);
  }
  alturaVoo = 7;
}

function construirDeserto(spec, pal) {
  fazerChao("#d9a45c", ["#c98f45", "#eac07c", "#b97f38", "#f2d29a"], pal.escuro);
  if (spec.extras.rio) fazerAgua(16, 9, "#2a7d9e"); // oásis
  const geoDuna = new THREE.SphereGeometry(1, 18, 10);
  for (let i = 0; i < 30; i++) {
    const mat = new THREE.MeshLambertMaterial({
      color: shade(pick([0xe0aa5e, 0xd29a4c, 0xeab96f]), pal.escuro), flatShading: true
    });
    const d = new THREE.Mesh(geoDuna, mat);
    d.scale.set(R(16, 42), R(2.4, 6), R(9, 20));
    d.position.set(xLateral(26, 110), -0.6, zAleatorio());
    d.rotation.y = R(0, Math.PI);
    registrar(d);
  }
  const matCacto = new THREE.MeshLambertMaterial({ color: shade(0x2e7d46, pal.escuro) });
  const geoCacto = new THREE.CylinderGeometry(0.34, 0.4, 3.2, 8);
  const geoBraco = new THREE.CylinderGeometry(0.2, 0.22, 1.5, 7);
  for (let i = 0; i < 75; i++) {
    const c = new THREE.Group();
    const corpo = new THREE.Mesh(geoCacto, matCacto);
    corpo.position.y = 1.6;
    const topo = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), matCacto);
    topo.position.y = 3.2;
    c.add(corpo, topo);
    const lados = Math.random() < 0.7 ? [-1, 1] : [pick([-1, 1])];
    lados.forEach((lado) => {
      const braco = new THREE.Mesh(geoBraco, matCacto);
      braco.position.set(lado * 0.62, R(1.7, 2.3), 0);
      const cotovelo = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.7, 7), matCacto);
      cotovelo.rotation.z = Math.PI / 2;
      cotovelo.position.set(lado * 0.38, braco.position.y - 0.72, 0);
      c.add(braco, cotovelo);
    });
    c.scale.setScalar(R(0.7, 1.5));
    c.position.set(xLateral(6, 70), 0, zAleatorio());
    c.rotation.y = R(0, Math.PI * 2);
    registrar(c);
  }
  for (let i = 0; i < 36; i++) {
    const p = pedra(pal.escuro, 2.2);
    p.position.x = xLateral(5, 55); p.position.z = zAleatorio();
    registrar(p);
  }
  alturaVoo = 8;
}

function texturaPredio(acesas, neon, escuro) {
  const t = texturaCanvas(128, 256, (g) => {
    const base = Math.floor(38 * Math.max(escuro, 0.35));
    g.fillStyle = "rgb(" + base + "," + Math.floor(base * 0.92) + "," + Math.floor(base * 1.25) + ")";
    g.fillRect(0, 0, 128, 256);
    const coresNeon = ["#ff2e88", "#22d3ee", "#a3e635", "#facc15", "#c084fc", "#fb7185"];
    for (let y = 10; y < 244; y += 17) {
      for (let x = 9; x < 116; x += 16) {
        if (Math.random() < acesas) {
          g.fillStyle = neon && Math.random() < 0.45
            ? pick(coresNeon)
            : pick(["#ffd98a", "#fff3c4", "#bfe3ff", "#ffb86b"]);
          g.globalAlpha = R(0.75, 1);
        } else {
          g.fillStyle = "#10141f";
          g.globalAlpha = 0.9;
        }
        g.fillRect(x, y, 10, 12);
      }
    }
    g.globalAlpha = 1;
  });
  texturasMundo.push(t);
  return t;
}
function construirCidade(spec, pal) {
  fazerChao("#23242c", ["#2c2d36", "#1a1b22", "#33343f"], pal.escuro);
  // rua com faixas
  const texRua = texturaCanvas(256, 256, (g) => {
    g.fillStyle = "#17181f"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#3a3c48"; g.fillRect(0, 0, 26, 256); g.fillRect(230, 0, 26, 256);
    g.fillStyle = "#f5d76e";
    for (let y = 8; y < 256; y += 64) g.fillRect(124, y, 8, 36);
    g.fillStyle = "rgba(255,255,255,.55)";
    g.fillRect(44, 0, 4, 256); g.fillRect(208, 0, 4, 256);
  });
  texRua.repeat.set(1, 30);
  texturasMundo.push(texRua);
  const rua = new THREE.Mesh(new THREE.PlaneGeometry(17, 540),
    new THREE.MeshBasicMaterial({ map: texRua, color: shade(0xffffff, Math.max(pal.escuro, 0.55)) }));
  rua.rotation.x = -Math.PI / 2;
  rua.position.y = 0.04;
  mundo.add(rua);
  seguidores.push({ obj: rua, passo: 540 / 30, recuo: 190, xFixo: 0 });

  const noite = spec.hora === "noite" || spec.hora === "madrugada" || spec.hora === "por-do-sol";
  const variantes = [];
  for (let i = 0; i < 5; i++) {
    variantes.push(new THREE.MeshBasicMaterial({
      map: texturaPredio(noite ? R(0.45, 0.8) : 0.08, spec.extras.neon, pal.escuro)
    }));
  }
  const geoPredio = new THREE.BoxGeometry(1, 1, 1);
  const coresLetreiro = [0xff2e88, 0x22d3ee, 0xa3e635, 0xfacc15, 0xc084fc, 0xe0342f];
  [-1, 1].forEach((lado) => {
    for (let fila = 0; fila < 2; fila++) {
      const xBase = lado * (fila === 0 ? 16.5 : 31);
      const n = fila === 0 ? 34 : 24;
      for (let i = 0; i < n; i++) {
        const alt = fila === 0 ? R(13, 34) : R(24, 52);
        const larg = R(10, 14);
        const predio = new THREE.Mesh(geoPredio, pick(variantes));
        predio.scale.set(larg, alt, R(10, 14));
        predio.position.set(xBase + R(-1.5, 1.5), alt / 2, 10 - (i * ALCANCE) / n + R(-2, 2));
        registrar(predio);
        // letreiro neon vertical virado pra rua
        if (spec.extras.neon && fila === 0 && Math.random() < 0.55) {
          const cor = pick(coresLetreiro);
          const letreiro = new THREE.Mesh(
            new THREE.PlaneGeometry(1.1, R(4, 9)),
            new THREE.MeshBasicMaterial({ color: cor })
          );
          letreiro.position.set(
            predio.position.x - lado * (larg / 2 + 0.12),
            R(6, alt - 3), predio.position.z + R(-3, 3)
          );
          letreiro.rotation.y = lado > 0 ? -Math.PI / 2 : Math.PI / 2;
          const brilho = new THREE.Sprite(new THREE.SpriteMaterial({
            map: texGlow, color: cor, transparent: true, opacity: 0.5,
            blending: THREE.AdditiveBlending, depthWrite: false
          }));
          brilho.scale.set(7, 11, 1);
          brilho.position.copy(letreiro.position);
          const grupo = new THREE.Group();
          grupo.add(letreiro, brilho);
          grupo.position.z = 0;
          // letreiro recicla junto: guarda o z no grupo e zera nos filhos
          const zOriginal = letreiro.position.z;
          letreiro.position.z = 0; brilho.position.z = 0;
          grupo.position.z = zOriginal;
          registrar(grupo);
        }
      }
    }
  });

  // postes de luz
  const geoPoste = new THREE.CylinderGeometry(0.09, 0.12, 5.6, 6);
  const matPoste = new THREE.MeshLambertMaterial({ color: 0x2c2f38 });
  const corLuz = spec.extras.neon ? 0xffd9a0 : 0xffe6b8;
  const matLuz = new THREE.MeshBasicMaterial({ color: corLuz });
  const geoLuz = new THREE.SphereGeometry(0.32, 10, 8);
  for (let i = 0; i < 26; i++) {
    [-1, 1].forEach((lado) => {
      const poste = new THREE.Group();
      const haste = new THREE.Mesh(geoPoste, matPoste);
      haste.position.y = 2.8;
      const lampada = new THREE.Mesh(geoLuz, matLuz);
      lampada.position.set(-lado * 0.7, 5.6, 0);
      const brilho = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texGlow, color: corLuz, transparent: true, opacity: noite ? 0.75 : 0.25,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      brilho.scale.setScalar(4.2);
      brilho.position.copy(lampada.position);
      poste.add(haste, lampada, brilho);
      poste.position.set(lado * 8.6, 0, 8 - (i * ALCANCE) / 26);
      registrar(poste);
    });
  }
  if (spec.extras.rio) fazerAgua(48, 16, "#14425e"); // canal ao fundo
  alturaVoo = 6.5;
}

function construirNeve(spec, pal) {
  fazerChao("#e8eef7", ["#ffffff", "#d4e0f0", "#c2d2e8", "#f4f8ff"], Math.max(pal.escuro, 0.55));
  if (spec.extras.rio) fazerAgua(15, 9, "#3d7ea6");
  const geoMontanha = new THREE.ConeGeometry(1, 1, 7);
  for (let i = 0; i < 26; i++) {
    const alt = R(24, 58), raio = R(20, 44);
    const grupo = new THREE.Group();
    const corpo = new THREE.Mesh(geoMontanha, new THREE.MeshLambertMaterial({
      color: shade(pick([0x8fa3bd, 0x7d92b0, 0x9db1c9]), Math.max(pal.escuro, 0.5)), flatShading: true
    }));
    corpo.scale.set(raio, alt, raio);
    corpo.position.y = alt / 2 - 1;
    const capa = new THREE.Mesh(geoMontanha, new THREE.MeshLambertMaterial({
      color: shade(0xffffff, Math.max(pal.escuro, 0.7)), flatShading: true
    }));
    capa.scale.set(raio * 0.42, alt * 0.42, raio * 0.42);
    capa.position.y = alt - alt * 0.21 - 1;
    grupo.add(corpo, capa);
    grupo.position.set(xLateral(42, 120), 0, zAleatorio());
    grupo.rotation.y = R(0, Math.PI * 2);
    registrar(grupo);
  }
  for (let i = 0; i < 135; i++) {
    let x = xLateral(7, 70);
    if (spec.extras.rio && x > 7 && x < 22) x = 23 + R(0, 30);
    const p = pinheiro(0x1d4630, pal.escuro, true);
    p.position.set(x, 0, zAleatorio());
    registrar(p);
  }
  for (let i = 0; i < 34; i++) {
    const p = pedra(pal.escuro, 2);
    p.position.x = xLateral(5, 50); p.position.z = zAleatorio();
    registrar(p);
  }
  alturaVoo = 10;
}

function palmeira(escuro) {
  const g = new THREE.Group();
  const inclinacao = R(0.12, 0.34) * pick([-1, 1]);
  const tronco = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 5.4, 7),
    new THREE.MeshLambertMaterial({ color: shade(0x8a6a44, escuro) }));
  tronco.position.y = 2.7;
  tronco.rotation.z = inclinacao;
  g.add(tronco);
  const topoX = -Math.sin(inclinacao) * 5.4, topoY = Math.cos(inclinacao) * 5.4;
  const matFolha = new THREE.MeshLambertMaterial({
    color: shade(pick([0x2e8b47, 0x37a355, 0x26703a]), escuro), flatShading: true, side: THREE.DoubleSide
  });
  const geoFolha = new THREE.ConeGeometry(0.55, 3.6, 4);
  for (let i = 0; i < 7; i++) {
    const folha = new THREE.Mesh(geoFolha, matFolha);
    const ang = (i / 7) * Math.PI * 2;
    folha.position.set(topoX + Math.cos(ang) * 1.35, topoY + 0.25, Math.sin(ang) * 1.35);
    folha.rotation.set(Math.sin(ang) * 1.85, 0, -Math.cos(ang) * 1.85);
    folha.scale.set(1, 1, 0.35);
    g.add(folha);
  }
  for (let i = 0; i < 3; i++) {
    const coco = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6),
      new THREE.MeshLambertMaterial({ color: shade(0x6b4a26, escuro) }));
    coco.position.set(topoX + R(-0.35, 0.35), topoY - 0.3, R(-0.35, 0.35));
    g.add(coco);
  }
  g.scale.setScalar(R(0.85, 1.45));
  g.rotation.y = R(0, Math.PI * 2);
  return g;
}
function construirPraia(spec, pal) {
  fazerChao("#ecd9a8", ["#e2c98e", "#f7e8c0", "#d9bc7c", "#fff3d4"], pal.escuro);
  // mar à direita, animado
  const corMar = spec.hora === "noite" || spec.hora === "madrugada" ? "#0d3550" : "#1a7d9e";
  fazerAgua(62, 96, corMar, 0.96);
  // faixa de espuma na beira
  espuma = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 540),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 }));
  espuma.rotation.x = -Math.PI / 2;
  espuma.position.set(14.6, 0.09, 0);
  mundo.add(espuma);
  seguidores.push({ obj: espuma, passo: 60, recuo: 190, xFixo: 14.6, espuma: true });

  for (let i = 0; i < 85; i++) {
    const p = palmeira(pal.escuro);
    const x = Math.random() < 0.78 ? -R(7, 55) : R(8, 12.5);
    p.position.set(x, 0, zAleatorio());
    registrar(p);
  }
  for (let i = 0; i < 22; i++) {
    const p = pedra(pal.escuro, 1.4);
    p.position.x = pick([-R(6, 30), R(9, 13)]); p.position.z = zAleatorio();
    registrar(p);
  }
  // guarda-sóis coloridos
  const coresSol = [0xe0342f, 0xf59e0b, 0x22d3ee, 0xff2e88, 0xa3e635];
  for (let i = 0; i < 16; i++) {
    const grupo = new THREE.Group();
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5),
      new THREE.MeshLambertMaterial({ color: 0xe8e2d4 }));
    haste.position.y = 1.2;
    const copa = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.65, 9),
      new THREE.MeshLambertMaterial({ color: shade(pick(coresSol), pal.escuro), flatShading: true }));
    copa.position.y = 2.45;
    grupo.add(haste, copa);
    grupo.position.set(-R(6, 22), 0, zAleatorio());
    grupo.rotation.z = R(-0.14, 0.14);
    registrar(grupo);
  }
  alturaVoo = 7;
}

/* ---------- montar / trocar o mundo ---------- */
let specAtual = null;
function construirMundo(spec) {
  if (mundo) {
    scene.remove(mundo);
    texturasMundo.forEach((t) => t.dispose());
  }
  mundo = new THREE.Group();
  scene.add(mundo);
  reciclaveis = []; seguidores = []; texturasMundo = []; aguasAnimadas = [];
  espuma = null;
  specAtual = spec;

  const pal = PALETAS[spec.hora];
  const construtores = {
    floresta: construirFloresta, deserto: construirDeserto, cidade: construirCidade,
    neve: construirNeve, praia: construirPraia
  };
  construtores[spec.bioma](spec, pal);

  // céu / fog / luz conforme a hora (+ clima fecha o fog)
  ceuMat.uniforms.topo.value.set(pal.topo);
  ceuMat.uniforms.base.value.set(pal.base);
  ceuMat.uniforms.brilho.value.set(pal.brilho);
  const dirAstro = new THREE.Vector3(0.38, pal.elev, -1).normalize();
  ceuMat.uniforms.dirSol.value.copy(dirAstro);
  astroSol.userData.dir = dirAstro;
  astroLua.userData.dir = new THREE.Vector3(-0.42, Math.max(pal.elev, 0.42), -1).normalize();

  const noite = spec.hora === "noite" || spec.hora === "madrugada";
  astroSol.visible = !noite;
  astroLua.visible = noite || spec.extras.lua;
  matEstrelas.opacity = spec.extras.estrelas ? Math.max(pal.estrelas, 0.85) : pal.estrelas;

  let fogPerto = 55, fogLonge = 340;
  if (spec.clima === "nevoa") { fogPerto = 7; fogLonge = 68; }
  else if (spec.clima === "chuva") { fogPerto = 18; fogLonge = 155; }
  else if (spec.clima === "neve") { fogPerto = 25; fogLonge = 190; }
  scene.fog = new THREE.Fog(pal.fog, fogPerto, fogLonge);
  renderer.setClearColor(pal.fog);

  hemi.color.set(pal.hemiCeu);
  hemi.groundColor.set(pal.hemiChao);
  hemi.intensity = pal.hemiInt;
  sol.color.set(pal.solCor);
  sol.intensity = pal.solInt;
  sol.userData.dir = dirAstro;

  chuva.visible = spec.clima === "chuva";
  neveCaindo.visible = spec.clima === "neve";
  vagalumes.visible = spec.extras.vagalumes;
}

function gerarMundo(frase, comFade) {
  const texto = (frase || "").trim() || "floresta à noite com rio";
  const spec = interpretar(texto);
  const aplicar = () => {
    construirMundo(spec);
    nomeEl.innerHTML = "";
    nomeEl.appendChild(document.createTextNode(texto));
    const sub = document.createElement("small");
    sub.textContent = "o mundo que a tua voz fez — descreve outro pra trocar";
    nomeEl.appendChild(sub);
    tagsEl.innerHTML = "";
    spec.tags.forEach((t) => {
      const el = document.createElement("span");
      el.className = "tag";
      el.textContent = t;
      tagsEl.appendChild(el);
    });
    fadeEl.style.opacity = "0";
  };
  if (comFade) {
    fadeEl.style.opacity = "1";
    setTimeout(aplicar, 420);
  } else {
    aplicar();
  }
}

/* ============================================================
   CÂMERA — voo automático + controle manual
   ============================================================ */
let vooAuto = true;
let tempo = 0, yaw = 0, pitch = -0.04;
const teclas = {};
function setVooAuto(ligado) {
  vooAuto = ligado;
  btnVoo.classList.toggle("ligado", ligado);
  btnVoo.textContent = ligado ? "▶ voo automático" : "⏸ voo automático";
}
btnVoo.addEventListener("click", () => setVooAuto(!vooAuto));

window.addEventListener("keydown", (e) => {
  if (document.activeElement === input) {
    if (e.key === "Enter") gerarMundo(input.value, true);
    return;
  }
  teclas[e.key.toLowerCase()] = true;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(e.key.toLowerCase())) e.preventDefault();
  if ("wasd".includes(e.key.toLowerCase()) || e.key.startsWith("Arrow")) setVooAuto(false);
});
window.addEventListener("keyup", (e) => { teclas[e.key.toLowerCase()] = false; });

let arrastando = false, ultimoX = 0, ultimoY = 0;
canvas.addEventListener("pointerdown", (e) => {
  arrastando = true; ultimoX = e.clientX; ultimoY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!arrastando) return;
  yaw -= (e.clientX - ultimoX) * 0.0034;
  pitch = clamp(pitch - (e.clientY - ultimoY) * 0.0034, -1.15, 1.15);
  ultimoX = e.clientX; ultimoY = e.clientY;
  setVooAuto(false);
});
canvas.addEventListener("pointerup", () => { arrastando = false; });

function atualizarCamera(dt) {
  tempo += dt;
  if (vooAuto) {
    camera.position.z -= 7.6 * dt;
    const alvoX = Math.sin(tempo * 0.13) * 8.5;
    const alvoY = alturaVoo + Math.sin(tempo * 0.34) * 1.15;
    const k = Math.min(1, dt * 0.9);
    camera.position.x += (alvoX - camera.position.x) * k;
    camera.position.y += (alvoY - camera.position.y) * k;
    const frenteX = Math.sin((tempo + 2.4) * 0.13) * 8.5;
    camera.lookAt(frenteX, camera.position.y - 1.1, camera.position.z - 34);
    const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
    yaw = euler.y; pitch = euler.x;
  } else {
    const velocidade = (teclas["shift"] ? 27 : 13) * dt;
    const frente = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const direita = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    if (teclas["w"] || teclas["arrowup"]) camera.position.addScaledVector(frente, velocidade);
    if (teclas["s"] || teclas["arrowdown"]) camera.position.addScaledVector(frente, -velocidade);
    if (teclas["d"] || teclas["arrowright"]) camera.position.addScaledVector(direita, velocidade);
    if (teclas["a"] || teclas["arrowleft"]) camera.position.addScaledVector(direita, -velocidade);
    if (teclas[" "]) camera.position.y += velocidade;
    if (teclas["c"]) camera.position.y -= velocidade;
    camera.position.x = clamp(camera.position.x, -85, 85);
    camera.position.y = clamp(camera.position.y, 1.6, 65);
    camera.rotation.order = "YXZ";
    camera.rotation.set(pitch, yaw, 0);
  }
}

/* ============================================================
   LOOP PRINCIPAL
   ============================================================ */
const relogio = new THREE.Clock();
function animar() {
  requestAnimationFrame(animar);
  const dt = Math.min(relogio.getDelta(), 0.05);
  const t = relogio.elapsedTime;

  atualizarCamera(dt);
  const cam = camera.position;

  // cenário infinito: o que ficou pra trás volta pra frente
  for (const obj of reciclaveis) {
    if (obj.position.z > cam.z + 20) obj.position.z -= ALCANCE;
    else if (obj.position.z < cam.z - ALCANCE - 20) obj.position.z += ALCANCE;
  }
  // planos grandes acompanham a câmera (encaixados na grade da textura)
  for (const s of seguidores) {
    s.obj.position.z = Math.round((cam.z - s.recuo) / s.passo) * s.passo;
    if (s.xFixo != null && !s.espuma) s.obj.position.x = s.xFixo;
  }
  if (espuma) {
    espuma.position.x = 14.6 + Math.sin(t * 0.7) * 1.1;
    espuma.material.opacity = 0.34 + Math.sin(t * 0.7) * 0.18;
  }
  aguasAnimadas.forEach((tex) => { tex.offset.y -= dt * 0.55; });

  // céu, astros, estrelas e luz seguem a câmera
  ceu.position.copy(cam);
  estrelas.position.copy(cam);
  [astroSol, astroLua].forEach((astro) => {
    if (!astro.visible || !astro.userData.dir) return;
    astro.position.copy(cam).addScaledVector(astro.userData.dir, 385);
    astro.lookAt(cam);
  });
  if (sol.userData.dir) {
    sol.position.copy(cam).addScaledVector(sol.userData.dir, 140);
    sol.target.position.copy(cam);
  }

  // clima ao redor da câmera
  if (chuva.visible) {
    chuva.position.set(cam.x, 0, cam.z);
    const pos = chuva.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 34;
      if (y < 0) y = 36;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }
  if (neveCaindo.visible) {
    neveCaindo.position.set(cam.x, 0, cam.z);
    const pos = neveCaindo.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i) - dt * 3.4;
      if (y < 0) y = 36;
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) + Math.sin(t * 1.6 + i) * dt * 0.9);
    }
    pos.needsUpdate = true;
  }
  if (vagalumes.visible) {
    vagalumes.position.set(cam.x, Math.sin(t * 0.9) * 0.35, cam.z);
    vagalumes.material.opacity = 0.55 + Math.sin(t * 2.3) * 0.4;
  }

  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ============================================================
   ENTRADA — texto, exemplos e microfone
   ============================================================ */
$("gerar").addEventListener("click", () => gerarMundo(input.value, true));
document.querySelectorAll(".exemplo").forEach((btn) => {
  btn.addEventListener("click", () => {
    input.value = btn.textContent.trim();
    gerarMundo(input.value, true);
  });
});

function mostrarAviso(texto) {
  avisoEl.textContent = texto;
  avisoEl.style.display = texto ? "block" : "none";
}
const Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
if (!Reconhecimento) {
  btnMic.disabled = true;
  btnMic.title = "Microfone não disponível neste navegador";
  mostrarAviso("🎙 O reconhecimento de voz não está disponível neste navegador — escreve a descrição que funciona igual.");
} else {
  const rec = new Reconhecimento();
  rec.lang = "pt-BR";
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  let ouvindo = false, textoFinal = "";
  btnMic.addEventListener("click", () => {
    if (ouvindo) { rec.stop(); return; }
    textoFinal = "";
    mostrarAviso("");
    try { rec.start(); } catch (e) { /* já estava ouvindo */ }
  });
  rec.onstart = () => {
    ouvindo = true;
    btnMic.classList.add("ouvindo");
    input.placeholder = "Ouvindo… fala o mundo que tu quer";
  };
  rec.onresult = (e) => {
    let parcial = "";
    for (const resultado of e.results) {
      if (resultado.isFinal) textoFinal += resultado[0].transcript;
      else parcial += resultado[0].transcript;
    }
    input.value = (textoFinal + parcial).trim();
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") {
      mostrarAviso("🎙 Microfone bloqueado — libera o acesso na barra de endereço, ou escreve a descrição.");
    } else if (e.error === "network") {
      mostrarAviso("🎙 O reconhecimento de voz falhou aqui (o Brave às vezes bloqueia esse serviço) — escreve a descrição que funciona igual.");
    } else if (e.error !== "aborted" && e.error !== "no-speech") {
      mostrarAviso("🎙 Não consegui ouvir (" + e.error + ") — tenta de novo ou escreve.");
    }
  };
  rec.onend = () => {
    ouvindo = false;
    btnMic.classList.remove("ouvindo");
    input.placeholder = "Ex.: floresta à noite com rio e vaga-lumes…";
    if (textoFinal.trim()) gerarMundo(textoFinal, true);
  };
}

/* ---------------- mundo inicial ---------------- */
gerarMundo(input.value, false);
animar();
