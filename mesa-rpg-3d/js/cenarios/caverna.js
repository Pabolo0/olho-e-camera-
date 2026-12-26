// ============================================================
// CENÁRIO: CAVERNA ESCURA (dark)
// Câmara circular de pedra com cristais brilhantes, tochas,
// poça reflexiva, ossos, teias, cogumelos bioluminescentes,
// morcegos e um feixe de luz fria entrando pela boca da caverna.
// Three.js 0.160 global (window.THREE), sem build, sem assets.
// ============================================================
window.CENARIOS = window.CENARIOS || {};

window.CENARIOS['caverna'] = {
  nome: 'Caverna',

  construir: function (THREE, util) {
    var grupo = new THREE.Group();
    var colisores = [];

    // ---------- aleatório determinístico (cena sempre igual) ----------
    var semente = 987654321;
    function rnd() {
      semente |= 0; semente = (semente + 0x6D2B79F5) | 0;
      var t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function faixa(min, max) { return min + rnd() * (max - min); }
    function escolherLocal(arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }
    function angDiff(a, b) {
      var d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    }

    // ---------- materiais ----------
    function mat(cor, opcoes) {
      if (util && util.mat) return util.mat(cor, opcoes || {});
      var o = opcoes || {}; o.color = cor; o.flatShading = true;
      return new THREE.MeshStandardMaterial(o);
    }
    // materiais próprios (não cacheados) para o que pulsa no atualizar()
    function matProprio(opcoes) { return new THREE.MeshStandardMaterial(opcoes); }
    function matBasico(opcoes) { return new THREE.MeshBasicMaterial(opcoes); }

    var PALETA_ROCHA = [0x2b2733, 0x332c3d, 0x241f2e, 0x3a3145, 0x2e2a38, 0x40364d, 0x211c2a];
    var matRochaInst = matProprio({ color: 0xffffff, roughness: 1, metalness: 0.02, flatShading: true });
    var matPedraClara = mat(0x4a4258, { roughness: 0.95 });
    var matPedraMedia = mat(0x38304a, { roughness: 1 });
    var matMadeira = mat(0x4a2f1a, { roughness: 0.9 });
    var matMadeiraEscura = mat(0x33200f, { roughness: 0.95 });
    var matFerro = mat(0x2a2a33, { roughness: 0.55, metalness: 0.75 });
    var matOsso = mat(0xd9d0ba, { roughness: 0.85 });
    var matOssoEscuro = mat(0xb8ad94, { roughness: 0.9 });

    // ---------- geometrias reutilizadas ----------
    var geoDodeca = new THREE.DodecahedronGeometry(1, 0);
    var geoIcosa = new THREE.IcosahedronGeometry(1, 0);
    var geoEsfera = new THREE.SphereGeometry(1, 14, 10);
    var geoCaixa = new THREE.BoxGeometry(1, 1, 1);
    var geoCilindro = new THREE.CylinderGeometry(1, 1, 1, 10);
    var geoDisco = new THREE.CircleGeometry(1, 40);
    var geoCristal = new THREE.ConeGeometry(0.42, 1, 6);
    geoCristal.translate(0, 0.5, 0); // base na origem, ponta pra cima
    var geoOcta = new THREE.OctahedronGeometry(1, 0);
    var geoEstalactite = new THREE.ConeGeometry(1, 1, 7);
    geoEstalactite.rotateX(Math.PI);       // ponta pra baixo
    geoEstalactite.translate(0, -0.5, 0);  // base na origem (teto)
    var geoEstalagmite = new THREE.ConeGeometry(1, 1, 7);
    geoEstalagmite.translate(0, 0.5, 0);   // base na origem (chão)

    function mesh(geo, material, x, y, z, sx, sy, sz) {
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      grupo.add(m);
      return m;
    }
    function meshEm(pai, geo, material, x, y, z, sx, sy, sz) {
      var m = new THREE.Mesh(geo, material);
      m.position.set(x || 0, y || 0, z || 0);
      m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      pai.add(m);
      return m;
    }

    // listas para InstancedMesh (paredes, estalactites, pedrinhas...)
    var instRochas = [];       // {x,y,z,rx,ry,rz,sx,sy,sz,cor}
    var instEstalactites = [];
    var instEstalagmites = [];
    var instPedrinhas = [];

    function montarInstancias(geo, material, lista) {
      if (!lista.length) return null;
      var im = new THREE.InstancedMesh(geo, material, lista.length);
      var dummy = new THREE.Object3D();
      var cor = new THREE.Color();
      for (var i = 0; i < lista.length; i++) {
        var t = lista[i];
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
        dummy.scale.set(t.sx, t.sy, t.sz);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        if (t.cor != null && im.setColorAt) im.setColorAt(i, cor.setHex(t.cor));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      grupo.add(im);
      return im;
    }

    // ---------- luz ambiente bem baixa e azulada ----------
    grupo.add(new THREE.AmbientLight(0x2c3a5e, 0.55));
    grupo.add(new THREE.HemisphereLight(0x2a3352, 0x140a1c, 0.5));

    // ============================================================
    // CHÃO de pedra escura com rachaduras (textura canvas)
    // ============================================================
    var texChao = null;
    if (util && util.texturaCanvas) {
      texChao = util.texturaCanvas(1024, 1024, function (ctx, w, h) {
        w = (typeof w === 'number') ? w : 1024;
        h = (typeof h === 'number') ? h : 1024;
        ctx.fillStyle = '#1a1622';
        ctx.fillRect(0, 0, w, h);
        // manchas grandes de tons roxo/cinza
        var tons = ['#211b2e', '#171320', '#261f36', '#1e1a28', '#2a2238', '#14101c'];
        for (var i = 0; i < 260; i++) {
          ctx.fillStyle = tons[Math.floor(rnd() * tons.length)];
          ctx.globalAlpha = faixa(0.25, 0.7);
          ctx.beginPath();
          ctx.ellipse(rnd() * w, rnd() * h, faixa(30, 150), faixa(20, 90), rnd() * Math.PI, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        // lajes irregulares (polígonos com borda escura)
        for (var j = 0; j < 90; j++) {
          var cx = rnd() * w, cy = rnd() * h, r = faixa(45, 120), lados = 5 + Math.floor(rnd() * 3);
          ctx.beginPath();
          for (var k = 0; k <= lados; k++) {
            var a = (k / lados) * Math.PI * 2, rr = r * faixa(0.7, 1.1);
            var px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.fillStyle = tons[Math.floor(rnd() * tons.length)];
          ctx.globalAlpha = 0.55; ctx.fill();
          ctx.globalAlpha = 0.9; ctx.strokeStyle = '#0b0812'; ctx.lineWidth = faixa(2, 5); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        // rachaduras finas que se ramificam
        ctx.strokeStyle = '#08060e';
        for (var c = 0; c < 70; c++) {
          var x = rnd() * w, y = rnd() * h, ang = rnd() * Math.PI * 2;
          ctx.lineWidth = faixa(1, 2.6);
          ctx.beginPath(); ctx.moveTo(x, y);
          var passos = 4 + Math.floor(rnd() * 7);
          for (var p = 0; p < passos; p++) {
            ang += faixa(-0.7, 0.7);
            x += Math.cos(ang) * faixa(18, 55);
            y += Math.sin(ang) * faixa(18, 55);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        // brilho mineral / poeira roxa
        for (var s = 0; s < 1600; s++) {
          ctx.fillStyle = rnd() < 0.18 ? '#6b5a8f' : (rnd() < 0.5 ? '#3d3550' : '#100c18');
          ctx.globalAlpha = faixa(0.3, 0.9);
          ctx.fillRect(rnd() * w, rnd() * h, faixa(1, 3.4), faixa(1, 3.4));
        }
        ctx.globalAlpha = 1;
      });
      if (texChao) {
        texChao.wrapS = THREE.RepeatWrapping;
        texChao.wrapT = THREE.RepeatWrapping;
        if (texChao.repeat) texChao.repeat.set(4, 4);
        if (THREE.SRGBColorSpace) texChao.colorSpace = THREE.SRGBColorSpace;
        texChao.anisotropy = 4;
      }
    }

    // disco escuro por baixo (sela as bordas)
    var fundo = mesh(geoDisco, matBasico({ color: 0x07050c }), 0, -0.08, 0, 22, 22, 1);
    fundo.rotation.x = -Math.PI / 2;

    var geoChao = new THREE.PlaneGeometry(36, 36, 56, 56);
    geoChao.rotateX(-Math.PI / 2);
    // relevo suave só perto das paredes (centro jogável fica plano em y=0)
    var posChao = geoChao.attributes.position;
    for (var vi = 0; vi < posChao.count; vi++) {
      var vx = posChao.getX(vi), vz = posChao.getZ(vi);
      var vr = Math.sqrt(vx * vx + vz * vz);
      if (vr > 9.5) {
        var f = Math.min(1, (vr - 9.5) / 6.5);
        var n = Math.sin(vx * 1.7) * Math.cos(vz * 1.9) + Math.sin((vx + vz) * 0.9);
        posChao.setY(vi, n * 0.16 * f);
      }
    }
    geoChao.computeVertexNormals();
    var chao = new THREE.Mesh(geoChao, matProprio({
      color: texChao ? 0xcfc6dd : 0x241e30,
      map: texChao || null,
      roughness: 0.96, metalness: 0.04
    }));
    grupo.add(chao);

    // caminho de lajes da entrada até o cristal gigante
    for (var li = 0; li < 11; li++) {
      var lz = 9.6 - li * 1.85;
      var lx = Math.sin(li * 1.15) * 0.55;
      var laje = mesh(geoCilindro, li % 2 ? matPedraMedia : matPedraClara,
        lx, 0.045, lz, faixa(0.85, 1.15), 0.09, faixa(0.7, 0.95));
      laje.rotation.y = rnd() * Math.PI;
    }

    // pedrinhas espalhadas (instanciadas)
    for (var pi = 0; pi < 220; pi++) {
      var pa = rnd() * Math.PI * 2, pr = Math.sqrt(rnd()) * 14.6;
      var px2 = Math.cos(pa) * pr, pz2 = Math.sin(pa) * pr;
      if (Math.abs(px2) < 1.5 && pz2 > -10 && pz2 < 11) continue; // fora do caminho
      var ps = faixa(0.07, 0.34);
      instPedrinhas.push({
        x: px2, y: ps * 0.35, z: pz2,
        rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
        sx: ps * faixa(0.8, 1.5), sy: ps * 0.65, sz: ps * faixa(0.8, 1.4),
        cor: escolherLocal(PALETA_ROCHA)
      });
    }

    // ============================================================
    // PAREDES: anel de rochas grandes + teto em cúpula escura
    // (vão na direção +z = boca da caverna, atrás do spawn)
    // ============================================================
    var ANG_ENTRADA = Math.PI / 2; // +z
    function camadaParede(qtd, raio, yBase, escalaMin, escalaMax, alturaMin, alturaMax, vaoEntrada) {
      for (var i = 0; i < qtd; i++) {
        var a = (i / qtd) * Math.PI * 2 + faixa(-0.05, 0.05);
        if (vaoEntrada && angDiff(a, ANG_ENTRADA) < vaoEntrada) continue;
        var r = raio + faixa(-0.7, 0.9);
        var sx = faixa(escalaMin, escalaMax);
        var sy = faixa(alturaMin, alturaMax);
        instRochas.push({
          x: Math.cos(a) * r, y: yBase + sy * 0.32, z: Math.sin(a) * r,
          rx: faixa(-0.35, 0.35), ry: rnd() * Math.PI * 2, rz: faixa(-0.35, 0.35),
          sx: sx, sy: sy, sz: sx * faixa(0.75, 1.15),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
    }
    camadaParede(40, 17.6, 0, 2.6, 4.2, 4.5, 7.5, 0.16);   // fundo do anel
    camadaParede(34, 16.1, 0, 2.0, 3.4, 3.4, 6.0, 0.20);   // frente do anel
    camadaParede(30, 16.6, 4.6, 2.2, 3.6, 3.2, 5.2, 0);     // anel alto (fecha o teto, inclusive sobre a entrada)
    camadaParede(22, 15.4, 7.6, 1.8, 3.0, 2.6, 4.2, 0);     // garganta do teto

    // cúpula do teto (vista por dentro)
    var teto = new THREE.Mesh(
      new THREE.SphereGeometry(17.5, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2),
      matProprio({ color: 0x161120, roughness: 1, flatShading: true, side: THREE.BackSide })
    );
    teto.position.y = 3.2;
    teto.scale.y = 0.55;
    grupo.add(teto);

    function alturaTeto(x, z) {
      var r2 = x * x + z * z;
      var dentro = Math.max(0, 17.5 * 17.5 - r2);
      return 3.2 + 0.55 * Math.sqrt(dentro) - 0.25;
    }

    // estalactites no teto (instanciadas)
    for (var ei = 0; ei < 95; ei++) {
      var ea = rnd() * Math.PI * 2, er = Math.sqrt(rnd()) * 14.8;
      var ex = Math.cos(ea) * er, ez = Math.sin(ea) * er;
      var eh = faixa(1.1, 4.4) * (er < 5 ? 0.75 : 1);
      instEstalactites.push({
        x: ex, y: alturaTeto(ex, ez), z: ez,
        rx: faixa(-0.09, 0.09), ry: rnd() * Math.PI, rz: faixa(-0.09, 0.09),
        sx: faixa(0.22, 0.85), sy: eh, sz: faixa(0.22, 0.85),
        cor: escolherLocal(PALETA_ROCHA)
      });
    }
    // estalactite grande sobre a poça (de onde pinga a água)
    instEstalactites.push({ x: -4.8, y: alturaTeto(-4.8, -1.5), z: -1.5, rx: 0, ry: 0.4, rz: 0, sx: 0.8, sy: 4.6, sz: 0.8, cor: 0x332c3d });

    // estalagmites no chão (perto das paredes; as grandes colidem)
    for (var gi = 0; gi < 42; gi++) {
      var ga = rnd() * Math.PI * 2;
      if (angDiff(ga, ANG_ENTRADA) < 0.22) continue;
      var gr = faixa(11.2, 14.6);
      var gx = Math.cos(ga) * gr, gz = Math.sin(ga) * gr;
      var gh = faixa(0.9, 3.4), gw = faixa(0.35, 0.95);
      instEstalagmites.push({
        x: gx, y: 0, z: gz, rx: faixa(-0.06, 0.06), ry: rnd() * Math.PI, rz: faixa(-0.06, 0.06),
        sx: gw, sy: gh, sz: gw, cor: escolherLocal(PALETA_ROCHA)
      });
      if (gh > 1.9 && gr < 14.2) colisores.push({ x: gx, z: gz, raio: gw * 0.95 });
    }
    // algumas estalagmites internas de destaque
    var estalagmitesDestaque = [[-8.6, -4.6, 2.7], [8.8, 6.4, 2.3], [-7.4, 8.8, 2.0], [6.2, -8.2, 1.8]];
    estalagmitesDestaque.forEach(function (e) {
      instEstalagmites.push({ x: e[0], y: 0, z: e[1], rx: 0.04, ry: rnd() * 3, rz: -0.03, sx: 0.72, sy: e[2], sz: 0.72, cor: 0x3a3145 });
      colisores.push({ x: e[0], z: e[1], raio: 0.72 });
    });

    // rochas grandes soltas dentro da câmara (colisores)
    var rochasInternas = [
      [-9.6, -10.4, 1.7], [9.8, -10.8, 1.9], [-11.8, 6.8, 1.5],
      [11.6, 7.6, 1.6], [-12.6, -3.4, 1.3], [12.8, -2.2, 1.4]
    ];
    rochasInternas.forEach(function (r) {
      var rocha = mesh(rnd() < 0.5 ? geoDodeca : geoIcosa, mat(escolherLocal(PALETA_ROCHA), { roughness: 1 }),
        r[0], r[2] * 0.55, r[1], r[2], r[2] * faixa(1.05, 1.45), r[2] * 0.9);
      rocha.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
      colisores.push({ x: r[0], z: r[1], raio: r[2] * 0.92 });
    });

    // ============================================================
    // BOCA DA CAVERNA (atrás do spawn) + feixe de luz fria
    // ============================================================
    // clarão pálido do lado de fora
    var claridade = mesh(geoDisco, matBasico({ color: 0x7e9fc4 }), 0, 3.1, 17.6, 3.4, 3.9, 1);
    claridade.rotation.y = Math.PI;
    var claridade2 = mesh(geoDisco, matBasico({
      color: 0xbcd4ee, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false
    }), 0, 3.3, 17.4, 2.1, 2.6, 1);
    claridade2.rotation.y = Math.PI;
    // pilares e verga do arco
    [[-2.7, 15.2, 2.0], [2.7, 15.2, 2.0], [-3.6, 15.8, 1.5], [3.6, 15.8, 1.5]].forEach(function (p) {
      var pilar = mesh(geoDodeca, mat(escolherLocal(PALETA_ROCHA), { roughness: 1 }),
        p[0], p[2] * 1.15, p[1], p[2] * 0.85, p[2] * 1.5, p[2] * 0.85);
      pilar.rotation.set(rnd(), rnd() * 3, rnd());
    });
    var verga = mesh(geoDodeca, mat(0x2e2739, { roughness: 1 }), 0, 6.1, 15.5, 3.6, 1.5, 1.7);
    verga.rotation.set(0.2, 0.4, 0.08);
    colisores.push({ x: -2.7, z: 15.2, raio: 1.4 }, { x: 2.7, z: 15.2, raio: 1.4 });

    // feixe de luz fria (cone translúcido inclinado até o chão)
    var matFeixe = matBasico({
      color: 0x9fc8ff, transparent: true, opacity: 0.10,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    var feixe = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 3.1, 11.5, 24, 1, true), matFeixe);
    feixe.position.set(0, 2.9, 12.4);
    feixe.rotation.x = 0.62; // topo encostado na boca, base no chão da entrada
    grupo.add(feixe);
    var matFeixe2 = matBasico({
      color: 0xcfe4ff, transparent: true, opacity: 0.07,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    var feixe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.7, 11.5, 20, 1, true), matFeixe2);
    feixe2.position.set(0.2, 2.9, 12.4);
    feixe2.rotation.x = 0.62;
    grupo.add(feixe2);
    // mancha de luz no chão onde o feixe bate
    var manchaLuz = mesh(geoDisco, matBasico({
      color: 0x8fb8e8, transparent: true, opacity: 0.16,
      blending: THREE.AdditiveBlending, depthWrite: false
    }), 0, 0.03, 8.9, 2.5, 3.4, 1);
    manchaLuz.rotation.x = -Math.PI / 2;

    // ============================================================
    // CRISTAIS brilhantes (roxo / vermelho) com pulsação
    // ============================================================
    var cristaisAnim = []; // {mat, base, fase, luz, luzBase, halo, haloBase}
    function materialCristal(corBase, corEmissiva, intensidade) {
      return matProprio({
        color: corBase, emissive: corEmissiva, emissiveIntensity: intensidade,
        roughness: 0.16, metalness: 0.1, flatShading: true
      });
    }
    var TIPOS_CRISTAL = {
      roxo:    { base: 0x2c0a4d, emissiva: 0x9b30ff, luz: 0x8a3ffc },
      vermelho:{ base: 0x420a16, emissiva: 0xff2244, luz: 0xff3355 },
      violeta: { base: 0x1d0f45, emissiva: 0x6a4dff, luz: 0x7755ff }
    };

    function aglomeradoCristais(x, z, escala, tipo, comLuz, qtd) {
      var t = TIPOS_CRISTAL[tipo];
      var matC = materialCristal(t.base, t.emissiva, 1.55);
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      grupo.add(g);
      // montinho de rocha na base
      var base = meshEm(g, geoDodeca, matPedraMedia, 0, 0.18 * escala, 0,
        1.05 * escala, 0.5 * escala, 1.05 * escala);
      base.rotation.y = rnd() * 3;
      var n = qtd || 7;
      for (var i = 0; i < n; i++) {
        var principal = i === 0;
        var ang = (i / n) * Math.PI * 2 + faixa(-0.4, 0.4);
        var dist = principal ? 0 : faixa(0.35, 0.8) * escala;
        var altura = (principal ? faixa(1.9, 2.5) : faixa(0.7, 1.6)) * escala;
        var largura = (principal ? 0.62 : faixa(0.3, 0.5)) * escala;
        var pivo = new THREE.Group();
        pivo.position.set(Math.cos(ang) * dist, 0.12 * escala, Math.sin(ang) * dist);
        pivo.rotation.y = -ang;
        pivo.rotation.z = principal ? faixa(-0.08, 0.08) : faixa(0.18, 0.5); // inclinados pra fora
        g.add(pivo);
        meshEm(pivo, geoCristal, matC, 0, 0, 0, largura, altura, largura);
      }
      // halo de brilho + mancha de luz no chão
      var halo = meshEm(g, geoEsfera, matBasico({
        color: t.emissiva, transparent: true, opacity: 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 1.1 * escala, 0, 1.7 * escala, 1.5 * escala, 1.7 * escala);
      var mancha = meshEm(g, geoDisco, matBasico({
        color: t.emissiva, transparent: true, opacity: 0.15,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0.04, 0, 2.1 * escala, 2.1 * escala, 1);
      mancha.rotation.x = -Math.PI / 2;
      var luz = null;
      if (comLuz) {
        luz = new THREE.PointLight(t.luz, 30, 17, 2);
        luz.position.set(x, 1.7 * escala, z);
        grupo.add(luz);
      }
      cristaisAnim.push({
        mat: matC, base: 1.55, fase: rnd() * Math.PI * 2,
        luz: luz, luzBase: 30, halo: halo, haloBase: 0.07, mancha: mancha
      });
      if (escala >= 0.85) colisores.push({ x: x, z: z, raio: 0.95 * escala });
      return g;
    }

    // aglomerados laterais (2 com luz) e menores espalhados
    aglomeradoCristais(-10.2, -7.6, 1.15, 'roxo', true, 8);
    aglomeradoCristais(10.4, -8.2, 1.1, 'vermelho', true, 8);
    aglomeradoCristais(-12.4, 2.6, 0.8, 'violeta', false, 6);
    aglomeradoCristais(12.2, 3.4, 0.75, 'roxo', false, 6);
    aglomeradoCristais(-6.4, -11.6, 0.7, 'vermelho', false, 6);
    aglomeradoCristais(6.8, -11.8, 0.7, 'roxo', false, 6);
    aglomeradoCristais(-9.8, 10.6, 0.55, 'violeta', false, 5);
    aglomeradoCristais(9.6, 11.2, 0.55, 'vermelho', false, 5);
    aglomeradoCristais(-2.9, -6.8, 0.42, 'roxo', false, 5);
    aglomeradoCristais(3.4, 6.6, 0.4, 'violeta', false, 5);

    // ----- CRISTAL GIGANTE no fundo (ponto focal) -----
    var tipoGigante = TIPOS_CRISTAL.roxo;
    var matGigante = materialCristal(0x30084f, 0xa83dff, 1.8);
    var matGiganteVerm = materialCristal(0x420a16, 0xff2244, 1.6);
    var gigante = new THREE.Group();
    gigante.position.set(0, 0, -12.9);
    grupo.add(gigante);
    var baseGigante = meshEm(gigante, geoDodeca, mat(0x2e2739, { roughness: 1 }), 0, 0.5, 0, 2.3, 1.1, 2.0);
    baseGigante.rotation.y = 0.7;
    var cristalCentral = meshEm(gigante, geoOcta, matGigante, 0, 3.3, 0, 1.18, 3.55, 1.18);
    cristalCentral.rotation.z = 0.07;
    cristalCentral.rotation.y = 0.5;
    // lascas grandes ao redor
    [[-1.5, 0.5, 2.6, 0.42, matGigante], [1.6, 0.3, 2.2, -0.45, matGiganteVerm],
     [-0.9, -0.9, 1.7, 0.3, matGiganteVerm], [1.0, -0.8, 1.9, -0.3, matGigante],
     [0.2, 1.1, 1.4, 0.12, matGigante]].forEach(function (l) {
      var pivo = new THREE.Group();
      pivo.position.set(l[0], 0.35, l[1]);
      pivo.rotation.z = l[3];
      gigante.add(pivo);
      meshEm(pivo, geoCristal, l[4], 0, 0, 0, 0.75, l[2], 0.75);
    });
    var haloGigante = meshEm(gigante, geoEsfera, matBasico({
      color: 0x9b30ff, transparent: true, opacity: 0.09,
      blending: THREE.AdditiveBlending, depthWrite: false
    }), 0, 3.1, 0, 3.4, 4.0, 3.4);
    var manchaGigante = meshEm(gigante, geoDisco, matBasico({
      color: 0x9b30ff, transparent: true, opacity: 0.18,
      blending: THREE.AdditiveBlending, depthWrite: false
    }), 0, 0.05, 0.8, 4.2, 4.2, 1);
    manchaGigante.rotation.x = -Math.PI / 2;
    var luzGigante = new THREE.PointLight(0x9b4dff, 55, 24, 2);
    luzGigante.position.set(0, 3.4, -11.6);
    grupo.add(luzGigante);
    cristaisAnim.push({
      mat: matGigante, base: 1.8, fase: 0,
      luz: luzGigante, luzBase: 55, halo: haloGigante, haloBase: 0.09, mancha: manchaGigante
    });
    cristaisAnim.push({
      mat: matGiganteVerm, base: 1.6, fase: 1.7, luz: null, luzBase: 0, halo: null, haloBase: 0, mancha: null
    });
    colisores.push({ x: 0, z: -12.9, raio: 2.0 });

    // altar de pedra diante do cristal + círculo de runas no chão
    var altar = mesh(geoCaixa, matPedraMedia, 0, 0.42, -10.1, 2.7, 0.85, 1.25);
    altar.rotation.y = 0.03;
    mesh(geoCaixa, matPedraClara, 0, 0.92, -10.1, 3.0, 0.16, 1.5);
    colisores.push({ x: 0, z: -10.1, raio: 1.35 });
    // cristalzinhos vermelhos sobre o altar
    [-0.8, 0, 0.8].forEach(function (ax, idx) {
      var pivo = new THREE.Group();
      pivo.position.set(ax, 1.0, -10.1);
      pivo.rotation.z = (idx - 1) * 0.28;
      grupo.add(pivo);
      meshEm(pivo, geoCristal, matGiganteVerm, 0, 0, 0, 0.3, idx === 1 ? 0.95 : 0.65, 0.3);
    });
    // colunas quebradas flanqueando o altar
    [[-3.6, -9.7, 3.1], [3.6, -9.7, 1.9]].forEach(function (c) {
      mesh(geoCilindro, matPedraClara, c[0], c[2] / 2, c[1], 0.55, c[2], 0.55);
      mesh(geoCaixa, matPedraMedia, c[0], 0.22, c[1], 1.35, 0.45, 1.35);
      var capitel = mesh(geoCaixa, matPedraMedia, c[0] + faixa(-0.2, 0.2), c[2] + 0.18, c[1], 1.3, 0.36, 1.3);
      capitel.rotation.set(faixa(-0.12, 0.12), rnd() * 0.6, faixa(-0.12, 0.12));
      colisores.push({ x: c[0], z: c[1], raio: 0.78 });
    });
    // pedaço de coluna caída
    var colunaCaida = mesh(geoCilindro, matPedraClara, 5.4, 0.52, -7.2, 0.52, 2.6, 0.52);
    colunaCaida.rotation.set(Math.PI / 2, 0, 0.7);
    colisores.push({ x: 5.4, z: -7.2, raio: 1.0 });

    // círculo de runas (textura canvas, brilho roxo girando devagar)
    var runa = null, matRuna = null;
    if (util && util.texturaCanvas) {
      var texRuna = util.texturaCanvas(512, 512, function (ctx, w, h) {
        w = (typeof w === 'number') ? w : 512;
        h = (typeof h === 'number') ? h : 512;
        ctx.clearRect(0, 0, w, h);
        var cx = w / 2, cy = h / 2;
        ctx.strokeStyle = '#c98aff';
        ctx.lineWidth = 5;
        ctx.beginPath(); ctx.arc(cx, cy, 225, 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(cx, cy, 185, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 105, 0, Math.PI * 2); ctx.stroke();
        // triângulo interno
        ctx.beginPath();
        for (var i = 0; i <= 3; i++) {
          var a = -Math.PI / 2 + (i / 3) * Math.PI * 2;
          var px = cx + Math.cos(a) * 185, py = cy + Math.sin(a) * 185;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // runas: tracinhos radiais entre os círculos
        ctx.lineWidth = 6;
        for (var r = 0; r < 24; r++) {
          var ra = (r / 24) * Math.PI * 2;
          var r1 = 192, r2 = (r % 3 === 0) ? 218 : 206;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(ra) * r1, cy + Math.sin(ra) * r1);
          ctx.lineTo(cx + Math.cos(ra) * r2, cy + Math.sin(ra) * r2);
          ctx.stroke();
          if (r % 4 === 0) {
            ctx.beginPath();
            ctx.arc(cx + Math.cos(ra) * 145, cy + Math.sin(ra) * 145, 7, 0, Math.PI * 2);
            ctx.fillStyle = '#c98aff'; ctx.fill();
          }
        }
      });
      if (texRuna && THREE.SRGBColorSpace) texRuna.colorSpace = THREE.SRGBColorSpace;
      matRuna = matBasico({
        map: texRuna, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      runa = mesh(new THREE.PlaneGeometry(5.2, 5.2), matRuna, 0, 0.06, -7.6);
      runa.rotation.x = -Math.PI / 2;
    }

    // ============================================================
    // TOCHAS (3) com chama pulsando e luz tremulante
    // ============================================================
    var chamas = []; // {grupo, externa, media, interna, luz, halo, fase}
    var geoChama = new THREE.ConeGeometry(0.5, 1, 9);
    geoChama.translate(0, 0.5, 0);
    function tocha(x, z) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-x, -z); // +z local aponta pro centro
      grupo.add(g);
      // pilha de pedras onde a tocha está fincada
      var pilha = meshEm(g, geoDodeca, matPedraMedia, 0, 0.42, -0.15, 0.95, 0.85, 0.95);
      pilha.rotation.set(0.4, rnd() * 3, 0.2);
      meshEm(g, geoDodeca, matPedraClara, 0.55, 0.25, 0.3, 0.5, 0.45, 0.5);
      meshEm(g, geoDodeca, matPedraMedia, -0.55, 0.2, 0.25, 0.42, 0.38, 0.42);
      // cabo inclinado + copo de ferro
      var cabo = meshEm(g, geoCilindro, matMadeira, 0, 1.25, 0.18, 0.09, 1.7, 0.09);
      cabo.rotation.x = 0.42;
      var copo = meshEm(g, new THREE.CylinderGeometry(0.30, 0.13, 0.42, 10), matFerro, 0, 2.02, 0.52);
      copo.rotation.x = 0.42;
      // chama em 3 camadas translúcidas
      var chamaG = new THREE.Group();
      chamaG.position.set(0, 2.14, 0.58);
      g.add(chamaG);
      var externa = meshEm(chamaG, geoChama, matBasico({
        color: 0xff5a00, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0, 0, 0.62, 1.15, 0.62);
      var media = meshEm(chamaG, geoChama, matBasico({
        color: 0xffa51f, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0.04, 0, 0.42, 0.85, 0.42);
      var interna = meshEm(chamaG, geoChama, matBasico({
        color: 0xffe9a3, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0.06, 0, 0.22, 0.52, 0.22);
      var halo = meshEm(chamaG, geoEsfera, matBasico({
        color: 0xff8a2a, transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0.45, 0, 1.25, 1.25, 1.25);
      // faíscas subindo (pontinhos)
      var qtdFaiscas = 14;
      var posF = new Float32Array(qtdFaiscas * 3);
      for (var i = 0; i < qtdFaiscas; i++) {
        posF[i * 3] = faixa(-0.16, 0.16);
        posF[i * 3 + 1] = rnd() * 1.5;
        posF[i * 3 + 2] = faixa(-0.16, 0.16);
      }
      var geoF = new THREE.BufferGeometry();
      geoF.setAttribute('position', new THREE.Float32BufferAttribute(posF, 3));
      var faiscas = new THREE.Points(geoF, new THREE.PointsMaterial({
        color: 0xffb84d, size: 0.055, transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      chamaG.add(faiscas);
      var luz = new THREE.PointLight(0xff7a26, 26, 16, 2);
      luz.position.set(0, 2.5, 0.7);
      g.add(luz);
      chamas.push({
        grupo: chamaG, externa: externa, media: media, interna: interna,
        luz: luz, halo: halo, faiscas: faiscas, fase: rnd() * Math.PI * 2
      });
      colisores.push({ x: x, z: z, raio: 0.85 });
    }
    tocha(-11.4, -4.2);
    tocha(11.4, -3.4);
    tocha(7.6, 9.8);

    // ============================================================
    // POÇA D'ÁGUA reflexiva + ondinhas + gotas do teto
    // ============================================================
    var POCA = { x: -4.8, z: -1.5, rx: 2.75, rz: 1.95 };
    var matPoca = matProprio({
      color: 0x0d1e33, roughness: 0.06, metalness: 0.92,
      transparent: true, opacity: 0.94, emissive: 0x0a1a2e, emissiveIntensity: 0.55
    });
    var poca = mesh(geoDisco, matPoca, POCA.x, 0.035, POCA.z, POCA.rx, POCA.rz, 1);
    poca.rotation.x = -Math.PI / 2;
    // brilho frio sobre a água (reflexo fake do feixe/cristais)
    var matBrilhoPoca = matBasico({
      color: 0x5f8fd0, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var brilhoPoca = mesh(geoDisco, matBrilhoPoca, POCA.x + 0.5, 0.05, POCA.z - 0.4, POCA.rx * 0.62, POCA.rz * 0.55, 1);
    brilhoPoca.rotation.x = -Math.PI / 2;
    // pedrinhas na borda da poça
    for (var bi = 0; bi < 26; bi++) {
      var ba = (bi / 26) * Math.PI * 2 + faixa(-0.08, 0.08);
      var bs = faixa(0.16, 0.42);
      instPedrinhas.push({
        x: POCA.x + Math.cos(ba) * (POCA.rx + faixa(-0.05, 0.25)),
        y: bs * 0.4,
        z: POCA.z + Math.sin(ba) * (POCA.rz + faixa(-0.05, 0.25)),
        rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
        sx: bs * 1.3, sy: bs * 0.8, sz: bs * 1.2,
        cor: escolherLocal(PALETA_ROCHA)
      });
    }
    // anéis de ondulação
    var aneis = [];
    var geoAnel = new THREE.RingGeometry(0.82, 1, 36);
    function anelOnda(x, z, fase, escalaMax) {
      var m = mesh(geoAnel, matBasico({
        color: 0xa9cfff, transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      }), x, 0.065, z);
      m.rotation.x = -Math.PI / 2;
      aneis.push({ mesh: m, fase: fase, escalaMax: escalaMax });
    }
    anelOnda(POCA.x, POCA.z, 0, 1.7);
    anelOnda(POCA.x - 1.2, POCA.z + 0.6, 0.45, 1.1);
    anelOnda(POCA.x + 1.3, POCA.z - 0.5, 0.75, 1.0);

    // gotas caindo do teto
    var gotas = [];
    var geoGota = new THREE.SphereGeometry(0.05, 8, 8);
    function gota(x, z, altura, velocidade, fase) {
      var m = mesh(geoGota, matBasico({
        color: 0xbfe0ff, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), x, altura, z, 1, 2.4, 1);
      gotas.push({ mesh: m, altura: altura, velocidade: velocidade, fase: fase });
    }
    gota(POCA.x, POCA.z, alturaTeto(POCA.x, POCA.z) - 4.4, 0.42, 0);
    gota(POCA.x - 1.2, POCA.z + 0.6, 7.5, 0.36, 0.45);
    gota(5.8, 1.8, 8.5, 0.3, 0.2);
    gota(-8.2, 5.2, 8, 0.33, 0.65);

    // ============================================================
    // OSSOS no chão (costelas, crânio, ossos longos)
    // ============================================================
    function ossoLongo(x, z, rotY, escala) {
      var g = new THREE.Group();
      g.position.set(x, 0.09 * escala, z);
      g.rotation.y = rotY;
      grupo.add(g);
      var eixo = meshEm(g, geoCilindro, matOsso, 0, 0, 0, 0.055 * escala, 0.85 * escala, 0.055 * escala);
      eixo.rotation.z = Math.PI / 2;
      [-0.42, 0.42].forEach(function (ex) {
        meshEm(g, geoEsfera, matOsso, ex * escala, 0.05 * escala, 0.05 * escala, 0.1 * escala, 0.1 * escala, 0.1 * escala);
        meshEm(g, geoEsfera, matOssoEscuro, ex * escala, -0.02 * escala, -0.06 * escala, 0.09 * escala, 0.09 * escala, 0.09 * escala);
      });
      return g;
    }
    function cranio(x, z, rotY, escala) {
      var g = new THREE.Group();
      g.position.set(x, 0.24 * escala, z);
      g.rotation.y = rotY;
      g.rotation.z = 0.25;
      grupo.add(g);
      meshEm(g, geoEsfera, matOsso, 0, 0.05, 0, 0.26 * escala, 0.3 * escala, 0.3 * escala);
      meshEm(g, geoCaixa, matOssoEscuro, 0, -0.18 * escala, 0.13 * escala, 0.3 * escala, 0.2 * escala, 0.24 * escala);
      // olhos fundos escuros
      var matOlho = matBasico({ color: 0x0a0710 });
      meshEm(g, geoEsfera, matOlho, -0.11 * escala, 0.02, 0.25 * escala, 0.075 * escala, 0.09 * escala, 0.05 * escala);
      meshEm(g, geoEsfera, matOlho, 0.11 * escala, 0.02, 0.25 * escala, 0.075 * escala, 0.09 * escala, 0.05 * escala);
      meshEm(g, geoEsfera, matOlho, 0, -0.1 * escala, 0.27 * escala, 0.05 * escala, 0.08 * escala, 0.05 * escala);
      return g;
    }
    // carcaça com costelas (criatura grande que morreu aqui)
    (function carcaca(x, z, rotY) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      grupo.add(g);
      var coluna = meshEm(g, geoCilindro, matOssoEscuro, 0, 0.32, 0, 0.11, 2.6, 0.11);
      coluna.rotation.z = Math.PI / 2;
      var geoCostela = new THREE.TorusGeometry(0.85, 0.045, 6, 18, Math.PI);
      for (var i = 0; i < 6; i++) {
        var costela = meshEm(g, geoCostela, matOsso, -1.0 + i * 0.4, 0.1, 0);
        var s = 0.75 + Math.sin((i / 5) * Math.PI) * 0.45;
        costela.scale.set(1, s, s);
        costela.rotation.y = Math.PI / 2;
        costela.rotation.x = 0.15;
      }
      colisores.push({ x: x, z: z, raio: 1.15 });
    })(7.0, 4.6, -0.6);
    cranio(5.7, 5.6, 2.4, 1.15);
    cranio(-7.8, -8.6, 0.8, 1);
    cranio(2.2, 10.8, -1.9, 0.9);
    ossoLongo(6.4, 3.4, 0.7, 1.1);
    ossoLongo(8.1, 5.9, 2.2, 1);
    ossoLongo(-6.9, -7.7, 1.4, 1);
    ossoLongo(-3.4, 4.9, 2.8, 0.9);
    ossoLongo(4.4, -3.8, 0.3, 1);
    ossoLongo(-10.6, 6.2, 1.9, 1.05);

    // ============================================================
    // TEIAS de aranha nos cantos (textura canvas)
    // ============================================================
    var matTeia = null;
    if (util && util.texturaCanvas) {
      var texTeia = util.texturaCanvas(256, 256, function (ctx, w, h) {
        w = (typeof w === 'number') ? w : 256;
        h = (typeof h === 'number') ? h : 256;
        ctx.clearRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(215,220,235,0.85)';
        var cx = 8, cy = 8; // canto da teia
        var raios = 9;
        for (var i = 0; i < raios; i++) {
          var a = (i / (raios - 1)) * Math.PI / 2;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * w * 1.35, cy + Math.sin(a) * h * 1.35);
          ctx.stroke();
        }
        for (var r = 28; r < w * 1.3; r += 26) {
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          for (var j = 0; j < raios; j++) {
            var a2 = (j / (raios - 1)) * Math.PI / 2;
            var sag = 1 - 0.10 * Math.sin((j / (raios - 1)) * Math.PI * (raios - 1));
            var px = cx + Math.cos(a2) * r * sag, py = cy + Math.sin(a2) * r * sag;
            if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      });
      matTeia = matBasico({
        map: texTeia, transparent: true, opacity: 0.55,
        side: THREE.DoubleSide, depthWrite: false
      });
    }
    if (matTeia) {
      var geoTeia = new THREE.PlaneGeometry(3.6, 3.6);
      [
        { x: -12.6, y: 4.6, z: -9.4, ry: 0.85, rz: 0 },
        { x: 12.4, y: 4.9, z: -9.8, ry: -0.8, rz: Math.PI / 2 },
        { x: -13.8, y: 4.2, z: 5.4, ry: 1.45, rz: Math.PI },
        { x: 3.4, y: 5.2, z: 14.2, ry: Math.PI + 0.35, rz: -Math.PI / 2 }
      ].forEach(function (t) {
        var teia = mesh(geoTeia, matTeia, t.x, t.y, t.z);
        teia.rotation.y = t.ry;
        teia.rotation.z = t.rz;
      });
    }

    // ============================================================
    // COGUMELOS bioluminescentes azuis
    // ============================================================
    var matCogumelo = matProprio({
      color: 0x0e2c4d, emissive: 0x2fa8ff, emissiveIntensity: 1.35,
      roughness: 0.4, flatShading: true
    });
    var matCaule = mat(0x9fb4c9, { roughness: 0.8 });
    var geoChapeu = new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    function cogumelos(x, z, qtd, escala) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      grupo.add(g);
      for (var i = 0; i < qtd; i++) {
        var a = rnd() * Math.PI * 2, d = rnd() * 0.75 * escala;
        var cx = Math.cos(a) * d, cz = Math.sin(a) * d;
        var altura = faixa(0.22, 0.55) * escala;
        var caule = meshEm(g, geoCilindro, matCaule, cx, altura / 2, cz, 0.05 * escala, altura, 0.05 * escala);
        caule.rotation.z = faixa(-0.16, 0.16);
        var chapeu = meshEm(g, geoChapeu, matCogumelo, cx, altura, cz,
          faixa(0.14, 0.26) * escala, faixa(0.12, 0.2) * escala, faixa(0.14, 0.26) * escala);
        chapeu.rotation.z = caule.rotation.z;
      }
      var brilho = meshEm(g, geoDisco, matBasico({
        color: 0x2fa8ff, transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), 0, 0.04, 0, 1.15 * escala, 1.15 * escala, 1);
      brilho.rotation.x = -Math.PI / 2;
    }
    cogumelos(-7.6, 0.9, 9, 1.15);   // beira da poça
    cogumelos(-2.2, -3.6, 7, 1);
    cogumelos(-9.2, 6.4, 8, 1.1);
    cogumelos(9.4, -0.6, 7, 1);
    cogumelos(-5.8, -12.2, 8, 1.05);
    cogumelos(5.2, 11.6, 6, 0.9);
    cogumelos(12.6, 8.6, 7, 1);

    // ============================================================
    // MORCEGOS voando em círculo no alto
    // ============================================================
    var morcegos = [];
    var matMorcego = matProprio({ color: 0x17121f, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
    var formaAsa = new THREE.Shape();
    formaAsa.moveTo(0, 0);
    formaAsa.quadraticCurveTo(0.45, 0.28, 0.95, 0.22);
    formaAsa.quadraticCurveTo(0.72, 0.02, 0.78, -0.18);
    formaAsa.quadraticCurveTo(0.5, -0.05, 0.42, -0.24);
    formaAsa.quadraticCurveTo(0.2, -0.08, 0, -0.14);
    formaAsa.lineTo(0, 0);
    var geoAsa = new THREE.ShapeGeometry(formaAsa);
    var matOlhoMorcego = matBasico({ color: 0xff3344 });
    for (var mi = 0; mi < 5; mi++) {
      var morcego = new THREE.Group();
      var corpo = meshEm(morcego, geoEsfera, matMorcego, 0, 0, 0, 0.17, 0.15, 0.3);
      corpo.rotation.x = 0.15;
      meshEm(morcego, geoEsfera, matMorcego, 0, 0.07, 0.3, 0.13, 0.12, 0.13);
      // orelhinhas
      [-0.07, 0.07].forEach(function (ex) {
        var orelha = meshEm(morcego, geoCristal, matMorcego, ex, 0.15, 0.28, 0.16, 0.18, 0.16);
        orelha.rotation.z = ex < 0 ? 0.3 : -0.3;
      });
      // olhinhos vermelhos
      meshEm(morcego, geoEsfera, matOlhoMorcego, -0.055, 0.09, 0.41, 0.025, 0.025, 0.025);
      meshEm(morcego, geoEsfera, matOlhoMorcego, 0.055, 0.09, 0.41, 0.025, 0.025, 0.025);
      var asaDir = new THREE.Group(); asaDir.position.set(0.1, 0.06, 0.05); morcego.add(asaDir);
      var asaDirMesh = meshEm(asaDir, geoAsa, matMorcego, 0, 0, 0);
      asaDirMesh.rotation.x = Math.PI / 2; // deita a asa no plano horizontal
      var asaEsq = new THREE.Group(); asaEsq.position.set(-0.1, 0.06, 0.05); morcego.add(asaEsq);
      var asaEsqMesh = meshEm(asaEsq, geoAsa, matMorcego, 0, 0, 0);
      asaEsqMesh.rotation.x = Math.PI / 2;
      asaEsqMesh.scale.x = -1;
      var escalaM = faixa(0.85, 1.25);
      morcego.scale.set(escalaM, escalaM, escalaM);
      grupo.add(morcego);
      morcegos.push({
        grupo: morcego, asaDir: asaDir, asaEsq: asaEsq,
        raio: faixa(5.5, 10), altura: faixa(6.8, 8.8),
        velocidade: faixa(0.22, 0.38) * (mi % 2 ? 1 : -1),
        fase: rnd() * Math.PI * 2, bater: faixa(9, 13)
      });
    }

    // poeira / esporos flutuando no ar
    var qtdPoeira = 260;
    var posPoeira = new Float32Array(qtdPoeira * 3);
    for (var di = 0; di < qtdPoeira; di++) {
      var da = rnd() * Math.PI * 2, dr = Math.sqrt(rnd()) * 14;
      posPoeira[di * 3] = Math.cos(da) * dr;
      posPoeira[di * 3 + 1] = faixa(0.4, 9);
      posPoeira[di * 3 + 2] = Math.sin(da) * dr;
    }
    var geoPoeira = new THREE.BufferGeometry();
    geoPoeira.setAttribute('position', new THREE.Float32BufferAttribute(posPoeira, 3));
    var poeira = new THREE.Points(geoPoeira, new THREE.PointsMaterial({
      color: 0x9a7bff, size: 0.06, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    grupo.add(poeira);

    // ---------- monta as instâncias ----------
    montarInstancias(geoDodeca, matRochaInst, instRochas);
    montarInstancias(geoEstalactite, matRochaInst, instEstalactites);
    montarInstancias(geoEstalagmite, matRochaInst, instEstalagmites);
    montarInstancias(geoIcosa, matRochaInst, instPedrinhas);

    // ============================================================
    // ANIMAÇÃO
    // ============================================================
    function atualizar(t, dt) {
      // cristais pulsando (brilho, halo, mancha e luz)
      for (var i = 0; i < cristaisAnim.length; i++) {
        var c = cristaisAnim[i];
        var pulso = 0.82 + 0.28 * Math.sin(t * 1.6 + c.fase) + 0.08 * Math.sin(t * 4.3 + c.fase * 2);
        c.mat.emissiveIntensity = c.base * pulso;
        if (c.luz) c.luz.intensity = c.luzBase * (0.85 + 0.25 * Math.sin(t * 1.6 + c.fase));
        if (c.halo) c.halo.material.opacity = c.haloBase * (0.75 + 0.5 * Math.sin(t * 1.6 + c.fase));
        if (c.mancha) c.mancha.material.opacity = 0.13 + 0.06 * Math.sin(t * 1.6 + c.fase);
      }

      // tochas: chama dançando, luz tremulando, faíscas subindo
      for (var j = 0; j < chamas.length; j++) {
        var ch = chamas[j];
        var tremor = 0.84
          + 0.14 * Math.sin(t * 11 + ch.fase)
          + 0.09 * Math.sin(t * 23 + ch.fase * 2.1)
          + 0.05 * Math.sin(t * 47 + ch.fase * 3.7);
        ch.luz.intensity = 26 * tremor;
        var estica = 0.92 + 0.16 * Math.sin(t * 13 + ch.fase) + 0.07 * Math.sin(t * 29 + ch.fase);
        var aperta = 1.06 - 0.12 * Math.sin(t * 13 + ch.fase);
        ch.externa.scale.set(0.62 * aperta, 1.15 * estica, 0.62 * aperta);
        ch.media.scale.set(0.42 * aperta, 0.85 * estica, 0.42 * aperta);
        ch.interna.scale.set(0.22 * aperta, 0.52 * estica, 0.22 * aperta);
        ch.grupo.rotation.z = 0.10 * Math.sin(t * 7 + ch.fase);
        ch.grupo.rotation.x = 0.07 * Math.sin(t * 9 + ch.fase * 1.6);
        ch.halo.material.opacity = 0.10 + 0.05 * tremor;
        ch.faiscas.rotation.y = t * 0.9 + ch.fase;
        ch.faiscas.position.y = (t * 0.35 + ch.fase) % 0.9;
        ch.faiscas.material.opacity = 0.55 + 0.35 * tremor;
      }

      // morcegos em círculo, asas batendo
      for (var k = 0; k < morcegos.length; k++) {
        var m = morcegos[k];
        var a = m.fase + t * m.velocidade;
        var sentido = m.velocidade >= 0 ? 1 : -1;
        m.grupo.position.set(
          Math.cos(a) * m.raio,
          m.altura + Math.sin(t * 1.7 + m.fase) * 0.55,
          Math.sin(a) * m.raio - 1.5
        );
        m.grupo.rotation.y = -a + (sentido > 0 ? 0 : Math.PI);
        m.grupo.rotation.z = 0.22 * sentido;
        var bater = Math.sin(t * m.bater + m.fase * 3) * 0.85;
        m.asaDir.rotation.z = bater;
        m.asaEsq.rotation.z = -bater;
      }

      // gotas caindo + anéis na poça
      for (var g = 0; g < gotas.length; g++) {
        var gt = gotas[g];
        var progresso = (t * gt.velocidade + gt.fase) % 1;
        gt.mesh.position.y = gt.altura * (1 - progresso * progresso);
        gt.mesh.scale.y = 1.6 + progresso * 2.2;
        gt.mesh.material.opacity = progresso > 0.96 ? 0 : 0.8;
      }
      for (var n = 0; n < aneis.length; n++) {
        var an = aneis[n];
        var p = (t * 0.42 + an.fase) % 1;
        var s = 0.25 + p * an.escalaMax;
        an.mesh.scale.set(s, s * 0.75, 1);
        an.mesh.material.opacity = 0.34 * (1 - p);
      }
      // poça respirando de leve
      matPoca.opacity = 0.92 + 0.04 * Math.sin(t * 0.9);
      matPoca.emissiveIntensity = 0.5 + 0.18 * Math.sin(t * 1.3);
      matBrilhoPoca.opacity = 0.11 + 0.05 * Math.sin(t * 1.1 + 1);

      // cogumelos, feixe de luz, runas e poeira
      matCogumelo.emissiveIntensity = 1.25 + 0.35 * Math.sin(t * 1.9);
      matFeixe.opacity = 0.095 + 0.02 * Math.sin(t * 0.6);
      matFeixe2.opacity = 0.065 + 0.015 * Math.sin(t * 0.6 + 0.8);
      if (runa) {
        runa.rotation.z = t * 0.07;
        matRuna.opacity = 0.42 + 0.16 * Math.sin(t * 1.6);
      }
      poeira.rotation.y = t * 0.016;
      poeira.position.y = Math.sin(t * 0.35) * 0.25;
    }

    return {
      grupo: grupo,
      spawn: { x: 0, z: 11, rotY: Math.PI },
      limites: { raio: 15 },
      colisores: colisores,
      pontosInteresse: [
        { x: 0, z: -9.6, raio: 3.5, texto: 'Algo brilha no fundo da caverna...' },
        { x: -4.8, z: -1.5, raio: 3.2, texto: 'Uma poça escura reflete os cristais. Gotas pingam do teto.' },
        { x: 7.0, z: 4.6, raio: 3.0, texto: 'Ossos de uma criatura enorme. O que quer que a tenha matado ainda pode estar aqui...' },
        { x: -11.4, z: -4.2, raio: 2.8, texto: 'Uma tocha ainda acesa. Alguém passou por aqui há pouco tempo.' }
      ],
      ceu: 0x050308,
      neblina: { cor: 0x0a0612, perto: 6, longe: 34 },
      atualizar: atualizar
    };
  }
};
