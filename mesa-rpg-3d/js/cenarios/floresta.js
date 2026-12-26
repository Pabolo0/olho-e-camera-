// Cenário: Floresta Sussurrante — floresta mágica de fim de tarde.
// Sem assets externos: tudo é geometria primitiva + textura desenhada em canvas.
// A distribuição usa semente fixa, então a cena nasce igual em toda sessão
// (caminho, spawn e clareiras sempre livres).
window.CENARIOS = window.CENARIOS || {};

window.CENARIOS['floresta'] = {
  nome: 'Floresta',
  construir: function (THREE, util) {
    var grupo = new THREE.Group();
    var colisores = [];
    var animados = {
      copas: [],        // { grupo, fase, forca }
      borboletas: [],   // { grupo, asaE, asaD, centro, raio, altura, velocidade, fase }
      aneisLago: [],    // { mesh, fase }
      raios: [],        // { material, opacidade, fase }
      lanternas: [],    // { material, fase }
      cogumelosBrilho: [] // materiais emissivos pulsantes
    };

    // ---------- aleatório com semente (cena estável) ----------
    var semente = 987654321;
    function rng() {
      semente |= 0; semente = (semente + 0x6D2B79F5) | 0;
      var t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function faixa(min, max) { return min + rng() * (max - min); }
    function escolherLocal(lista) { return lista[Math.floor(rng() * lista.length)]; }

    // ---------- geografia da cena ----------
    var SPAWN = { x: 0, z: 10 };
    var CLAREIRA = { x: 0, z: -8 };          // cogumelos gigantes
    var LAGO = { x: 13.5, z: 3.5, rx: 4.6, rz: 3.4 };
    var TRONCO_CAIDO = { x: -10, z: 5 };
    // Caminho de terra sinuoso, do sul (entrada) ao norte, passando
    // pelo spawn e pela clareira dos cogumelos.
    var CAMINHO = [
      { x: 3.2, z: 38 }, { x: 1.6, z: 24 }, { x: 0, z: 12 },
      { x: -1.8, z: 3 }, { x: 0, z: -8 }, { x: 2.6, z: -18 },
      { x: 1.2, z: -38 }
    ];

    function distSegmento(px, pz, a, b) {
      var dx = b.x - a.x, dz = b.z - a.z;
      var comp2 = dx * dx + dz * dz;
      var t = comp2 === 0 ? 0 : ((px - a.x) * dx + (pz - a.z) * dz) / comp2;
      t = Math.max(0, Math.min(1, t));
      var qx = a.x + t * dx, qz = a.z + t * dz;
      return Math.hypot(px - qx, pz - qz);
    }
    function distCaminho(x, z) {
      var menor = Infinity;
      for (var i = 0; i < CAMINHO.length - 1; i++) {
        menor = Math.min(menor, distSegmento(x, z, CAMINHO[i], CAMINHO[i + 1]));
      }
      return menor;
    }
    function dist(x, z, p) { return Math.hypot(x - p.x, z - p.z); }
    // Ponto livre para plantar algo: longe do caminho, do spawn,
    // da clareira e de dentro do lago.
    function lugarLivre(x, z, margemCaminho) {
      if (distCaminho(x, z) < margemCaminho) return false;
      if (dist(x, z, SPAWN) < 4.5) return false;
      if (dist(x, z, CLAREIRA) < 5.4) return false;
      var ex = (x - LAGO.x) / (LAGO.rx + 1.2), ez = (z - LAGO.z) / (LAGO.rz + 1.2);
      if (ex * ex + ez * ez < 1) return false;
      return true;
    }

    // ---------- geometrias e materiais compartilhados ----------
    var geoTronco = new THREE.CylinderGeometry(0.62, 1, 1, 7);   // afunilado, escala por árvore
    var geoCopa = new THREE.IcosahedronGeometry(1, 0);
    var geoCone = new THREE.ConeGeometry(1, 1, 8);
    var geoPedra = new THREE.DodecahedronGeometry(1, 0);
    var geoEsfera = new THREE.SphereGeometry(1, 10, 8);
    var geoGalho = new THREE.CylinderGeometry(0.35, 0.6, 1, 5);

    var VERDES_COPA = [0x3e7d32, 0x4c9141, 0x2f6b2e, 0x5da24a, 0x6fae4e, 0x35705a];
    var VERDES_PINHEIRO = [0x1f5138, 0x265c3e, 0x1a4630];
    var ROSAS_FLOR = [0xf2a7c3, 0xef8fb5, 0xf7c3d9];
    var TRONCOS = [0x6b4a2f, 0x7a5636, 0x5d3f28];

    function sombra(mesh, projetar, receber) {
      mesh.castShadow = !!projetar;
      mesh.receiveShadow = !!receber;
      return mesh;
    }

    // ---------- luz de fim de tarde ----------
    var sol = new THREE.DirectionalLight(0xffb36b, 2.1);
    sol.position.set(-24, 19, 9); // sol baixo, vindo do oeste
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.camera.left = -32;
    sol.shadow.camera.right = 32;
    sol.shadow.camera.top = 32;
    sol.shadow.camera.bottom = -32;
    sol.shadow.camera.near = 1;
    sol.shadow.camera.far = 80;
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.03;
    grupo.add(sol);
    grupo.add(sol.target);

    var ambiente = new THREE.HemisphereLight(0xbfe0f2, 0x4a7a3a, 0.85);
    grupo.add(ambiente);

    // Brilho quente pontual na clareira e na entrada (lanternas).
    function luzQuente(x, y, z, intensidade) {
      var luz = new THREE.PointLight(0xffc37a, intensidade, 11, 1.8);
      luz.position.set(x, y, z);
      grupo.add(luz);
      return luz;
    }
    var luzClareira = luzQuente(CLAREIRA.x, 2.4, CLAREIRA.z, 14);
    var luzEntrada = luzQuente(2.5, 2.2, 7.6, 9);

    // ---------- chão com textura pintada ----------
    var RAIO_CHAO = 38;
    var texturaChao = util.texturaCanvas(1024, 1024, function (ctx, w, h) {
      var W = w || 1024, H = h || 1024;
      function px(x) { return (x / (RAIO_CHAO * 2) + 0.5) * W; }
      function pz(z) { return (z / (RAIO_CHAO * 2) + 0.5) * H; }
      function escala(v) { return v / (RAIO_CHAO * 2) * W; }

      // Base: verde que escurece rumo à mata fechada da borda.
      var grad = ctx.createRadialGradient(W / 2, H / 2, escala(4), W / 2, H / 2, escala(RAIO_CHAO));
      grad.addColorStop(0, '#5d9c46');
      grad.addColorStop(0.55, '#4c8a3c');
      grad.addColorStop(1, '#2e5c2c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Manchas de grama em vários tons.
      var tons = ['#67a84e', '#558f3e', '#71b356', '#47803a', '#7fae4a', '#3f7a38'];
      for (var i = 0; i < 900; i++) {
        ctx.fillStyle = tons[Math.floor(rng() * tons.length)];
        ctx.globalAlpha = faixa(0.12, 0.4);
        ctx.beginPath();
        ctx.ellipse(rng() * W, rng() * H, faixa(6, 42), faixa(4, 22), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Clareira dos cogumelos: terra macia com musgo.
      ctx.fillStyle = '#7a9a4e';
      ctx.beginPath();
      ctx.ellipse(px(CLAREIRA.x), pz(CLAREIRA.z), escala(5.2), escala(5.2), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6f45';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(px(CLAREIRA.x), pz(CLAREIRA.z), escala(3.4), escala(3.4), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Margem de areia do lago (a água é um mesh por cima).
      ctx.fillStyle = '#c9b083';
      ctx.beginPath();
      ctx.ellipse(px(LAGO.x), pz(LAGO.z), escala(LAGO.rx + 0.9), escala(LAGO.rz + 0.9), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b39a68';
      ctx.beginPath();
      ctx.ellipse(px(LAGO.x), pz(LAGO.z), escala(LAGO.rx + 0.35), escala(LAGO.rz + 0.35), 0, 0, Math.PI * 2);
      ctx.fill();

      // Caminho de terra sinuoso: borda escura, miolo claro, pedrinhas.
      function tracarCaminho(largura, cor, alfa) {
        ctx.strokeStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.lineWidth = escala(largura);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px(CAMINHO[0].x), pz(CAMINHO[0].z));
        for (var j = 1; j < CAMINHO.length - 1; j++) {
          var mx = (CAMINHO[j].x + CAMINHO[j + 1].x) / 2;
          var mz = (CAMINHO[j].z + CAMINHO[j + 1].z) / 2;
          ctx.quadraticCurveTo(px(CAMINHO[j].x), pz(CAMINHO[j].z), px(mx), pz(mz));
        }
        ctx.lineTo(px(CAMINHO[CAMINHO.length - 1].x), pz(CAMINHO[CAMINHO.length - 1].z));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      tracarCaminho(3.1, '#6e5636', 0.9);
      tracarCaminho(2.5, '#9a7a4e', 1);
      tracarCaminho(1.7, '#b08d5a', 1);
      tracarCaminho(0.8, '#c2a06e', 0.7);

      // Pedrinhas e torrões espalhados pelo caminho.
      for (var k = 0; k < 260; k++) {
        var seg = Math.floor(rng() * (CAMINHO.length - 1));
        var t = rng();
        var cx = CAMINHO[seg].x + (CAMINHO[seg + 1].x - CAMINHO[seg].x) * t + faixa(-1.1, 1.1);
        var cz = CAMINHO[seg].z + (CAMINHO[seg + 1].z - CAMINHO[seg].z) * t + faixa(-1.1, 1.1);
        ctx.fillStyle = rng() < 0.5 ? '#8a6f45' : '#cbb086';
        ctx.globalAlpha = faixa(0.35, 0.8);
        ctx.beginPath();
        ctx.ellipse(px(cx), pz(cz), faixa(1.5, 4.5), faixa(1, 3), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Fios de grama desenhados (detalhe fino por cima de tudo).
      ctx.strokeStyle = '#6fae4e';
      ctx.lineWidth = 1.4;
      for (var g = 0; g < 1600; g++) {
        var gx = rng() * W, gy = rng() * H;
        ctx.globalAlpha = faixa(0.25, 0.65);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + faixa(-3, 3), gy - faixa(3, 8));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    if (texturaChao && THREE.SRGBColorSpace) texturaChao.colorSpace = THREE.SRGBColorSpace;

    var chao = new THREE.Mesh(
      new THREE.CircleGeometry(RAIO_CHAO, 48),
      new THREE.MeshStandardMaterial({ map: texturaChao, roughness: 1, metalness: 0 })
    );
    chao.rotation.x = -Math.PI / 2;
    chao.receiveShadow = true;
    grupo.add(chao);

    // Tapete escuro até o horizonte, para a borda do círculo não aparecer.
    var horizonte = new THREE.Mesh(
      new THREE.CircleGeometry(90, 32),
      util.mat(0x2c5529, { roughness: 1 })
    );
    horizonte.rotation.x = -Math.PI / 2;
    horizonte.position.y = -0.05;
    grupo.add(horizonte);

    // ---------- árvores ----------
    var arvoresPlantadas = []; // {x, z} para não amontoar

    function copaFolhosa(pai, alturaBase, tamanho, florida) {
      var copa = new THREE.Group();
      copa.position.y = alturaBase;
      var bolas = 3;
      for (var i = 0; i < bolas; i++) {
        var cor = florida && i === 0 ? escolherLocal(ROSAS_FLOR) : escolherLocal(VERDES_COPA);
        if (florida && i > 0 && rng() < 0.45) cor = escolherLocal(ROSAS_FLOR);
        var bola = new THREE.Mesh(geoCopa, util.mat(cor, { roughness: 0.95 }));
        var r = tamanho * (i === 0 ? faixa(1.05, 1.3) : faixa(0.65, 0.9));
        bola.scale.set(r, r * faixa(0.82, 0.95), r);
        bola.position.set(
          i === 0 ? 0 : faixa(-0.85, 0.85) * tamanho,
          i === 0 ? tamanho * 0.55 : faixa(0.1, 0.75) * tamanho,
          i === 0 ? 0 : faixa(-0.85, 0.85) * tamanho
        );
        bola.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
        sombra(bola, true, false);
        copa.add(bola);
      }
      pai.add(copa);
      animados.copas.push({ grupo: copa, fase: rng() * Math.PI * 2, forca: faixa(0.012, 0.026) });
      return copa;
    }

    function plantarArvore(x, z, escalaGeral, tipoForcado) {
      var arvore = new THREE.Group();
      arvore.position.set(x, 0, z);
      arvore.rotation.y = rng() * Math.PI * 2;
      var sorteio = rng();
      var tipo = tipoForcado || (sorteio < 0.34 ? 'pinheiro' : (sorteio < 0.48 ? 'florida' : 'folhosa'));
      var raioTronco = faixa(0.26, 0.42) * escalaGeral;

      if (tipo === 'pinheiro') {
        var alturaTroncoP = faixa(1.6, 2.4) * escalaGeral;
        var troncoP = new THREE.Mesh(geoTronco, util.mat(escolherLocal(TRONCOS), { roughness: 1 }));
        troncoP.scale.set(raioTronco, alturaTroncoP, raioTronco);
        troncoP.position.y = alturaTroncoP / 2;
        sombra(troncoP, true, true);
        arvore.add(troncoP);

        var copaP = new THREE.Group();
        copaP.position.y = alturaTroncoP * 0.8;
        var corP = escolherLocal(VERDES_PINHEIRO);
        var andares = 3;
        for (var i = 0; i < andares; i++) {
          var cone = new THREE.Mesh(geoCone, util.mat(corP, { roughness: 0.95 }));
          var rCone = (1.55 - i * 0.38) * escalaGeral;
          var hCone = 2.1 * escalaGeral;
          cone.scale.set(rCone, hCone, rCone);
          cone.position.y = i * 1.15 * escalaGeral + hCone / 2;
          cone.rotation.y = rng() * Math.PI;
          sombra(cone, true, false);
          copaP.add(cone);
        }
        arvore.add(copaP);
        animados.copas.push({ grupo: copaP, fase: rng() * Math.PI * 2, forca: 0.008 });
      } else {
        var alturaTronco = faixa(2.4, 3.6) * escalaGeral;
        var corTronco = tipo === 'florida' && rng() < 0.5 ? 0xd8cfc0 : escolherLocal(TRONCOS);
        var tronco = new THREE.Mesh(geoTronco, util.mat(corTronco, { roughness: 1 }));
        tronco.scale.set(raioTronco, alturaTronco, raioTronco);
        tronco.position.y = alturaTronco / 2;
        tronco.rotation.z = faixa(-0.05, 0.05);
        sombra(tronco, true, true);
        arvore.add(tronco);

        // Dois galhos subindo para dentro da copa.
        for (var g = 0; g < 2; g++) {
          var galho = new THREE.Mesh(geoGalho, util.mat(corTronco, { roughness: 1 }));
          var compGalho = faixa(1.1, 1.6) * escalaGeral;
          galho.scale.set(raioTronco * 0.55, compGalho, raioTronco * 0.55);
          galho.position.set((g === 0 ? -1 : 1) * 0.35 * escalaGeral, alturaTronco * 0.92, faixa(-0.2, 0.2));
          galho.rotation.z = (g === 0 ? 1 : -1) * faixa(0.55, 0.85);
          sombra(galho, true, false);
          arvore.add(galho);
        }

        copaFolhosa(arvore, alturaTronco, faixa(1.35, 1.8) * escalaGeral, tipo === 'florida');
      }

      grupo.add(arvore);
      arvoresPlantadas.push({ x: x, z: z });
      // Colisor só para troncos que o jogador pode alcançar.
      if (Math.hypot(x, z) < 27.5) {
        colisores.push({ x: x, z: z, raio: raioTronco + 0.32 });
      }
    }

    // Árvores da área jogável, sem bloquear caminho/spawn/clareira/lago.
    var plantadas = 0, tentativas = 0;
    while (plantadas < 30 && tentativas < 900) {
      tentativas++;
      var ang = rng() * Math.PI * 2;
      var raioPos = 5 + Math.pow(rng(), 0.8) * 21.5; // 5..26,5
      var ax = Math.cos(ang) * raioPos, az = Math.sin(ang) * raioPos;
      if (!lugarLivre(ax, az, 3.6)) continue;
      var perto = false;
      for (var i = 0; i < arvoresPlantadas.length; i++) {
        if (dist(ax, az, arvoresPlantadas[i]) < 3.4) { perto = true; break; }
      }
      if (perto) continue;
      plantarArvore(ax, az, faixa(0.9, 1.25));
      plantadas++;
    }

    // Anel de mata fechada cercando a cena (fora do limite jogável).
    for (var b = 0; b < 18; b++) {
      var angB = (b / 18) * Math.PI * 2 + faixa(-0.1, 0.1);
      var raioB = faixa(29.5, 34);
      plantarArvore(Math.cos(angB) * raioB, Math.sin(angB) * raioB, faixa(1.25, 1.7),
        rng() < 0.5 ? 'pinheiro' : 'folhosa');
    }

    // Silhuetas distantes para profundidade além do anel.
    for (var d = 0; d < 14; d++) {
      var angD = (d / 14) * Math.PI * 2 + faixa(-0.15, 0.15);
      var raioD = faixa(42, 54);
      var silhueta = new THREE.Mesh(geoCone, util.mat(0x24492e, { roughness: 1 }));
      var hSil = faixa(9, 15);
      silhueta.scale.set(faixa(3.5, 5.5), hSil, faixa(3.5, 5.5));
      silhueta.position.set(Math.cos(angD) * raioD, hSil / 2 - 0.3, Math.sin(angD) * raioD);
      grupo.add(silhueta);
    }

    // ---------- arbustos, grama alta e flores (instanciados) ----------
    var dummy = new THREE.Object3D();
    var corTmp = new THREE.Color();

    function espalharInstancias(quantidade, margemCaminho, raioMax) {
      var pontos = [];
      var tent = 0;
      while (pontos.length < quantidade && tent < quantidade * 30) {
        tent++;
        var a = rng() * Math.PI * 2;
        var r = Math.sqrt(rng()) * raioMax;
        var x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!lugarLivre(x, z, margemCaminho)) continue;
        pontos.push({ x: x, z: z });
      }
      return pontos;
    }

    // Arbustos arredondados.
    var pontosArbusto = espalharInstancias(34, 2.3, 27);
    var arbustos = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.95 }), pontosArbusto.length);
    pontosArbusto.forEach(function (p, idx) {
      var s = faixa(0.45, 0.95);
      dummy.position.set(p.x, s * 0.55, p.z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * faixa(0.6, 0.8), s);
      dummy.updateMatrix();
      arbustos.setMatrixAt(idx, dummy.matrix);
      arbustos.setColorAt(idx, corTmp.setHex(escolherLocal(VERDES_COPA)));
    });
    arbustos.castShadow = true;
    arbustos.receiveShadow = true;
    if (arbustos.instanceColor) arbustos.instanceColor.needsUpdate = true;
    grupo.add(arbustos);

    // Tufos de grama alta.
    var pontosGrama = espalharInstancias(380, 1.7, 28);
    var grama = new THREE.InstancedMesh(geoCone, util.mat(0xffffff, { roughness: 1 }), pontosGrama.length);
    pontosGrama.forEach(function (p, idx) {
      var s = faixa(0.1, 0.2);
      dummy.position.set(p.x, faixa(0.14, 0.26), p.z);
      dummy.rotation.set(faixa(-0.18, 0.18), rng() * Math.PI * 2, faixa(-0.18, 0.18));
      dummy.scale.set(s, faixa(0.3, 0.55), s);
      dummy.updateMatrix();
      grama.setMatrixAt(idx, dummy.matrix);
      grama.setColorAt(idx, corTmp.setHex(escolherLocal([0x5da24a, 0x6fae4e, 0x4c9141, 0x86bb55])));
    });
    if (grama.instanceColor) grama.instanceColor.needsUpdate = true;
    grupo.add(grama);

    // Flores coloridas em canteiros: caule fininho + cabecinha.
    var centrosFlor = espalharInstancias(14, 2.0, 24);
    var flores = [];
    centrosFlor.forEach(function (c) {
      var n = Math.floor(faixa(7, 14));
      for (var i = 0; i < n; i++) {
        var x = c.x + faixa(-1.4, 1.4), z = c.z + faixa(-1.4, 1.4);
        if (lugarLivre(x, z, 1.6)) flores.push({ x: x, z: z, h: faixa(0.22, 0.42) });
      }
    });
    var CORES_FLOR = [0xf27bb5, 0xffd94d, 0xffffff, 0xb78bf2, 0xff9a4d, 0xf25d5d];
    var geoCaule = new THREE.CylinderGeometry(0.016, 0.022, 1, 4);
    var caules = new THREE.InstancedMesh(geoCaule, util.mat(0x3e7d32, { roughness: 1 }), flores.length);
    var cabecas = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.7 }), flores.length);
    flores.forEach(function (f, idx) {
      dummy.position.set(f.x, f.h / 2, f.z);
      dummy.rotation.set(faixa(-0.12, 0.12), 0, faixa(-0.12, 0.12));
      dummy.scale.set(1, f.h, 1);
      dummy.updateMatrix();
      caules.setMatrixAt(idx, dummy.matrix);

      var s = faixa(0.07, 0.13);
      dummy.position.set(f.x, f.h + s * 0.6, f.z);
      dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      dummy.scale.set(s, s * 0.8, s);
      dummy.updateMatrix();
      cabecas.setMatrixAt(idx, dummy.matrix);
      cabecas.setColorAt(idx, corTmp.setHex(escolherLocal(CORES_FLOR)));
    });
    if (cabecas.instanceColor) cabecas.instanceColor.needsUpdate = true;
    grupo.add(caules);
    grupo.add(cabecas);

    // ---------- pedras ----------
    var pontosPedra = espalharInstancias(26, 2.0, 27);
    var pedrinhas = new THREE.InstancedMesh(geoPedra, util.mat(0xffffff, { roughness: 1 }), pontosPedra.length);
    pontosPedra.forEach(function (p, idx) {
      var s = faixa(0.16, 0.42);
      dummy.position.set(p.x, s * 0.45, p.z);
      dummy.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
      dummy.scale.set(s, s * faixa(0.6, 0.9), s * faixa(0.75, 1.1));
      dummy.updateMatrix();
      pedrinhas.setMatrixAt(idx, dummy.matrix);
      pedrinhas.setColorAt(idx, corTmp.setHex(escolherLocal([0x8d9299, 0x7c8288, 0x9aa0a3, 0x6f7a72])));
    });
    pedrinhas.castShadow = true;
    pedrinhas.receiveShadow = true;
    if (pedrinhas.instanceColor) pedrinhas.instanceColor.needsUpdate = true;
    grupo.add(pedrinhas);

    // Pedras grandes com colisor, incluindo um pequeno círculo de pedras a oeste.
    var pedrasGrandes = [
      { x: -14, z: -6, s: 1.15 }, { x: -16.5, z: -3.5, s: 0.85 },
      { x: -15.5, z: -9, s: 0.7 }, { x: 9, z: -15, s: 1.0 },
      { x: 17, z: 11, s: 0.9 }, { x: -7, z: 16, s: 0.8 }
    ];
    pedrasGrandes.forEach(function (p) {
      var pedra = new THREE.Mesh(geoPedra, util.mat(0x848b91, { roughness: 1 }));
      pedra.scale.set(p.s, p.s * faixa(0.75, 1), p.s * 0.9);
      pedra.position.set(p.x, p.s * 0.42, p.z);
      pedra.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      sombra(pedra, true, true);
      grupo.add(pedra);
      // Musgo no topo.
      var musgo = new THREE.Mesh(geoCopa, util.mat(0x5da24a, { roughness: 1 }));
      musgo.scale.set(p.s * 0.55, p.s * 0.18, p.s * 0.5);
      musgo.position.set(p.x + faixa(-0.2, 0.2), p.s * 0.95, p.z + faixa(-0.2, 0.2));
      grupo.add(musgo);
      colisores.push({ x: p.x, z: p.z, raio: p.s * 0.95 });
    });

    // ---------- tronco caído com musgo e cogumelinhos ----------
    (function troncoCaido() {
      var tronco = new THREE.Group();
      tronco.position.set(TRONCO_CAIDO.x, 0, TRONCO_CAIDO.z);
      tronco.rotation.y = 0.65;

      var corpo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.5, 4.6, 9),
        util.mat(0x6b4a2f, { roughness: 1 })
      );
      corpo.rotation.z = Math.PI / 2;
      corpo.position.y = 0.45;
      sombra(corpo, true, true);
      tronco.add(corpo);

      // Anéis do corte nas pontas.
      [-2.31, 2.31].forEach(function (x) {
        var corte = new THREE.Mesh(
          new THREE.CircleGeometry(0.42, 12),
          util.mat(0xd9bd8f, { roughness: 1 })
        );
        corte.position.set(x, 0.45, 0);
        corte.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
        tronco.add(corte);
      });

      for (var i = 0; i < 5; i++) {
        var musgo = new THREE.Mesh(geoCopa, util.mat(escolherLocal(VERDES_COPA), { roughness: 1 }));
        var s = faixa(0.35, 0.6);
        musgo.scale.set(s, s * 0.35, s * 0.8);
        musgo.position.set(faixa(-1.9, 1.9), 0.82, faixa(-0.15, 0.15));
        sombra(musgo, true, false);
        tronco.add(musgo);
      }
      grupo.add(tronco);

      // Colisores ao longo do tronco (na direção girada).
      var dirX = Math.cos(0.65), dirZ = -Math.sin(0.65);
      [-1.6, 0, 1.6].forEach(function (d) {
        colisores.push({
          x: TRONCO_CAIDO.x + dirX * d,
          z: TRONCO_CAIDO.z + dirZ * d,
          raio: 0.62
        });
      });
    })();

    // ---------- cogumelos gigantes da clareira ----------
    var pintas = []; // transformações das pintas brancas (uma InstancedMesh só)
    var geoChapeu = new THREE.SphereGeometry(1, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.55);
    var geoCauleCogumelo = new THREE.CylinderGeometry(0.62, 1, 1, 9);

    function cogumelo(x, z, tamanho, corChapeu) {
      var cog = new THREE.Group();
      cog.position.set(x, 0, z);
      cog.rotation.y = rng() * Math.PI * 2;
      cog.rotation.z = faixa(-0.06, 0.06);

      var alturaCaule = 1.5 * tamanho;
      var caule = new THREE.Mesh(geoCauleCogumelo, util.mat(0xf0e3c8, { roughness: 0.9 }));
      caule.scale.set(0.34 * tamanho, alturaCaule, 0.34 * tamanho);
      caule.position.y = alturaCaule / 2;
      sombra(caule, true, true);
      cog.add(caule);

      // Saiazinha sob o chapéu.
      var saia = new THREE.Mesh(geoCone, util.mat(0xe6d3ae, { roughness: 0.9 }));
      saia.scale.set(0.42 * tamanho, 0.3 * tamanho, 0.42 * tamanho);
      saia.position.y = alturaCaule * 0.82;
      saia.rotation.x = Math.PI;
      cog.add(saia);

      var raioChapeu = 1.05 * tamanho;
      var chapeu = new THREE.Mesh(geoChapeu, util.mat(corChapeu, { roughness: 0.55 }));
      chapeu.scale.set(raioChapeu, raioChapeu * 0.72, raioChapeu);
      chapeu.position.y = alturaCaule;
      sombra(chapeu, true, false);
      cog.add(chapeu);

      // Parte de baixo do chapéu (lamelas creme).
      var lamelas = new THREE.Mesh(
        new THREE.CircleGeometry(raioChapeu * 0.94, 16),
        util.mat(0xf5e8cc, { roughness: 1 })
      );
      lamelas.rotation.x = Math.PI / 2;
      lamelas.position.y = alturaCaule + raioChapeu * 0.1;
      cog.add(lamelas);

      // Pintas brancas sobre o chapéu (coordenadas do mundo p/ instanciar).
      var nPintas = 6;
      for (var i = 0; i < nPintas; i++) {
        var phi = faixa(0.25, 1.15);           // do topo para a borda
        var theta = rng() * Math.PI * 2;
        var lx = raioChapeu * Math.sin(phi) * Math.cos(theta);
        var lz = raioChapeu * Math.sin(phi) * Math.sin(theta);
        var ly = alturaCaule + raioChapeu * 0.72 * Math.cos(phi);
        // Aplica a rotação Y do grupo (a inclinação Z é mínima, ignorada).
        var cosY = Math.cos(cog.rotation.y), sinY = Math.sin(cog.rotation.y);
        pintas.push({
          x: x + lx * cosY + lz * sinY,
          y: ly,
          z: z - lx * sinY + lz * cosY,
          s: faixa(0.1, 0.2) * tamanho
        });
      }

      grupo.add(cog);
      if (tamanho > 0.75) colisores.push({ x: x, z: z, raio: 0.42 * tamanho + 0.15 });
    }

    cogumelo(-3.6, -10.6, 1.7, 0xd93a2e);
    cogumelo(3.9, -11.2, 1.45, 0xe04a30);
    cogumelo(-4.4, -5.2, 1.15, 0xc93328);
    cogumelo(4.6, -5.6, 1.0, 0xd93a2e);
    cogumelo(1.8, -12.6, 0.8, 0xe86a3a);
    cogumelo(-2.2, -4.4, 0.62, 0xd93a2e);
    cogumelo(5.6, -8.6, 0.55, 0xe04a30);
    // Cogumelos menores espalhados pela mata.
    cogumelo(-8.6, 3.2, 0.5, 0xd93a2e);
    cogumelo(8.2, 9.4, 0.45, 0xe86a3a);
    cogumelo(-12.5, -13, 0.6, 0xc93328);

    var pintasMesh = new THREE.InstancedMesh(geoEsfera, util.mat(0xffffff, { roughness: 0.8 }), pintas.length);
    pintas.forEach(function (p, idx) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(p.s, p.s * 0.38, p.s);
      dummy.updateMatrix();
      pintasMesh.setMatrixAt(idx, dummy.matrix);
    });
    grupo.add(pintasMesh);

    // Círculo de fadas: cogumelinhos luminosos em anel na clareira.
    var matBrilhoAzul = new THREE.MeshStandardMaterial({
      color: 0x9fe8ff, emissive: 0x2fb9d8, emissiveIntensity: 1.6, roughness: 0.4
    });
    var matBrilhoRoxo = new THREE.MeshStandardMaterial({
      color: 0xe3b8ff, emissive: 0x9a4de0, emissiveIntensity: 1.4, roughness: 0.4
    });
    animados.cogumelosBrilho.push(matBrilhoAzul, matBrilhoRoxo);
    for (var f = 0; f < 16; f++) {
      var angF = (f / 16) * Math.PI * 2;
      var fx = CLAREIRA.x + Math.cos(angF) * 2.9;
      var fz = CLAREIRA.z + Math.sin(angF) * 2.9;
      var mini = new THREE.Group();
      mini.position.set(fx, 0, fz);
      var cauleMini = new THREE.Mesh(geoCauleCogumelo, util.mat(0xf0e3c8, { roughness: 0.9 }));
      cauleMini.scale.set(0.07, 0.3, 0.07);
      cauleMini.position.y = 0.15;
      mini.add(cauleMini);
      var chapeuMini = new THREE.Mesh(geoChapeu, f % 2 === 0 ? matBrilhoAzul : matBrilhoRoxo);
      chapeuMini.scale.set(0.2, 0.15, 0.2);
      chapeuMini.position.y = 0.3;
      mini.add(chapeuMini);
      grupo.add(mini);
    }

    // ---------- lago espelhado ----------
    var aguaMat = new THREE.MeshStandardMaterial({
      color: 0x3fa7c4, roughness: 0.12, metalness: 0.15,
      transparent: true, opacity: 0.88,
      emissive: 0x1a5a78, emissiveIntensity: 0.35
    });
    var agua = new THREE.Mesh(new THREE.CircleGeometry(1, 36), aguaMat);
    agua.rotation.x = -Math.PI / 2;
    agua.scale.set(LAGO.rx, LAGO.rz, 1);
    agua.position.set(LAGO.x, 0.06, LAGO.z);
    agua.receiveShadow = true;
    grupo.add(agua);
    // Três círculos acompanhando o formato oval do lago.
    colisores.push({ x: LAGO.x - 2.3, z: LAGO.z, raio: 2.2 });
    colisores.push({ x: LAGO.x, z: LAGO.z, raio: 2.7 });
    colisores.push({ x: LAGO.x + 2.3, z: LAGO.z, raio: 2.2 });

    // Anéis de ondulação que nascem e somem.
    for (var anel = 0; anel < 3; anel++) {
      var anelMat = new THREE.MeshBasicMaterial({
        color: 0xd8f4ff, transparent: true, opacity: 0.35,
        depthWrite: false, side: THREE.DoubleSide
      });
      var anelMesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 32), anelMat);
      anelMesh.rotation.x = -Math.PI / 2;
      anelMesh.position.set(LAGO.x + faixa(-1.6, 1.6), 0.09, LAGO.z + faixa(-1, 1));
      grupo.add(anelMesh);
      animados.aneisLago.push({ mesh: anelMesh, fase: anel / 3 });
    }

    // Vitórias-régias com flor.
    [[-1.8, -0.8], [1.4, 1.1], [0.4, -1.7], [-0.6, 1.6]].forEach(function (desloc, idx) {
      var folha = new THREE.Mesh(
        new THREE.CircleGeometry(faixa(0.4, 0.6), 10),
        util.mat(0x3e8a4a, { roughness: 0.8 })
      );
      folha.rotation.x = -Math.PI / 2;
      folha.rotation.z = rng() * Math.PI * 2;
      folha.position.set(LAGO.x + desloc[0], 0.1, LAGO.z + desloc[1]);
      grupo.add(folha);
      if (idx < 2) {
        var florLago = new THREE.Mesh(geoCopa, util.mat(0xf2a7c3, { roughness: 0.6 }));
        florLago.scale.set(0.16, 0.13, 0.16);
        florLago.position.set(LAGO.x + desloc[0] + 0.2, 0.2, LAGO.z + desloc[1]);
        grupo.add(florLago);
      }
    });

    // Juncos na margem.
    var juncos = new THREE.InstancedMesh(geoCaule, util.mat(0x4c7a3a, { roughness: 1 }), 36);
    var pontasJunco = new THREE.InstancedMesh(geoCopa, util.mat(0x7a5636, { roughness: 1 }), 36);
    for (var j = 0; j < 36; j++) {
      var angJ = rng() * Math.PI * 2;
      var jx = LAGO.x + Math.cos(angJ) * (LAGO.rx + faixa(-0.15, 0.45));
      var jz = LAGO.z + Math.sin(angJ) * (LAGO.rz + faixa(-0.15, 0.45));
      var hJ = faixa(0.8, 1.4);
      dummy.position.set(jx, hJ / 2, jz);
      dummy.rotation.set(faixa(-0.1, 0.1), 0, faixa(-0.1, 0.1));
      dummy.scale.set(2.2, hJ, 2.2);
      dummy.updateMatrix();
      juncos.setMatrixAt(j, dummy.matrix);
      dummy.position.y = hJ + 0.09;
      dummy.scale.set(0.055, 0.16, 0.055);
      dummy.updateMatrix();
      pontasJunco.setMatrixAt(j, dummy.matrix);
    }
    grupo.add(juncos);
    grupo.add(pontasJunco);

    // ---------- placa da entrada + lanternas do caminho ----------
    (function placaEntrada() {
      var placaGrupo = new THREE.Group();
      // Logo à frente do spawn, ao lado do caminho, virada para quem chega.
      placaGrupo.position.set(2.5, 0, 7.6);
      placaGrupo.rotation.y = -0.35;

      [-0.85, 0.85].forEach(function (x) {
        var poste = new THREE.Mesh(geoTronco, util.mat(0x6b4a2f, { roughness: 1 }));
        poste.scale.set(0.11, 1.7, 0.11);
        poste.position.set(x, 0.85, -0.06);
        sombra(poste, true, true);
        placaGrupo.add(poste);
      });

      var placa = util.placa('Floresta Sussurrante');
      placa.position.set(0, 1.45, 0);
      sombra(placa, true, false);
      placaGrupo.add(placa);
      grupo.add(placaGrupo);
      colisores.push({ x: 2.5, z: 7.6, raio: 0.45 });
    })();

    function lanterna(x, z) {
      var poste = new THREE.Mesh(geoTronco, util.mat(0x5d3f28, { roughness: 1 }));
      poste.scale.set(0.09, 1.5, 0.09);
      poste.position.set(x, 0.75, z);
      sombra(poste, true, true);
      grupo.add(poste);

      var matLamparina = new THREE.MeshStandardMaterial({
        color: 0xffd9a0, emissive: 0xffa63d, emissiveIntensity: 2.2, roughness: 0.4
      });
      var lamparina = new THREE.Mesh(geoEsfera, matLamparina);
      lamparina.scale.set(0.17, 0.2, 0.17);
      lamparina.position.set(x, 1.62, z);
      grupo.add(lamparina);

      var chapeuzinho = new THREE.Mesh(geoCone, util.mat(0x8a4a2e, { roughness: 0.9 }));
      chapeuzinho.scale.set(0.3, 0.24, 0.3);
      chapeuzinho.position.set(x, 1.88, z);
      sombra(chapeuzinho, true, false);
      grupo.add(chapeuzinho);

      animados.lanternas.push({ material: matLamparina, fase: rng() * Math.PI * 2 });
      colisores.push({ x: x, z: z, raio: 0.3 });
    }
    lanterna(-2.1, 8.6);
    lanterna(-2.9, 0.5);
    lanterna(2.1, -4.6);
    lanterna(-2.4, -13.5);

    // ---------- raios de luz entre as copas ----------
    var geoRaio = new THREE.ConeGeometry(1, 1, 12, 1, true);
    [[-6, -2], [5, -13], [-11, 9], [9, 6], [-3, -17], [13, -6]].forEach(function (pos) {
      var opacidade = faixa(0.05, 0.1);
      var matRaio = new THREE.MeshBasicMaterial({
        color: 0xffdf8a, transparent: true, opacity: opacidade,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      var raio = new THREE.Mesh(geoRaio, matRaio);
      var largura = faixa(1.3, 2.3);
      raio.scale.set(largura, 15, largura);
      raio.position.set(pos[0], 7.2, pos[1]);
      raio.rotation.z = 0.34;  // inclinado na direção do sol da tarde
      raio.rotation.x = -0.1;
      grupo.add(raio);
      animados.raios.push({ material: matRaio, opacidade: opacidade, fase: rng() * Math.PI * 2 });
    });

    // ---------- pólen / vaga-lumes flutuando ----------
    var QTD_POLEN = 140;
    var posPolen = new Float32Array(QTD_POLEN * 3);
    var basePolen = [];
    for (var p = 0; p < QTD_POLEN; p++) {
      var angP = rng() * Math.PI * 2;
      var raioP = Math.sqrt(rng()) * 25;
      basePolen.push({
        x: Math.cos(angP) * raioP,
        y: faixa(0.4, 4.2),
        z: Math.sin(angP) * raioP,
        fase: rng() * Math.PI * 2,
        velocidade: faixa(0.5, 1.1)
      });
    }
    var geoPolen = new THREE.BufferGeometry();
    geoPolen.setAttribute('position', new THREE.Float32BufferAttribute(posPolen, 3));
    var polen = new THREE.Points(geoPolen, new THREE.PointsMaterial({
      color: 0xffe9a8, size: 0.14, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    grupo.add(polen);

    // Pétalas rosadas caindo devagar das árvores floridas.
    var QTD_PETALAS = 60;
    var posPetalas = new Float32Array(QTD_PETALAS * 3);
    var basePetalas = [];
    for (var pe = 0; pe < QTD_PETALAS; pe++) {
      var angPe = rng() * Math.PI * 2;
      var raioPe = 4 + Math.sqrt(rng()) * 20;
      basePetalas.push({
        x: Math.cos(angPe) * raioPe,
        z: Math.sin(angPe) * raioPe,
        desloc: rng(),
        velocidade: faixa(0.05, 0.09),
        fase: rng() * Math.PI * 2
      });
    }
    var geoPetalas = new THREE.BufferGeometry();
    geoPetalas.setAttribute('position', new THREE.Float32BufferAttribute(posPetalas, 3));
    var petalas = new THREE.Points(geoPetalas, new THREE.PointsMaterial({
      color: 0xf7b8d0, size: 0.16, transparent: true, opacity: 0.85,
      depthWrite: false, sizeAttenuation: true
    }));
    grupo.add(petalas);

    // ---------- borboletas ----------
    function borboleta(centro, raioVoo, altura, corAsa) {
      var b = new THREE.Group();
      var corpo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6),
        util.mat(0x3a2e28, { roughness: 0.9 })
      );
      corpo.rotation.x = Math.PI / 2;
      b.add(corpo);

      var matAsa = new THREE.MeshStandardMaterial({
        color: corAsa, roughness: 0.6, side: THREE.DoubleSide,
        emissive: corAsa, emissiveIntensity: 0.25
      });
      var geoAsa = new THREE.CircleGeometry(0.24, 7);
      function asa(lado) {
        var pivo = new THREE.Group();
        var folha = new THREE.Mesh(geoAsa, matAsa);
        folha.rotation.x = -Math.PI / 2;
        folha.scale.set(1, 0.72, 1);
        folha.position.x = lado * 0.24;
        pivo.add(folha);
        b.add(pivo);
        return pivo;
      }
      grupo.add(b);
      animados.borboletas.push({
        grupo: b, asaE: asa(-1), asaD: asa(1),
        centro: centro, raio: raioVoo, altura: altura,
        velocidade: faixa(0.35, 0.55) * (rng() < 0.5 ? 1 : -1),
        fase: rng() * Math.PI * 2
      });
    }
    borboleta({ x: -6, z: 8 }, 3.2, 1.6, 0xf27bb5);
    borboleta({ x: LAGO.x - 3, z: LAGO.z + 3 }, 2.8, 1.4, 0x6fc3f2);
    borboleta({ x: CLAREIRA.x + 3.5, z: CLAREIRA.z + 2 }, 2.6, 1.8, 0xffb84d);
    borboleta({ x: 7, z: 13 }, 3.6, 1.5, 0xb78bf2);

    // ---------- animação ----------
    function atualizar(t, dt) {
      // Balanço leve das copas ao vento.
      for (var i = 0; i < animados.copas.length; i++) {
        var copa = animados.copas[i];
        copa.grupo.rotation.z = Math.sin(t * 0.7 + copa.fase) * copa.forca;
        copa.grupo.rotation.x = Math.cos(t * 0.55 + copa.fase) * copa.forca * 0.7;
      }

      // Pólen/vaga-lumes subindo e descendo suave.
      var arrPolen = geoPolen.attributes.position.array;
      for (var p = 0; p < QTD_POLEN; p++) {
        var bp = basePolen[p];
        arrPolen[p * 3] = bp.x + Math.sin(t * 0.3 * bp.velocidade + bp.fase) * 0.7;
        arrPolen[p * 3 + 1] = bp.y + Math.sin(t * bp.velocidade + bp.fase * 2) * 0.45;
        arrPolen[p * 3 + 2] = bp.z + Math.cos(t * 0.24 * bp.velocidade + bp.fase) * 0.7;
      }
      geoPolen.attributes.position.needsUpdate = true;

      // Pétalas caindo em espiral lenta.
      var arrPetalas = geoPetalas.attributes.position.array;
      for (var pe = 0; pe < QTD_PETALAS; pe++) {
        var bpe = basePetalas[pe];
        var queda = (bpe.desloc + t * bpe.velocidade) % 1;
        arrPetalas[pe * 3] = bpe.x + Math.sin(t * 0.9 + bpe.fase) * 0.8;
        arrPetalas[pe * 3 + 1] = 5.5 - queda * 5.3;
        arrPetalas[pe * 3 + 2] = bpe.z + Math.cos(t * 0.7 + bpe.fase) * 0.8;
      }
      geoPetalas.attributes.position.needsUpdate = true;

      // Borboletas voando em círculo, batendo as asas.
      for (var b = 0; b < animados.borboletas.length; b++) {
        var borb = animados.borboletas[b];
        var ang = t * borb.velocidade + borb.fase;
        var x = borb.centro.x + Math.cos(ang) * borb.raio;
        var z = borb.centro.z + Math.sin(ang) * borb.raio;
        var y = borb.altura + Math.sin(t * 1.7 + borb.fase) * 0.35;
        borb.grupo.position.set(x, y, z);
        var angSeg = ang + 0.12 * Math.sign(borb.velocidade);
        borb.grupo.lookAt(
          borb.centro.x + Math.cos(angSeg) * borb.raio,
          y,
          borb.centro.z + Math.sin(angSeg) * borb.raio
        );
        var batida = Math.sin(t * 17 + borb.fase * 3) * 0.95;
        borb.asaE.rotation.z = batida;
        borb.asaD.rotation.z = -batida;
      }

      // Ondulações do lago expandindo e sumindo.
      for (var a = 0; a < animados.aneisLago.length; a++) {
        var anelLago = animados.aneisLago[a];
        var ciclo = (t * 0.22 + anelLago.fase) % 1;
        var escalaAnel = 0.4 + ciclo * 2.4;
        anelLago.mesh.scale.set(escalaAnel, escalaAnel, 1);
        anelLago.mesh.material.opacity = 0.4 * (1 - ciclo);
      }
      aguaMat.emissiveIntensity = 0.3 + Math.sin(t * 0.8) * 0.1;

      // Raios de luz respirando bem de leve.
      for (var r = 0; r < animados.raios.length; r++) {
        var raioLuz = animados.raios[r];
        raioLuz.material.opacity = raioLuz.opacidade * (0.8 + 0.25 * Math.sin(t * 0.45 + raioLuz.fase));
      }

      // Lanternas tremulando e cogumelos do círculo de fadas pulsando.
      for (var l = 0; l < animados.lanternas.length; l++) {
        var lant = animados.lanternas[l];
        lant.material.emissiveIntensity = 2.1 + Math.sin(t * 6 + lant.fase) * 0.35
          + Math.sin(t * 13.7 + lant.fase * 2) * 0.15;
      }
      luzClareira.intensity = 14 + Math.sin(t * 2.2) * 2.2;
      luzEntrada.intensity = 9 + Math.sin(t * 5.1) * 1.1;
      matBrilhoAzul.emissiveIntensity = 1.5 + Math.sin(t * 2) * 0.55;
      matBrilhoRoxo.emissiveIntensity = 1.35 + Math.cos(t * 2) * 0.5;
    }

    atualizar(0, 0); // partículas e borboletas já no lugar no primeiro frame

    return {
      grupo: grupo,
      spawn: { x: SPAWN.x, z: SPAWN.z, rotY: Math.PI },
      limites: { raio: 26 },
      colisores: colisores,
      pontosInteresse: [
        { x: CLAREIRA.x, z: CLAREIRA.z, raio: 3.5, texto: 'Clareira dos cogumelos' },
        { x: LAGO.x, z: LAGO.z, raio: 4.5, texto: 'Lago espelhado' },
        { x: 0.8, z: 8.8, raio: 3, texto: 'Entrada da Floresta Sussurrante' },
        { x: TRONCO_CAIDO.x, z: TRONCO_CAIDO.z, raio: 2.8, texto: 'Tronco caído coberto de musgo' }
      ],
      ceu: 0xa9cde3,
      neblina: { cor: 0xb4d2b2, perto: 20, longe: 58 },
      atualizar: atualizar
    };
  }
};
