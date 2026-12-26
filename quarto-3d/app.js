"use strict";
/* ============================================================
   🏠 Teu quarto dentro do PC — protótipo 3D navegável
   Three.js (primitivas + texturas procedurais em canvas)
   ============================================================ */
(function () {
  if (typeof THREE === "undefined") return;

  var canvas = document.getElementById("scene");
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a1014);
  scene.fog = new THREE.Fog(0x1a1014, 14, 30);

  var camera = new THREE.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.05, 60);

  /* Quarto: x ∈ [-4,4], z ∈ [-3,3], altura 3.2 */
  var ROOM = { x: 4, z: 3, h: 3.2 };

  /* ---------------- texturas procedurais ---------------- */
  function makeCanvas(w, h) {
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    return [c, c.getContext("2d")];
  }
  function toTexture(c, rx, ry) {
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    if (rx) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry || rx); }
    return t;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  function woodTexture() {
    var pair = makeCanvas(512, 512), c = pair[0], g = pair[1];
    g.fillStyle = "#7a4a2b"; g.fillRect(0, 0, 512, 512);
    var rows = 6, rh = 512 / rows;
    for (var r = 0; r < rows; r++) {
      var base = 96 + Math.random() * 34;
      g.fillStyle = "rgb(" + (base + 34) + "," + (base * 0.62) + "," + (base * 0.36) + ")";
      g.fillRect(0, r * rh, 512, rh);
      /* veios */
      for (var i = 0; i < 42; i++) {
        g.strokeStyle = "rgba(60,32,14," + rnd(0.05, 0.22) + ")";
        g.lineWidth = rnd(0.6, 2);
        g.beginPath();
        var y = r * rh + Math.random() * rh;
        g.moveTo(0, y);
        for (var x = 0; x <= 512; x += 64) g.lineTo(x, y + Math.sin(x * 0.02 + r) * 2.5 + rnd(-1.5, 1.5));
        g.stroke();
      }
      /* nó ocasional */
      if (Math.random() < 0.7) {
        var kx = rnd(40, 470), ky = r * rh + rh / 2;
        var grad = g.createRadialGradient(kx, ky, 1, kx, ky, 13);
        grad.addColorStop(0, "rgba(46,24,10,.85)"); grad.addColorStop(1, "rgba(46,24,10,0)");
        g.fillStyle = grad; g.beginPath(); g.ellipse(kx, ky, 16, 8, 0, 0, 7); g.fill();
      }
      g.fillStyle = "rgba(38,20,9,.9)"; g.fillRect(0, r * rh, 512, 2.5);
      g.fillRect(((r * 197) % 512), r * rh, 2.5, rh); /* junta vertical desencontrada */
      g.fillStyle = "rgba(255,220,180,.06)"; g.fillRect(0, r * rh + 2.5, 512, 3);
    }
    return toTexture(c, 2.4, 1.8);
  }

  function wallTexture(tint) {
    var pair = makeCanvas(256, 256), c = pair[0], g = pair[1];
    g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 5200; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,255,255,.028)" : "rgba(0,0,0,.05)";
      g.fillRect(Math.random() * 256, Math.random() * 256, 1.6, 1.6);
    }
    return toTexture(c, 3, 1.4);
  }

  function rugTexture() {
    var pair = makeCanvas(512, 384), c = pair[0], g = pair[1];
    g.fillStyle = "#5c1216"; g.fillRect(0, 0, 512, 384);
    g.fillStyle = "#6e181d"; g.fillRect(26, 26, 460, 332);
    g.strokeStyle = "#c8a15a"; g.lineWidth = 3; g.strokeRect(26, 26, 460, 332);
    g.strokeStyle = "rgba(200,161,90,.55)"; g.lineWidth = 1.5; g.strokeRect(44, 44, 424, 296);
    g.save(); g.translate(256, 192);
    for (var ring = 0; ring < 3; ring++) {
      g.strokeStyle = ring % 2 ? "rgba(224,52,47,.5)" : "rgba(200,161,90,.65)";
      g.lineWidth = 2.5; g.beginPath();
      var R = 118 - ring * 34;
      for (var a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 4) {
        var px = Math.cos(a) * R * 1.35, py = Math.sin(a) * R * 0.82;
        if (a === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
    g.restore();
    for (var i = 0; i < 9000; i++) {
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,210,200,.05)" : "rgba(0,0,0,.12)";
      g.fillRect(Math.random() * 512, Math.random() * 384, 2, 2);
    }
    return toTexture(c);
  }

  function blanketTexture() {
    var pair = makeCanvas(256, 256), c = pair[0], g = pair[1];
    g.fillStyle = "#981415"; g.fillRect(0, 0, 256, 256);
    for (var y = 0; y < 256; y += 4) {
      g.fillStyle = (y / 4) % 2 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.09)";
      g.fillRect(0, y, 256, 2);
    }
    g.fillStyle = "rgba(200,161,90,.8)"; g.fillRect(0, 222, 256, 5);
    g.fillStyle = "rgba(20,4,5,.55)"; g.fillRect(0, 234, 256, 22);
    return toTexture(c, 1.6, 1.6);
  }

  function skyTexture() {
    var pair = makeCanvas(512, 512), c = pair[0], g = pair[1];
    var grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#8fc3e8"); grad.addColorStop(0.45, "#cfe6f5");
    grad.addColorStop(0.78, "#ffe3b3"); grad.addColorStop(1, "#ffc98a");
    g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
    var sun = g.createRadialGradient(150, 150, 4, 150, 150, 190);
    sun.addColorStop(0, "rgba(255,255,240,1)"); sun.addColorStop(0.18, "rgba(255,240,200,.95)");
    sun.addColorStop(1, "rgba(255,220,160,0)");
    g.fillStyle = sun; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "rgba(255,255,255,.75)";
    [[330, 110, 90], [390, 130, 64], [90, 300, 70], [430, 260, 56]].forEach(function (cl) {
      for (var i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(cl[0] + rnd(-cl[2] / 2, cl[2] / 2), cl[1] + rnd(-9, 9), rnd(26, cl[2] / 1.4), rnd(10, 18), 0, 0, 7);
        g.fill();
      }
    });
    /* telhados / árvores ao longe */
    g.fillStyle = "rgba(90,110,90,.55)";
    g.beginPath(); g.moveTo(0, 512);
    for (var x = 0; x <= 512; x += 32) g.lineTo(x, 448 + Math.sin(x * 0.05) * 16 + rnd(-6, 6));
    g.lineTo(512, 512); g.closePath(); g.fill();
    return toTexture(c);
  }

  function posterTexture() {
    var pair = makeCanvas(384, 512), c = pair[0], g = pair[1];
    var grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "#2a0508"); grad.addColorStop(0.55, "#981415"); grad.addColorStop(1, "#16030a");
    g.fillStyle = grad; g.fillRect(0, 0, 384, 512);
    for (var i = 0; i < 2600; i++) { /* textura do vermelho */
      g.fillStyle = Math.random() < 0.5 ? "rgba(255,120,110,.06)" : "rgba(0,0,0,.14)";
      g.fillRect(Math.random() * 384, Math.random() * 512, 2.4, 2.4);
    }
    g.strokeStyle = "rgba(255,235,220,.85)"; g.lineWidth = 3; g.strokeRect(18, 18, 348, 476);
    g.fillStyle = "#0c0a0b"; g.textAlign = "center";
    g.font = "900 300px Georgia, 'Times New Roman', serif";
    g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = 22; g.shadowOffsetY = 10;
    g.fillText("K", 192, 348);
    g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = "#ffe9e2"; g.font = "700 44px Georgia, serif";
    g.fillText("K A T C H I P", 192, 436);
    g.font = "500 19px Georgia, serif"; g.fillStyle = "rgba(255,233,226,.75)";
    g.fillText("peças de PC · preço honesto", 192, 470);
    return toTexture(c);
  }

  function artTexture() {
    var pair = makeCanvas(512, 320), c = pair[0], g = pair[1];
    var grad = g.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, "#10182e"); grad.addColorStop(0.6, "#24365e"); grad.addColorStop(1, "#0a0f1e");
    g.fillStyle = grad; g.fillRect(0, 0, 512, 320);
    for (var i = 0; i < 150; i++) {
      g.fillStyle = "rgba(255,255,255," + rnd(0.25, 0.95) + ")";
      g.beginPath(); g.arc(Math.random() * 512, Math.random() * 230, rnd(0.6, 1.9), 0, 7); g.fill();
    }
    var moon = g.createRadialGradient(408, 76, 4, 408, 76, 90);
    moon.addColorStop(0, "rgba(255,250,230,1)"); moon.addColorStop(0.35, "rgba(240,235,210,.9)");
    moon.addColorStop(1, "rgba(240,235,210,0)");
    g.fillStyle = moon; g.fillRect(300, 0, 212, 190);
    g.fillStyle = "#060a16";
    g.beginPath(); g.moveTo(0, 320);
    [[0, 252], [90, 196], [170, 244], [260, 178], [350, 238], [440, 204], [512, 248], [512, 320]]
      .forEach(function (p) { g.lineTo(p[0], p[1]); });
    g.closePath(); g.fill();
    g.fillStyle = "rgba(255,214,150,.95)";
    for (var j = 0; j < 22; j++) g.fillRect(rnd(20, 490), rnd(252, 300), 3.4, 4.6);
    return toTexture(c);
  }

  function screenTexture() {
    var pair = makeCanvas(640, 400), c = pair[0], g = pair[1];
    g.fillStyle = "#160709"; g.fillRect(0, 0, 640, 400);
    g.fillStyle = "#981415"; g.fillRect(0, 0, 640, 56);
    g.fillStyle = "#0c0a0b"; g.font = "900 40px Georgia, serif"; g.textAlign = "left";
    g.fillText("K", 22, 44);
    g.fillStyle = "#fff"; g.font = "800 27px Arial, sans-serif";
    g.fillText("KATCHIP", 66, 39);
    g.font = "500 16px Arial"; g.fillStyle = "rgba(255,255,255,.8)";
    g.fillText("promoções de peças de PC", 214, 38);
    var cards = [["RTX 4060 8GB", "R$ 1.899"], ["Ryzen 5 5600", "R$ 749"],
                 ["SSD NVMe 1TB", "R$ 389"], ["RAM 16GB DDR4", "R$ 229"],
                 ["Monitor 27\" 165Hz", "R$ 869"], ["Fonte 650W", "R$ 319"]];
    cards.forEach(function (card, i) {
      var x = 24 + (i % 3) * 204, y = 78 + Math.floor(i / 3) * 152;
      g.fillStyle = "#241014"; roundRect(g, x, y, 188, 136, 14); g.fill();
      g.fillStyle = "#3a1a20"; roundRect(g, x + 14, y + 12, 160, 56, 9); g.fill();
      g.fillStyle = "#e0342f"; g.font = "900 30px Georgia, serif"; g.textAlign = "center";
      g.fillText("K", x + 94, y + 52);
      g.fillStyle = "#f5ecec"; g.font = "700 16.5px Arial";
      g.fillText(card[0], x + 94, y + 92);
      g.fillStyle = "#7ee2a0"; g.font = "800 20px Arial";
      g.fillText(card[1], x + 94, y + 120);
      g.textAlign = "left";
    });
    return toTexture(c);
  }
  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  /* ---------------- materiais / helpers ---------------- */
  function mat(color, rough, metal) {
    return new THREE.MeshStandardMaterial({
      color: color, roughness: rough == null ? 0.85 : rough, metalness: metal || 0
    });
  }
  function box(parent, w, h, d, material, x, y, z, ry) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z); if (ry) m.rotation.y = ry;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function cyl(parent, rt, rb, h, material, x, y, z, seg) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 24), material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  function plane(parent, w, h, material, x, y, z, rx, ry) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry;
    m.receiveShadow = true; parent.add(m); return m;
  }

  var interactives = [];   /* grupos clicáveis */
  var obstacles = [];      /* AABBs no plano XZ */
  function markInteractive(group, data) {
    group.traverse(function (o) { o.userData.interaction = data; });
    interactives.push(group);
  }
  function addObstacle(minX, maxX, minZ, maxZ) {
    obstacles.push({ minX: minX, maxX: maxX, minZ: minZ, maxZ: maxZ });
  }

  /* ---------------- luzes ---------------- */
  scene.add(new THREE.HemisphereLight(0xdfeaf5, 0x4a3226, 0.55));
  scene.add(new THREE.AmbientLight(0xffe8d8, 0.22));

  var sun = new THREE.DirectionalLight(0xcfe4ff, 2.6); /* luz fria da janela (parede esquerda) */
  sun.position.set(-9, 5.2, -0.6);
  sun.target.position.set(2.5, 0, 0.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 22;
  sun.shadow.bias = -0.0004;
  scene.add(sun); scene.add(sun.target);

  var lampLight = new THREE.PointLight(0xffb066, 14, 7.5, 1.9); /* luminária quente */
  lampLight.position.set(3.35, 1.62, -2.35);
  lampLight.castShadow = true;
  lampLight.shadow.mapSize.set(1024, 1024);
  lampLight.shadow.bias = -0.004;
  scene.add(lampLight);

  var monitorGlow = new THREE.PointLight(0xff5a4e, 3.2, 2.6, 2);
  monitorGlow.position.set(-1.35, 1.25, -2.15);
  scene.add(monitorGlow);

  /* ---------------- casca do quarto ---------------- */
  var room = new THREE.Group(); scene.add(room);

  var floor = plane(room, ROOM.x * 2, ROOM.z * 2,
    new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.62, metalness: 0.04 }),
    0, 0, 0, -Math.PI / 2);
  floor.castShadow = false;

  var wallBackMat = new THREE.MeshStandardMaterial({ map: wallTexture("#e8ddd2"), roughness: 0.96 });
  var wallSideMat = new THREE.MeshStandardMaterial({ map: wallTexture("#dfd2c4"), roughness: 0.96 });
  var wallAccentMat = new THREE.MeshStandardMaterial({ map: wallTexture("#4a2226"), roughness: 0.96 });

  plane(room, ROOM.x * 2, ROOM.h, wallAccentMat, 0, ROOM.h / 2, -ROOM.z);                 /* fundo (vinho escuro) */
  plane(room, ROOM.x * 2, ROOM.h, wallBackMat, 0, ROOM.h / 2, ROOM.z, 0, Math.PI);       /* frente */
  plane(room, ROOM.z * 2, ROOM.h, wallSideMat, -ROOM.x, ROOM.h / 2, 0, 0, Math.PI / 2);  /* esquerda (janela) */
  plane(room, ROOM.z * 2, ROOM.h, wallSideMat, ROOM.x, ROOM.h / 2, 0, 0, -Math.PI / 2);  /* direita */
  var ceiling = plane(room, ROOM.x * 2, ROOM.z * 2, mat(0xf2eadf, 0.98), 0, ROOM.h, 0, Math.PI / 2);
  ceiling.castShadow = false;

  /* rodapés */
  var skirt = mat(0xf6efe4, 0.8);
  box(room, ROOM.x * 2, 0.11, 0.03, skirt, 0, 0.055, -ROOM.z + 0.015);
  box(room, ROOM.x * 2, 0.11, 0.03, skirt, 0, 0.055, ROOM.z - 0.015);
  box(room, 0.03, 0.11, ROOM.z * 2, skirt, -ROOM.x + 0.015, 0.055, 0);
  box(room, 0.03, 0.11, ROOM.z * 2, skirt, ROOM.x - 0.015, 0.055, 0);

  /* tapete */
  var rug = plane(room, 3.5, 2.55,
    new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }),
    -0.25, 0.012, 0.25, -Math.PI / 2);
  rug.castShadow = false;

  /* ---------------- janela (parede esquerda) ---------------- */
  var winGroup = new THREE.Group(); scene.add(winGroup);
  var WIN = { z: -0.7, w: 1.9, h: 1.65, sillY: 0.95 };
  var winCenterY = WIN.sillY + WIN.h / 2;
  var frameMat = mat(0xf7f1e6, 0.55);

  var sky = plane(winGroup, WIN.w + 0.5, WIN.h + 0.5,
    new THREE.MeshBasicMaterial({ map: skyTexture() }),
    -ROOM.x + 0.012, winCenterY, WIN.z, 0, Math.PI / 2); /* colado na parede: a parede não tem buraco */
  sky.receiveShadow = false;

  /* moldura + travessas */
  var fx = -ROOM.x + 0.045;
  box(winGroup, 0.09, 0.09, WIN.w + 0.18, frameMat, fx, WIN.sillY + WIN.h + 0.045, WIN.z);
  box(winGroup, 0.16, 0.06, WIN.w + 0.3, frameMat, fx + 0.03, WIN.sillY - 0.03, WIN.z); /* peitoril */
  box(winGroup, 0.09, WIN.h, 0.09, frameMat, fx, winCenterY, WIN.z - WIN.w / 2 - 0.045);
  box(winGroup, 0.09, WIN.h, 0.09, frameMat, fx, winCenterY, WIN.z + WIN.w / 2 + 0.045);
  box(winGroup, 0.05, WIN.h, 0.045, frameMat, fx, winCenterY, WIN.z);
  box(winGroup, 0.05, 0.045, WIN.w, frameMat, fx, winCenterY, WIN.z);
  var glass = plane(winGroup, WIN.w, WIN.h,
    new THREE.MeshStandardMaterial({ color: 0xcfe6ff, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0.4 }),
    -ROOM.x + 0.02, winCenterY, WIN.z, 0, Math.PI / 2);
  glass.castShadow = false;

  /* cortinas vinho com ondulação */
  function curtain(zPos) {
    var geo = new THREE.PlaneGeometry(0.52, WIN.h + 0.55, 24, 1);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      pos.setZ(i, Math.sin(pos.getX(i) * 26) * 0.045);
    }
    geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      color: 0x7c1013, roughness: 0.95, side: THREE.DoubleSide
    }));
    m.rotation.y = Math.PI / 2;
    m.position.set(-ROOM.x + 0.17, winCenterY + 0.12, zPos);
    m.castShadow = true; m.receiveShadow = true;
    winGroup.add(m);
  }
  curtain(WIN.z - WIN.w / 2 - 0.16);
  curtain(WIN.z + WIN.w / 2 + 0.16);
  var rod = cyl(winGroup, 0.018, 0.018, WIN.w + 0.85, mat(0x2b2b2e, 0.35, 0.8),
    -ROOM.x + 0.17, WIN.sillY + WIN.h + 0.34, WIN.z);
  rod.rotation.x = Math.PI / 2;

  /* vasinho no peitoril */
  cyl(winGroup, 0.055, 0.042, 0.1, mat(0xb85c38, 0.9), -ROOM.x + 0.12, WIN.sillY + 0.05, WIN.z + 0.62);
  var leafMat = mat(0x3e7d3a, 0.9);
  for (var li = 0; li < 7; li++) {
    var leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), leafMat);
    leaf.scale.set(1, 1.7, 0.45);
    leaf.position.set(-ROOM.x + 0.12 + rnd(-0.035, 0.035), WIN.sillY + 0.16 + rnd(0, 0.05), WIN.z + 0.62 + rnd(-0.035, 0.035));
    leaf.rotation.set(rnd(-0.5, 0.5), rnd(0, 3), rnd(-0.5, 0.5));
    leaf.castShadow = true; winGroup.add(leaf);
  }

  /* feixe de luz volumétrico falso */
  var shaftMat = new THREE.MeshBasicMaterial({
    color: 0xffe0b0, transparent: true, opacity: 0.085,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  function lightShaft(width, yOff, zOff, opacity) {
    var m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, width),
      shaftMat.clone());
    m.material.opacity = opacity;
    m.position.set(-ROOM.x + 2.05, winCenterY - 0.62 + yOff, WIN.z + zOff);
    m.rotation.z = -0.42;          /* desce da janela pro chão */
    m.rotation.y = 0.1;
    m.renderOrder = 5;
    winGroup.add(m);
  }
  lightShaft(1.55, 0, 0, 0.1);
  lightShaft(1.1, 0.22, -0.3, 0.07);
  lightShaft(0.8, -0.25, 0.42, 0.06);
  /* mancha de luz no chão */
  var pool = plane(winGroup, 3.1, 1.9, new THREE.MeshBasicMaterial({
    color: 0xffd9a0, transparent: true, opacity: 0.13,
    blending: THREE.AdditiveBlending, depthWrite: false
  }), -1.7, 0.02, WIN.z + 0.35, -Math.PI / 2);
  pool.rotation.z = 0.18; pool.renderOrder = 4; pool.receiveShadow = false;

  /* poeira flutuando no feixe */
  var DUST = 420, dustPos = new Float32Array(DUST * 3), dustSeed = new Float32Array(DUST);
  for (var di = 0; di < DUST; di++) {
    var t = Math.random();
    dustPos[di * 3] = -ROOM.x + 0.25 + t * 3.9;
    dustPos[di * 3 + 1] = Math.max(0.12, winCenterY + rnd(-0.75, 0.75) - t * 1.35);
    dustPos[di * 3 + 2] = WIN.z + rnd(-0.85, 0.85) + t * 0.35;
    dustSeed[di] = Math.random() * Math.PI * 2;
  }
  var dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  var dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: 0xffe6bb, size: 0.02, transparent: true, opacity: 0.75,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
  }));
  dust.renderOrder = 6;
  winGroup.add(dust);

  markInteractive(winGroup, {
    tag: "janela", title: "🪟 A janela",
    text: "Luz da tarde entrando e a poeira dançando no feixe. Na versão real, essa luz viria das fotos do teu quarto de verdade."
  });

  /* ---------------- mesa + PC ---------------- */
  var deskGroup = new THREE.Group(); scene.add(deskGroup);
  var deskWood = mat(0x4a3222, 0.55);
  var deskTopY = 0.76;
  box(deskGroup, 1.9, 0.05, 0.78, deskWood, -1.35, deskTopY, -2.56);
  box(deskGroup, 0.05, deskTopY, 0.7, mat(0x241a16, 0.6, 0.3), -2.24, deskTopY / 2, -2.56);
  /* gaveteiro */
  box(deskGroup, 0.46, 0.68, 0.68, mat(0x33241c, 0.65), -0.62, 0.36, -2.56);
  [0.56, 0.36, 0.16].forEach(function (y) {
    box(deskGroup, 0.4, 0.16, 0.02, mat(0x423025, 0.6), -0.62, y, -2.21);
    box(deskGroup, 0.16, 0.02, 0.02, mat(0xc8a15a, 0.35, 0.85), -0.62, y, -2.195);
  });
  addObstacle(-2.32, -0.38, -2.98, -2.14);

  /* monitor aceso */
  var monGroup = new THREE.Group(); deskGroup.add(monGroup);
  box(monGroup, 0.34, 0.025, 0.24, mat(0x141416, 0.4, 0.4), -1.5, deskTopY + 0.04, -2.68);
  box(monGroup, 0.06, 0.34, 0.04, mat(0x141416, 0.4, 0.4), -1.5, deskTopY + 0.22, -2.72);
  box(monGroup, 1.06, 0.64, 0.04, mat(0x0d0d0f, 0.35, 0.4), -1.5, deskTopY + 0.46, -2.7);
  var screen = plane(monGroup, 1.0, 0.58,
    new THREE.MeshBasicMaterial({ map: screenTexture() }),
    -1.5, deskTopY + 0.46, -2.678);
  screen.receiveShadow = false;
  /* LED do monitor */
  var led = box(monGroup, 0.02, 0.008, 0.005,
    new THREE.MeshBasicMaterial({ color: 0x7ee2a0 }), -1.08, deskTopY + 0.155, -2.678);
  led.castShadow = false;

  /* teclado com teclas */
  var kb = new THREE.Group(); kb.position.set(-1.52, deskTopY + 0.045, -2.3); kb.rotation.y = 0.03;
  deskGroup.add(kb);
  box(kb, 0.72, 0.028, 0.24, mat(0x17171a, 0.45, 0.3), 0, 0, 0);
  var keyGeo = new THREE.BoxGeometry(0.04, 0.016, 0.04);
  var keyMat = mat(0x2a2a30, 0.5);
  var accentMat = new THREE.MeshStandardMaterial({ color: 0x981415, roughness: 0.5, emissive: 0x550708 });
  var keys = new THREE.InstancedMesh(keyGeo, keyMat, 15 * 5);
  var dummy = new THREE.Object3D(), ki = 0;
  for (var kr = 0; kr < 5; kr++) for (var kc = 0; kc < 15; kc++) {
    dummy.position.set(-0.322 + kc * 0.046, 0.022, -0.088 + kr * 0.046);
    dummy.updateMatrix(); keys.setMatrixAt(ki++, dummy.matrix);
  }
  keys.castShadow = false; kb.add(keys);
  box(kb, 0.04, 0.018, 0.04, accentMat, -0.322, 0.023, -0.088); /* Esc vinho */
  box(kb, 0.26, 0.016, 0.04, keyMat, -0.02, 0.022, 0.096);      /* espaço */
  var kbGlow = box(kb, 0.7, 0.006, 0.006,
    new THREE.MeshBasicMaterial({ color: 0xe0342f }), 0, 0.002, 0.123);
  kbGlow.castShadow = false;

  /* mouse + mousepad + caneca */
  box(deskGroup, 0.34, 0.008, 0.3, mat(0x1c1214, 0.95), -0.98, deskTopY + 0.03, -2.32);
  var mouse = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 14), mat(0x1a1a1e, 0.35, 0.3));
  mouse.scale.set(0.72, 0.5, 1.15); mouse.position.set(-0.98, deskTopY + 0.052, -2.32);
  mouse.castShadow = true; deskGroup.add(mouse);
  cyl(deskGroup, 0.042, 0.036, 0.1, mat(0xe0342f, 0.4), -2.08, deskTopY + 0.075, -2.42);
  cyl(deskGroup, 0.037, 0.037, 0.012, mat(0x2e180c, 0.25), -2.08, deskTopY + 0.122, -2.42);

  /* gabinete com RGB */
  var tower = new THREE.Group(); tower.position.set(-2.62, 0, -2.62); deskGroup.add(tower);
  box(tower, 0.24, 0.52, 0.5, mat(0x121215, 0.35, 0.5), 0, 0.28, 0);
  var glassSide = box(tower, 0.012, 0.44, 0.42,
    new THREE.MeshStandardMaterial({ color: 0x8899aa, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.6 }),
    0.125, 0.28, 0);
  glassSide.castShadow = false;
  var rgbStrip = box(tower, 0.014, 0.42, 0.02,
    new THREE.MeshBasicMaterial({ color: 0xe0342f }), 0.128, 0.28, 0.19);
  rgbStrip.castShadow = false;
  for (var fi = 0; fi < 3; fi++) {
    var fan = cyl(tower, 0.062, 0.062, 0.015, mat(0x1e1e24, 0.5), 0.11, 0.14 + fi * 0.145, -0.12);
    fan.rotation.z = Math.PI / 2;
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.007, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xff6a3d }));
    ring.position.set(0.122, 0.14 + fi * 0.145, -0.12); ring.rotation.y = Math.PI / 2;
    tower.add(ring);
  }
  addObstacle(-2.78, -2.46, -2.9, -2.34);

  /* cadeira gamer */
  var chair = new THREE.Group(); chair.position.set(-1.45, 0, -1.72); chair.rotation.y = Math.PI + 0.22;
  deskGroup.add(chair);
  var chairMat = mat(0x1b1b20, 0.75), chairAccent = mat(0x981415, 0.7);
  box(chair, 0.52, 0.09, 0.5, chairMat, 0, 0.5, 0);
  box(chair, 0.5, 0.72, 0.1, chairMat, 0, 0.95, -0.26);
  box(chair, 0.34, 0.6, 0.045, chairAccent, 0, 0.95, -0.315);
  box(chair, 0.3, 0.13, 0.09, chairMat, 0, 1.36, -0.27);
  [-0.3, 0.3].forEach(function (x) {
    box(chair, 0.06, 0.24, 0.06, mat(0x111114, 0.5, 0.4), x, 0.62, 0.02);
    box(chair, 0.09, 0.04, 0.3, chairMat, x, 0.76, 0.02);
  });
  cyl(chair, 0.035, 0.035, 0.42, mat(0x3a3a40, 0.3, 0.85), 0, 0.26, 0);
  for (var ci = 0; ci < 5; ci++) {
    var leg = box(chair, 0.05, 0.035, 0.34, mat(0x1c1c20, 0.4, 0.6), 0, 0.07, 0.15);
    var pivot = new THREE.Group(); pivot.rotation.y = ci * Math.PI * 2 / 5;
    chair.remove(leg); pivot.add(leg); chair.add(pivot);
    var wheel = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), mat(0x0e0e10, 0.6));
    wheel.position.set(0, 0.04, 0.31); wheel.castShadow = true; pivot.add(wheel);
  }
  addObstacle(-1.78, -1.12, -2.02, -1.42);

  markInteractive(deskGroup, {
    tag: "o setup", title: "🖥️ Teu PC — onde o KATCHIP nasceu",
    text: "Monitor aceso, teclado, RGB no gabinete. É daqui que saem as caçadas de promoção, os links de afiliado e os vídeos."
  });

  /* ---------------- cama ---------------- */
  var bed = new THREE.Group(); scene.add(bed);
  var bedWood = mat(0x5a3d26, 0.6);
  box(bed, 1.5, 0.28, 2.3, bedWood, 3.08, 0.24, -0.75);                    /* base */
  box(bed, 1.5, 1.05, 0.09, bedWood, 3.08, 0.72, -1.92);                   /* cabeceira */
  box(bed, 1.5, 0.5, 0.07, bedWood, 3.08, 0.42, 0.42);                     /* peseira */
  [[2.42, -1.82], [3.74, -1.82], [2.42, 0.32], [3.74, 0.32]].forEach(function (p) {
    cyl(bed, 0.035, 0.03, 0.14, bedWood, p[0], 0.07, p[1]);
  });
  box(bed, 1.42, 0.24, 2.2, mat(0xf3ead9, 0.95), 3.08, 0.5, -0.75);        /* colchão */
  var blanket = box(bed, 1.48, 0.13, 1.55,
    new THREE.MeshStandardMaterial({ map: blanketTexture(), roughness: 1 }),
    3.08, 0.6, -0.38);                                                      /* cobertor vinho */
  blanket.rotation.y = 0.012;
  box(bed, 1.48, 0.3, 0.06,
    new THREE.MeshStandardMaterial({ map: blanketTexture(), roughness: 1 }),
    3.08, 0.47, 0.4);                                                       /* caída do cobertor */
  box(bed, 1.44, 0.07, 0.34, mat(0xe8dcc8, 1), 3.08, 0.645, -1.06);        /* dobra do lençol */
  [-0.36, 0.36].forEach(function (dx) {                                     /* travesseiros */
    var pillow = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), mat(0xfaf3e6, 1));
    pillow.scale.set(1.05, 0.36, 0.72);
    pillow.position.set(3.08 + dx, 0.68, -1.58);
    pillow.rotation.x = -0.28; pillow.castShadow = true; pillow.receiveShadow = true;
    bed.add(pillow);
  });
  var cushion = box(bed, 0.4, 0.4, 0.13, mat(0xe0342f, 0.95), 3.08, 0.72, -1.34);
  cushion.rotation.x = -0.35; cushion.rotation.z = 0.06;
  addObstacle(2.3, 3.86, -1.98, 0.48);

  /* mesinha de cabeceira + livro + despertador */
  var night = new THREE.Group(); scene.add(night);
  box(night, 0.48, 0.5, 0.4, mat(0x4a3222, 0.6), 2.02, 0.28, -2.62);
  box(night, 0.4, 0.15, 0.02, mat(0x5c4030, 0.6), 2.02, 0.4, -2.41);
  box(night, 0.13, 0.018, 0.018, mat(0xc8a15a, 0.35, 0.85), 2.02, 0.4, -2.395);
  box(night, 0.2, 0.035, 0.28, mat(0x24425e, 0.8), 1.92, 0.55, -2.62, 0.3);
  box(night, 0.18, 0.012, 0.26, mat(0xf3ead9, 0.9), 1.92, 0.572, -2.62, 0.3);
  box(night, 0.16, 0.09, 0.04, mat(0x141416, 0.4), 2.18, 0.58, -2.7);
  var clockFace = plane(night, 0.13, 0.06, new THREE.MeshBasicMaterial({ color: 0xff8a5e }),
    2.18, 0.58, -2.678);
  clockFace.receiveShadow = false;
  addObstacle(1.76, 2.28, -2.84, -2.4);

  markInteractive(bed, {
    tag: "descanso", title: "🛏️ A cama",
    text: "Cobertor vinho, travesseiro macio. Onde o dia termina depois do trampo, do KATCHIP e dos estudos de AWS."
  });

  /* ---------------- luminária de chão ---------------- */
  var lamp = new THREE.Group(); scene.add(lamp);
  cyl(lamp, 0.16, 0.19, 0.035, mat(0x1c1c20, 0.4, 0.7), 3.35, 0.02, -2.35);
  cyl(lamp, 0.016, 0.016, 1.5, mat(0x2c2c30, 0.35, 0.8), 3.35, 0.79, -2.35);
  var shade = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.23, 0.34, 28, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xffd9a8, roughness: 0.9, side: THREE.DoubleSide,
      emissive: 0xff9a44, emissiveIntensity: 0.85
    }));
  shade.position.set(3.35, 1.66, -2.35); shade.castShadow = false; lamp.add(shade);
  var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe2b0 }));
  bulb.position.set(3.35, 1.6, -2.35); lamp.add(bulb);
  addObstacle(3.12, 3.58, -2.58, -2.12);

  /* ---------------- estante de livros ---------------- */
  var shelf = new THREE.Group(); scene.add(shelf);
  var shelfWood = mat(0x3d2a1c, 0.6);
  var SH = { x: 0.85, z: -2.78, w: 1.25, h: 2.05, d: 0.34 };
  box(shelf, 0.045, SH.h, SH.d, shelfWood, SH.x - SH.w / 2, SH.h / 2, SH.z);
  box(shelf, 0.045, SH.h, SH.d, shelfWood, SH.x + SH.w / 2, SH.h / 2, SH.z);
  box(shelf, SH.w + 0.05, 0.045, SH.d, shelfWood, SH.x, SH.h, SH.z);
  box(shelf, SH.w, SH.h, 0.025, mat(0x2e2015, 0.8), SH.x, SH.h / 2, SH.z - SH.d / 2 + 0.02);
  var bookColors = [0xe0342f, 0x981415, 0x24425e, 0x2e6e5e, 0xc8a15a, 0xe8dcc8,
                    0x5e3a7a, 0xd97b2f, 0x3a7ca5, 0x7a2e3a, 0x4a6741, 0xb8b0a0];
  var shelfLevels = [0.06, 0.56, 1.06, 1.56];
  shelfLevels.forEach(function (baseY, level) {
    box(shelf, SH.w, 0.04, SH.d, shelfWood, SH.x, baseY, SH.z);
    var x = SH.x - SH.w / 2 + 0.07;
    var limit = SH.x + SH.w / 2 - 0.07;
    while (x < limit - 0.05) {
      if (Math.random() < 0.12) { x += rnd(0.06, 0.16); continue; } /* respiro */
      if (Math.random() < 0.14) { /* pilha deitada */
        var stackW = rnd(0.2, 0.27), sy = baseY + 0.02;
        for (var s = 0; s < 3; s++) {
          var bh = rnd(0.032, 0.045);
          box(shelf, stackW, bh, rnd(0.17, 0.22),
            mat(bookColors[(Math.random() * bookColors.length) | 0], 0.85),
            x + stackW / 2, sy + bh / 2, SH.z + rnd(-0.02, 0.02), rnd(-0.06, 0.06));
          sy += bh;
        }
        x += stackW + 0.03; continue;
      }
      var bw = rnd(0.028, 0.055), bh2 = rnd(0.26, 0.4);
      var book = box(shelf, bw, bh2, rnd(0.18, 0.24),
        mat(bookColors[(Math.random() * bookColors.length) | 0], 0.85),
        x + bw / 2, baseY + 0.02 + bh2 / 2, SH.z + rnd(-0.025, 0.025));
      if (Math.random() < 0.1) book.rotation.z = 0.13; /* livro encostado */
      x += bw + 0.004;
    }
    if (level === 1) { /* caixinha decorativa */
      box(shelf, 0.2, 0.14, 0.2, mat(0x981415, 0.7), SH.x + 0.42, baseY + 0.09, SH.z);
    }
  });
  /* plantinha no topo da estante */
  cyl(shelf, 0.09, 0.07, 0.14, mat(0xe8dcc8, 0.85), SH.x - 0.38, SH.h + 0.09, SH.z);
  for (var pi = 0; pi < 9; pi++) {
    var pl = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), leafMat);
    pl.scale.set(1, 1.8, 0.4);
    var ang = pi / 9 * Math.PI * 2;
    pl.position.set(SH.x - 0.38 + Math.cos(ang) * 0.05, SH.h + 0.26, SH.z + Math.sin(ang) * 0.05);
    pl.rotation.set(Math.sin(ang) * 0.55, ang, Math.cos(ang) * 0.55);
    pl.castShadow = true; shelf.add(pl);
  }
  addObstacle(SH.x - SH.w / 2 - 0.04, SH.x + SH.w / 2 + 0.04, SH.z - 0.2, SH.z + 0.2);

  markInteractive(shelf, {
    tag: "estante", title: "📚 A estante",
    text: "Livros, caixinhas e a plantinha. Um dia aqui entram os certificados de AWS e CCNA emoldurados."
  });

  /* ---------------- pôsteres e detalhes de parede ---------------- */
  function framedPoster(tex, w, h, x, y, z, ry) {
    var g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry || 0;
    scene.add(g);
    box(g, w + 0.07, h + 0.07, 0.035, mat(0x17130f, 0.45), 0, 0, 0);
    var art = plane(g, w, h, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), 0, 0, 0.02);
    art.castShadow = false;
    return g;
  }
  framedPoster(posterTexture(), 0.78, 1.04, -1.5, 2.12, -ROOM.z + 0.035);            /* KATCHIP sobre a mesa */
  framedPoster(artTexture(), 1.35, 0.84, ROOM.x - 0.035, 2.05, -0.75, -Math.PI / 2); /* noite sobre a cama */
  framedPoster(artTexture(), 0.95, 0.6, -2.6, 2.0, ROOM.z - 0.035, Math.PI);        /* parede da porta */

  /* porta na parede da frente */
  var door = new THREE.Group(); door.position.set(2.7, 0, ROOM.z - 0.03); door.rotation.y = Math.PI;
  scene.add(door);
  box(door, 0.98, 2.18, 0.06, mat(0xf0e6d6, 0.7), 0, 1.09, 0);
  box(door, 0.86, 2.06, 0.04, mat(0x6b4a30, 0.6), 0, 1.05, 0.025);
  box(door, 0.62, 0.82, 0.02, mat(0x5c3e28, 0.6), 0, 1.55, 0.05);
  box(door, 0.62, 0.72, 0.02, mat(0x5c3e28, 0.6), 0, 0.55, 0.05);
  var knob = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), mat(0xc8a15a, 0.3, 0.9));
  knob.position.set(-0.36, 1.05, 0.09); knob.castShadow = true; door.add(knob);

  /* cordão de luzinhas na parede do fundo */
  var stringGroup = new THREE.Group(); scene.add(stringGroup);
  var bulbGeo = new THREE.SphereGeometry(0.021, 10, 8);
  var bulbMats = [0xffd9a0, 0xffb0a0, 0xffe9c4].map(function (col) {
    return new THREE.MeshBasicMaterial({ color: col });
  });
  var wirePts = [];
  for (var wi = 0; wi <= 60; wi++) {
    var wx = -3.7 + wi / 60 * 7.4;
    var wy = 2.92 - Math.abs(Math.sin(wi / 60 * Math.PI * 4)) * 0.22;
    wirePts.push(new THREE.Vector3(wx, wy, -ROOM.z + 0.07));
    if (wi % 3 === 0) {
      var b = new THREE.Mesh(bulbGeo, bulbMats[(wi / 3) % 3]);
      b.position.set(wx, wy - 0.035, -ROOM.z + 0.07);
      stringGroup.add(b);
    }
  }
  var wire = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(wirePts),
    new THREE.LineBasicMaterial({ color: 0x2a2020 }));
  stringGroup.add(wire);
  var stringGlow = new THREE.PointLight(0xffc490, 2.4, 5.5, 2);
  stringGlow.position.set(0, 2.6, -2.3); scene.add(stringGlow);

  /* planta grande no canto da janela */
  var bigPlant = new THREE.Group(); bigPlant.position.set(-3.45, 0, 1.95); scene.add(bigPlant);
  cyl(bigPlant, 0.24, 0.18, 0.42, mat(0x8a4a30, 0.9), 0, 0.21, 0);
  cyl(bigPlant, 0.025, 0.035, 0.7, mat(0x4a3421, 0.9), 0, 0.72, 0);
  for (var bi = 0; bi < 14; bi++) {
    var bl = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8),
      mat(bi % 2 ? 0x3e7d3a : 0x2f6330, 0.9));
    bl.scale.set(1, 1.9, 0.32);
    var ba = bi / 14 * Math.PI * 2, br = rnd(0.08, 0.3);
    bl.position.set(Math.cos(ba) * br, rnd(1.0, 1.45), Math.sin(ba) * br);
    bl.rotation.set(Math.sin(ba) * 0.7, ba, Math.cos(ba) * 0.7);
    bl.castShadow = true; bigPlant.add(bl);
  }
  addObstacle(-3.78, -3.12, 1.62, 2.28);

  /* puff / banquinho + chinelos (detalhe de vida) */
  var puff = cyl(scene, 0.3, 0.33, 0.38, mat(0x6e3a44, 1), 1.55, 0.19, 1.55, 28);
  puff.castShadow = true;
  addObstacle(1.2, 1.9, 1.2, 1.9);
  [[2.18, 0.75, 0.25], [2.34, 0.92, -0.15]].forEach(function (s) {
    box(scene, 0.11, 0.035, 0.29, mat(0xe0342f, 0.9), s[0], 0.02, s[1], s[2]);
    box(scene, 0.11, 0.05, 0.05, mat(0xb02824, 0.9), s[0], 0.045, s[1] - 0.06, s[2]);
  });

  /* ---------------- jogador / câmera ---------------- */
  var player = {
    pos: new THREE.Vector3(2.55, 1.62, 2.35),
    yaw: 0.72, pitch: -0.06,
    vel: new THREE.Vector3(),
    bobPhase: 0
  };
  var entered = false;
  var keysDown = {};
  var EYE = 1.62, RADIUS = 0.32;

  function applyCamera(bobY) {
    camera.position.set(player.pos.x, EYE + (bobY || 0), player.pos.z);
    camera.rotation.order = "YXZ";
    camera.rotation.y = player.yaw;
    camera.rotation.x = player.pitch;
    camera.rotation.z = 0;
  }

  function collide() {
    player.pos.x = Math.max(-ROOM.x + RADIUS + 0.05, Math.min(ROOM.x - RADIUS - 0.05, player.pos.x));
    player.pos.z = Math.max(-ROOM.z + RADIUS + 0.05, Math.min(ROOM.z - RADIUS - 0.05, player.pos.z));
    obstacles.forEach(function (o) {
      var cx = Math.max(o.minX, Math.min(o.maxX, player.pos.x));
      var cz = Math.max(o.minZ, Math.min(o.maxZ, player.pos.z));
      var dx = player.pos.x - cx, dz = player.pos.z - cz;
      var d2 = dx * dx + dz * dz;
      if (d2 < RADIUS * RADIUS) {
        if (d2 > 0.000001) {
          var d = Math.sqrt(d2);
          player.pos.x = cx + dx / d * RADIUS;
          player.pos.z = cz + dz / d * RADIUS;
        } else { /* centro dentro da caixa: empurra pelo lado mais perto */
          var left = player.pos.x - o.minX, right = o.maxX - player.pos.x;
          var top = player.pos.z - o.minZ, bottom = o.maxZ - player.pos.z;
          var m = Math.min(left, right, top, bottom);
          if (m === left) player.pos.x = o.minX - RADIUS;
          else if (m === right) player.pos.x = o.maxX + RADIUS;
          else if (m === top) player.pos.z = o.minZ - RADIUS;
          else player.pos.z = o.maxZ + RADIUS;
        }
      }
    });
  }

  /* ---------------- interação (raycast) ---------------- */
  var raycaster = new THREE.Raycaster();
  raycaster.far = 4.2;
  var crosshairEl = document.getElementById("crosshair");
  var promptEl = document.getElementById("prompt");
  var balloonEl = document.getElementById("balloon");
  var balloonTimer = null;
  var hovered = null;

  function pickAt(ndcX, ndcY) {
    raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
    var hits = raycaster.intersectObjects(interactives, true);
    for (var i = 0; i < hits.length; i++) {
      var data = hits[i].object.userData.interaction;
      if (data) return data;
    }
    return null;
  }
  function showBalloon(data) {
    document.getElementById("balloonTag").textContent = data.tag;
    document.getElementById("balloonTitle").textContent = data.title;
    document.getElementById("balloonText").textContent = data.text;
    balloonEl.classList.add("show");
    if (balloonTimer) clearTimeout(balloonTimer);
    balloonTimer = setTimeout(function () { balloonEl.classList.remove("show"); }, 4600);
  }
  function interactCenter() {
    var data = pickAt(0, 0);
    if (data) showBalloon(data);
  }

  /* ---------------- controles ---------------- */
  var overlay = document.getElementById("overlay");
  var locked = false;

  function requestLock() {
    if (canvas.requestPointerLock) {
      var p = canvas.requestPointerLock();
      if (p && p.catch) p.catch(function () { /* fallback: arrastar */ });
    }
  }
  document.getElementById("enterBtn").addEventListener("click", function () {
    entered = true;
    document.body.classList.add("entered");
    overlay.classList.add("hidden");
    applyCamera(0);
    requestLock();
  });
  canvas.addEventListener("click", function () {
    if (!entered) return;
    if (suppressClick) { suppressClick = false; return; } /* foi arrasto, não clique */
    if (locked) interactCenter();
    else requestLock();
  });
  document.addEventListener("pointerlockchange", function () {
    locked = document.pointerLockElement === canvas;
  });
  document.addEventListener("pointerlockerror", function () { locked = false; });

  document.addEventListener("mousemove", function (e) {
    if (!entered) return;
    if (locked) {
      player.yaw -= e.movementX * 0.0021;
      player.pitch -= e.movementY * 0.0021;
      player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
    } else if (dragging) {
      player.yaw -= (e.clientX - dragX) * 0.0042;
      player.pitch -= (e.clientY - dragY) * 0.0042;
      player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
      dragX = e.clientX; dragY = e.clientY;
      dragMoved += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0);
    }
  });

  /* fallback arrastar + clique pra interagir (sem pointer lock) */
  var dragging = false, dragX = 0, dragY = 0, dragMoved = 0, suppressClick = false;
  canvas.addEventListener("mousedown", function (e) {
    if (!entered || locked) return;
    dragging = true; dragX = e.clientX; dragY = e.clientY; dragMoved = 0;
  });
  window.addEventListener("mouseup", function (e) {
    if (!dragging) return;
    dragging = false;
    suppressClick = dragMoved >= 6;
    if (entered && !locked && dragMoved < 6) {
      var data = pickAt((e.clientX / window.innerWidth) * 2 - 1,
                        -(e.clientY / window.innerHeight) * 2 + 1);
      if (data) showBalloon(data);
    }
  });

  /* toque: arrasta pra olhar, toque rápido interage no centro */
  var touchId = null, touchX = 0, touchY = 0, touchMoved = 0;
  canvas.addEventListener("touchstart", function (e) {
    if (!entered) return;
    var t = e.changedTouches[0];
    touchId = t.identifier; touchX = t.clientX; touchY = t.clientY; touchMoved = 0;
  }, { passive: true });
  canvas.addEventListener("touchmove", function (e) {
    if (!entered) return;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i];
      if (t.identifier !== touchId) continue;
      player.yaw -= (t.clientX - touchX) * 0.005;
      player.pitch -= (t.clientY - touchY) * 0.005;
      player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
      touchMoved += Math.abs(t.clientX - touchX) + Math.abs(t.clientY - touchY);
      touchX = t.clientX; touchY = t.clientY;
    }
    e.preventDefault();
  }, { passive: false });
  canvas.addEventListener("touchend", function () {
    if (entered && touchMoved < 8) interactCenter();
    touchId = null;
  });

  window.addEventListener("keydown", function (e) {
    keysDown[e.code] = true;
    if (entered && (e.code === "KeyE" || e.code === "Enter")) interactCenter();
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].indexOf(e.code) >= 0) e.preventDefault();
  });
  window.addEventListener("keyup", function (e) { keysDown[e.code] = false; });
  window.addEventListener("blur", function () { keysDown = {}; });

  window.addEventListener("resize", function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  /* ---------------- loop ---------------- */
  var clock = new THREE.Clock();
  var rafId = null, running = true, elapsed = 0, frame = 0;

  function animate() {
    rafId = requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    frame++;

    if (!entered) {
      /* câmera cinematográfica de preview atrás do overlay */
      var a = elapsed * 0.07;
      camera.position.set(Math.sin(a) * 2.9, 1.95 + Math.sin(elapsed * 0.23) * 0.18, Math.cos(a) * 2.05 + 0.4);
      camera.lookAt(-0.7, 1.05, -1.2);
    } else {
      /* movimento WASD relativo ao olhar */
      var fwd = (keysDown.KeyW || keysDown.ArrowUp ? 1 : 0) - (keysDown.KeyS || keysDown.ArrowDown ? 1 : 0);
      var strafe = (keysDown.KeyD || keysDown.ArrowRight ? 1 : 0) - (keysDown.KeyA || keysDown.ArrowLeft ? 1 : 0);
      var speed = (keysDown.ShiftLeft || keysDown.ShiftRight) ? 3.6 : 1.9;
      var sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
      var wishX = (-sin * fwd + cos * strafe);
      var wishZ = (-cos * fwd - sin * strafe);
      var len = Math.hypot(wishX, wishZ) || 1;
      var k = 1 - Math.exp(-dt * 10); /* aceleração suave */
      player.vel.x += (wishX / len * speed * (fwd || strafe ? 1 : 0) - player.vel.x) * k;
      player.vel.z += (wishZ / len * speed * (fwd || strafe ? 1 : 0) - player.vel.z) * k;
      player.pos.x += player.vel.x * dt;
      player.pos.z += player.vel.z * dt;
      collide();

      var moving = Math.hypot(player.vel.x, player.vel.z);
      player.bobPhase += dt * moving * 3.4;
      var bobY = Math.sin(player.bobPhase) * 0.016 * Math.min(1, moving / 1.9);
      applyCamera(bobY);

      /* destaque do objeto mirado (a cada 4 frames) */
      if (frame % 4 === 0) {
        hovered = pickAt(0, 0);
        if (hovered) {
          crosshairEl.classList.add("hot");
          promptEl.textContent = "E · " + hovered.title.replace(/^\S+\s/, "");
          promptEl.classList.add("show");
        } else {
          crosshairEl.classList.remove("hot");
          promptEl.classList.remove("show");
        }
      }
    }

    /* vida da cena: poeira, brilho do monitor, RGB respirando */
    var pos = dustGeo.attributes.position;
    for (var i = 0; i < DUST; i++) {
      pos.array[i * 3 + 1] += Math.sin(elapsed * 0.5 + dustSeed[i]) * 0.00045;
      pos.array[i * 3] += Math.cos(elapsed * 0.32 + dustSeed[i]) * 0.00035;
    }
    pos.needsUpdate = true;
    monitorGlow.intensity = 3.0 + Math.sin(elapsed * 7.3) * 0.25 + Math.sin(elapsed * 2.1) * 0.3;
    lampLight.intensity = 14 + Math.sin(elapsed * 11) * 0.25;
    rgbStrip.material.color.setHSL(0.985 + Math.sin(elapsed * 0.6) * 0.02, 0.85, 0.52);

    renderer.render(scene, camera);
  }
  animate();

  /* pausa quando a aba fica oculta */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = null;
    } else if (!running) {
      running = true;
      clock.getDelta(); /* descarta o tempo parado */
      animate();
    }
  });
})();
