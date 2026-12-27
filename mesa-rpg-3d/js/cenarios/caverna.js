// ============================================================
// CENÁRIO: CAVERNA ESCURA (dark) — rede de câmaras e túneis
// Câmara principal (spawn, cristais, poça, ossos, boca da caverna)
// ligada por túneis de rocha a: câmara dos cristais (plataforma com
// rampa e runas), lago subterrâneo (beira andável, doca, barquinho),
// câmara dos ossos (esqueleto gigante andável por baixo) e passagem
// estreita até uma saída bloqueada por desabamento. Túneis em anel
// ligam lago<->ossos e cristais<->desabamento.
// contem = união de círculos (câmaras) + retângulos rotacionados
// (túneis), recuada ~0,35m da face da rocha visível: a borda é a
// própria parede de pedra, sem parede invisível.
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
    function suave01(v) {
      v = Math.max(0, Math.min(1, v));
      return v * v * (3 - 2 * v);
    }

    // ---------- planta da rede (coordenadas em metros) ----------
    // raio = raio ANDÁVEL; a face interna da rocha fica ~0,35m além.
    var CAMARAS = [
      { id: 'principal',    x: 0,   z: 0,   raio: 14.3 },
      { id: 'cristais',     x: 38,  z: -18, raio: 11 },
      { id: 'lago',         x: -36, z: -20, raio: 12 },
      { id: 'ossos',        x: -34, z: 22,  raio: 11 },
      { id: 'desabamento',  x: 36,  z: 26,  raio: 6 }
    ];
    var CAM = {};
    CAMARAS.forEach(function (c) { c.aberturas = []; CAM[c.id] = c; });
    // meia = meia-largura andável do túnel (face da rocha a meia+0,35)
    var TUNNEIS = [
      { de: 'principal', para: 'cristais',    meia: 2.2, corCristal: 0xb45cff },
      { de: 'principal', para: 'lago',        meia: 2.2, corCristal: 0x2fd4ff },
      { de: 'principal', para: 'ossos',       meia: 2.2, corCristal: 0xff4455 },
      { de: 'principal', para: 'desabamento', meia: 1.1, corCristal: 0xffa63d },
      { de: 'lago',      para: 'ossos',       meia: 1.8, corCristal: 0x3dffb0 },
      { de: 'cristais',  para: 'desabamento', meia: 1.8, corCristal: 0xb45cff }
    ];
    TUNNEIS.forEach(function (t) {
      var a = CAM[t.de], b = CAM[t.para];
      t.ax = a.x; t.az = a.z; t.bx = b.x; t.bz = b.z;
      t.dx = b.x - a.x; t.dz = b.z - a.z;
      t.comprimento = Math.sqrt(t.dx * t.dx + t.dz * t.dz);
      t.ux = t.dx / t.comprimento; t.uz = t.dz / t.comprimento;
      t.px = -t.uz; t.pz = t.ux; // perpendicular
      t.ang = Math.atan2(t.dz, t.dx);
      a.aberturas.push({ ang: t.ang, meia: t.meia });
      b.aberturas.push({ ang: Math.atan2(-t.dz, -t.dx), meia: t.meia });
    });

    // plataforma da câmara dos cristais + rampa voltada ao centro
    var PLATAFORMA = { x: 41.5, z: -20.5, raio: 4.1, altura: 0.6 };
    PLATAFORMA.angRampa = Math.atan2(CAM.cristais.z - PLATAFORMA.z, CAM.cristais.x - PLATAFORMA.x);
    // lago subterrâneo (elipse) e doca de madeira sobre a água
    var LAGO = { x: -38.5, z: -22, rx: 7.2, rz: 5.3 };
    var DOCA = { x: -31.8, z: -18.5, ang: Math.PI, comprimento: 5.2, largura: 1.7, altura: 0.2 };

    // área andável: círculos das câmaras + retângulos dos túneis
    function contem(x, z) {
      var i, c, t, dx, dz;
      for (i = 0; i < CAMARAS.length; i++) {
        c = CAMARAS[i]; dx = x - c.x; dz = z - c.z;
        if (dx * dx + dz * dz <= c.raio * c.raio) return true;
      }
      for (i = 0; i < TUNNEIS.length; i++) {
        t = TUNNEIS[i]; dx = x - t.ax; dz = z - t.az;
        var aoLongo = dx * t.ux + dz * t.uz;
        if (aoLongo < 0 || aoLongo > t.comprimento) continue;
        var lado = dx * t.px + dz * t.pz;
        if (Math.abs(lado) <= t.meia) return true;
      }
      return false;
    }

    // altura do solo: plataforma/rampa, fundo do lago, doca; resto 0
    function alturaEm(x, z) {
      // doca (sobre a água)
      var ddx = x - DOCA.x, ddz = z - DOCA.z;
      var du = ddx * Math.cos(DOCA.ang) + ddz * Math.sin(DOCA.ang);
      var dv = -ddx * Math.sin(DOCA.ang) + ddz * Math.cos(DOCA.ang);
      if (Math.abs(du) <= DOCA.comprimento / 2 && Math.abs(dv) <= DOCA.largura / 2) {
        return DOCA.altura;
      }
      // plataforma dos cristais com rampa suave
      var px = x - PLATAFORMA.x, pz = z - PLATAFORMA.z;
      var distP = Math.sqrt(px * px + pz * pz);
      if (distP <= PLATAFORMA.raio + 2.4) {
        var ru = px * Math.cos(PLATAFORMA.angRampa) + pz * Math.sin(PLATAFORMA.angRampa);
        var rv = -px * Math.sin(PLATAFORMA.angRampa) + pz * Math.cos(PLATAFORMA.angRampa);
        if (ru > 2.3 && Math.abs(rv) <= 1.6) {
          // rampa: 0,6m no topo (ru=2,3) descendo a 0 em ru=6,2
          return PLATAFORMA.altura * (1 - suave01((ru - 2.3) / 3.9));
        }
        if (distP <= PLATAFORMA.raio) return PLATAFORMA.altura;
      }
      // lago: beira desce suave até -0,4m no fundo
      var qx = (x - LAGO.x) / LAGO.rx, qz = (z - LAGO.z) / LAGO.rz;
      var q = Math.sqrt(qx * qx + qz * qz);
      if (q < 1) return -0.4 * suave01((1 - q) / 0.22);
      return 0;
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
    var instCristais = [];  // cristalzinhos marcando túneis/câmaras
    var instManchas = [];   // manchas de luz no chão (aditivas)
    var matCristalInst = null;
    var feixesAnim = [];    // {mat, base, fase, x, z}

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
        if (vaoEntrada) { // bocas dos túneis na parede da câmara principal
          var naBoca = false;
          for (var ab = 0; ab < CAM.principal.aberturas.length; ab++) {
            var abertura = CAM.principal.aberturas[ab];
            if (angDiff(a, abertura.ang) < Math.atan2(abertura.meia + 0.55, raio)) { naBoca = true; break; }
          }
          if (naBoca) continue;
        }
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
      var bocaPerto = false;
      for (var ab2 = 0; ab2 < CAM.principal.aberturas.length; ab2++) {
        if (angDiff(ga, CAM.principal.aberturas[ab2].ang) < 0.24) { bocaPerto = true; break; }
      }
      if (bocaPerto) continue;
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
      [-9.6, -10.4, 1.7], [9.8, -10.8, 1.9], [-13.5, -0.5, 1.5],
      [13.4, 0.8, 1.6], [-12.6, -3.4, 1.3], [12.8, -2.2, 1.4]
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
      violeta: { base: 0x1d0f45, emissiva: 0x6a4dff, luz: 0x7755ff },
      ciano:   { base: 0x06283d, emissiva: 0x2fd4ff, luz: 0x35c8ff },
      ambar:   { base: 0x3d2006, emissiva: 0xffa63d, luz: 0xff9a2a }
    };

    function aglomeradoCristais(x, z, escala, tipo, comLuz, qtd, yBase) {
      var t = TIPOS_CRISTAL[tipo];
      var matC = materialCristal(t.base, t.emissiva, 1.55);
      var g = new THREE.Group();
      g.position.set(x, yBase || 0, z);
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
        luz = new THREE.PointLight(t.luz, 30, 14, 2); // alcance enxuto (decay 2: além disso quase não ilumina)
        luz.position.set(x, (yBase || 0) + 1.7 * escala, z);
        grupo.add(luz);
      }
      cristaisAnim.push({
        mat: matC, base: 1.55, fase: rnd() * Math.PI * 2,
        luz: luz, luzBase: 30, halo: halo, haloBase: 0.07, mancha: mancha, x: x, z: z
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
    var luzGigante = new THREE.PointLight(0x9b4dff, 55, 20, 2);
    luzGigante.position.set(0, 3.4, -11.6);
    grupo.add(luzGigante);
    cristaisAnim.push({
      mat: matGigante, base: 1.8, fase: 0,
      luz: luzGigante, luzBase: 55, halo: haloGigante, haloBase: 0.09, mancha: manchaGigante, x: 0, z: -12.9
    });
    cristaisAnim.push({
      mat: matGiganteVerm, base: 1.6, fase: 1.7, luz: null, luzBase: 0, halo: null, haloBase: 0, mancha: null, x: 0, z: -12.9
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
    var runa = null, matRuna = null, runas = [];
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
      runas.push(runa);
    }

    // ============================================================
    // TOCHAS (3) com chama pulsando e luz tremulante
    // ============================================================
    var chamas = []; // {grupo, externa, media, interna, luz, halo, fase}
    var geoChama = new THREE.ConeGeometry(0.5, 1, 9);
    geoChama.translate(0, 0.5, 0);
    function tocha(x, z, opcoes) {
      opcoes = opcoes || {};
      var g = new THREE.Group();
      g.position.set(x, opcoes.y || 0, z);
      // +z local aponta para o alvo (centro da câmara por padrão)
      var alvoX = opcoes.alvoX != null ? opcoes.alvoX : 0;
      var alvoZ = opcoes.alvoZ != null ? opcoes.alvoZ : 0;
      g.rotation.y = Math.atan2(alvoX - x, alvoZ - z);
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
      var luz = null;
      if (opcoes.comLuz !== false) {
        luz = new THREE.PointLight(0xff7a26, 26, 13, 2);
        luz.position.set(0, 2.5, 0.7);
        g.add(luz);
      }
      chamas.push({
        grupo: chamaG, externa: externa, media: media, interna: interna,
        luz: luz, halo: halo, faiscas: faiscas, fase: rnd() * Math.PI * 2, x: x, z: z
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
    function anelOnda(x, z, fase, escalaMax, y) {
      var m = mesh(geoAnel, matBasico({
        color: 0xa9cfff, transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      }), x, y != null ? y : 0.065, z);
      m.rotation.x = -Math.PI / 2;
      aneis.push({ mesh: m, fase: fase, escalaMax: escalaMax, x: x, z: z });
    }
    anelOnda(POCA.x, POCA.z, 0, 1.7);
    anelOnda(POCA.x - 1.2, POCA.z + 0.6, 0.45, 1.1);
    anelOnda(POCA.x + 1.3, POCA.z - 0.5, 0.75, 1.0);

    // gotas caindo do teto
    var gotas = [];
    var geoGota = new THREE.SphereGeometry(0.05, 8, 8);
    function gota(x, z, altura, velocidade, fase, solo) {
      var m = mesh(geoGota, matBasico({
        color: 0xbfe0ff, transparent: true, opacity: 0.8,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), x, altura, z, 1, 2.4, 1);
      gotas.push({ mesh: m, altura: altura, velocidade: velocidade, fase: fase, solo: solo || 0, x: x, z: z });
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
    function cogumelos(x, z, qtd, escala, matChapeu, yBase) {
      var g = new THREE.Group();
      g.position.set(x, yBase || 0, z);
      grupo.add(g);
      for (var i = 0; i < qtd; i++) {
        var a = rnd() * Math.PI * 2, d = rnd() * 0.75 * escala;
        var cx = Math.cos(a) * d, cz = Math.sin(a) * d;
        var altura = faixa(0.22, 0.55) * escala;
        var caule = meshEm(g, geoCilindro, matCaule, cx, altura / 2, cz, 0.05 * escala, altura, 0.05 * escala);
        caule.rotation.z = faixa(-0.16, 0.16);
        var chapeu = meshEm(g, geoChapeu, matChapeu || matCogumelo, cx, altura, cz,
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
    function criarMorcego(cx, cz) {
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
        grupo: morcego, asaDir: asaDir, asaEsq: asaEsq, cx: cx, cz: cz,
        raio: faixa(5.5, 10), altura: faixa(6.8, 8.8),
        velocidade: faixa(0.22, 0.38) * (rnd() < 0.5 ? 1 : -1),
        fase: rnd() * Math.PI * 2, bater: faixa(9, 13)
      });
    }
    for (var mi = 0; mi < 5; mi++) criarMorcego(0, -1.5);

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

    // ============================================================
    // REDE NOVA: túneis de rocha + câmaras dos cristais, lago,
    // ossos e desabamento. Rochas/cristais/estalactites são
    // instanciados; luz pontual só 1–2 por câmara (emissivo faz
    // o resto). A face da rocha fica ~0,35m além do contem.
    // ============================================================
    var matChaoNovo = matProprio({
      color: texChao ? 0xbfb4d4 : 0x241e30, map: texChao || null,
      roughness: 0.96, metalness: 0.04
    });
    var matTetoNovo = matProprio({
      color: 0x161120, roughness: 1, flatShading: true, side: THREE.DoubleSide
    });
    var matFundoEscuro = matBasico({ color: 0x07050c });
    matCristalInst = matBasico({ color: 0xffffff });
    var matCogumeloTeal = matProprio({
      color: 0x063d33, emissive: 0x2fffc8, emissiveIntensity: 1.3, roughness: 0.4, flatShading: true
    });
    var matCogumeloVerde = matProprio({
      color: 0x1d3d06, emissive: 0x8aff3d, emissiveIntensity: 1.15, roughness: 0.4, flatShading: true
    });
    var matCogumeloRoxo = matProprio({
      color: 0x2c0a4d, emissive: 0xb45cff, emissiveIntensity: 1.25, roughness: 0.4, flatShading: true
    });

    function pertoDeAbertura(cam, angulo, folga) {
      for (var i = 0; i < cam.aberturas.length; i++) {
        if (angDiff(angulo, cam.aberturas[i].ang) < folga) return true;
      }
      return false;
    }
    function dentroDeEvitar(x, z, evitar) {
      if (!evitar) return false;
      for (var i = 0; i < evitar.length; i++) {
        var dx = x - evitar[i].x, dz = z - evitar[i].z;
        if (dx * dx + dz * dz < evitar[i].raio * evitar[i].raio) return true;
      }
      return false;
    }
    function alturaTetoCam(cam, x, z) {
      var r = cam.raio + 3.2;
      var dx = x - cam.x, dz = z - cam.z;
      var dentro = Math.max(0, r * r - dx * dx - dz * dz);
      return 2.8 + 0.52 * Math.sqrt(dentro) - 0.25;
    }

    // anel de rochas de uma câmara nova (com bocas de túnel)
    function camadaParedeCam(cam, qtd, raio, yBase, escMin, escMax, altMin, altMax, comAberturas) {
      for (var i = 0; i < qtd; i++) {
        var a = (i / qtd) * Math.PI * 2 + faixa(-0.05, 0.05);
        if (comAberturas) {
          var naBoca = false;
          for (var j = 0; j < cam.aberturas.length; j++) {
            if (angDiff(a, cam.aberturas[j].ang) < Math.atan2(cam.aberturas[j].meia + 0.55, raio)) { naBoca = true; break; }
          }
          if (naBoca) continue;
        }
        var r = raio + faixa(-0.6, 0.8);
        var sx = faixa(escMin, escMax), sy = faixa(altMin, altMax);
        instRochas.push({
          x: cam.x + Math.cos(a) * r, y: yBase + sy * 0.32, z: cam.z + Math.sin(a) * r,
          rx: faixa(-0.35, 0.35), ry: rnd() * Math.PI * 2, rz: faixa(-0.35, 0.35),
          sx: sx, sy: sy, sz: sx * faixa(0.75, 1.15),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
    }

    // base de uma câmara nova: chão, anel de rochas, cúpula,
    // estalactites, estalagmites e pedrinhas
    function construirCamaraBase(cam, evitar, semChao) {
      var fundoCam = mesh(geoDisco, matFundoEscuro, cam.x, -0.09, cam.z, cam.raio + 5, cam.raio + 5, 1);
      fundoCam.rotation.x = -Math.PI / 2;
      if (!semChao) {
        var chaoCam = mesh(geoDisco, matChaoNovo, cam.x, -0.02, cam.z, cam.raio + 2.4, cam.raio + 2.4, 1);
        chaoCam.rotation.x = -Math.PI / 2;
      }
      var circ = Math.PI * 2 * cam.raio;
      camadaParedeCam(cam, Math.round(circ / 1.9), cam.raio + 3.3, 0, 2.6, 4.2, 4.5, 7.5, true);
      camadaParedeCam(cam, Math.round(circ / 2.2), cam.raio + 1.8, 0, 2.0, 3.4, 3.4, 6.0, true);
      camadaParedeCam(cam, Math.round(circ / 2.5), cam.raio + 1.9, 4.4, 2.2, 3.6, 3.2, 5.2, false);
      camadaParedeCam(cam, Math.round(circ / 3.2), cam.raio + 0.8, 7.2, 1.8, 3.0, 2.6, 4.2, false);
      var tetoCam = new THREE.Mesh(
        new THREE.SphereGeometry(cam.raio + 3.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2),
        matTetoNovo
      );
      tetoCam.position.set(cam.x, 2.8, cam.z);
      tetoCam.scale.y = 0.52;
      grupo.add(tetoCam);
      // estalactites
      var qtdEst = Math.round(cam.raio * 6);
      for (var i = 0; i < qtdEst; i++) {
        var ea = rnd() * Math.PI * 2, er = Math.sqrt(rnd()) * (cam.raio + 1);
        var ex = cam.x + Math.cos(ea) * er, ez = cam.z + Math.sin(ea) * er;
        instEstalactites.push({
          x: ex, y: alturaTetoCam(cam, ex, ez), z: ez,
          rx: faixa(-0.09, 0.09), ry: rnd() * Math.PI, rz: faixa(-0.09, 0.09),
          sx: faixa(0.22, 0.85), sy: faixa(1.1, 4.2) * (er < 4 ? 0.7 : 1), sz: faixa(0.22, 0.85),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
      // estalagmites perto da parede (fora das bocas)
      var qtdEstalag = Math.round(cam.raio * 2.6);
      for (var g = 0; g < qtdEstalag; g++) {
        var ga = rnd() * Math.PI * 2;
        if (pertoDeAbertura(cam, ga, 0.3)) continue;
        var gr = faixa(cam.raio - 2.8, cam.raio - 0.8);
        var gx = cam.x + Math.cos(ga) * gr, gz = cam.z + Math.sin(ga) * gr;
        if (dentroDeEvitar(gx, gz, evitar)) continue;
        var gh = faixa(0.9, 3.2), gw = faixa(0.35, 0.9);
        instEstalagmites.push({
          x: gx, y: 0, z: gz, rx: faixa(-0.06, 0.06), ry: rnd() * Math.PI, rz: faixa(-0.06, 0.06),
          sx: gw, sy: gh, sz: gw, cor: escolherLocal(PALETA_ROCHA)
        });
        if (gh > 1.9) colisores.push({ x: gx, z: gz, raio: gw * 0.95 });
      }
      // pedrinhas
      var qtdPed = Math.round(cam.raio * 11);
      for (var p = 0; p < qtdPed; p++) {
        var pa = rnd() * Math.PI * 2, pr = Math.sqrt(rnd()) * (cam.raio - 0.3);
        var px = cam.x + Math.cos(pa) * pr, pz = cam.z + Math.sin(pa) * pr;
        if (dentroDeEvitar(px, pz, evitar)) continue;
        var ps = faixa(0.07, 0.34);
        instPedrinhas.push({
          x: px, y: ps * 0.35, z: pz,
          rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
          sx: ps * faixa(0.8, 1.5), sy: ps * 0.65, sz: ps * faixa(0.8, 1.4),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
    }

    // cristalzinho marcador (instanciado, emissivo via cor)
    function cristalMarcador(x, z, escala, cor, yBase) {
      instCristais.push({
        x: x, y: yBase || 0, z: z,
        rx: faixa(-0.22, 0.22), ry: rnd() * Math.PI, rz: faixa(-0.22, 0.22),
        sx: 0.34 * escala, sy: faixa(0.8, 1.35) * escala, sz: 0.34 * escala,
        cor: cor
      });
      instManchas.push({
        x: x, y: (yBase || 0) + 0.04, z: z, rx: -Math.PI / 2, ry: 0, rz: 0,
        sx: 1.15 * escala, sy: 1.15 * escala, sz: 1, cor: cor
      });
    }

    // túnel: chão, paredes de rocha dos dois lados, teto escuro,
    // arcos, estalactites, cristais marcando o caminho e bocas
    // emolduradas (pilares + verga) alinhadas com o contem
    function construirTunel(t) {
      var camA = CAM[t.de], camB = CAM[t.para];
      var s0 = camA.raio - 0.6, s1 = t.comprimento - camB.raio + 0.6;
      var seg = s1 - s0, sMeio = (s0 + s1) / 2;
      var meioX = t.ax + t.ux * sMeio, meioZ = t.az + t.uz * sMeio;
      // chão e teto
      var chaoTunel = mesh(new THREE.PlaneGeometry(seg + 3, (t.meia + 1.6) * 2),
        matChaoNovo, meioX, -0.015, meioZ);
      chaoTunel.rotation.x = -Math.PI / 2;
      chaoTunel.rotation.z = -t.ang;
      var tetoTunel = mesh(geoCaixa, matTetoNovo, meioX, 4.85, meioZ, seg + 4, 0.5, (t.meia + 2.3) * 2);
      tetoTunel.rotation.y = -t.ang;
      // paredes segmentadas dos dois lados (face a meia+0,35)
      for (var s = s0; s <= s1; s += 1.55) {
        for (var lado = -1; lado <= 1; lado += 2) {
          var szP = faixa(1.9, 2.7), syP = faixa(3.6, 5.6);
          var off = lado * (t.meia + 0.35 + szP / 2 + faixa(-0.08, 0.22));
          instRochas.push({
            x: t.ax + t.ux * s + t.px * off, y: syP * 0.32,
            z: t.az + t.uz * s + t.pz * off,
            rx: faixa(-0.3, 0.3), ry: -t.ang + faixa(-0.3, 0.3), rz: faixa(-0.3, 0.3),
            sx: faixa(1.9, 2.7), sy: syP, sz: szP,
            cor: escolherLocal(PALETA_ROCHA)
          });
        }
      }
      // fileira alta + arcos de pedra sobre o caminho
      for (var s2 = s0 + 1; s2 <= s1; s2 += 2.3) {
        for (var lado2 = -1; lado2 <= 1; lado2 += 2) {
          var off2 = lado2 * (t.meia + 0.85);
          instRochas.push({
            x: t.ax + t.ux * s2 + t.px * off2, y: 3.9,
            z: t.az + t.uz * s2 + t.pz * off2,
            rx: faixa(-0.3, 0.3), ry: -t.ang + faixa(-0.3, 0.3), rz: faixa(-0.3, 0.3),
            sx: faixa(1.8, 2.6), sy: faixa(2.2, 3.4), sz: faixa(1.8, 2.6),
            cor: escolherLocal(PALETA_ROCHA)
          });
        }
      }
      for (var s3 = s0 + 2.2; s3 <= s1 - 1; s3 += 4.6) {
        instRochas.push({
          x: t.ax + t.ux * s3, y: 4.4, z: t.az + t.uz * s3,
          rx: faixa(-0.12, 0.12), ry: -t.ang, rz: faixa(-0.12, 0.12),
          sx: 1.7, sy: 1.5, sz: t.meia * 2 + 1.8,
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
      // estalactites e pedrinhas do túnel
      var qtdEstT = Math.round(seg / 1.7);
      for (var e = 0; e < qtdEstT; e++) {
        var se = faixa(s0, s1), oe = faixa(-t.meia * 0.7, t.meia * 0.7);
        instEstalactites.push({
          x: t.ax + t.ux * se + t.px * oe, y: 4.65, z: t.az + t.uz * se + t.pz * oe,
          rx: faixa(-0.08, 0.08), ry: rnd() * Math.PI, rz: faixa(-0.08, 0.08),
          sx: faixa(0.2, 0.55), sy: faixa(0.8, 1.9), sz: faixa(0.2, 0.55),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
      for (var p = 0; p < Math.round(seg * 2.2); p++) {
        var sp = faixa(s0, s1), op = faixa(-t.meia + 0.25, t.meia - 0.25);
        var ps = faixa(0.07, 0.3);
        instPedrinhas.push({
          x: t.ax + t.ux * sp + t.px * op, y: ps * 0.35, z: t.az + t.uz * sp + t.pz * op,
          rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
          sx: ps * 1.3, sy: ps * 0.65, sz: ps * 1.2,
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
      // cristais marcando o caminho, alternando o lado
      var ladoM = 1;
      for (var s4 = s0 + 1.6; s4 <= s1 - 0.8; s4 += 4.2) {
        var offM = ladoM * (t.meia + 0.02);
        cristalMarcador(t.ax + t.ux * s4 + t.px * offM,
          t.az + t.uz * s4 + t.pz * offM, faixa(0.8, 1.15), t.corCristal);
        ladoM = -ladoM;
      }
      // passagem estreita: rochas salientes apertando o caminho
      if (t.meia < 1.4) {
        var ladoS = 1;
        for (var s5 = s0 + 3; s5 <= s1 - 2; s5 += 5.2) {
          var offS = ladoS * (t.meia + 0.5);
          var salX = t.ax + t.ux * s5 + t.px * offS;
          var salZ = t.az + t.uz * s5 + t.pz * offS;
          instRochas.push({
            x: salX, y: 1.15, z: salZ,
            rx: faixa(-0.3, 0.3), ry: rnd() * Math.PI, rz: faixa(-0.3, 0.3),
            sx: 1.35, sy: 2.5, sz: 1.35, cor: escolherLocal(PALETA_ROCHA)
          });
          colisores.push({ x: salX, z: salZ, raio: 0.58 });
          ladoS = -ladoS;
        }
      }
      // bocas emolduradas nas duas pontas (pilares + verga)
      [[camA, 1], [camB, -1]].forEach(function (ponta) {
        var cam = ponta[0], sinal = ponta[1];
        var bx = cam.x + t.ux * sinal * (cam.raio + 0.45);
        var bz = cam.z + t.uz * sinal * (cam.raio + 0.45);
        [-1, 1].forEach(function (ladoB) {
          instRochas.push({
            x: bx + t.px * ladoB * (t.meia + 0.8), y: 1.75,
            z: bz + t.pz * ladoB * (t.meia + 0.8),
            rx: faixa(-0.2, 0.2), ry: rnd() * Math.PI, rz: faixa(-0.2, 0.2),
            sx: 1.75, sy: 5.4, sz: 1.75, cor: escolherLocal(PALETA_ROCHA)
          });
        });
        instRochas.push({
          x: bx, y: 4.55, z: bz,
          rx: faixa(-0.1, 0.1), ry: -t.ang, rz: faixa(-0.1, 0.1),
          sx: 1.9, sy: 1.6, sz: t.meia * 2 + 2.4, cor: escolherLocal(PALETA_ROCHA)
        });
      });
    }
    TUNNEIS.forEach(construirTunel);

    // feixe de luz translúcido (cone aditivo) reutilizável
    function feixeLuz(x, y, z, raioTopo, raioBase, altura, cor, opacidade, inclinacaoZ, rotY) {
      var matF = matBasico({
        color: cor, transparent: true, opacity: opacidade,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      var f = new THREE.Mesh(new THREE.CylinderGeometry(raioTopo, raioBase, altura, 20, 1, true), matF);
      f.position.set(x, y, z);
      f.rotation.y = rotY || 0;
      f.rotation.z = inclinacaoZ || 0;
      grupo.add(f);
      feixesAnim.push({ mat: matF, base: opacidade, fase: rnd() * Math.PI * 2, x: x, z: z });
      return f;
    }

    // ============================================================
    // CÂMARA DOS CRISTAIS: plataforma com rampa, cristais gigantes
    // roxos/vermelhos pulsando, círculo de runas e feixe de luz
    // ============================================================
    (function camaraCristais() {
      var cam = CAM.cristais;
      construirCamaraBase(cam, [{ x: PLATAFORMA.x, z: PLATAFORMA.z, raio: PLATAFORMA.raio + 2.6 }]);
      // plataforma circular elevada
      var plat = new THREE.Mesh(
        new THREE.CylinderGeometry(PLATAFORMA.raio, PLATAFORMA.raio + 0.45, PLATAFORMA.altura, 28),
        matPedraMedia
      );
      plat.position.set(PLATAFORMA.x, PLATAFORMA.altura / 2, PLATAFORMA.z);
      grupo.add(plat);
      var topoPlat = mesh(geoDisco, matPedraClara, PLATAFORMA.x, PLATAFORMA.altura + 0.012, PLATAFORMA.z,
        PLATAFORMA.raio, PLATAFORMA.raio, 1);
      topoPlat.rotation.x = -Math.PI / 2;
      // pedras na borda da plataforma (menos no vão da rampa)
      for (var i = 0; i < 22; i++) {
        var a = (i / 22) * Math.PI * 2;
        if (angDiff(a, PLATAFORMA.angRampa) < 0.5) continue;
        var bs = faixa(0.35, 0.7);
        instPedrinhas.push({
          x: PLATAFORMA.x + Math.cos(a) * (PLATAFORMA.raio - 0.15), y: PLATAFORMA.altura + bs * 0.3,
          z: PLATAFORMA.z + Math.sin(a) * (PLATAFORMA.raio - 0.15),
          rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
          sx: bs * 1.3, sy: bs * 0.8, sz: bs * 1.2, cor: escolherLocal(PALETA_ROCHA)
        });
      }
      // rampa de pedra voltada ao centro da câmara
      var rampaG = new THREE.Group();
      rampaG.position.set(PLATAFORMA.x, 0, PLATAFORMA.z);
      rampaG.rotation.y = -PLATAFORMA.angRampa;
      grupo.add(rampaG);
      var rampa = meshEm(rampaG, geoCaixa, matPedraClara, 4.25, 0.27, 0, 4.1, 0.18, 3.2);
      rampa.rotation.z = -Math.atan2(PLATAFORMA.altura, 3.9);
      [-1.75, 1.75].forEach(function (lz) {
        for (var k = 0; k < 4; k++) {
          var pedra = meshEm(rampaG, geoDodeca, matPedraMedia,
            2.9 + k * 1.05, 0.55 - k * 0.16, lz, 0.55, 0.75 - k * 0.12, 0.55);
          pedra.rotation.set(rnd(), rnd() * 3, rnd());
        }
      });
      // círculo de runas no topo da plataforma
      if (matRuna) {
        var runaPlat = mesh(new THREE.PlaneGeometry(5.6, 5.6), matRuna,
          PLATAFORMA.x, PLATAFORMA.altura + 0.05, PLATAFORMA.z);
        runaPlat.rotation.x = -Math.PI / 2;
        runas.push(runaPlat);
      }
      // cristais gigantes sobre a plataforma e no chão da câmara
      aglomeradoCristais(42.9, -21.9, 1.9, 'roxo', true, 8, PLATAFORMA.altura);
      aglomeradoCristais(39.7, -22.4, 1.3, 'vermelho', false, 7, PLATAFORMA.altura);
      aglomeradoCristais(31.6, -24.2, 1.2, 'violeta', false, 7);
      aglomeradoCristais(44.6, -13.4, 1.25, 'vermelho', true, 7);
      aglomeradoCristais(33.8, -12.6, 0.8, 'roxo', false, 6);
      aglomeradoCristais(45.2, -19.5, 0.7, 'violeta', false, 5);
      // feixe de luz caindo sobre a plataforma
      feixeLuz(PLATAFORMA.x - 0.6, 4.6, PLATAFORMA.z + 0.4, 0.65, 2.7, 8.6, 0xc9a0ff, 0.10, 0.14);
      var manchaPlat = mesh(geoDisco, matBasico({
        color: 0xb45cff, transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), PLATAFORMA.x, PLATAFORMA.altura + 0.04, PLATAFORMA.z, 3.4, 3.4, 1);
      manchaPlat.rotation.x = -Math.PI / 2;
      cogumelos(30.5, -17.5, 6, 1, matCogumeloRoxo);
      cogumelos(42.5, -10.5, 6, 0.95, matCogumeloRoxo);
      cristalMarcador(36.5, -25.5, 1.2, 0xff4455);
      cristalMarcador(29.5, -20.5, 1.1, 0xb45cff);
      criarMorcego(cam.x, cam.z);
      criarMorcego(cam.x, cam.z);
    })();

    // ============================================================
    // LAGO SUBTERRÂNEO: água escura reflexiva, beira andável que
    // mergulha a -0,4m, anéis de gota, estalactites, cogumelos
    // bioluminescentes, doca podre e barquinho
    // ============================================================
    var matLago = null, matBrilhoLago = null;
    (function camaraLago() {
      var cam = CAM.lago;
      construirCamaraBase(cam, [{ x: LAGO.x, z: LAGO.z, raio: 8 }], true);
      // chão da câmara com buraco elíptico onde fica o lago
      var forma = new THREE.Shape();
      forma.absarc(0, 0, cam.raio + 2.4, 0, Math.PI * 2, false);
      var buraco = new THREE.Path();
      buraco.absellipse(LAGO.x - cam.x, -(LAGO.z - cam.z), LAGO.rx, LAGO.rz, 0, Math.PI * 2, true);
      forma.holes.push(buraco);
      var matChaoLago = matChaoNovo;
      if (texChao && texChao.clone) {
        var texLago = texChao.clone();
        texLago.wrapS = THREE.RepeatWrapping;
        texLago.wrapT = THREE.RepeatWrapping;
        if (texLago.repeat) texLago.repeat.set(0.22, 0.22);
        texLago.needsUpdate = true;
        matChaoLago = matProprio({ color: 0xbfb4d4, map: texLago, roughness: 0.96, metalness: 0.04 });
      }
      var geoChaoLago = new THREE.ShapeGeometry(forma, 40);
      geoChaoLago.rotateX(-Math.PI / 2);
      var chaoLago = new THREE.Mesh(geoChaoLago, matChaoLago);
      chaoLago.position.set(cam.x, -0.02, cam.z);
      grupo.add(chaoLago);
      // bacia: parede inclinada da beira + fundo escuro molhado
      var matBacia = matProprio({ color: 0x141c26, roughness: 0.55, metalness: 0.25, side: THREE.DoubleSide, flatShading: true });
      var bacia = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.78, 0.44, 44, 1, true), matBacia);
      bacia.position.set(LAGO.x, -0.22, LAGO.z);
      bacia.scale.set(LAGO.rx, 1, LAGO.rz);
      grupo.add(bacia);
      var fundoLago = mesh(geoDisco, matProprio({ color: 0x0a121e, roughness: 0.4, metalness: 0.3 }),
        LAGO.x, -0.44, LAGO.z, LAGO.rx * 0.8, LAGO.rz * 0.8, 1);
      fundoLago.rotation.x = -Math.PI / 2;
      // água escura reflexiva
      matLago = matProprio({
        color: 0x0a2036, roughness: 0.05, metalness: 0.92,
        transparent: true, opacity: 0.93, emissive: 0x07263d, emissiveIntensity: 0.6
      });
      var agua = mesh(geoDisco, matLago, LAGO.x, -0.06, LAGO.z, LAGO.rx * 0.97, LAGO.rz * 0.97, 1);
      agua.rotation.x = -Math.PI / 2;
      matBrilhoLago = matBasico({
        color: 0x3fa8d8, transparent: true, opacity: 0.13,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      var brilhoLago = mesh(geoDisco, matBrilhoLago, LAGO.x + 1.2, -0.04, LAGO.z - 0.8,
        LAGO.rx * 0.6, LAGO.rz * 0.55, 1);
      brilhoLago.rotation.x = -Math.PI / 2;
      // pedrinhas na beira
      for (var i = 0; i < 40; i++) {
        var a = (i / 40) * Math.PI * 2 + faixa(-0.07, 0.07);
        var bs = faixa(0.16, 0.45);
        instPedrinhas.push({
          x: LAGO.x + Math.cos(a) * (LAGO.rx + faixa(0.05, 0.4)), y: bs * 0.35,
          z: LAGO.z + Math.sin(a) * (LAGO.rz + faixa(0.05, 0.4)),
          rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
          sx: bs * 1.3, sy: bs * 0.8, sz: bs * 1.2, cor: escolherLocal(PALETA_ROCHA)
        });
      }
      // estalactite grande sobre o lago + gotas + anéis
      instEstalactites.push({
        x: LAGO.x, y: alturaTetoCam(cam, LAGO.x, LAGO.z), z: LAGO.z,
        rx: 0, ry: 0.5, rz: 0, sx: 0.9, sy: 5.0, sz: 0.9, cor: 0x332c3d
      });
      anelOnda(LAGO.x, LAGO.z, 0, 2.2, -0.03);
      anelOnda(LAGO.x - 2.6, LAGO.z + 1.4, 0.4, 1.4, -0.03);
      anelOnda(LAGO.x + 3.0, LAGO.z - 1.2, 0.7, 1.3, -0.03);
      anelOnda(LAGO.x + 0.8, LAGO.z + 2.4, 0.2, 1.1, -0.03);
      gota(LAGO.x, LAGO.z, alturaTetoCam(cam, LAGO.x, LAGO.z) - 4.8, 0.4, 0, -0.06);
      gota(LAGO.x - 2.6, LAGO.z + 1.4, 7.6, 0.34, 0.4, -0.06);
      gota(LAGO.x + 3.0, LAGO.z - 1.2, 8.2, 0.31, 0.7, -0.06);
      // cogumelos bioluminescentes na beira (fora da doca, a leste)
      for (var c = 0; c < 7; c++) {
        var ca = (c / 7) * Math.PI * 2 + 0.45;
        if (Math.abs(Math.cos(ca)) > 0.82 && Math.cos(ca) > 0) continue; // lado da doca
        cogumelos(LAGO.x + Math.cos(ca) * (LAGO.rx + 1.1),
          LAGO.z + Math.sin(ca) * (LAGO.rz + 1.1), 6, faixa(0.95, 1.25), matCogumeloTeal);
      }
      // doca de madeira podre avançando sobre a água
      var docaG = new THREE.Group();
      docaG.position.set(DOCA.x, 0, DOCA.z);
      docaG.rotation.y = -DOCA.ang;
      grupo.add(docaG);
      for (var t = 0; t < 9; t++) {
        var tabua = meshEm(docaG, geoCaixa, t % 3 === 2 ? matMadeiraEscura : matMadeira,
          -2.4 + t * 0.6, 0.16, faixa(-0.04, 0.04), 0.52, 0.09, DOCA.largura);
        tabua.rotation.y = faixa(-0.03, 0.03);
        if (t === 8) { tabua.rotation.z = 0.16; tabua.position.y = 0.1; } // tábua quebrada na ponta
      }
      [-0.72, 0.72].forEach(function (lz) {
        meshEm(docaG, geoCaixa, matMadeiraEscura, 0, 0.07, lz, DOCA.comprimento, 0.12, 0.18);
      });
      [[-2.3, -0.8], [-2.3, 0.8], [0, -0.8], [0, 0.8], [2.3, -0.8], [2.3, 0.8]].forEach(function (poste) {
        var p = meshEm(docaG, geoCilindro, matMadeiraEscura, poste[0], -0.15, poste[1], 0.1, 1.25, 0.1);
        p.rotation.z = faixa(-0.07, 0.07);
      });
      // barquinho encalhado na beira norte
      var barco = new THREE.Group();
      barco.position.set(-36.2, -0.02, -17.3);
      barco.rotation.y = 0.65;
      barco.rotation.z = 0.06;
      grupo.add(barco);
      meshEm(barco, geoCaixa, matMadeiraEscura, 0, 0.22, 0, 2.7, 0.5, 1.15);
      var proa = meshEm(barco, geoCristal, matMadeira, 1.65, 0.02, 0, 0.62, 1.05, 0.62);
      proa.rotation.z = -Math.PI / 2;
      [-0.58, 0.58].forEach(function (lz) {
        meshEm(barco, geoCaixa, matMadeira, 0, 0.52, lz, 2.8, 0.14, 0.14);
      });
      meshEm(barco, geoCaixa, matMadeira, -0.5, 0.48, 0, 0.4, 0.1, 1.05); // banco
      var mastro = meshEm(barco, geoCilindro, matMadeiraEscura, 0.35, 1.35, 0, 0.06, 2.1, 0.06);
      mastro.rotation.z = 0.1;
      var vela = meshEm(barco, new THREE.PlaneGeometry(1.15, 1.3),
        matProprio({ color: 0x8a7f6d, roughness: 1, side: THREE.DoubleSide }), 0.42, 1.55, 0.02);
      vela.rotation.y = 0.25;
      vela.rotation.z = 0.12;
      colisores.push({ x: -36.2, z: -17.3, raio: 1.25 });
      // cristais ciano, tocha da doca (sem luz) e luz fria do lago
      aglomeradoCristais(-28.6, -27.5, 1.0, 'ciano', false, 7);
      aglomeradoCristais(-45.5, -14.5, 0.85, 'ciano', false, 6);
      tocha(-29.7, -16.6, { comLuz: false, alvoX: LAGO.x, alvoZ: LAGO.z });
      var luzLago = new THREE.PointLight(0x2fa8d8, 34, 17, 2);
      luzLago.position.set(cam.x, 3.4, cam.z);
      grupo.add(luzLago);
      cristalMarcador(-27.5, -22.5, 1.15, 0x2fd4ff);
      cristalMarcador(-40.5, -11.5, 1.05, 0x3dffb0);
      criarMorcego(cam.x, cam.z);
      criarMorcego(cam.x, cam.z);
    })();

    // ============================================================
    // CÂMARA DOS OSSOS: esqueleto de criatura gigante (costelas
    // em arco andável por baixo, crânio com chifres), ossos,
    // teias e tochas
    // ============================================================
    (function camaraOssos() {
      var cam = CAM.ossos;
      construirCamaraBase(cam);
      // coluna do esqueleto: de A (cauda) a B (crânio)
      var ax = -40.5, az = 25.5, bx = -27.5, bz = 18.5;
      var theta = Math.atan2(bz - az, bx - ax);
      var comp = Math.sqrt((bx - ax) * (bx - ax) + (bz - az) * (bz - az));
      var px = -Math.sin(theta), pz = Math.cos(theta);
      var geoCostelaGrande = new THREE.TorusGeometry(1, 0.045, 7, 26, Math.PI);
      for (var i = 0; i < 9; i++) {
        var tt = i / 8;
        var cx = ax + (bx - ax) * tt, cz = az + (bz - az) * tt;
        var raioCostela = 2.15 + Math.sin(tt * Math.PI) * 1.35;
        var costela = mesh(geoCostelaGrande, i % 2 ? matOssoEscuro : matOsso, cx, 0.12, cz);
        costela.scale.set(raioCostela, raioCostela * (i === 6 ? 0.62 : 1), raioCostela);
        costela.rotation.y = -theta - Math.PI / 2;
        if (i === 6) costela.rotation.z = 0.18; // costela quebrada
        // pés das costelas colidem; o arco por baixo é livre
        colisores.push({ x: cx + px * raioCostela, z: cz + pz * raioCostela, raio: 0.4 });
        colisores.push({ x: cx - px * raioCostela, z: cz - pz * raioCostela, raio: 0.4 });
      }
      // vértebras ao longo do topo + cauda afinando
      for (var v = 0; v < 15; v++) {
        var tv = v / 14;
        var vx = ax + (bx - ax) * tv, vz = az + (bz - az) * tv;
        var alturaV = 0.12 + 2.15 + Math.sin(tv * Math.PI) * 1.35;
        var vert = mesh(geoEsfera, matOssoEscuro, vx, alturaV, vz, 0.44, 0.4, 0.44);
        vert.rotation.y = rnd() * 3;
        var espinho = mesh(geoCristal, matOsso, vx, alturaV + 0.25, vz, 0.3, 0.85, 0.3);
        espinho.rotation.z = faixa(-0.15, 0.15);
      }
      for (var cauda = 1; cauda <= 5; cauda++) {
        var esc = 0.42 - cauda * 0.06;
        mesh(geoEsfera, matOssoEscuro,
          ax - Math.cos(theta) * cauda * 0.95, 2.3 - cauda * 0.36,
          az - Math.sin(theta) * cauda * 0.95, esc, esc * 0.9, esc);
      }
      // crânio gigante com chifres e olhos ainda brilhando
      var cranioG = new THREE.Group();
      var cranioX = bx + Math.cos(theta) * 1.5, cranioZ = bz + Math.sin(theta) * 1.5;
      cranioG.position.set(cranioX, 0, cranioZ);
      cranioG.rotation.y = -theta;
      grupo.add(cranioG);
      meshEm(cranioG, geoEsfera, matOsso, 0, 1.3, 0, 1.55, 1.3, 1.2);
      meshEm(cranioG, geoCaixa, matOssoEscuro, 1.35, 0.95, 0, 1.6, 0.75, 0.95); // focinho
      var mandibula = meshEm(cranioG, geoCaixa, matOsso, 1.2, 0.32, 0, 1.7, 0.28, 0.8);
      mandibula.rotation.z = -0.1;
      var matOlhoEscuro = matBasico({ color: 0x0a0710 });
      var matOlhoBrilho = matBasico({ color: 0xff2233 });
      [-0.62, 0.62].forEach(function (lz) {
        meshEm(cranioG, geoEsfera, matOlhoEscuro, 0.85, 1.45, lz, 0.34, 0.4, 0.3);
        meshEm(cranioG, geoEsfera, matOlhoBrilho, 0.95, 1.45, lz, 0.11, 0.11, 0.11);
        var chifre = meshEm(cranioG, geoCristal, matOssoEscuro, -0.55, 1.9, lz * 1.5, 0.42, 2.1, 0.42);
        chifre.rotation.x = lz > 0 ? 0.85 : -0.85;
        chifre.rotation.z = 0.45;
      });
      for (var dente = 0; dente < 6; dente++) {
        var dt2 = meshEm(cranioG, geoCristal, matOsso, 0.75 + dente * 0.28, 0.62, (dente % 2 ? 0.32 : -0.32), 0.14, 0.42, 0.14);
        dt2.rotation.x = Math.PI;
      }
      colisores.push({ x: cranioX, z: cranioZ, raio: 1.75 });
      // ossos espalhados, crânios e pilha de ossos
      ossoLongo(-31.5, 26.5, 0.9, 2.2);
      ossoLongo(-38.5, 16.5, 2.4, 2.0);
      ossoLongo(-28.5, 24.5, 1.7, 1.8);
      ossoLongo(-42.5, 21.5, 0.4, 1.9);
      ossoLongo(-34.5, 28.5, 2.9, 1.6);
      ossoLongo(-30.5, 15.5, 1.1, 1.7);
      cranio(-32.5, 19.5, 1.2, 1.6);
      cranio(-39.5, 28.5, -0.7, 1.3);
      cranio(-27.8, 27.8, 2.6, 1.1);
      for (var pilha = 0; pilha < 9; pilha++) {
        var pa2 = rnd() * Math.PI * 2, pr2 = rnd() * 1.1;
        var ossoP = mesh(geoCilindro, pilha % 2 ? matOsso : matOssoEscuro,
          -41.5 + Math.cos(pa2) * pr2, 0.16 + rnd() * 0.4, 18.5 + Math.sin(pa2) * pr2,
          0.09, faixa(0.9, 1.6), 0.09);
        ossoP.rotation.set(Math.PI / 2 + faixa(-0.3, 0.3), rnd() * 3, 0);
      }
      colisores.push({ x: -41.5, z: 18.5, raio: 1.1 });
      // teias entre costelas e parede
      if (matTeia) {
        var geoTeiaGrande = new THREE.PlaneGeometry(4.4, 4.4);
        [
          { x: -42.8, y: 4.4, z: 27.5, ry: 0.8, rz: 0 },
          { x: -26.2, y: 4.6, z: 25.8, ry: -0.9, rz: Math.PI / 2 },
          { x: -36.5, y: 4.8, z: 30.8, ry: Math.PI + 0.3, rz: Math.PI }
        ].forEach(function (t2) {
          var teia = mesh(geoTeiaGrande, matTeia, t2.x, t2.y, t2.z);
          teia.rotation.y = t2.ry;
          teia.rotation.z = t2.rz;
        });
      }
      // tochas (só uma com luz), cristais vermelhos e cogumelos
      tocha(-42.3, 16.8, { alvoX: cam.x, alvoZ: cam.z });
      tocha(-26.8, 27.2, { comLuz: false, alvoX: cam.x, alvoZ: cam.z });
      aglomeradoCristais(-43.5, 24.5, 0.9, 'vermelho', false, 6);
      cogumelos(-29.5, 29.5, 6, 1, matCogumeloVerde);
      cogumelos(-40.5, 13.8, 5, 0.95, matCogumeloVerde);
      cristalMarcador(-34, 13.2, 1.1, 0xff4455);
      criarMorcego(cam.x, cam.z);
      criarMorcego(cam.x, cam.z);
      criarMorcego(cam.x, cam.z);
    })();

    // ============================================================
    // DESABAMENTO: saída com luz no fim, bloqueada por pedras
    // empilhadas; placa de perigo e ossos de quem tentou passar
    // ============================================================
    (function camaraDesabamento() {
      var cam = CAM.desabamento;
      var tunel = TUNNEIS[3]; // principal -> desabamento
      var ux = tunel.ux, uz = tunel.uz, px = tunel.px, pz = tunel.pz;
      var pilhaX = cam.x + ux * 4.6, pilhaZ = cam.z + uz * 4.6;
      construirCamaraBase(cam, [{ x: pilhaX, z: pilhaZ, raio: 3.4 }]);
      // clarão do lado de fora, atrás das pedras
      var claridade = mesh(geoDisco, matBasico({ color: 0x8fb4d8 }),
        cam.x + ux * 6.6, 2.7, cam.z + uz * 6.6, 2.6, 3.1, 1);
      claridade.rotation.y = Math.atan2(-ux, -uz);
      // pilha de pedras do desabamento
      for (var i = 0; i < 30; i++) {
        var aoLado = faixa(-2.9, 2.9);
        var aoLongo = faixa(-0.9, 1.3);
        var esc = faixa(0.85, 2.0);
        var alturaPilha = Math.max(0.35, 3.4 - Math.abs(aoLado) * 0.85 - Math.abs(aoLongo) * 0.5);
        instRochas.push({
          x: pilhaX + px * aoLado + ux * aoLongo,
          y: faixa(0.3, alturaPilha),
          z: pilhaZ + pz * aoLado + uz * aoLongo,
          rx: rnd() * 3, ry: rnd() * 3, rz: rnd() * 3,
          sx: esc, sy: esc * faixa(0.8, 1.25), sz: esc * faixa(0.8, 1.1),
          cor: escolherLocal(PALETA_ROCHA)
        });
      }
      for (var k = -2; k <= 2; k++) {
        colisores.push({ x: pilhaX + px * k * 1.35, z: pilhaZ + pz * k * 1.35, raio: 1.1 });
      }
      // feixes de luz fria escapando entre as pedras
      feixeLuz(pilhaX - ux * 2.1 + px * 0.8, 1.9, pilhaZ - uz * 2.1 + pz * 0.8,
        0.32, 1.35, 5.6, 0x9fc8ff, 0.13, Math.PI / 2 - 0.38, -tunel.ang);
      feixeLuz(pilhaX - ux * 1.8 - px * 1.1, 1.5, pilhaZ - uz * 1.8 - pz * 1.1,
        0.22, 0.9, 4.6, 0xcfe4ff, 0.10, Math.PI / 2 - 0.5, -tunel.ang);
      var manchaDesab = mesh(geoDisco, matBasico({
        color: 0x8fb8e8, transparent: true, opacity: 0.17,
        blending: THREE.AdditiveBlending, depthWrite: false
      }), cam.x + ux * 1.7, 0.035, cam.z + uz * 1.7, 2.1, 2.9, 1);
      manchaDesab.rotation.x = -Math.PI / 2;
      manchaDesab.rotation.z = -tunel.ang;
      var luzDesab = new THREE.PointLight(0x9fc8ff, 18, 12, 2);
      luzDesab.position.set(pilhaX - ux * 2.2, 3.0, pilhaZ - uz * 2.2);
      grupo.add(luzDesab);
      // placa de perigo fincada antes da pilha
      var placaX = cam.x - ux * 1.4 + px * 2.3, placaZ = cam.z - uz * 1.4 + pz * 2.3;
      var postePlaca = mesh(geoCilindro, matMadeiraEscura, placaX, 0.75, placaZ, 0.07, 1.5, 0.07);
      postePlaca.rotation.z = 0.07;
      if (util && util.placa) {
        var placa = util.placa('DESABAMENTO', { largura: 2.3, altura: 0.6, fundo: '#4a2410' });
        placa.position.set(placaX, 1.55, placaZ);
        placa.rotation.y = Math.atan2(-ux, -uz);
        placa.rotation.z = 0.05;
        grupo.add(placa);
      } else {
        var tabuaPlaca = mesh(geoCaixa, matMadeira, placaX, 1.55, placaZ, 2.3, 0.6, 0.08);
        tabuaPlaca.rotation.y = Math.atan2(-ux, -uz);
      }
      colisores.push({ x: placaX, z: placaZ, raio: 0.45 });
      // ossos e tralha de quem tentou passar
      cranio(pilhaX - ux * 2.6 + px * 0.9, pilhaZ - uz * 2.6 + pz * 0.9, 2.1, 1.05);
      ossoLongo(pilhaX - ux * 3.1 - px * 0.6, pilhaZ - uz * 3.1 - pz * 0.6, 0.8, 1.1);
      ossoLongo(pilhaX - ux * 2.2 - px * 1.5, pilhaZ - uz * 2.2 - pz * 1.5, 2.5, 0.95);
      var mochila = mesh(geoCaixa, mat(0x5a4326, { roughness: 0.95 }),
        cam.x - ux * 0.4 - px * 2.4, 0.32, cam.z - uz * 0.4 - pz * 2.4, 0.62, 0.66, 0.42);
      mochila.rotation.set(0.15, rnd() * 3, 0.1);
      // picareta largada no chão
      var picG = new THREE.Group();
      picG.position.set(cam.x + px * 1.6, 0.1, cam.z + pz * 1.6);
      picG.rotation.y = rnd() * Math.PI;
      grupo.add(picG);
      var caboPic = meshEm(picG, geoCilindro, matMadeira, 0, 0, 0, 0.05, 1.15, 0.05);
      caboPic.rotation.z = Math.PI / 2;
      var ferroPic = meshEm(picG, geoCaixa, matFerro, 0.55, 0.02, 0, 0.12, 0.1, 0.85);
      ferroPic.rotation.y = 0.15;
      // tocha caída e apagada
      var tochaCaida = mesh(geoCilindro, matMadeiraEscura,
        cam.x - px * 1.8, 0.09, cam.z - pz * 1.8, 0.07, 1.3, 0.07);
      tochaCaida.rotation.set(Math.PI / 2, 0, 0.7);
      aglomeradoCristais(cam.x - px * 3.6 - ux * 2.6, cam.z - pz * 3.6 - uz * 2.6, 0.6, 'ambar', false, 5);
      cristalMarcador(cam.x + px * 3.4 - ux * 3.2, cam.z + pz * 3.4 - uz * 3.2, 1.0, 0xffa63d);
    })();

    // poeira/esporos nas câmaras novas (um Points só)
    var qtdPoeiraNova = 340;
    var posPoeiraNova = new Float32Array(qtdPoeiraNova * 3);
    for (var pn = 0; pn < qtdPoeiraNova; pn++) {
      var camP = CAMARAS[1 + Math.floor(rnd() * (CAMARAS.length - 1))];
      var pa3 = rnd() * Math.PI * 2, pr3 = Math.sqrt(rnd()) * camP.raio;
      posPoeiraNova[pn * 3] = camP.x + Math.cos(pa3) * pr3;
      posPoeiraNova[pn * 3 + 1] = faixa(0.4, 7.5);
      posPoeiraNova[pn * 3 + 2] = camP.z + Math.sin(pa3) * pr3;
    }
    var geoPoeiraNova = new THREE.BufferGeometry();
    geoPoeiraNova.setAttribute('position', new THREE.Float32BufferAttribute(posPoeiraNova, 3));
    var poeiraNova = new THREE.Points(geoPoeiraNova, new THREE.PointsMaterial({
      color: 0x7fd8ff, size: 0.06, transparent: true, opacity: 0.38,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    grupo.add(poeiraNova);

    // ---------- monta as instâncias ----------
    montarInstancias(geoDodeca, matRochaInst, instRochas);
    montarInstancias(geoEstalactite, matRochaInst, instEstalactites);
    montarInstancias(geoEstalagmite, matRochaInst, instEstalagmites);
    montarInstancias(geoIcosa, matRochaInst, instPedrinhas);
    montarInstancias(geoCristal, matCristalInst, instCristais);
    montarInstancias(geoDisco, matBasico({
      color: 0xffffff, transparent: true, opacity: 0.14,
      blending: THREE.AdditiveBlending, depthWrite: false
    }), instManchas);

    // ============================================================
    // ANIMAÇÃO
    // ============================================================
    function atualizar(t, dt, posJogador) {
      // só anima o que está perto do jogador (a rede é grande)
      function perto(x, z, raio) {
        if (!posJogador) return true;
        var dx = posJogador.x - x, dz = posJogador.z - z;
        var r = raio || 36;
        return dx * dx + dz * dz <= r * r;
      }
      // cristais pulsando (brilho, halo, mancha e luz)
      for (var i = 0; i < cristaisAnim.length; i++) {
        var c = cristaisAnim[i];
        if (!perto(c.x, c.z)) continue;
        var pulso = 0.82 + 0.28 * Math.sin(t * 1.6 + c.fase) + 0.08 * Math.sin(t * 4.3 + c.fase * 2);
        c.mat.emissiveIntensity = c.base * pulso;
        if (c.luz) c.luz.intensity = c.luzBase * (0.85 + 0.25 * Math.sin(t * 1.6 + c.fase));
        if (c.halo) c.halo.material.opacity = c.haloBase * (0.75 + 0.5 * Math.sin(t * 1.6 + c.fase));
        if (c.mancha) c.mancha.material.opacity = 0.13 + 0.06 * Math.sin(t * 1.6 + c.fase);
      }

      // tochas: chama dançando, luz tremulando, faíscas subindo
      for (var j = 0; j < chamas.length; j++) {
        var ch = chamas[j];
        if (!perto(ch.x, ch.z)) continue;
        var tremor = 0.84
          + 0.14 * Math.sin(t * 11 + ch.fase)
          + 0.09 * Math.sin(t * 23 + ch.fase * 2.1)
          + 0.05 * Math.sin(t * 47 + ch.fase * 3.7);
        if (ch.luz) ch.luz.intensity = 26 * tremor;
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
        if (!perto(m.cx, m.cz, 40)) continue;
        var a = m.fase + t * m.velocidade;
        var sentido = m.velocidade >= 0 ? 1 : -1;
        m.grupo.position.set(
          m.cx + Math.cos(a) * m.raio,
          m.altura + Math.sin(t * 1.7 + m.fase) * 0.55,
          m.cz + Math.sin(a) * m.raio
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
        if (!perto(gt.x, gt.z)) continue;
        var progresso = (t * gt.velocidade + gt.fase) % 1;
        gt.mesh.position.y = gt.solo + (gt.altura - gt.solo) * (1 - progresso * progresso);
        gt.mesh.scale.y = 1.6 + progresso * 2.2;
        gt.mesh.material.opacity = progresso > 0.96 ? 0 : 0.8;
      }
      for (var n = 0; n < aneis.length; n++) {
        var an = aneis[n];
        if (!perto(an.x, an.z)) continue;
        var p = (t * 0.42 + an.fase) % 1;
        var s = 0.25 + p * an.escalaMax;
        an.mesh.scale.set(s, s * 0.75, 1);
        an.mesh.material.opacity = 0.34 * (1 - p);
      }
      // poça e lago respirando de leve
      if (perto(-4.8, -1.5)) {
        matPoca.opacity = 0.92 + 0.04 * Math.sin(t * 0.9);
        matPoca.emissiveIntensity = 0.5 + 0.18 * Math.sin(t * 1.3);
        matBrilhoPoca.opacity = 0.11 + 0.05 * Math.sin(t * 1.1 + 1);
      }
      if (matLago && perto(LAGO.x, LAGO.z)) {
        matLago.opacity = 0.91 + 0.04 * Math.sin(t * 0.8 + 2);
        matLago.emissiveIntensity = 0.55 + 0.2 * Math.sin(t * 1.2);
        if (matBrilhoLago) matBrilhoLago.opacity = 0.10 + 0.05 * Math.sin(t * 1.0 + 0.5);
      }

      // cogumelos, feixes de luz, runas e poeira
      matCogumelo.emissiveIntensity = 1.25 + 0.35 * Math.sin(t * 1.9);
      matCogumeloTeal.emissiveIntensity = 1.2 + 0.35 * Math.sin(t * 1.7 + 1);
      matCogumeloVerde.emissiveIntensity = 1.05 + 0.3 * Math.sin(t * 1.5 + 2);
      matCogumeloRoxo.emissiveIntensity = 1.15 + 0.35 * Math.sin(t * 1.8 + 3);
      if (matCristalInst) {
        var brilhoInst = 0.82 + 0.3 * Math.sin(t * 1.6);
        matCristalInst.color.setRGB(brilhoInst, brilhoInst, brilhoInst);
      }
      if (perto(0, 10)) {
        matFeixe.opacity = 0.095 + 0.02 * Math.sin(t * 0.6);
        matFeixe2.opacity = 0.065 + 0.015 * Math.sin(t * 0.6 + 0.8);
      }
      for (var f = 0; f < feixesAnim.length; f++) {
        var fx = feixesAnim[f];
        if (!perto(fx.x, fx.z)) continue;
        fx.mat.opacity = fx.base * (0.82 + 0.3 * Math.sin(t * 0.7 + fx.fase));
      }
      if (matRuna) matRuna.opacity = 0.42 + 0.16 * Math.sin(t * 1.6);
      for (var r = 0; r < runas.length; r++) {
        if (perto(runas[r].position.x, runas[r].position.z)) {
          runas[r].rotation.z = t * 0.07;
        }
      }
      if (perto(0, 0, 40)) {
        poeira.rotation.y = t * 0.016;
        poeira.position.y = Math.sin(t * 0.35) * 0.25;
      }
      poeiraNova.position.y = Math.sin(t * 0.3 + 1) * 0.22;
    }

    // Performance: funde o estático por material; o que anima fica fora.
    // (cristais/cogumelos/poça/lago animam só material: fundir não quebra;
    // halo/mancha são transparentes sem depthWrite e já ficariam fora)
    chamas.forEach(function (c) {
      util.marcarAnimado([c.grupo, c.externa, c.media, c.interna, c.halo]);
    });
    morcegos.forEach(function (m) { util.marcarAnimado([m.grupo, m.asaDir, m.asaEsq]); });
    gotas.forEach(function (g) { util.marcarAnimado(g.mesh); });
    aneis.forEach(function (a) { util.marcarAnimado(a.mesh); });
    cristaisAnim.forEach(function (c) { util.marcarAnimado([c.halo, c.mancha]); });
    util.marcarAnimado(runas);
    // dentro dos grupos que se movem, o resto é rígido: funde lá dentro
    chamas.forEach(function (c) { util.fundirEstaticos(c.grupo); });
    morcegos.forEach(function (m) { util.fundirEstaticos(m.grupo); });
    util.fundirEstaticos(grupo, { celula: 16 }); /* celulas p/ culling por distancia/frustum */

    return {
      grupo: grupo,
      spawn: { x: 0, z: 11, rotY: Math.PI },
      limites: { minX: -52, maxX: 53, minZ: -36, maxZ: 37 },
      colisores: colisores,
      pontosInteresse: [
        { x: 0, z: -9.6, raio: 3.5, texto: 'Algo brilha no fundo da caverna...' },
        { x: -4.8, z: -1.5, raio: 3.2, texto: 'Uma poça escura reflete os cristais. Gotas pingam do teto.' },
        { x: 7.0, z: 4.6, raio: 3.0, texto: 'Ossos de uma criatura enorme. O que quer que a tenha matado ainda pode estar aqui...' },
        { x: -11.4, z: -4.2, raio: 2.8, texto: 'Uma tocha ainda acesa. Alguém passou por aqui há pouco tempo.' },
        { x: 41.5, z: -20.5, raio: 4.2, texto: 'Cristais gigantes roxos e vermelhos pulsam sobre uma plataforma de runas.' },
        { x: -31.5, z: -18.5, raio: 4.0, texto: 'Um lago subterrâneo escuro. Gotas pingam do teto e cogumelos brilham na beira.' },
        { x: -34, z: 22, raio: 4.5, texto: 'O esqueleto de uma criatura colossal. As costelas formam um arco sobre o caminho.' },
        { x: 24, z: 16, raio: 2.6, texto: 'A passagem aperta entre as rochas. Cristais âmbar marcam o caminho.' },
        { x: 34.5, z: 24.5, raio: 3.6, texto: 'Luz do dia escapa entre pedras empilhadas: a saída desabou. Alguém tentou passar...' }
      ],
      ceu: 0x050308,
      neblina: { cor: 0x0a0612, perto: 6, longe: 34 },
      alturaEm: alturaEm,
      contem: contem,
      atualizar: atualizar
    };
  }
};
