'use strict';
/* Personagem na mesa (AR fake bonito): câmera fullscreen + Three.js transparente.
   Sem WebXR de propósito: funciona em qualquer celular com getUserMedia. */

const $ = (s) => document.querySelector(s);
const statusEl = $('#status'), noticeEl = $('#notice'), video = $('#cam');

/* ---------------- câmera ---------------- */
let facing = 'environment', stream = null, camOn = false;

async function startCamera() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return cameraFail('Este navegador não expõe câmera aqui (precisa de HTTPS ou localhost).');
  }
  stopStream();
  const tries = [
    { video: { facingMode: { exact: facing }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    { video: { facingMode: facing }, audio: false },
    { video: true, audio: false },
  ];
  for (const constraints of tries) {
    try {
      stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = stream;
      await video.play().catch(() => {});
      camOn = true;
      video.classList.toggle('mirror', facing === 'user');
      noticeEl.style.display = 'none';
      setStatus(facing === 'environment' ? '📷 Câmera traseira · ele tá na sua mesa!' : '🤳 Câmera frontal · oi, você!');
      return;
    } catch (e) { /* tenta o próximo fallback */ }
  }
  cameraFail();
}
function stopStream() {
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null;
}
function cameraFail(msg) {
  camOn = false;
  noticeEl.style.display = 'block';
  if (msg) noticeEl.innerHTML = '<b>Sem câmera por aqui.</b> ' + msg + ' O bichinho continua no cenário vinho. 🐾';
  setStatus('🎨 Modo cenário · toca nele!');
}
function setStatus(t) { statusEl.textContent = t; }

$('#flip').addEventListener('click', (e) => {
  e.stopPropagation();
  facing = facing === 'environment' ? 'user' : 'environment';
  setStatus('Trocando de câmera…');
  startCamera();
});

/* ---------------- cena ---------------- */
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x000000, 0);
$('#scene').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 60);
const camBase = new THREE.Vector3(0, 2.35, 6.4);
camera.position.copy(camBase);

scene.add(new THREE.HemisphereLight(0xfff2e6, 0x3a0d12, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(3, 6, 5); scene.add(sun);
const rim = new THREE.PointLight(0xe0342f, 14, 20);
rim.position.set(-4, 3, -2); scene.add(rim);
const fill = new THREE.PointLight(0xffd9c4, 7, 16);
fill.position.set(0, 2, 5); scene.add(fill);

const M = {
  wine:  new THREE.MeshStandardMaterial({ color: 0x981415, roughness: 0.55 }),
  red:   new THREE.MeshStandardMaterial({ color: 0xe0342f, roughness: 0.5 }),
  cream: new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: 0.7 }),
  pink:  new THREE.MeshStandardMaterial({ color: 0xff9d9d, roughness: 0.8 }),
  dark:  new THREE.MeshStandardMaterial({ color: 0x241014, roughness: 0.35 }),
  white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
};
function ball(mat, sx, sy, sz, x, y, z) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 36, 28), mat);
  m.scale.set(sx, sy, sz); m.position.set(x, y, z); return m;
}
function capsule(mat, r, len, x, y, z) {
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 18), mat);
  m.position.set(x, y, z); return m;
}

/* ---------------- personagem ----------------
   root (anda/pula) > tilt (dorme/balança) > peças. Pivôs nos ombros/quadril. */
const root = new THREE.Group(); scene.add(root);
const tilt = new THREE.Group(); root.add(tilt);

// corpo redondinho + barriga clara
const body = ball(M.wine, 1.5, 1.55, 1.32, 0, 0.95, 0); tilt.add(body);
tilt.add(ball(M.cream, 1.02, 1.12, 0.62, 0, 0.82, 0.48));
// rabinho com coraçãozinho (esfera achatada)
tilt.add(ball(M.red, 0.42, 0.42, 0.42, 0, 0.72, -0.68));

// cabeça grande
const head = new THREE.Group(); head.position.set(0, 1.98, 0.05); tilt.add(head);
head.add(ball(M.red, 1.62, 1.42, 1.42, 0, 0, 0));
head.add(ball(M.cream, 1.06, 0.82, 0.7, 0, -0.28, 0.5));           // focinho/face clara
// chifrinhos creme + orelhinhas
[-1, 1].forEach((s) => {
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.52, 20), M.cream);
  horn.position.set(0.52 * s, 0.72, 0); horn.rotation.z = -0.5 * s; head.add(horn);
  const ear = ball(M.wine, 0.34, 0.46, 0.18, 0.8 * s, 0.28, -0.05);
  ear.rotation.z = 0.5 * s; head.add(ear);
  head.add(ball(M.pink, 0.18, 0.28, 0.08, 0.82 * s, 0.28, 0.08));
});
// olhos brilhantes (grupo p/ piscar) + bochechas + boquinha + dentinho
const eyes = [];
[-1, 1].forEach((s) => {
  const eye = new THREE.Group(); eye.position.set(0.34 * s, 0.12, 0.66);
  eye.add(ball(M.dark, 0.27, 0.36, 0.16, 0, 0, 0));
  eye.add(ball(M.white, 0.1, 0.13, 0.06, 0.05, 0.09, 0.1));
  eye.add(ball(M.white, 0.05, 0.06, 0.04, -0.05, -0.07, 0.1));
  head.add(eye); eyes.push(eye);
  head.add(ball(M.pink, 0.34, 0.2, 0.12, 0.58 * s, -0.22, 0.55));
});
const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 12, 28, Math.PI), M.dark);
mouth.position.set(0, -0.3, 0.84); mouth.rotation.z = Math.PI; head.add(mouth);
const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.13, 12), M.white);
tooth.position.set(0.09, -0.42, 0.84); tooth.rotation.x = Math.PI; head.add(tooth);
head.add(ball(M.pink, 0.14, 0.1, 0.08, 0, -0.14, 0.88));           // narigão fofo

// bracinhos (pivô no ombro) e pezinhos (pivô no quadril)
function limb(side, isArm) {
  const pivot = new THREE.Group();
  if (isArm) {
    pivot.position.set(0.72 * side, 1.28, 0.08);
    const a = capsule(M.red, 0.17, 0.34, 0.14 * side, -0.28, 0);
    a.rotation.z = 0.45 * side; pivot.add(a);
    pivot.add(ball(M.cream, 0.3, 0.3, 0.3, 0.3 * side, -0.52, 0.02));
  } else {
    pivot.position.set(0.36 * side, 0.42, 0.05);
    pivot.add(capsule(M.wine, 0.19, 0.2, 0, -0.18, 0));
    pivot.add(ball(M.dark, 0.42, 0.26, 0.58, 0, -0.36, 0.14));
  }
  tilt.add(pivot); return pivot;
}
const armL = limb(-1, true), armR = limb(1, true);
const legL = limb(-1, false), legR = limb(1, false);

// sombra falsa no “tampo”
const shadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.95, 40),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.38, depthWrite: false })
);
shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; scene.add(shadow);

/* ---------------- partículas de texto (♪ / Zzz / ♥) ---------------- */
function textSprite(txt, color) {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const g = c.getContext('2d');
  g.font = '900 104px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 10;
  g.fillStyle = color; g.fillText(txt, 80, 84);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
  }));
  sp.scale.set(0.62, 0.62, 1); return sp;
}
const particles = [];
function spawn(txt, color, x, y, z) {
  const sp = textSprite(txt, color);
  sp.position.set(x + (Math.random() - 0.5) * 0.7, y, z);
  scene.add(sp);
  particles.push({ sp, life: 0, max: 1.9 + Math.random() * 0.7, sway: Math.random() * 6.28 });
}
function updateParticles(dt, t) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i]; p.life += dt;
    p.sp.position.y += dt * 0.62;
    p.sp.position.x += Math.sin(t * 3 + p.sway) * dt * 0.35;
    const k = p.life / p.max;
    p.sp.material.opacity = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
    const s = 0.5 + k * 0.45; p.sp.scale.set(s, s, 1);
    if (p.life >= p.max) { scene.remove(p.sp); p.sp.material.map.dispose(); p.sp.material.dispose(); particles.splice(i, 1); }
  }
}

/* ---------------- estado / animações ---------------- */
let mode = 'idle';            // idle | walk | dance | sleep | wave
let prevMode = 'idle', waveUntil = 0;
let jumpY = 0, jumpV = 0, spin = 0, spinV = 0;
let targetX = 0, lookAtCamUntil = 0, spawnTimer = 0;
const clock = new THREE.Clock();
let blinkAt = 2, blinkK = 0;

const LABEL = {
  idle: '😌 De boa, só respirando… toca nele!',
  walk: '🚶 Passeando pela mesa…',
  dance: '💃 Dançando! Toca pra ele pular junto',
  sleep: '😴 Shhh… dormindo. Toca pra acordar',
  wave: '👋 Oiii!',
};
function setMode(m) {
  if (m === 'wave') { prevMode = mode === 'wave' ? prevMode : mode; waveUntil = clock.elapsedTime + 2.6; }
  mode = m;
  document.querySelectorAll('nav button').forEach((b) =>
    b.classList.toggle('on', b.dataset.mode === m || (m === 'wave' && b.dataset.mode === 'wave')));
  setStatus(LABEL[m]);
}
document.querySelectorAll('nav button').forEach((b) =>
  b.addEventListener('click', (e) => { e.stopPropagation(); setMode(b.dataset.mode); }));

function doJump(towardX) {
  if (mode === 'sleep') setMode('idle');
  jumpV = Math.max(jumpV, 4.6);
  if (typeof towardX === 'number') targetX = THREE.MathUtils.clamp(towardX, -1.9, 1.9);
  lookAtCamUntil = clock.elapsedTime + 1.4;
  spawn('♥', '#ff8f87', root.position.x, 3.1, root.position.z);
}

/* toque simples = pula na direção · duplo = pirueta */
let lastTap = 0, tapTimer = null;
addEventListener('pointerdown', (e) => {
  if (e.target.closest('nav,header,button,a')) return;
  const now = performance.now();
  const nx = (e.clientX / innerWidth) * 2 - 1;
  if (now - lastTap < 320) {
    clearTimeout(tapTimer); lastTap = 0;
    if (mode === 'sleep') setMode('idle');
    spinV = Math.PI * 2 / 0.75; jumpV = Math.max(jumpV, 5.2);
    setStatus('🌀 Pirueta!');
    spawn('✨', '#ffe9a8', root.position.x, 3.2, root.position.z);
  } else {
    lastTap = now;
    tapTimer = setTimeout(() => doJump(nx * 2.1), 330);
  }
});

/* ---------------- parallax por inclinação ---------------- */
let tiltX = 0, tiltY = 0, parX = 0, parY = 0, baseBeta = null;
function onOrient(e) {
  if (e.gamma == null || e.beta == null) return;
  if (baseBeta === null) baseBeta = e.beta;
  tiltX = THREE.MathUtils.clamp(e.gamma / 38, -1, 1);
  tiltY = THREE.MathUtils.clamp((e.beta - baseBeta) / 38, -1, 1);
}
if (window.DeviceOrientationEvent) {
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    // iOS: só pede depois de um toque (exigência do Safari), sem travar nada.
    addEventListener('pointerdown', function ask() {
      removeEventListener('pointerdown', ask);
      DeviceOrientationEvent.requestPermission()
        .then((r) => { if (r === 'granted') addEventListener('deviceorientation', onOrient); })
        .catch(() => {});
    });
  } else {
    addEventListener('deviceorientation', onOrient);
  }
}
// No PC, o mouse faz o papel da inclinação.
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    tiltX = (e.clientX / innerWidth) * 2 - 1;
    tiltY = (e.clientY / innerHeight) * 2 - 1;
  }
});

/* ---------------- loop ---------------- */
const lerp = THREE.MathUtils.lerp;
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (mode === 'wave' && t > waveUntil) setMode(prevMode === 'wave' ? 'idle' : prevMode);

  // física do pulo + pirueta
  jumpV -= 13.5 * dt; jumpY += jumpV * dt;
  if (jumpY <= 0) { jumpY = 0; jumpV = 0; }
  if (spinV > 0) { spin += spinV * dt; if (spin >= Math.PI * 2) { spin = 0; spinV = 0; } }

  // posição-alvo por modo
  let px = targetX, pz = 0, faceY = 0, bob = 0, squash = 1;
  let armLZ = 0.15, armRZ = -0.15, armLX = 0, armRX = 0, legLX = 0, legRX = 0;
  let tiltZ = 0, tiltXr = 0, headY = Math.sin(t * 0.55) * 0.32, headZ = 0;
  const breathe = Math.sin(t * 2.1) * 0.022;

  if (mode === 'walk') {
    const w = t * 0.62;
    px = Math.sin(w) * 1.65; pz = Math.cos(w * 2) * 0.34 - 0.1;
    faceY = Math.cos(w) >= 0 ? Math.PI / 2.4 : -Math.PI / 2.4;   // vira pro lado que anda
    bob = Math.abs(Math.sin(t * 7.5)) * 0.13;
    tiltZ = Math.sin(t * 7.5) * 0.1;
    legLX = Math.sin(t * 7.5) * 0.75; legRX = -legLX;
    armLX = -legLX * 0.7; armRX = legLX * 0.7;
    headY = 0; headZ = Math.sin(t * 7.5) * 0.06;
  } else if (mode === 'dance') {
    px = Math.sin(t * 1.7) * 0.55; pz = 0;
    bob = Math.abs(Math.sin(t * 6.4)) * 0.34;
    faceY = Math.sin(t * 3.2) * 0.55;
    tiltZ = Math.sin(t * 6.4) * 0.16;
    armLZ = 2.55 + Math.sin(t * 6.4) * 0.45; armRZ = -2.55 - Math.cos(t * 6.4) * 0.45;
    legLX = Math.sin(t * 6.4) * 0.5; legRX = -legLX;
    headZ = Math.sin(t * 3.2) * 0.18; headY = Math.sin(t * 3.2) * 0.3;
    squash = 1 + Math.sin(t * 12.8) * 0.045;
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnTimer = 0.42; spawn(Math.random() < 0.5 ? '♪' : '♫', Math.random() < 0.5 ? '#ffd166' : '#ff8f87', root.position.x, 3.15, 0); }
  } else if (mode === 'sleep') {
    px = targetX * 0.4; pz = 0.1;
    tiltXr = 0.34; tiltZ = 0.14;                                  // senta/deita de ladinho
    bob = -0.34 + Math.sin(t * 1.15) * 0.035;                     // respiração lenta
    headY = 0.15; headZ = 0.22;
    armLZ = 0.5; armRZ = -0.5; legLX = -0.9; legRX = -0.9;
    spawnTimer -= dt;
    if (spawnTimer <= 0) { spawnTimer = 1.15; spawn('Z', '#bcd7ff', root.position.x + 0.55, 2.75, 0); }
  } else if (mode === 'wave') {
    bob = Math.abs(Math.sin(t * 5.2)) * 0.1;
    armRZ = -2.75 + Math.sin(t * 11) * 0.55; armLZ = 0.2;         // acena com o direito
    headZ = Math.sin(t * 5.2) * 0.1; headY = 0;
  } else { // idle
    bob = breathe;
    armLZ = 0.15 + Math.sin(t * 2.1) * 0.07; armRZ = -armLZ;
    headZ = Math.sin(t * 0.8) * 0.05;
  }

  if (t < lookAtCamUntil) { faceY = 0; headY = 0; }

  root.position.x = lerp(root.position.x, px, 1 - Math.pow(0.0018, dt));
  root.position.z = lerp(root.position.z, pz, 1 - Math.pow(0.0018, dt));
  root.position.y = bob + jumpY;
  if (spinV > 0) root.rotation.y += spinV * dt;
  else root.rotation.y = lerp(root.rotation.y, faceY, 1 - Math.pow(0.002, dt));
  tilt.rotation.z = lerp(tilt.rotation.z, tiltZ, 0.18);
  tilt.rotation.x = lerp(tilt.rotation.x, tiltXr, 0.1);
  const sq = squash * (jumpY > 0 ? 1.04 : 1);
  tilt.scale.set(2 - sq > 1.08 ? 1.08 : (1 / Math.sqrt(sq)), sq, 1 / Math.sqrt(sq));
  head.rotation.y = lerp(head.rotation.y, headY, 0.08);
  head.rotation.z = lerp(head.rotation.z, headZ, 0.12);
  armL.rotation.z = lerp(armL.rotation.z, armLZ, 0.22);
  armR.rotation.z = lerp(armR.rotation.z, armRZ, 0.22);
  armL.rotation.x = lerp(armL.rotation.x, armLX, 0.25);
  armR.rotation.x = lerp(armR.rotation.x, armRX, 0.25);
  legL.rotation.x = lerp(legL.rotation.x, legLX, 0.3);
  legR.rotation.x = lerp(legR.rotation.x, legRX, 0.3);

  // piscar (dormindo = olho fechado)
  if (t > blinkAt) { blinkAt = t + 1.6 + Math.random() * 2.6; blinkK = 1; }
  blinkK = Math.max(0, blinkK - dt * 7);
  const eyeY = mode === 'sleep' ? 0.08 : 1 - Math.sin(Math.min(blinkK, 1) * Math.PI) * 0.92;
  eyes.forEach((e) => { e.scale.y = lerp(e.scale.y, eyeY, 0.55); });

  // sombra acompanha e encolhe quando ele pula
  shadow.position.x = root.position.x; shadow.position.z = root.position.z;
  const sh = THREE.MathUtils.clamp(1 - (jumpY + Math.max(bob, 0)) * 0.32, 0.45, 1);
  shadow.scale.set(sh, sh * 0.62, 1);
  shadow.material.opacity = 0.38 * sh;

  // parallax suave da câmera 3D
  parX = lerp(parX, tiltX, 0.045); parY = lerp(parY, tiltY, 0.045);
  camera.position.set(camBase.x + parX * 0.85, camBase.y - parY * 0.5, camBase.z);
  camera.lookAt(root.position.x * 0.35, 1.35, 0);

  updateParticles(dt, t);
  renderer.render(scene, camera);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

setMode('idle');
startCamera();
animate();
