/* ilha.js — Ilha tropical ensolarada para a mesa de RPG 3D.
   Areia com textura, mar ondulante com espuma, palmeiras inclinadas,
   baú do tesouro brilhando, barco encalhado, gaivotas, nuvens e um
   caranguejo apressado. Sem assets externos: tudo procedural. */
window.CENARIOS = window.CENARIOS || {};

window.CENARIOS['ilha'] = {
  nome: 'Ilha',
  construir: function (THREE, util) {
    'use strict';

    var grupo = new THREE.Group();
    var colisores = [];
    var pontosInteresse = [];

    /* ---------- aleatoriedade com semente (composição sempre boa) ---------- */
    var semente = 987654321;
    function rnd() {
      semente = (semente * 1664525 + 1013904223) >>> 0;
      return semente / 4294967296;
    }
    function entre(a, b) { return a + rnd() * (b - a); }
    function pegar(lista) { return lista[Math.floor(rnd() * lista.length)]; }

    /* ---------- texturas procedurais ---------- */
    function repetir(tex, x, y) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(x, y);
      return tex;
    }

    var texAreia = repetir(util.texturaCanvas(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#f2d894';
      ctx.fillRect(0, 0, w, h);
      var tons = ['#e8c87e', '#f8e3ac', '#dfba6d', '#fff0c2', '#d9ae5f'];
      for (var i = 0; i < 5200; i++) {
        ctx.fillStyle = tons[i % tons.length];
        ctx.globalAlpha = 0.25 + (i % 7) * 0.09;
        ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2.4, 1 + rnd() * 2.4);
      }
      ctx.globalAlpha = 0.10;
      ctx.strokeStyle = '#c9a254';
      ctx.lineWidth = 3;
      for (var j = 0; j < 12; j++) {
        ctx.beginPath();
        var y0 = (h / 12) * j + rnd() * 14;
        ctx.moveTo(0, y0);
        for (var x = 0; x <= w; x += 32) ctx.lineTo(x, y0 + Math.sin(x * 0.03 + j * 1.7) * 5);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }), 6, 6);

    var texGrama = repetir(util.texturaCanvas(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#57b04c';
      ctx.fillRect(0, 0, w, h);
      var tons = ['#469c3e', '#68c259', '#3c8f36', '#7ccc68', '#4fae52'];
      for (var i = 0; i < 260; i++) {
        ctx.fillStyle = tons[i % tons.length];
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.ellipse(rnd() * w, rnd() * h, 14 + rnd() * 42, 9 + rnd() * 26, rnd() * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 2;
      for (var j = 0; j < 2400; j++) {
        ctx.strokeStyle = tons[j % tons.length];
        var x = rnd() * w, y = rnd() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + entre(-3, 3), y - 4 - rnd() * 6);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }), 5, 5);

    var texMadeira = repetir(util.texturaCanvas(512, 256, function (ctx, w, h) {
      ctx.fillStyle = '#9a6535';
      ctx.fillRect(0, 0, w, h);
      var tabuas = 5;
      for (var t = 0; t < tabuas; t++) {
        var y0 = (h / tabuas) * t;
        ctx.fillStyle = ['#a36c39', '#8f5a2e', '#ab743f', '#96602f', '#a06834'][t];
        ctx.fillRect(0, y0, w, h / tabuas);
        ctx.fillStyle = 'rgba(46,26,12,0.85)';
        ctx.fillRect(0, y0, w, 3);
        ctx.strokeStyle = 'rgba(70,40,18,0.45)';
        ctx.lineWidth = 1.6;
        for (var v = 0; v < 7; v++) {
          ctx.beginPath();
          var vy = y0 + 6 + rnd() * (h / tabuas - 12);
          ctx.moveTo(0, vy);
          for (var x = 0; x <= w; x += 40) ctx.lineTo(x, vy + Math.sin(x * 0.02 + v * 2.3 + t) * 2.4);
          ctx.stroke();
        }
        // nó da madeira
        var nx = rnd() * w, ny = y0 + h / tabuas / 2;
        ctx.strokeStyle = 'rgba(58,32,14,0.7)';
        for (var r = 3; r < 11; r += 3) {
          ctx.beginPath(); ctx.ellipse(nx, ny, r * 1.5, r, 0, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }), 1, 1);

    var texGuardaSol = util.texturaCanvas(512, 128, function (ctx, w, h) {
      for (var i = 0; i < 16; i++) {
        ctx.fillStyle = i % 2 ? '#fff6e8' : '#e8483f';
        ctx.fillRect((w / 16) * i, 0, w / 16 + 1, h);
      }
    });

    var texToalha = util.texturaCanvas(256, 256, function (ctx, w, h) {
      var cores = ['#18a7a0', '#fff6e8', '#ffb340', '#fff6e8'];
      for (var i = 0; i < 8; i++) {
        ctx.fillStyle = cores[i % cores.length];
        ctx.fillRect(0, (h / 8) * i, w, h / 8 + 1);
      }
    });

    var texBola = util.texturaCanvas(512, 256, function (ctx, w, h) {
      var cores = ['#e8483f', '#fff6e8', '#ffb340', '#fff6e8', '#18a7a0', '#fff6e8', '#3f7fe8', '#fff6e8'];
      for (var i = 0; i < cores.length; i++) {
        ctx.fillStyle = cores[i];
        ctx.fillRect((w / cores.length) * i, 0, w / cores.length + 1, h);
      }
    });

    var texBandeira = util.texturaCanvas(256, 160, function (ctx, w, h) {
      ctx.fillStyle = '#1c1c22';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#f4ecd8';
      ctx.lineWidth = 9;
      ctx.lineCap = 'round';
      // ossos cruzados
      [[58, 118, 198, 52], [58, 52, 198, 118]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
        [[l[0], l[1]], [l[2], l[3]]].forEach(function (p) {
          ctx.fillStyle = '#f4ecd8';
          ctx.beginPath(); ctx.arc(p[0] - 6, p[1] - 6, 8, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(p[0] + 6, p[1] + 6, 8, 0, Math.PI * 2); ctx.fill();
        });
      });
      // caveira
      ctx.fillStyle = '#f8f1de';
      ctx.beginPath(); ctx.ellipse(w / 2, 72, 42, 38, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(w / 2 - 24, 96, 48, 26);
      ctx.fillStyle = '#1c1c22';
      ctx.beginPath(); ctx.ellipse(w / 2 - 17, 74, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(w / 2 + 17, 74, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w / 2, 84); ctx.lineTo(w / 2 - 7, 98); ctx.lineTo(w / 2 + 7, 98);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(w / 2 - 2, 104, 4, 16);
      ctx.fillRect(w / 2 - 14, 104, 4, 16);
      ctx.fillRect(w / 2 + 10, 104, 4, 16);
    });

    var texBrilho = util.texturaCanvas(128, 128, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,244,190,1)');
      g.addColorStop(0.35, 'rgba(255,205,80,0.55)');
      g.addColorStop(1, 'rgba(255,190,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    /* ---------- materiais ---------- */
    var M = {
      areia: util.mat(0xffffff, { map: texAreia, roughness: 1 }),
      areiaLado: util.mat(0xd9b26c, { roughness: 1 }),
      areiaMolhada: util.mat(0xc79f58, { roughness: 0.65, transparent: true, opacity: 0.55 }),
      areiaClara: util.mat(0xf6e0a4, { roughness: 1 }),
      grama: util.mat(0xffffff, { map: texGrama, roughness: 1 }),
      tronco: util.mat(0x8a5a33, { roughness: 1 }),
      troncoEscuro: util.mat(0x6f4525, { roughness: 1 }),
      folha1: util.mat(0x2f9e4f, { roughness: 0.9 }),
      folha2: util.mat(0x3cb85c, { roughness: 0.9 }),
      folha3: util.mat(0x278a42, { roughness: 0.9 }),
      folhaSeca: util.mat(0xb08a3e, { roughness: 1 }),
      coco: util.mat(0x6b4a26, { roughness: 0.95 }),
      madeira: util.mat(0xffffff, { map: texMadeira, roughness: 0.92 }),
      madeiraEscura: util.mat(0x9a7a5c, { map: texMadeira, roughness: 0.95 }),
      madeiraClara: util.mat(0xd8b083, { roughness: 0.95 }),
      rocha: util.mat(0x8d9299, { roughness: 1 }),
      rochaEscura: util.mat(0x6e747c, { roughness: 1 }),
      rochaClara: util.mat(0xa8adb3, { roughness: 1 }),
      musgo: util.mat(0x4da653, { roughness: 1 }),
      ouro: util.mat(0xf6c945, { metalness: 0.85, roughness: 0.28, emissive: 0x7a4d00, emissiveIntensity: 0.35 }),
      ferro: util.mat(0x3c4148, { metalness: 0.6, roughness: 0.5 }),
      branco: util.mat(0xffffff, { roughness: 0.85 }),
      nuvem: util.mat(0xffffff, { roughness: 1, emissive: 0xa8c4d4, emissiveIntensity: 0.38, transparent: true, opacity: 0.96 }),
      preto: util.mat(0x1e2026, { roughness: 0.7 }),
      laranja: util.mat(0xf07f2e, { roughness: 0.8 }),
      vermelho: util.mat(0xe8483f, { roughness: 0.8 }),
      teal: util.mat(0x159a94, { roughness: 0.75 }),
      cinza: util.mat(0x9aa0a6, { roughness: 1 }),
      cinzaClaro: util.mat(0xc9cdd1, { roughness: 1 }),
      carvao: util.mat(0x2b2622, { roughness: 1 }),
      corda: util.mat(0xc9a86a, { roughness: 1 })
    };

    /* ---------- geometrias reutilizadas ---------- */
    var geoEsfera = new THREE.SphereGeometry(1, 18, 14);
    var geoEsferaBaixa = new THREE.SphereGeometry(1, 10, 8);
    var geoCaixa = new THREE.BoxGeometry(1, 1, 1);
    var geoCilindro = new THREE.CylinderGeometry(1, 1, 1, 12);
    var geoTronco = new THREE.CylinderGeometry(0.78, 1, 1, 8);
    var geoCone = new THREE.ConeGeometry(1, 1, 10);
    var geoRocha = new THREE.DodecahedronGeometry(1, 0);
    var geoDisco = new THREE.CylinderGeometry(1, 1, 1, 10);
    var geoCirculo = new THREE.CircleGeometry(1, 32);
    geoCirculo.rotateX(-Math.PI / 2);
    var geoAnelPlano = new THREE.TorusGeometry(1, 0.07, 8, 40);
    geoAnelPlano.rotateX(Math.PI / 2);

    // folha de palmeira: cone achatado e arqueado para baixo na ponta
    var geoFolha = new THREE.ConeGeometry(0.36, 3.6, 6, 7);
    geoFolha.translate(0, 1.8, 0);
    (function () {
      var pos = geoFolha.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var y = pos.getY(i);
        var t = Math.max(0, y / 3.6);
        pos.setX(i, pos.getX(i) * (1 - 0.2 * t));
        pos.setZ(i, pos.getZ(i) * 0.36 + 1.25 * t * t);
      }
      geoFolha.computeVertexNormals();
    })();

    function por(geo, material, pai, x, y, z, sx, sy, sz, rx, ry, rz) {
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      m.scale.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
      m.rotation.set(rx || 0, ry || 0, rz || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      pai.add(m);
      return m;
    }

    /* altura do morro de grama (centro levemente elevado) */
    function soloY(x, z) {
      var dx = (x + 0.5) / 10;
      var dz = (z + 3) / 8.5;
      var q = 1 - dx * dx - dz * dz;
      return q > 0 ? Math.max(0, -0.48 + 0.95 * Math.sqrt(q)) : 0;
    }

    /* ---------- luz de meio-dia ---------- */
    var sol = new THREE.DirectionalLight(0xfff1d6, 3.1);
    sol.position.set(20, 30, 12);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.camera.left = -24;
    sol.shadow.camera.right = 24;
    sol.shadow.camera.top = 24;
    sol.shadow.camera.bottom = -24;
    sol.shadow.camera.near = 5;
    sol.shadow.camera.far = 80;
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.03;
    grupo.add(sol);
    grupo.add(new THREE.HemisphereLight(0xbfe6ff, 0xf2d492, 0.95));

    /* ---------- mar ---------- */
    // plataforma rasa turquesa sob a água, para a beira ficar clarinha
    var raso = por(geoCirculo, util.mat(0x7fd8cf, { roughness: 0.9 }), grupo, 0, -0.55, 0, 36, 1, 36);
    raso.castShadow = false;

    var geoMar = new THREE.PlaneGeometry(240, 240, 70, 70);
    geoMar.rotateX(-Math.PI / 2);
    var posMar = geoMar.attributes.position;
    var baseMarX = new Float32Array(posMar.count);
    var baseMarZ = new Float32Array(posMar.count);
    var forcaMar = new Float32Array(posMar.count);
    var coresMar = new Float32Array(posMar.count * 3);
    var corRasa = new THREE.Color(0x4fd2d4);
    var corMedia = new THREE.Color(0x1fa8c9);
    var corFunda = new THREE.Color(0x1168ad);
    var corTmp = new THREE.Color();
    for (var i = 0; i < posMar.count; i++) {
      var vx = posMar.getX(i);
      var vz = posMar.getZ(i);
      baseMarX[i] = vx;
      baseMarZ[i] = vz;
      var dist = Math.sqrt(vx * vx + vz * vz);
      // perto da ilha a onda quase some, para não atravessar a areia
      var f = Math.min(1, Math.max(0, (dist - 18.5) / 9));
      forcaMar[i] = 0.12 + 0.88 * f * f;
      if (dist < 34) corTmp.copy(corRasa).lerp(corMedia, Math.max(0, (dist - 18) / 16));
      else corTmp.copy(corMedia).lerp(corFunda, Math.min(1, (dist - 34) / 55));
      coresMar[i * 3] = corTmp.r;
      coresMar[i * 3 + 1] = corTmp.g;
      coresMar[i * 3 + 2] = corTmp.b;
    }
    geoMar.setAttribute('color', new THREE.BufferAttribute(coresMar, 3));
    var mar = new THREE.Mesh(geoMar, new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      roughness: 0.32,
      metalness: 0.05,
      flatShading: true
    }));
    mar.position.y = -0.3;
    mar.receiveShadow = true;
    grupo.add(mar);

    /* espuma da beira: anéis pulsando + arcos girando devagar */
    function anelEspuma(interno, externo, y, opacidade) {
      var geo = new THREE.RingGeometry(interno, externo, 72);
      geo.rotateX(-Math.PI / 2);
      var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: opacidade, depthWrite: false
      }));
      m.position.y = y;
      grupo.add(m);
      return m;
    }
    var espuma1 = anelEspuma(17.5, 18.85, 0.035, 0.7);
    var espuma2 = anelEspuma(18.8, 19.7, -0.13, 0.4);
    var arcosEspuma = new THREE.Group();
    grupo.add(arcosEspuma);
    for (var a = 0; a < 7; a++) {
      var geoArco = new THREE.RingGeometry(19.5, 20.15, 24, 1, a * 0.92, entre(0.45, 0.8));
      geoArco.rotateX(-Math.PI / 2);
      var arco = new THREE.Mesh(geoArco, new THREE.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false
      }));
      arco.position.y = -0.16;
      arcosEspuma.add(arco);
    }

    /* ondinhas brancas espalhadas pelo mar */
    var ondinhas = [];
    var matOndinha = new THREE.MeshBasicMaterial({
      color: 0xeafcff, transparent: true, opacity: 0.4, depthWrite: false
    });
    for (var o = 0; o < 22; o++) {
      var angO = rnd() * Math.PI * 2;
      var raioO = entre(23, 58);
      var geoOnda = new THREE.RingGeometry(0.75, 1, 20, 1, 0, entre(1.6, 2.6));
      geoOnda.rotateX(-Math.PI / 2);
      var ond = new THREE.Mesh(geoOnda, matOndinha);
      ond.position.set(Math.cos(angO) * raioO, -0.1, Math.sin(angO) * raioO);
      ond.rotation.y = rnd() * Math.PI * 2;
      var escO = entre(0.9, 2.1);
      ond.scale.set(escO, 1, escO * 0.55);
      grupo.add(ond);
      ondinhas.push({ mesh: ond, fase: rnd() * 6.28, escala: escO });
    }

    /* ---------- a ilha ---------- */
    var geoIlha = new THREE.CylinderGeometry(18.4, 14.6, 1.5, 64);
    var ilha = new THREE.Mesh(geoIlha, [M.areiaLado, M.areia, M.areiaLado]);
    ilha.position.y = -0.75;
    ilha.receiveShadow = true;
    grupo.add(ilha);

    // saia submersa ligando a ilha ao raso
    var saia = por(new THREE.CylinderGeometry(18.2, 27, 1.1, 48), util.mat(0xe3cd8f, { roughness: 1 }),
      grupo, 0, -1.15, 0);
    saia.castShadow = false;

    // borda de areia molhada
    var geoMolhada = new THREE.RingGeometry(15.4, 18.45, 64);
    geoMolhada.rotateX(-Math.PI / 2);
    var molhada = new THREE.Mesh(geoMolhada, M.areiaMolhada);
    molhada.position.y = 0.015;
    molhada.receiveShadow = true;
    grupo.add(molhada);

    // morro de grama no centro
    var morro = por(geoEsfera, M.grama, grupo, -0.5, -0.48, -3, 10, 0.95, 8.5);
    morro.castShadow = false;

    // dunas suaves de areia
    [[-12.5, 3.5, 3.2], [12.8, -1, 2.7], [6.5, 12.5, 3], [-4, -14.5, 2.8], [14, 9.5, 2.2]].forEach(function (d) {
      var duna = por(geoEsfera, M.areiaClara, grupo, d[0], -d[2] * 0.32, d[1], d[2], d[2] * 0.42, d[2] * 0.75, 0, rnd() * 3, 0);
      duna.castShadow = false;
    });

    /* ---------- listas de animação ---------- */
    var copas = [];       // copas de palmeira balançando
    var copasArvore = []; // copas redondas
    var nuvens = [];
    var gaivotas = [];
    var fumacas = [];
    var gemas = [];

    /* ---------- palmeiras ---------- */
    function palmeira(x, z, altura, dirX, dirZ, inclinacao, escala, colidir, simples) {
      var comp = Math.sqrt(dirX * dirX + dirZ * dirZ) || 1;
      dirX /= comp; dirZ /= comp;
      var g = new THREE.Group();
      g.position.set(x, soloY(x, z), z);
      if (escala) g.scale.setScalar(escala);
      grupo.add(g);

      var segmentos = simples ? 4 : 6;
      var pontos = [];
      for (var i = 0; i <= segmentos; i++) {
        var t = i / segmentos;
        pontos.push(new THREE.Vector3(
          dirX * inclinacao * t * t,
          altura * t,
          dirZ * inclinacao * t * t
        ));
      }
      var cima = new THREE.Vector3(0, 1, 0);
      for (var s = 0; s < segmentos; s++) {
        var p0 = pontos[s];
        var p1 = pontos[s + 1];
        var meio = p0.clone().add(p1).multiplyScalar(0.5);
        var direcao = p1.clone().sub(p0);
        var comprimento = direcao.length();
        var raio = 0.34 - 0.15 * (s / segmentos);
        var trecho = por(geoTronco, s % 2 ? M.troncoEscuro : M.tronco, g,
          meio.x, meio.y, meio.z, raio, comprimento * 1.06, raio);
        trecho.quaternion.setFromUnitVectors(cima, direcao.clone().normalize());
        // anelzinho na junta, como tronco de verdade
        if (s > 0 && !simples && s % 2 === 0) {
          var anel = por(new THREE.TorusGeometry(raio * 1.02, 0.035, 6, 12), M.troncoEscuro, g, p0.x, p0.y, p0.z);
          anel.castShadow = false;
          anel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direcao.clone().normalize());
        }
      }
      // base alargada + coco caído
      por(geoEsferaBaixa, M.troncoEscuro, g, 0, 0.08, 0, 0.48, 0.3, 0.48);
      if (!simples) por(geoEsferaBaixa, M.coco, g, entre(-0.9, 0.9), 0.17, entre(-0.9, 0.9), 0.2, 0.18, 0.2).castShadow = false;

      var topo = pontos[segmentos];
      var copa = new THREE.Group();
      copa.position.copy(topo);
      g.add(copa);
      por(geoEsferaBaixa, M.troncoEscuro, copa, 0, 0.05, 0, 0.34, 0.3, 0.34);

      var folhasMats = [M.folha1, M.folha2, M.folha3];
      var camadas = simples
        ? [{ n: 8, inclinacaoFolha: 0.95, escalaFolha: 1.0, desloca: 0 }]
        : [
            { n: 5, inclinacaoFolha: 0.68, escalaFolha: 0.92, desloca: 0 },
            { n: 6, inclinacaoFolha: 1.14, escalaFolha: 1.08, desloca: 0.45 }
          ];
      camadas.forEach(function (camada) {
        for (var f = 0; f < camada.n; f++) {
          var suporte = new THREE.Group();
          suporte.rotation.y = camada.desloca + (f / camada.n) * Math.PI * 2 + entre(-0.14, 0.14);
          copa.add(suporte);
          var folha = por(geoFolha, folhasMats[f % 3], suporte, 0, 0.12, 0,
            camada.escalaFolha * entre(0.9, 1.05),
            camada.escalaFolha * entre(0.92, 1.1),
            camada.escalaFolha,
            camada.inclinacaoFolha + entre(-0.09, 0.09), 0, 0);
          folha.castShadow = true;
        }
      });
      // folhas secas penduradas
      for (var fs = 0; fs < (simples ? 0 : 3); fs++) {
        var supSeca = new THREE.Group();
        supSeca.rotation.y = rnd() * Math.PI * 2;
        copa.add(supSeca);
        por(geoFolha, M.folhaSeca, supSeca, 0, -0.05, 0, 0.55, 0.6, 0.55, 2.25, 0, 0).castShadow = false;
      }
      // cocos no cacho
      var totalCocos = simples ? 2 : 4;
      for (var c = 0; c < totalCocos; c++) {
        var angC = (c / totalCocos) * Math.PI * 2 + 0.4;
        por(geoEsferaBaixa, M.coco, copa, Math.cos(angC) * 0.34, -0.3, Math.sin(angC) * 0.34, 0.23, 0.26, 0.23).castShadow = false;
      }
      copas.push({ grupo: copa, fase: rnd() * 6.28, vel: entre(0.75, 1.15) });
      if (colidir) colisores.push({ x: x, z: z, raio: 0.55 });
      return g;
    }

    palmeira(-7.5, -7, 5.6, -0.8, -0.5, 1.7, 1, true);
    palmeira(-3, -10.5, 6.3, -0.2, -1, 1.9, 1, true);
    palmeira(3.5, -11, 5.9, 0.3, -1, 1.8, 1, true);
    palmeira(9.5, -3.5, 6.1, 1, -0.2, 1.9, 1, true);
    palmeira(11, 4.5, 5.4, 1, 0.35, 1.6, 1, true);
    palmeira(-11.5, -0.5, 5.9, -1, 0.1, 1.8, 1, true);
    palmeira(10, 9.5, 5.2, 0.8, 0.6, 1.5, 1, true);
    palmeira(-9, 10, 5.0, -0.7, 0.7, 1.4, 1, true);

    /* ---------- árvores frondosas com frutinhas ---------- */
    function arvore(x, z, escala) {
      var g = new THREE.Group();
      g.position.set(x, soloY(x, z), z);
      g.scale.setScalar(escala);
      grupo.add(g);
      var tronco = por(geoTronco, M.tronco, g, 0, 1.1, 0, 0.42, 2.3, 0.42, 0, 0, 0.1);
      tronco.castShadow = true;
      [[0.7, 2.2, 0.2, -0.8], [-0.65, 2.35, -0.15, 0.85], [0.1, 2.5, 0.6, 0.2]].forEach(function (galho) {
        por(geoTronco, M.troncoEscuro, g, galho[0] * 0.55, galho[1], galho[2] * 0.55,
          0.17, 1.5, 0.17, galho[2], 0, galho[3]);
      });
      var copa = new THREE.Group();
      copa.position.set(0, 3.1, 0);
      g.add(copa);
      var bolas = [
        [0, 0.35, 0, 1.75, M.folha2], [-1.15, -0.1, 0.35, 1.2, M.folha1],
        [1.2, -0.05, -0.3, 1.25, M.folha3], [0.25, 0.95, 0.55, 1.15, M.folha1],
        [-0.4, 0.8, -0.7, 1.05, M.folha2]
      ];
      bolas.forEach(function (b) {
        por(geoEsferaBaixa, b[4], copa, b[0], b[1], b[2], b[3], b[3] * 0.82, b[3]);
      });
      for (var i = 0; i < 8; i++) {
        var ang = rnd() * Math.PI * 2;
        var alt = entre(-0.5, 0.9);
        por(geoEsferaBaixa, M.laranja, copa,
          Math.cos(ang) * entre(1.1, 1.75), alt, Math.sin(ang) * entre(1.1, 1.75),
          0.14, 0.14, 0.14).castShadow = false;
      }
      copasArvore.push({ grupo: copa, fase: rnd() * 6.28 });
      colisores.push({ x: x, z: z, raio: 0.6 });
      return g;
    }
    arvore(-4.5, -4.8, 1);
    arvore(2.8, -5.4, 0.88);

    /* arbustos com flores */
    function arbusto(x, z, escala) {
      var g = new THREE.Group();
      g.position.set(x, soloY(x, z), z);
      g.scale.setScalar(escala);
      grupo.add(g);
      por(geoEsferaBaixa, M.folha3, g, 0, 0.42, 0, 0.85, 0.6, 0.85);
      por(geoEsferaBaixa, M.folha2, g, 0.55, 0.34, 0.3, 0.55, 0.42, 0.55);
      por(geoEsferaBaixa, M.folha1, g, -0.5, 0.36, -0.25, 0.5, 0.4, 0.5);
      var coresFlor = [0xff6b9d, 0xffd23f, 0xffffff, 0xb388ff];
      for (var i = 0; i < 6; i++) {
        var ang = rnd() * Math.PI * 2;
        por(geoEsferaBaixa, util.mat(pegar(coresFlor), { roughness: 0.7 }), g,
          Math.cos(ang) * entre(0.4, 0.85), entre(0.45, 0.95), Math.sin(ang) * entre(0.4, 0.85),
          0.09, 0.09, 0.09).castShadow = false;
      }
    }
    arbusto(-6.8, -2.5, 1);
    arbusto(5.6, -8.6, 0.9);
    arbusto(-1.5, -8.8, 1.1);
    arbusto(7.8, 1.8, 0.85);
    arbusto(-8.2, 4.2, 0.95);

    /* ---------- rochas na beira ---------- */
    function rocha(x, z, escala, comMusgo) {
      var mats = [M.rocha, M.rochaEscura, M.rochaClara];
      var r = por(geoRocha, pegar(mats), grupo, x, escala * 0.32, z,
        escala, escala * entre(0.6, 0.85), escala * entre(0.8, 1.05),
        rnd() * 0.6, rnd() * Math.PI * 2, rnd() * 0.6);
      if (comMusgo) {
        por(geoEsferaBaixa, M.musgo, grupo, x + entre(-0.2, 0.2), escala * 0.78, z + entre(-0.2, 0.2),
          escala * 0.62, escala * 0.22, escala * 0.55);
      }
      return r;
    }
    function grupoRochas(x, z, grande) {
      rocha(x, z, grande, true);
      rocha(x + grande * 1.15, z + grande * 0.5, grande * 0.55, false);
      rocha(x - grande * 0.9, z + grande * 0.75, grande * 0.42, true);
      rocha(x + grande * 0.35, z - grande * 1.05, grande * 0.36, false);
      colisores.push({ x: x, z: z, raio: grande * 0.95 });
    }
    grupoRochas(13.5, -7.5, 1.35);
    grupoRochas(-13, -6, 1.2);
    grupoRochas(14.5, 6.5, 1.05);
    grupoRochas(-14.5, 7, 0.95);
    grupoRochas(-2, -15.3, 1.1);
    rocha(8.5, -13.8, 0.8, true);
    colisores.push({ x: 8.5, z: -13.8, raio: 0.75 });

    /* ---------- caminho de pedrinhas ---------- */
    function caminho(x0, z0, x1, z1, curva, n) {
      for (var i = 0; i < n; i++) {
        var t = i / (n - 1);
        var x = x0 + (x1 - x0) * t + Math.sin(t * Math.PI) * curva + (i % 2 ? 0.22 : -0.22);
        var z = z0 + (z1 - z0) * t;
        var pedra = por(geoDisco, i % 3 ? M.cinzaClaro : util.mat(0xd8c49a, { roughness: 1 }),
          grupo, x, soloY(x, z) + 0.05, z, entre(0.42, 0.6), 0.09, entre(0.34, 0.46), 0, rnd() * 3, 0);
        pedra.castShadow = false;
      }
    }
    caminho(0, 7.2, -0.6, -0.8, 0.7, 11);
    caminho(0.2, -0.4, 4.9, -5.1, -0.6, 8);

    /* ---------- placa de boas-vindas ---------- */
    (function placaIlha() {
      var g = new THREE.Group();
      g.position.set(2.6, 0, 5.4);
      g.rotation.y = 0.3;
      grupo.add(g);
      [-1.15, 1.15].forEach(function (px) {
        por(geoTronco, M.troncoEscuro, g, px, 0.95, -0.08, 0.13, 1.95, 0.13);
        por(geoRocha, M.rochaClara, g, px, 0.1, 0.18, 0.3, 0.2, 0.3, rnd(), rnd() * 3, 0);
      });
      var placa = util.placa('Ilha do Tesouro', {
        largura: 3.15, altura: 0.82, fundo: '#5a3a1e', corTexto: '#ffe9b8', icone: '🏝️'
      });
      placa.position.set(0, 1.62, 0);
      g.add(placa);
      // telhadinho de palha sobre a placa
      por(geoCaixa, M.folhaSeca, g, -0.82, 2.22, 0, 1.95, 0.09, 0.85, 0, 0, 0.32);
      por(geoCaixa, M.folhaSeca, g, 0.82, 2.22, 0, 1.95, 0.09, 0.85, 0, 0, -0.32);
      por(geoCilindro, M.troncoEscuro, g, 0, 2.42, 0, 0.09, 0.09, 0.95, Math.PI / 2, 0, 0);
      colisores.push({ x: 1.55, z: 5.05, raio: 0.35 });
      colisores.push({ x: 3.65, z: 5.75, raio: 0.35 });
      pontosInteresse.push({ x: 2.6, z: 5.4, raio: 2.6, texto: 'Ilha do Tesouro — X marca o lugar!' });
    })();

    /* ---------- baú do tesouro meio enterrado ---------- */
    var bauLuz;
    var bauBrilho;
    var bauParticulas;
    var bauPosicoes;
    var bauVelocidades;
    (function bau() {
      var x = 6, z = -6;
      var g = new THREE.Group();
      g.position.set(x, soloY(x, z) - 0.1, z);
      g.rotation.y = -0.45;
      g.rotation.z = 0.05;
      grupo.add(g);

      // montinho de areia abraçando a base
      var monte = por(geoEsfera, M.areiaClara, g, 0, -0.12, -0.25, 1.65, 0.42, 1.2);
      monte.castShadow = false;

      por(geoCaixa, M.madeiraEscura, g, 0, 0.42, 0, 1.85, 0.98, 1.18);
      // tábuas da frente com tons alternados
      for (var t = 0; t < 3; t++) {
        por(geoCaixa, t % 2 ? M.madeira : M.madeiraEscura, g, 0, 0.18 + t * 0.32, 0.6, 1.8, 0.27, 0.045);
      }
      // tampa curva
      var tampa = por(new THREE.CylinderGeometry(0.59, 0.59, 1.85, 20), M.madeira, g,
        0, 0.92, 0, 0.74, 1, 1, 0, 0, Math.PI / 2);
      tampa.castShadow = true;
      // cintas douradas: frente, laterais e arco sobre a tampa
      [-0.64, 0, 0.64].forEach(function (px) {
        por(geoCaixa, M.ouro, g, px, 0.44, 0.615, 0.17, 0.98, 0.05);
        por(geoCaixa, M.ouro, g, px, 0.44, -0.615, 0.17, 0.98, 0.05);
        var arco = por(new THREE.TorusGeometry(0.6, 0.05, 8, 22, Math.PI), M.ouro, g,
          px, 0.92, 0, 1, 0.74, 1, 0, Math.PI / 2, 0);
        arco.castShadow = true;
      });
      [-0.945, 0.945].forEach(function (px) {
        por(geoCaixa, M.ouro, g, px, 0.44, 0, 0.05, 0.98, 0.17);
      });
      // cantoneiras
      [[-0.9, 0.56], [0.9, 0.56], [-0.9, -0.56], [0.9, -0.56]].forEach(function (c) {
        por(geoCaixa, M.ouro, g, c[0], 0.12, c[1], 0.16, 0.3, 0.16);
      });
      // fechadura
      por(geoCaixa, M.ouro, g, 0, 0.82, 0.66, 0.34, 0.42, 0.09);
      por(new THREE.TorusGeometry(0.13, 0.04, 8, 16), M.ferro, g, 0, 1.06, 0.66);
      por(geoCilindro, M.preto, g, 0, 0.86, 0.72, 0.055, 0.05, 0.055, Math.PI / 2, 0, 0);
      por(geoCaixa, M.preto, g, 0, 0.74, 0.72, 0.06, 0.14, 0.04);

      // moedas derramadas na areia
      var geoMoeda = new THREE.CylinderGeometry(0.14, 0.14, 0.035, 14);
      for (var m = 0; m < 26; m++) {
        var mx = entre(-1.15, 1.25);
        var mz = entre(0.75, 1.85);
        var pilha = Math.max(0, 0.16 - Math.abs(mx) * 0.1 - (mz - 0.75) * 0.12);
        por(geoMoeda, M.ouro, g, mx, 0.05 + rnd() * pilha, mz, 1, 1, 1,
          entre(-0.35, 0.35), rnd() * 3, entre(-0.35, 0.35)).castShadow = false;
      }
      // gemas brilhando entre as moedas
      var coresGema = [0xff4d6d, 0x2ee6c8, 0x9d6bff, 0x4db8ff];
      for (var gm = 0; gm < 7; gm++) {
        var cor = coresGema[gm % coresGema.length];
        var gema = por(new THREE.OctahedronGeometry(0.13, 0),
          util.mat(cor, { roughness: 0.2, metalness: 0.1, emissive: cor, emissiveIntensity: 0.55 }),
          g, entre(-1, 1.1), 0.16, entre(0.85, 1.6));
        gema.castShadow = false;
        gemas.push({ mesh: gema, fase: rnd() * 6.28 });
      }
      // colar de pérolas escapando da tampa
      for (var p = 0; p < 11; p++) {
        var tp = p / 10;
        por(geoEsferaBaixa, util.mat(0xfff4e0, { roughness: 0.35, metalness: 0.15 }), g,
          -0.85 + tp * 0.75,
          1.18 - Math.sin(tp * Math.PI) * 0.55 - tp * 0.35,
          0.55 + tp * 0.5,
          0.075, 0.075, 0.075).castShadow = false;
      }

      // brilho dourado + luzinha quente
      bauBrilho = new THREE.Sprite(new THREE.SpriteMaterial({
        map: texBrilho, color: 0xffd76a, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      bauBrilho.position.set(0, 1.05, 0.35);
      bauBrilho.scale.set(3.4, 3.4, 1);
      g.add(bauBrilho);
      bauLuz = new THREE.PointLight(0xffc95e, 5, 7, 1.8);
      bauLuz.position.set(0, 1.4, 0.7);
      g.add(bauLuz);

      // faíscas douradas subindo
      var total = 80;
      bauPosicoes = new Float32Array(total * 3);
      bauVelocidades = new Float32Array(total);
      for (var i = 0; i < total; i++) {
        bauPosicoes[i * 3] = entre(-1, 1);
        bauPosicoes[i * 3 + 1] = entre(0.5, 2.6);
        bauPosicoes[i * 3 + 2] = entre(-0.4, 1.1);
        bauVelocidades[i] = entre(0.25, 0.7);
      }
      var geoPart = new THREE.BufferGeometry();
      geoPart.setAttribute('position', new THREE.BufferAttribute(bauPosicoes, 3));
      bauParticulas = new THREE.Points(geoPart, new THREE.PointsMaterial({
        color: 0xffd76a, size: 0.13, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
      }));
      g.add(bauParticulas);

      colisores.push({ x: x, z: z, raio: 1.15 });
      pontosInteresse.push({ x: x, z: z, raio: 2.9, texto: 'Baú do tesouro! Está transbordando de ouro!' });
    })();

    /* bandeira pirata fincada ao lado do baú */
    var bandeira;
    var bandeiraBase;
    (function bandeiraPirata() {
      var g = new THREE.Group();
      g.position.set(4.35, soloY(4.35, -7.5), -7.5);
      g.rotation.y = 0.55;
      grupo.add(g);
      por(geoTronco, M.troncoEscuro, g, 0, 1.6, 0, 0.09, 3.25, 0.09, 0, 0, 0.05);
      por(geoEsferaBaixa, M.ouro, g, -0.16, 3.3, 0, 0.11, 0.11, 0.11);
      rochaLocal(g, 0.25, 0.12, 0.2, 0.34);
      rochaLocal(g, -0.3, 0.09, -0.15, 0.26);
      var geo = new THREE.PlaneGeometry(1.35, 0.85, 10, 5);
      geo.translate(0.68, 0, 0);
      bandeiraBase = geo.attributes.position.array.slice();
      bandeira = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        map: texBandeira, side: THREE.DoubleSide, roughness: 0.9
      }));
      bandeira.position.set(-0.1, 2.82, 0);
      bandeira.castShadow = true;
      g.add(bandeira);
      colisores.push({ x: 4.35, z: -7.5, raio: 0.3 });
      function rochaLocal(pai, x, y, z, esc) {
        por(geoRocha, M.rocha, pai, x, y, z, esc, esc * 0.7, esc, rnd(), rnd() * 3, 0);
      }
    })();

    /* baldinho e pazinha esquecidos perto do baú */
    (function balde() {
      var g = new THREE.Group();
      g.position.set(7.7, soloY(7.7, -4.5), -4.5);
      g.rotation.y = 0.7;
      grupo.add(g);
      por(new THREE.CylinderGeometry(0.34, 0.26, 0.52, 14), M.vermelho, g, 0, 0.27, 0);
      por(geoAnelPlano, util.mat(0xffd23f, { roughness: 0.7 }), g, 0, 0.54, 0, 0.35, 1, 0.35);
      por(geoCirculo, M.areiaClara, g, 0, 0.52, 0, 0.3, 1, 0.3);
      var alca = por(new THREE.TorusGeometry(0.32, 0.035, 6, 18, Math.PI),
        util.mat(0xffd23f, { roughness: 0.7 }), g, 0, 0.55, 0, 1, 1, 1, 0, 0.5, 0);
      alca.castShadow = true;
      // pazinha fincada na areia
      var pa = new THREE.Group();
      pa.position.set(0.62, 0, 0.3);
      pa.rotation.z = -0.5;
      g.add(pa);
      por(geoCilindro, util.mat(0xffd23f, { roughness: 0.7 }), pa, 0, 0.42, 0, 0.045, 0.55, 0.045);
      por(geoCaixa, M.teal, pa, 0, 0.1, 0, 0.24, 0.3, 0.05);
    })();

    /* ---------- barco a remo encalhado ---------- */
    (function barco() {
      var x = -9.5, z = 6.5, rot = 0.65;
      var g = new THREE.Group();
      g.position.set(x, 0.05, z);
      g.rotation.y = rot;
      g.rotation.z = 0.07;
      grupo.add(g);

      var casco = por(geoEsfera, M.madeira, g, 0, 0.42, 0, 1.18, 0.66, 2.75);
      casco.castShadow = true;
      // faixa pintada de verde-água no casco
      por(geoAnelPlano, M.teal, g, 0, 0.62, 0, 1.14, 1.6, 2.68);
      // interior e assoalho
      var interior = por(geoCirculo, util.mat(0x4a2f1a, { roughness: 1 }), g, 0, 0.84, 0, 0.95, 1, 2.42);
      interior.castShadow = false;
      por(geoCirculo, M.madeiraClara, g, 0, 0.86, 0, 0.78, 1, 2.1).castShadow = false;
      // borda
      por(geoAnelPlano, M.madeiraEscura, g, 0, 0.9, 0, 1.1, 1.5, 2.62);
      // bancos
      [-1.05, 0.1, 1.15].forEach(function (bz) {
        por(geoCaixa, M.madeiraClara, g, 0, 0.95, bz, 1.62, 0.11, 0.42);
        por(geoCaixa, M.troncoEscuro, g, -0.6, 0.78, bz, 0.12, 0.28, 0.34);
        por(geoCaixa, M.troncoEscuro, g, 0.6, 0.78, bz, 0.12, 0.28, 0.34);
      });
      // remos: um dentro, um apoiado na borda
      function remo(pai, px, py, pz, rx, ry, rz) {
        var r = new THREE.Group();
        r.position.set(px, py, pz);
        r.rotation.set(rx, ry, rz);
        pai.add(r);
        por(geoCilindro, M.madeiraClara, r, 0, 0, 0, 0.055, 2.5, 0.055, Math.PI / 2, 0, 0);
        por(geoCaixa, M.madeiraClara, r, 0, 0, 1.55, 0.3, 0.05, 0.75);
        por(geoEsferaBaixa, M.troncoEscuro, r, 0, 0, -1.28, 0.09, 0.09, 0.09);
        return r;
      }
      remo(g, -0.35, 1.02, -0.2, 0, 0.35, 0);
      remo(g, 1.25, 0.75, 0.9, 0.5, -0.5, 0.35);
      // rede de pesca enrolada + boias
      por(geoEsferaBaixa, util.mat(0xd8cdb4, { roughness: 1 }), g, 0.35, 1.0, -1.7, 0.55, 0.3, 0.55);
      por(geoEsferaBaixa, M.vermelho, g, -0.3, 1.05, -1.85, 0.17, 0.17, 0.17);
      por(geoEsferaBaixa, M.branco, g, 0.05, 1.08, -1.55, 0.15, 0.15, 0.15);
      // poste da popa com lamparina
      por(geoTronco, M.troncoEscuro, g, 0, 1.45, -2.45, 0.08, 1.5, 0.08, -0.25, 0, 0);
      por(geoCaixa, M.ferro, g, 0, 2.05, -2.68, 0.3, 0.4, 0.3);
      por(geoCaixa, util.mat(0xffc95e, { emissive: 0xff9d2e, emissiveIntensity: 0.9, roughness: 0.4 }),
        g, 0, 2.05, -2.68, 0.2, 0.28, 0.2);
      por(geoCone, M.ferro, g, 0, 2.36, -2.68, 0.28, 0.22, 0.28);

      // corda enrolada e âncora na areia ao lado
      var corda = new THREE.Group();
      corda.position.set(-7.2, 0.06, 9.3);
      grupo.add(corda);
      for (var ci = 0; ci < 3; ci++) {
        por(geoAnelPlano, M.corda, corda, 0, ci * 0.11, 0, 0.5 - ci * 0.07, 1.1, 0.5 - ci * 0.07);
      }
      var ancora = new THREE.Group();
      ancora.position.set(-11.8, 0.15, 9.6);
      ancora.rotation.set(0.4, 0.8, 1.25);
      grupo.add(ancora);
      por(geoCilindro, M.ferro, ancora, 0, 0, 0, 0.07, 1.25, 0.07);
      por(geoCilindro, M.ferro, ancora, 0, 0.45, 0, 0.06, 0.8, 0.06, 0, 0, Math.PI / 2);
      var arcoAncora = por(new THREE.TorusGeometry(0.42, 0.07, 8, 18, Math.PI), M.ferro, ancora,
        0, -0.55, 0, 1, 1, 1, 0, 0, Math.PI);
      arcoAncora.castShadow = true;
      por(geoCone, M.ferro, ancora, -0.42, -0.42, 0, 0.16, 0.34, 0.16, 0, 0, 0.7);
      por(geoCone, M.ferro, ancora, 0.42, -0.42, 0, 0.16, 0.34, 0.16, 0, 0, -0.7);

      [-1.45, 1.45].forEach(function (lz) {
        colisores.push({
          x: x + Math.sin(rot) * lz,
          z: z + Math.cos(rot) * lz,
          raio: 1.25
        });
      });
      pontosInteresse.push({ x: x, z: z, raio: 3.1, texto: 'Barco encalhado... cadê o capitão?' });
    })();

    /* barris e caixa de suprimentos */
    function barril(x, z, escala, deitado) {
      var g = new THREE.Group();
      g.position.set(x, deitado ? 0.46 * escala : 0, z);
      g.scale.setScalar(escala);
      if (deitado) g.rotation.z = Math.PI / 2;
      g.rotation.y = rnd() * 3;
      grupo.add(g);
      por(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 14), M.madeira, g, 0, 0.48, 0, 1.12, 1, 1.12);
      [-0.32, 0, 0.32].forEach(function (by) {
        por(geoAnelPlano, M.ferro, g, 0, 0.48 + by, 0, 0.49, 0.75, 0.49);
      });
      por(geoCirculo, M.madeiraClara, g, 0, 0.96, 0, 0.42, 1, 0.42);
      if (!deitado) colisores.push({ x: x, z: z, raio: 0.55 * escala });
      return g;
    }
    barril(-6.9, 8.2, 1, false);
    barril(-6.1, 9.1, 0.9, false);
    barril(-7.6, 9.4, 0.95, true);
    (function caixaSuprimentos() {
      var g = new THREE.Group();
      g.position.set(-5.9, 0, 7.4);
      g.rotation.y = 0.45;
      grupo.add(g);
      por(geoCaixa, M.madeira, g, 0, 0.42, 0, 0.95, 0.85, 0.95);
      [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]].forEach(function (c) {
        por(geoCaixa, M.troncoEscuro, g, c[0], 0.42, c[1], 0.11, 0.9, 0.11);
      });
      por(geoCaixa, M.troncoEscuro, g, 0, 0.88, 0, 1.02, 0.09, 1.02);
      // garrafa de rum (vazia, claro) em cima da caixa
      por(geoCilindro, util.mat(0x2e7d5b, { roughness: 0.25, transparent: true, opacity: 0.85 }),
        g, 0.22, 1.12, 0.15, 0.13, 0.42, 0.13);
      por(geoCilindro, util.mat(0x2e7d5b, { roughness: 0.25, transparent: true, opacity: 0.85 }),
        g, 0.22, 1.44, 0.15, 0.05, 0.24, 0.05);
      colisores.push({ x: -5.9, z: 7.4, raio: 0.7 });
    })();

    /* garrafa com mensagem na beira da água */
    (function garrafaMensagem() {
      var g = new THREE.Group();
      g.position.set(4.2, 0.14, 13.8);
      g.rotation.y = 0.9;
      grupo.add(g);
      var vidro = util.mat(0x3fae8a, { roughness: 0.2, transparent: true, opacity: 0.75 });
      por(geoCilindro, vidro, g, 0, 0, 0, 0.16, 0.72, 0.16, 0, 0, Math.PI / 2);
      por(geoCilindro, vidro, g, 0.48, 0, 0, 0.07, 0.3, 0.07, 0, 0, Math.PI / 2);
      por(geoCilindro, M.corda, g, 0.66, 0, 0, 0.075, 0.1, 0.075, 0, 0, Math.PI / 2);
      por(geoCilindro, util.mat(0xf7ecd2, { roughness: 1 }), g, -0.55, -0.05, 0.35, 0.09, 0.5, 0.09, Math.PI / 2, 0, 0.4);
    })();

    /* ---------- fogueira apagada ---------- */
    (function fogueira() {
      var x = -5, z = 3.5;
      var g = new THREE.Group();
      g.position.set(x, soloY(x, z), z);
      grupo.add(g);
      var cinzas = por(geoCirculo, util.mat(0xb9b3aa, { roughness: 1 }), g, 0, 0.04, 0, 0.95, 1, 0.95);
      cinzas.castShadow = false;
      por(geoEsferaBaixa, util.mat(0x8f8a82, { roughness: 1 }), g, 0, 0.02, 0, 0.55, 0.18, 0.55).castShadow = false;
      for (var i = 0; i < 10; i++) {
        var ang = (i / 10) * Math.PI * 2;
        por(geoRocha, i % 2 ? M.rocha : M.rochaEscura, g,
          Math.cos(ang) * 1.02, 0.16, Math.sin(ang) * 1.02,
          entre(0.24, 0.36), entre(0.18, 0.28), entre(0.24, 0.36), rnd(), rnd() * 3, rnd());
      }
      // troncos carbonizados cruzados, inclinados para o centro
      var cimaF = new THREE.Vector3(0, 1, 0);
      for (var t = 0; t < 5; t++) {
        var angT = (t / 5) * Math.PI * 2 + 0.3;
        var troncoF = por(geoCilindro, t % 2 ? M.carvao : M.troncoEscuro, g,
          Math.cos(angT) * 0.3, 0.18 + t * 0.035, Math.sin(angT) * 0.3,
          0.11, 1.05, 0.11);
        troncoF.quaternion.setFromUnitVectors(cimaF,
          new THREE.Vector3(-Math.cos(angT) * 0.88, 0.42, -Math.sin(angT) * 0.88).normalize());
      }
      // tripé com panelinha pendurada
      for (var p = 0; p < 3; p++) {
        var angP = (p / 3) * Math.PI * 2 + 0.5;
        var pernaF = por(geoCilindro, M.troncoEscuro, g,
          Math.cos(angP) * 0.48, 0.78, Math.sin(angP) * 0.48,
          0.05, 1.8, 0.05);
        pernaF.quaternion.setFromUnitVectors(cimaF,
          new THREE.Vector3(-Math.cos(angP) * 0.5, 1, -Math.sin(angP) * 0.5).normalize());
      }
      por(geoCilindro, M.ferro, g, 0, 1.18, 0, 0.03, 0.55, 0.03);
      por(geoEsferaBaixa, M.preto, g, 0, 0.78, 0, 0.34, 0.3, 0.34);
      por(geoAnelPlano, M.ferro, g, 0, 1.0, 0, 0.3, 0.8, 0.3);
      // troncos-banco e tocos em volta
      [[-1.9, 0.4, 1.35], [1.75, 0.9, -0.9]].forEach(function (banco) {
        var bancoG = new THREE.Group();
        bancoG.position.set(banco[0], 0.3, banco[1]);
        bancoG.rotation.y = banco[2];
        g.add(bancoG);
        por(geoCilindro, M.tronco, bancoG, 0, 0, 0, 0.3, 2.1, 0.3, 0, 0, Math.PI / 2);
        por(geoCirculo, M.madeiraClara, bancoG, 1.06, 0, 0, 0.29, 1, 0.29, 0, 0, -Math.PI / 2);
        por(geoCirculo, M.madeiraClara, bancoG, -1.06, 0, 0, 0.29, 1, 0.29, 0, 0, Math.PI / 2);
      });
      [[0.4, 2.0], [-1.2, -1.8]].forEach(function (toco) {
        por(geoCilindro, M.tronco, g, toco[0], 0.26, toco[1], 0.42, 0.52, 0.42);
        por(geoCirculo, M.madeiraClara, g, toco[0], 0.53, toco[1], 0.4, 1, 0.4).castShadow = false;
      });
      // fumacinha residual subindo
      for (var f = 0; f < 6; f++) {
        var fum = new THREE.Mesh(geoEsferaBaixa, new THREE.MeshStandardMaterial({
          color: 0xdfe6ea, transparent: true, opacity: 0.25, roughness: 1, depthWrite: false
        }));
        fum.position.set(0, 1, 0);
        g.add(fum);
        fumacas.push({ mesh: fum, fase: f / 6 });
      }
      colisores.push({ x: x, z: z, raio: 1.0 });
      pontosInteresse.push({ x: x, z: z, raio: 2.7, texto: 'Fogueira apagada. Alguém dormiu aqui ontem.' });
    })();

    /* ---------- guarda-sol, toalha e bola ---------- */
    var guardaSol;
    var bolaPraia;
    (function praia() {
      var g = new THREE.Group();
      g.position.set(5.6, 0, 8.6);
      grupo.add(g);
      guardaSol = new THREE.Group();
      guardaSol.rotation.z = 0.16;
      g.add(guardaSol);
      por(geoCilindro, M.branco, guardaSol, 0, 1.25, 0, 0.05, 2.6, 0.05);
      var copaSol = por(new THREE.ConeGeometry(1.85, 0.72, 18, 1, true),
        util.mat(0xffffff, { map: texGuardaSol, roughness: 0.85, side: THREE.DoubleSide }),
        guardaSol, 0, 2.62, 0);
      copaSol.castShadow = true;
      for (var i = 0; i < 18; i++) {
        var ang = (i / 18) * Math.PI * 2;
        por(geoEsferaBaixa, i % 2 ? M.branco : M.vermelho, guardaSol,
          Math.cos(ang) * 1.85, 2.27, Math.sin(ang) * 1.85, 0.09, 0.09, 0.09).castShadow = false;
      }
      por(geoEsferaBaixa, M.vermelho, guardaSol, 0, 3.05, 0, 0.11, 0.14, 0.11);

      var toalha = por(geoCaixa, util.mat(0xffffff, { map: texToalha, roughness: 1 }),
        g, 0.4, 0.045, 1.15, 1.5, 0.06, 2.3, 0, 0.35, 0);
      toalha.castShadow = false;
      bolaPraia = por(geoEsfera, util.mat(0xffffff, { map: texBola, roughness: 0.45 }),
        g, 1.55, 0.42, 0.6, 0.42, 0.42, 0.42, 0.4, 0.8, 0);
      // copo com canudinho na toalha
      por(new THREE.CylinderGeometry(0.11, 0.085, 0.3, 12),
        util.mat(0xff9d3f, { roughness: 0.35, transparent: true, opacity: 0.9 }),
        g, -0.15, 0.23, 1.5);
      por(geoCilindro, M.vermelho, g, -0.1, 0.48, 1.5, 0.025, 0.34, 0.025, 0, 0, -0.35);
      por(geoEsferaBaixa, util.mat(0xffd23f, { roughness: 0.6 }), g, -0.26, 0.4, 1.5, 0.09, 0.09, 0.04);
      colisores.push({ x: 5.6, z: 8.6, raio: 0.32 });
    })();

    /* ---------- conchas, estrelas-do-mar e pedrinhas ---------- */
    function estrelaDoMar(x, z, cor, escala) {
      var g = new THREE.Group();
      g.position.set(x, 0.07, z);
      g.rotation.y = rnd() * Math.PI * 2;
      g.scale.setScalar(escala);
      grupo.add(g);
      var mat = util.mat(cor, { roughness: 0.85 });
      por(geoEsferaBaixa, mat, g, 0, 0.03, 0, 0.2, 0.1, 0.2);
      for (var i = 0; i < 5; i++) {
        var ang = (i / 5) * Math.PI * 2;
        var suporte = new THREE.Group();
        suporte.rotation.y = -ang;
        g.add(suporte);
        por(geoCone, mat, suporte, 0.3, 0.02, 0, 0.09, 0.52, 0.13, 0, 0, -Math.PI / 2);
      }
      por(geoEsferaBaixa, M.branco, g, 0, 0.12, 0, 0.06, 0.05, 0.06);
      g.traverse(function (filho) { if (filho.isMesh) filho.castShadow = false; });
    }
    function concha(x, z, cor, escala) {
      var g = new THREE.Group();
      g.position.set(x, 0.05, z);
      g.rotation.y = rnd() * Math.PI * 2;
      g.scale.setScalar(escala);
      grupo.add(g);
      var mat = util.mat(cor, { roughness: 0.55 });
      if (rnd() > 0.5) {
        // concha em leque
        por(geoEsferaBaixa, mat, g, 0, 0.04, 0, 0.3, 0.11, 0.26);
        for (var i = -1; i <= 1; i++) {
          por(geoCaixa, M.branco, g, i * 0.13, 0.12, 0.02, 0.035, 0.04, 0.42, 0, i * 0.38, 0).castShadow = false;
        }
      } else {
        // caramujo espiral
        por(geoCone, mat, g, 0, 0.1, 0, 0.22, 0.5, 0.22, 0, 0, 1.9);
        por(geoEsferaBaixa, M.branco, g, 0.22, 0.1, 0, 0.16, 0.14, 0.16);
      }
      g.traverse(function (filho) { if (filho.isMesh) filho.castShadow = false; });
    }
    var coresConcha = [0xffc9d6, 0xfff1d6, 0xffb59d, 0xd6c9ff, 0xbfe8dd];
    var coresEstrela = [0xff8c42, 0xff6b9d, 0xb388ff, 0xff5252];
    var evitar = [
      [-9.5, 6.5, 3.4], [6, -6, 2.2], [-5, 3.5, 2.4], [5.6, 8.6, 2.2], [2.6, 5.4, 2], [0, 8, 2]
    ];
    function lugarLivre(x, z) {
      for (var i = 0; i < evitar.length; i++) {
        var dx = x - evitar[i][0];
        var dz = z - evitar[i][1];
        if (dx * dx + dz * dz < evitar[i][2] * evitar[i][2]) return false;
      }
      return true;
    }
    var postas = 0;
    var tentativas = 0;
    while (postas < 18 && tentativas < 160) {
      tentativas++;
      var angS = rnd() * Math.PI * 2;
      var raioS = entre(11.5, 16.8);
      var sx = Math.cos(angS) * raioS;
      var sz = Math.sin(angS) * raioS;
      if (!lugarLivre(sx, sz)) continue;
      if (postas % 3 === 0) estrelaDoMar(sx, sz, pegar(coresEstrela), entre(0.8, 1.25));
      else concha(sx, sz, pegar(coresConcha), entre(0.8, 1.3));
      postas++;
    }

    /* pedrinhas na beira (instanciadas) */
    (function pedrinhas() {
      var total = 80;
      var inst = new THREE.InstancedMesh(geoRocha,
        new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), total);
      var matriz = new THREE.Matrix4();
      var quat = new THREE.Quaternion();
      var euler = new THREE.Euler();
      var cores = [0x9aa0a6, 0xc9cdd1, 0xd8c49a, 0x8d9299, 0xe8dcc0];
      for (var i = 0; i < total; i++) {
        var ang = rnd() * Math.PI * 2;
        var raio = entre(14.2, 17.8);
        var esc = entre(0.09, 0.26);
        euler.set(rnd() * 3, rnd() * 3, rnd() * 3);
        quat.setFromEuler(euler);
        matriz.compose(
          new THREE.Vector3(Math.cos(ang) * raio, esc * 0.35, Math.sin(ang) * raio),
          quat,
          new THREE.Vector3(esc, esc * 0.65, esc)
        );
        inst.setMatrixAt(i, matriz);
        inst.setColorAt(i, new THREE.Color(pegar(cores)));
      }
      inst.receiveShadow = true;
      grupo.add(inst);
    })();

    /* tufos de grama e florzinhas no morro (instanciados) */
    (function gramaDetalhe() {
      var totalTufos = 190;
      var geoTufo = new THREE.ConeGeometry(0.17, 0.55, 5);
      geoTufo.translate(0, 0.26, 0);
      var tufos = new THREE.InstancedMesh(geoTufo,
        new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }), totalTufos);
      var matriz = new THREE.Matrix4();
      var quat = new THREE.Quaternion();
      var verdes = [0x3c9e44, 0x55bc52, 0x2f8f3a, 0x6cc763];
      var feitos = 0;
      var tent = 0;
      while (feitos < totalTufos && tent < 900) {
        tent++;
        var ang = rnd() * Math.PI * 2;
        var r = Math.sqrt(rnd()) * 0.96;
        var x = -0.5 + Math.cos(ang) * r * 9.6;
        var z = -3 + Math.sin(ang) * r * 8.1;
        if (!lugarLivre(x, z)) continue;
        quat.setFromEuler(new THREE.Euler(entre(-0.22, 0.22), rnd() * 3, entre(-0.22, 0.22)));
        var esc = entre(0.7, 1.5);
        matriz.compose(
          new THREE.Vector3(x, soloY(x, z) - 0.02, z),
          quat,
          new THREE.Vector3(esc, esc * entre(0.8, 1.4), esc)
        );
        tufos.setMatrixAt(feitos, matriz);
        tufos.setColorAt(feitos, new THREE.Color(pegar(verdes)));
        feitos++;
      }
      tufos.count = feitos;
      tufos.receiveShadow = true;
      grupo.add(tufos);

      var totalFlores = 70;
      var flores = new THREE.InstancedMesh(geoEsferaBaixa,
        new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true }), totalFlores);
      var coresFlor = [0xff6b9d, 0xffd23f, 0xffffff, 0xb388ff, 0xff8c42];
      feitos = 0;
      tent = 0;
      while (feitos < totalFlores && tent < 500) {
        tent++;
        var angF = rnd() * Math.PI * 2;
        var rF = Math.sqrt(rnd()) * 0.92;
        var xf = -0.5 + Math.cos(angF) * rF * 9.4;
        var zf = -3 + Math.sin(angF) * rF * 7.9;
        if (!lugarLivre(xf, zf)) continue;
        quat.identity();
        var escF = entre(0.07, 0.12);
        matriz.compose(
          new THREE.Vector3(xf, soloY(xf, zf) + 0.17, zf),
          quat,
          new THREE.Vector3(escF, escF * 0.8, escF)
        );
        flores.setMatrixAt(feitos, matriz);
        flores.setColorAt(feitos, new THREE.Color(pegar(coresFlor)));
        feitos++;
      }
      flores.count = feitos;
      grupo.add(flores);
    })();

    /* ---------- caranguejo apressado ---------- */
    var caranguejo;
    (function montarCaranguejo() {
      var g = new THREE.Group();
      grupo.add(g);
      var matCorpo = util.mat(0xf2542d, { roughness: 0.65 });
      var matClaro = util.mat(0xff8c5a, { roughness: 0.65 });
      por(geoEsfera, matCorpo, g, 0, 0.3, 0, 0.52, 0.34, 0.42);
      por(geoEsfera, matClaro, g, 0, 0.24, 0.24, 0.4, 0.24, 0.26);
      // bochechas
      por(geoEsferaBaixa, util.mat(0xffa8b8, { roughness: 0.8 }), g, -0.34, 0.32, 0.36, 0.11, 0.08, 0.05);
      por(geoEsferaBaixa, util.mat(0xffa8b8, { roughness: 0.8 }), g, 0.34, 0.32, 0.36, 0.11, 0.08, 0.05);
      // olhinhos no talo
      var olhos = [];
      [-0.17, 0.17].forEach(function (ex) {
        por(geoCilindro, matCorpo, g, ex, 0.62, 0.22, 0.045, 0.34, 0.045, -0.25, 0, ex > 0 ? -0.2 : 0.2);
        var olho = new THREE.Group();
        olho.position.set(ex * 1.25, 0.82, 0.3);
        g.add(olho);
        por(geoEsferaBaixa, M.branco, olho, 0, 0, 0, 0.13, 0.15, 0.13);
        var pupila = por(geoEsferaBaixa, M.preto, olho, 0, 0.02, 0.1, 0.065, 0.08, 0.05);
        por(geoEsferaBaixa, M.branco, olho, 0.03, 0.06, 0.14, 0.025, 0.025, 0.02).castShadow = false;
        olhos.push(pupila);
      });
      // garras
      var garras = [];
      [-1, 1].forEach(function (lado) {
        var garra = new THREE.Group();
        garra.position.set(lado * 0.55, 0.34, 0.34);
        g.add(garra);
        por(geoCilindro, matCorpo, garra, lado * 0.14, 0.02, 0.08, 0.09, 0.42, 0.09, 1.1, 0, lado * 0.7);
        por(geoEsfera, matCorpo, garra, lado * 0.3, 0.16, 0.3, 0.24, 0.3, 0.2);
        por(geoCone, matClaro, garra, lado * 0.36, 0.38, 0.36, 0.13, 0.34, 0.13, 0.5, 0, lado * -0.35);
        por(geoCone, matClaro, garra, lado * 0.18, 0.4, 0.4, 0.1, 0.28, 0.1, 0.5, 0, lado * 0.45);
        garras.push(garra);
      });
      // perninhas
      var pernas = [];
      [-1, 1].forEach(function (lado) {
        for (var i = 0; i < 3; i++) {
          var perna = por(geoCilindro, matCorpo, g,
            lado * 0.62, 0.2, -0.22 + i * 0.24,
            0.05, 0.62, 0.05, (i - 1) * 0.45, 0, lado * 1.15);
          pernas.push({ mesh: perna, baseX: (i - 1) * 0.45, fase: i * 1.1 + (lado > 0 ? 1.6 : 0) });
        }
      });
      caranguejo = { grupo: g, pernas: pernas, garras: garras, olhos: olhos, centroX: -6.2, centroZ: 12.4 };
      g.position.set(caranguejo.centroX, 0, caranguejo.centroZ);
      pontosInteresse.push({ x: -6.2, z: 12.4, raio: 2.4, texto: 'Um caranguejo apressado! Pra onde ele vai?' });
    })();

    /* ---------- nuvens fofas ---------- */
    function nuvem(x, y, z, escala, velocidade) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(escala);
      grupo.add(g);
      var bolas = [
        [0, 0, 0, 2.2], [-1.9, -0.25, 0.3, 1.5], [1.9, -0.2, -0.2, 1.6],
        [-0.8, 0.55, -0.4, 1.4], [0.9, 0.6, 0.4, 1.45], [3.1, -0.45, 0.2, 1.05]
      ];
      bolas.forEach(function (b) {
        var m = por(geoEsferaBaixa, M.nuvem, g, b[0], b[1], b[2], b[3], b[3] * 0.52, b[3] * 0.8);
        m.castShadow = false;
        m.receiveShadow = false;
      });
      nuvens.push({ grupo: g, velocidade: velocidade });
    }
    nuvem(-26, 24, -34, 1.25, 0.55);
    nuvem(14, 28, -44, 1.5, 0.42);
    nuvem(38, 22, -18, 1.0, 0.68);
    nuvem(-42, 27, 6, 1.35, 0.48);
    nuvem(6, 31, 30, 1.15, 0.6);
    nuvem(-14, 25, 42, 0.95, 0.75);
    nuvem(48, 29, 22, 1.4, 0.4);

    /* ---------- gaivotas ---------- */
    function gaivota(raio, altura, velocidade, fase, escala) {
      var g = new THREE.Group();
      g.scale.setScalar(escala);
      grupo.add(g);
      por(geoEsfera, M.branco, g, 0, 0, 0, 0.3, 0.26, 0.72);
      por(geoEsferaBaixa, util.mat(0xdfe7ec, { roughness: 0.9 }), g, 0, 0.1, -0.25, 0.27, 0.16, 0.5);
      por(geoEsferaBaixa, M.branco, g, 0, 0.14, 0.66, 0.23, 0.23, 0.23);
      por(geoCone, M.laranja, g, 0, 0.1, 1.02, 0.09, 0.42, 0.09, Math.PI / 2, 0, 0);
      [-0.13, 0.13].forEach(function (ex) {
        por(geoEsferaBaixa, M.preto, g, ex, 0.2, 0.8, 0.045, 0.045, 0.045).castShadow = false;
      });
      por(geoCaixa, util.mat(0xdfe7ec, { roughness: 0.9 }), g, 0, 0.05, -0.85, 0.5, 0.05, 0.42, -0.18, 0, 0);
      // pezinhos laranja recolhidos
      por(geoCilindro, M.laranja, g, -0.1, -0.24, -0.25, 0.035, 0.4, 0.035, Math.PI / 2.3, 0, 0);
      por(geoCilindro, M.laranja, g, 0.1, -0.24, -0.25, 0.035, 0.4, 0.035, Math.PI / 2.3, 0, 0);

      var geoAsa = new THREE.ConeGeometry(0.3, 1.65, 6);
      geoAsa.translate(0, 0.82, 0);
      geoAsa.rotateZ(-Math.PI / 2); // aponta para +X
      var posAsa = geoAsa.attributes.position;
      for (var i = 0; i < posAsa.count; i++) {
        posAsa.setZ(i, posAsa.getZ(i) * 0.3 - Math.abs(posAsa.getX(i)) * 0.16);
      }
      geoAsa.computeVertexNormals();
      var matAsa = util.mat(0xf4f8fa, { roughness: 0.9, side: THREE.DoubleSide });
      var asaD = new THREE.Group();
      asaD.position.set(0.2, 0.14, 0.05);
      g.add(asaD);
      por(geoAsa, matAsa, asaD, 0, 0, 0);
      por(geoEsferaBaixa, util.mat(0x9fb4c0, { roughness: 0.9 }), asaD, 1.5, 0, -0.24, 0.22, 0.06, 0.16);
      var asaE = new THREE.Group();
      asaE.position.set(-0.2, 0.14, 0.05);
      asaE.rotation.y = Math.PI;
      g.add(asaE);
      por(geoAsa, matAsa, asaE, 0, 0, 0);
      por(geoEsferaBaixa, util.mat(0x9fb4c0, { roughness: 0.9 }), asaE, 1.5, 0, -0.24, 0.22, 0.06, 0.16);

      g.traverse(function (filho) { if (filho.isMesh) filho.castShadow = false; });
      gaivotas.push({
        grupo: g, asaD: asaD, asaE: asaE,
        raio: raio, altura: altura, velocidade: velocidade, angulo: fase, fase: fase * 3.1
      });
    }
    gaivota(15, 13.5, 0.16, 0.4, 1);
    gaivota(19, 16, -0.12, 2.6, 1.15);
    gaivota(12.5, 11.5, 0.21, 4.4, 0.85);
    gaivota(23, 18.5, 0.1, 5.5, 1.25);

    /* ---------- ilhotas distantes e veleiro ---------- */
    function ilhota(x, z, escala, rot) {
      var g = new THREE.Group();
      g.position.set(x, -0.35, z);
      g.rotation.y = rot;
      g.scale.setScalar(escala);
      grupo.add(g);
      var base = por(new THREE.CylinderGeometry(9, 6.5, 1.6, 24), M.areiaLado, g, 0, 0.2, 0);
      base.castShadow = false;
      var topo = por(geoEsfera, M.grama, g, 0, 0.1, 0, 7.2, 1.7, 6.2);
      topo.castShadow = false;
      // palmeirinhas da ilhota (sem colisor, é só cenário)
      [[-2.5, -1, -0.7, -0.4], [2.2, 0.8, 0.8, 0.3], [0.2, -2.6, 0.1, -1]].forEach(function (p) {
        var pal = palmeira(0, 0, 6, p[2], p[3], 1.8, 0.95, false, true);
        grupo.remove(pal);
        pal.position.set(p[0], 1.15, p[1]);
        g.add(pal);
      });
      por(geoRocha, M.rocha, g, 6.8, 0.5, 2.5, 1.5, 1, 1.3, 0.4, 1.2, 0.2);
      g.traverse(function (filho) { if (filho.isMesh) filho.castShadow = false; });
    }
    ilhota(-58, -50, 1.15, 0.6);
    ilhota(66, -40, 0.9, 2.1);
    ilhota(-72, 26, 0.75, 4.0);

    var veleiro;
    (function montarVeleiro() {
      var g = new THREE.Group();
      grupo.add(g);
      por(geoEsfera, M.madeiraEscura, g, 0, 0.3, 0, 1.05, 0.6, 2.9);
      por(geoAnelPlano, M.vermelho, g, 0, 0.62, 0, 1.0, 1.4, 2.8);
      por(geoCaixa, M.madeiraClara, g, 0, 0.82, -0.5, 1.3, 0.35, 1.6);
      por(geoCilindro, M.troncoEscuro, g, 0, 3.1, 0.35, 0.09, 5.2, 0.09);
      function vela(largura, altura, px, py, pz, virada, cor) {
        var forma = new THREE.Shape();
        forma.moveTo(0, 0);
        forma.lineTo(0, altura);
        forma.quadraticCurveTo(largura * 0.75, altura * 0.45, largura, 0.12);
        forma.lineTo(0, 0);
        var geo = new THREE.ShapeGeometry(forma, 8);
        var m = new THREE.Mesh(geo, util.mat(cor, { roughness: 0.9, side: THREE.DoubleSide }));
        m.position.set(px, py, pz);
        m.rotation.y = virada;
        g.add(m);
        return m;
      }
      vela(2.5, 4.3, 0.06, 1.05, 0.3, Math.PI / 2, 0xfff6e8);
      vela(1.7, 3.4, -0.06, 1.05, 0.42, -Math.PI / 2, 0xffe3c2);
      por(geoCaixa, M.vermelho, g, 0.32, 5.85, 0.35, 0.68, 0.3, 0.04);
      g.traverse(function (filho) { if (filho.isMesh) filho.castShadow = false; });
      veleiro = { grupo: g, angulo: 2.35, raio: 54 };
    })();

    /* ---------- animação ---------- */
    var alvoGaivota = new THREE.Vector3();

    function atualizar(t, dt) {
      dt = dt || 0.016;

      // ondas do mar
      for (var i = 0; i < posMar.count; i++) {
        var vx = baseMarX[i];
        var vz = baseMarZ[i];
        posMar.setY(i, forcaMar[i] * (
          Math.sin(vx * 0.16 + t * 1.15) * 0.14 +
          Math.cos(vz * 0.13 - t * 0.9) * 0.12 +
          Math.sin((vx + vz) * 0.07 + t * 0.55) * 0.1
        ));
      }
      posMar.needsUpdate = true;
      geoMar.computeVertexNormals();

      // espuma respirando na beira
      var pulso = Math.sin(t * 1.25);
      espuma1.scale.setScalar(1 + pulso * 0.016);
      espuma1.material.opacity = 0.58 + pulso * 0.2;
      espuma2.scale.setScalar(1 - pulso * 0.02);
      espuma2.material.opacity = 0.32 - pulso * 0.13;
      arcosEspuma.rotation.y = t * 0.03;
      ondinhas.forEach(function (ond) {
        var s = ond.escala * (1 + Math.sin(t * 1.4 + ond.fase) * 0.16);
        ond.mesh.scale.set(s, 1, s * 0.55);
        ond.mesh.position.y = -0.1 + Math.sin(t * 1.1 + ond.fase) * 0.07;
      });

      // palmeiras e árvores balançando na brisa
      copas.forEach(function (copa) {
        copa.grupo.rotation.z = Math.sin(t * copa.vel + copa.fase) * 0.05;
        copa.grupo.rotation.x = Math.cos(t * copa.vel * 0.83 + copa.fase) * 0.04;
      });
      copasArvore.forEach(function (copa) {
        copa.grupo.rotation.z = Math.sin(t * 0.7 + copa.fase) * 0.018;
      });
      guardaSol.rotation.z = 0.16 + Math.sin(t * 0.9) * 0.02;
      bolaPraia.rotation.x = 0.4 + Math.sin(t * 0.6) * 0.08;

      // bandeira pirata tremulando
      var posBand = bandeira.geometry.attributes.position;
      for (var b = 0; b < posBand.count; b++) {
        var bx = bandeiraBase[b * 3];
        var fator = bx / 1.35;
        posBand.setZ(b, Math.sin(bx * 4.6 - t * 7) * 0.11 * fator);
        posBand.setY(b, bandeiraBase[b * 3 + 1] + Math.sin(bx * 3.2 - t * 5.2) * 0.045 * fator);
      }
      posBand.needsUpdate = true;
      bandeira.geometry.computeVertexNormals();

      // baú: brilho pulsante, faíscas subindo, gemas cintilando
      var brilhoPulso = 0.5 + Math.sin(t * 2.6) * 0.5;
      bauBrilho.material.opacity = 0.38 + brilhoPulso * 0.3;
      var escalaBrilho = 3.15 + brilhoPulso * 0.55;
      bauBrilho.scale.set(escalaBrilho, escalaBrilho, 1);
      bauLuz.intensity = 3.6 + brilhoPulso * 2.6;
      bauParticulas.material.opacity = 0.65 + brilhoPulso * 0.35;
      for (var p = 0; p < bauVelocidades.length; p++) {
        var py = bauPosicoes[p * 3 + 1] + bauVelocidades[p] * dt;
        if (py > 2.9) py = 0.55;
        bauPosicoes[p * 3 + 1] = py;
        bauPosicoes[p * 3] += Math.sin(t * 2.2 + p * 1.7) * 0.12 * dt;
      }
      bauParticulas.geometry.attributes.position.needsUpdate = true;
      gemas.forEach(function (gema) {
        var s = 1 + Math.sin(t * 3.4 + gema.fase) * 0.22;
        gema.mesh.scale.setScalar(s);
        gema.mesh.rotation.y = t * 0.9 + gema.fase;
      });

      // fumacinha da fogueira
      fumacas.forEach(function (fum) {
        var prog = (t * 0.13 + fum.fase) % 1;
        fum.mesh.position.set(
          Math.sin((prog * 5) + fum.fase * 9) * 0.22 + prog * 0.85,
          1.05 + prog * 2.1,
          Math.cos(prog * 4 + fum.fase * 7) * 0.18
        );
        var esc = 0.32 + prog * 0.95;
        fum.mesh.scale.set(esc, esc * 0.8, esc);
        fum.mesh.material.opacity = 0.26 * (1 - prog) * Math.min(1, prog * 6);
      });

      // caranguejo andando de ladinho
      var cg = caranguejo.grupo;
      var ida = Math.sin(t * 0.42);
      cg.position.x = caranguejo.centroX + ida * 2.1;
      cg.position.z = caranguejo.centroZ + Math.cos(t * 0.42) * 0.45;
      cg.position.y = Math.abs(Math.sin(t * 7.5)) * 0.045;
      cg.rotation.y = 0.12 + Math.cos(t * 0.42) * 0.22;
      cg.rotation.z = Math.sin(t * 7.5) * 0.045;
      caranguejo.pernas.forEach(function (perna) {
        perna.mesh.rotation.x = perna.baseX + Math.sin(t * 11 + perna.fase) * 0.34;
      });
      caranguejo.garras[0].rotation.x = Math.sin(t * 3.1) * 0.18 - 0.08;
      caranguejo.garras[1].rotation.x = Math.cos(t * 2.7) * 0.18 - 0.08;
      caranguejo.olhos.forEach(function (pupila) {
        pupila.position.x = Math.sin(t * 0.9) * 0.045;
      });

      // gaivotas em círculo, asas batendo
      gaivotas.forEach(function (gav) {
        gav.angulo += dt * gav.velocidade;
        var gx = Math.cos(gav.angulo) * gav.raio;
        var gz = Math.sin(gav.angulo) * gav.raio;
        var gy = gav.altura + Math.sin(t * 0.8 + gav.fase) * 0.7;
        gav.grupo.position.set(gx, gy, gz);
        var sinal = gav.velocidade > 0 ? 1 : -1;
        alvoGaivota.set(
          Math.cos(gav.angulo + 0.08 * sinal) * gav.raio,
          gy + Math.cos(t * 0.8 + gav.fase) * 0.12,
          Math.sin(gav.angulo + 0.08 * sinal) * gav.raio
        );
        gav.grupo.lookAt(alvoGaivota);
        var batida = Math.sin(t * 7.5 + gav.fase) * 0.62;
        gav.asaD.rotation.z = batida;
        gav.asaE.rotation.z = batida;
        gav.grupo.rotation.z += sinal * 0.22; // inclina na curva
      });

      // nuvens derivando
      nuvens.forEach(function (nuv) {
        nuv.grupo.position.x += dt * nuv.velocidade;
        if (nuv.grupo.position.x > 78) nuv.grupo.position.x = -78;
      });

      // veleiro distante contornando a ilha
      veleiro.angulo += dt * 0.016;
      var vx2 = Math.cos(veleiro.angulo) * veleiro.raio;
      var vz2 = Math.sin(veleiro.angulo) * veleiro.raio;
      veleiro.grupo.position.set(vx2, -0.18 + Math.sin(t * 0.9) * 0.14, vz2);
      alvoGaivota.set(
        Math.cos(veleiro.angulo + 0.05) * veleiro.raio,
        veleiro.grupo.position.y,
        Math.sin(veleiro.angulo + 0.05) * veleiro.raio
      );
      veleiro.grupo.lookAt(alvoGaivota);
      veleiro.grupo.rotation.z += Math.sin(t * 0.8) * 0.045;
    }

    return {
      grupo: grupo,
      spawn: { x: 0, z: 8, rotY: Math.PI },
      limites: { raio: 17 },
      colisores: colisores,
      pontosInteresse: pontosInteresse,
      ceu: 0x7ec8e8,
      neblina: { cor: 0xbfe6f2, perto: 40, longe: 110 },
      atualizar: atualizar
    };
  }
};
