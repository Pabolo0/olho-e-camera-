// Cenário: Cidade — vilarejo medieval de manhã, praça com fonte e 4 lojas.
// Ferreiro (-10,-6), Armeiro (10,-6), Taverna (-10,6), Roupas (10,6):
// as casas ficam recuadas ~1,4m atrás do ponto de interesse, com um pátio
// temático na frente voltado para a praça, então o jogador alcança o raio
// de interação andando pelo pátio/rua sem bater no colisor da casa.
(function () {
  'use strict';
  window.CENARIOS = window.CENARIOS || {};
  window.CENARIOS['cidade'] = {
    nome: 'Cidade',
    construir: function (THREE, util) {
      var grupo = new THREE.Group();
      grupo.name = 'Cidade';
      var colisores = [];

      // ---------- utilidades internas ----------
      var semente = 987654321;
      function rnd(min, max) { // determinístico: a cidade nasce igual sempre
        semente = (semente * 1664525 + 1013904223) >>> 0;
        return min + (semente / 4294967296) * (max - min);
      }
      function pegar(arr) { return arr[Math.floor(rnd(0, arr.length)) % arr.length]; }
      function colisor(x, z, raio) { colisores.push({ x: x, z: z, raio: raio }); }
      function colisorLocal(cx, cz, rotY, lx, lz, raio) {
        var c = Math.cos(rotY), s = Math.sin(rotY);
        colisor(cx + lx * c + lz * s, cz - lx * s + lz * c, raio);
      }
      function M(cor, opcoes) {
        if (util && util.mat) return util.mat(cor, opcoes || {});
        var o = { color: cor, roughness: 0.85, flatShading: true };
        if (opcoes) for (var k in opcoes) o[k] = opcoes[k];
        return new THREE.MeshStandardMaterial(o);
      }
      function matProprio(cor, opcoes) { // material não cacheado (animado/transparente)
        var o = { color: cor, roughness: 0.85 };
        if (opcoes) for (var k in opcoes) o[k] = opcoes[k];
        return new THREE.MeshStandardMaterial(o);
      }
      function textura(w, h, desenhar) {
        var t = util.texturaCanvas(w, h, function (ctx) { desenhar(ctx, w, h); });
        if (t) {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          if (THREE.SRGBColorSpace && 'colorSpace' in t) t.colorSpace = THREE.SRGBColorSpace;
          if ('anisotropy' in t) t.anisotropy = 4;
        }
        return t;
      }
      function matTextura(tex, opcoes) {
        var o = { map: tex, roughness: 0.95 };
        if (opcoes) for (var k in opcoes) o[k] = opcoes[k];
        return new THREE.MeshStandardMaterial(o);
      }

      // ---------- desenhos de textura (canvas) ----------
      function retArred(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      }
      function desenharPedra(ctx, w, h) { // calçamento de pedras arredondadas
        ctx.fillStyle = '#7d7466'; ctx.fillRect(0, 0, w, h);
        var tons = ['#a79c8a', '#9b9180', '#b3a893', '#8f8674', '#a1987f', '#948a76'];
        var linhas = 5, lh = h / linhas;
        for (var i = 0; i < linhas; i++) {
          var cols = 4, cw = w / cols, desloc = (i % 2) * cw * 0.5;
          for (var j = -1; j < cols + 1; j++) {
            var x = j * cw + desloc + 3, y = i * lh + 3;
            ctx.fillStyle = tons[Math.floor(rnd(0, tons.length)) % tons.length];
            retArred(ctx, x, y, cw - 6, lh - 6, 12); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            retArred(ctx, x + 5, y + 4, cw - 16, lh * 0.38, 9); ctx.fill();
            ctx.fillStyle = 'rgba(0,0,0,0.10)';
            retArred(ctx, x + 5, y + lh - 16, cw - 16, 9, 5); ctx.fill();
          }
        }
      }
      function desenharGrama(ctx, w, h) {
        ctx.fillStyle = '#67a34c'; ctx.fillRect(0, 0, w, h);
        var tons = ['#5c9443', '#74b257', '#7fbb5f', '#548a3d', '#6cab50'];
        for (var i = 0; i < 900; i++) {
          ctx.fillStyle = tons[Math.floor(rnd(0, tons.length)) % tons.length];
          ctx.fillRect(rnd(0, w), rnd(0, h), rnd(2, 6), rnd(2, 5));
        }
        ctx.strokeStyle = 'rgba(46,94,34,0.55)'; ctx.lineWidth = 1.4;
        for (var j = 0; j < 260; j++) {
          var x = rnd(0, w), y = rnd(0, h);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + rnd(-3, 3), y - rnd(4, 8)); ctx.stroke();
        }
      }
      function desenharParede(corBase) {
        return function (ctx, w, h) { // reboco claro + vigas de madeira (enxaimel)
          ctx.fillStyle = corBase; ctx.fillRect(0, 0, w, h);
          for (var i = 0; i < 130; i++) {
            ctx.fillStyle = 'rgba(120,95,60,' + rnd(0.03, 0.09).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(rnd(0, w), rnd(0, h), rnd(6, 26), 0, 7); ctx.fill();
          }
          ctx.fillStyle = '#5d4028';
          var v = 15; // espessura da viga
          ctx.fillRect(0, 0, w, v); ctx.fillRect(0, h - v, w, v);
          ctx.fillRect(0, h * 0.52 - v / 2, w, v);
          ctx.fillRect(0, 0, v, h); ctx.fillRect(w - v, 0, v, h);
          ctx.fillRect(w * 0.33 - v / 2, 0, v, h);
          ctx.fillRect(w * 0.66 - v / 2, 0, v, h);
          ctx.save(); ctx.translate(w * 0.165, h * 0.26); ctx.rotate(0.72);
          ctx.fillRect(-v / 2, -h * 0.30, v, h * 0.60); ctx.restore();
          ctx.save(); ctx.translate(w * 0.83, h * 0.78); ctx.rotate(-0.72);
          ctx.fillRect(-v / 2, -h * 0.30, v, h * 0.60); ctx.restore();
          ctx.fillStyle = 'rgba(0,0,0,0.16)';
          ctx.fillRect(0, v, w, 3); ctx.fillRect(0, h * 0.52 + v / 2, w, 3);
        };
      }
      function desenharTelhado(corBase, corEscura) {
        return function (ctx, w, h) { // telhas em fileiras
          ctx.fillStyle = corEscura; ctx.fillRect(0, 0, w, h);
          var linhas = 6, lh = h / linhas, cols = 6, cw = w / cols;
          for (var i = 0; i < linhas; i++) {
            for (var j = -1; j < cols + 1; j++) {
              var x = j * cw + (i % 2) * cw * 0.5;
              ctx.fillStyle = corBase;
              retArred(ctx, x + 2, i * lh, cw - 4, lh + 7, 8); ctx.fill();
              ctx.fillStyle = 'rgba(255,255,255,0.13)';
              ctx.fillRect(x + 5, i * lh + 3, cw - 10, 5);
              ctx.fillStyle = 'rgba(0,0,0,0.20)';
              ctx.fillRect(x + 2, (i + 1) * lh - 4, cw - 4, 5);
            }
          }
        };
      }
      function desenharMadeira(ctx, w, h) { // tábuas verticais com veio
        ctx.fillStyle = '#8a6238'; ctx.fillRect(0, 0, w, h);
        var cols = 5, cw = w / cols;
        for (var i = 0; i < cols; i++) {
          ctx.fillStyle = ['#94693c', '#7f5830', '#8f6539', '#86602f'][i % 4];
          ctx.fillRect(i * cw + 1, 0, cw - 2, h);
          ctx.strokeStyle = 'rgba(70,45,20,0.5)'; ctx.lineWidth = 1.4;
          for (var j = 0; j < 6; j++) {
            var x = i * cw + rnd(5, cw - 5);
            ctx.beginPath(); ctx.moveTo(x, 0);
            ctx.bezierCurveTo(x + rnd(-4, 4), h * 0.33, x + rnd(-4, 4), h * 0.66, x + rnd(-3, 3), h);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(50,32,14,0.85)';
          ctx.fillRect(i * cw - 1, 0, 3, h);
        }
      }
      function desenharPedraParede(ctx, w, h) { // blocos de pedra (fundação/fonte/forja)
        ctx.fillStyle = '#6f6a61'; ctx.fillRect(0, 0, w, h);
        var tons = ['#8d877b', '#7e786c', '#979184', '#857f71'];
        var linhas = 4, lh = h / linhas, cols = 3, cw = w / cols;
        for (var i = 0; i < linhas; i++) {
          for (var j = -1; j < cols + 1; j++) {
            var x = j * cw + (i % 2) * cw * 0.5;
            ctx.fillStyle = tons[Math.floor(rnd(0, tons.length)) % tons.length];
            retArred(ctx, x + 3, i * lh + 3, cw - 6, lh - 6, 7); ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.10)';
            ctx.fillRect(x + 8, i * lh + 6, cw - 16, 6);
          }
        }
      }
      function desenharListras(corA, corB) {
        return function (ctx, w, h) { // toldo / lona listrada
          var cols = 8, cw = w / cols;
          for (var i = 0; i < cols; i++) {
            ctx.fillStyle = i % 2 ? corB : corA;
            ctx.fillRect(i * cw, 0, cw + 1, h);
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.fillRect(i * cw, h - 14, cw + 1, 14);
          }
        };
      }

      // materiais de textura reutilizáveis
      var texMadeira = textura(256, 256, desenharMadeira);
      var matMadeiraTex = matTextura(texMadeira);
      var matPedraParede = matTextura(textura(256, 256, desenharPedraParede));
      function matCalcamento(rx, ry) {
        var t = textura(256, 256, desenharPedra); t.repeat.set(rx, ry);
        return matTextura(t);
      }

      // ---------- paleta / materiais simples ----------
      var MAT = {
        madeiraEscura: M(0x5d4028, { roughness: 0.9 }),
        madeira: M(0x8a6238, { roughness: 0.9 }),
        madeiraClara: M(0xb08a58, { roughness: 0.9 }),
        pedra: M(0x8d877b, { roughness: 0.95 }),
        pedraEscura: M(0x6f6a61, { roughness: 0.95 }),
        ferro: M(0x4a4d55, { roughness: 0.45, metalness: 0.75 }),
        ferroClaro: M(0xb9c0c9, { roughness: 0.3, metalness: 0.85 }),
        ouro: M(0xd9a83c, { roughness: 0.35, metalness: 0.8 }),
        tronco: M(0x6b4a2e, { roughness: 1 }),
        vidroQuente: matProprio(0xffd98a, { emissive: 0xff9d3c, emissiveIntensity: 0.55, roughness: 0.4 }),
        vidroFrio: matProprio(0xbfe0f2, { emissive: 0x7fb6d9, emissiveIntensity: 0.25, roughness: 0.25 }),
        carvao: M(0x232323, { roughness: 1 }),
        palha: M(0xd9b84f, { roughness: 1 }),
        saco: M(0xb49a6b, { roughness: 1 }),
        branco: M(0xf5f1e6, { roughness: 0.9 })
      };
      var VERDES = [0x4e8f3e, 0x5da34a, 0x6fb455, 0x47853a, 0x7cbc5c];
      var CORES_VIVAS = [0xc94f4f, 0x3f7fbf, 0xe0a83c, 0x4fae62, 0x9b59b6, 0xe2725b, 0x2fa8a0, 0xe58bb1];

      // ---------- geometrias compartilhadas (escala faz o tamanho) ----------
      var GEO = {
        caixa: new THREE.BoxGeometry(1, 1, 1),
        esfera: new THREE.SphereGeometry(1, 18, 14),
        esferaBaixa: new THREE.SphereGeometry(1, 10, 8),
        cilindro: new THREE.CylinderGeometry(1, 1, 1, 18),
        cilindro8: new THREE.CylinderGeometry(1, 1, 1, 8),
        cone: new THREE.ConeGeometry(1, 1, 18),
        cone8: new THREE.ConeGeometry(1, 1, 8),
        plano: new THREE.PlaneGeometry(1, 1),
        circulo: new THREE.CircleGeometry(1, 40),
        icosa: new THREE.IcosahedronGeometry(1, 0),
        icosa1: new THREE.IcosahedronGeometry(1, 1)
      };
      var cacheGeo = {};
      function geoCilindro(razaoTopo, seg) {
        var k = 'c' + razaoTopo.toFixed(2) + '_' + seg;
        if (!cacheGeo[k]) cacheGeo[k] = new THREE.CylinderGeometry(razaoTopo, 1, 1, seg);
        return cacheGeo[k];
      }
      function geoToro(r, tubo, arco) {
        var k = 't' + r + '_' + tubo + '_' + (arco || 6.29);
        if (!cacheGeo[k]) cacheGeo[k] = new THREE.TorusGeometry(r, tubo, 10, 28, arco || Math.PI * 2);
        return cacheGeo[k];
      }
      // addMesh(pai, geo, mat, x,y,z, sx,sy,sz, rx,ry,rz)
      function addMesh(pai, geo, mat, x, y, z, sx, sy, sz, rx, ry, rz) {
        var m = new THREE.Mesh(geo, mat);
        m.position.set(x || 0, y || 0, z || 0);
        m.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
        m.rotation.set(rx || 0, ry || 0, rz || 0);
        m.castShadow = true; m.receiveShadow = true;
        pai.add(m);
        return m;
      }
      function caixa(pai, mat, w, h, d, x, y, z, rx, ry, rz) {
        return addMesh(pai, GEO.caixa, mat, x, y, z, w, h, d, rx, ry, rz);
      }
      function cil(pai, mat, rTopo, rBase, h, x, y, z, rx, ry, rz, seg) {
        var geo = (rTopo === rBase) ? (seg === 8 ? GEO.cilindro8 : GEO.cilindro)
          : geoCilindro(rBase ? rTopo / rBase : 0, seg || 18);
        return addMesh(pai, geo, mat, x, y, z, rBase, h, rBase, rx, ry, rz);
      }
      function esf(pai, mat, sx, sy, sz, x, y, z, rx, ry, rz) {
        return addMesh(pai, GEO.esfera, mat, x, y, z, sx, sy, sz, rx, ry, rz);
      }
      function cone(pai, mat, r, h, x, y, z, rx, ry, rz, seg) {
        return addMesh(pai, seg === 8 ? GEO.cone8 : GEO.cone, mat, x, y, z, r, h, r, rx, ry, rz);
      }
      function plano(pai, mat, w, h, x, y, z, rx, ry, rz) {
        var m = addMesh(pai, GEO.plano, mat, x, y, z, w, h, 1, rx, ry, rz);
        m.castShadow = false;
        return m;
      }
      function chao(pai, mat, w, d, x, z, y) {
        var m = plano(pai, mat, w, d, x, y || 0, z, -Math.PI / 2, 0, 0);
        m.receiveShadow = true;
        return m;
      }

      // listas de animação preenchidas durante a construção
      var anim = {
        aguas: [], aneis: [], jatos: [], fontePart: null,
        chamas: [], forjaPart: null, luzForja: null, brasas: [],
        fumacas: [], tecidos: [], roupasPenduradas: [], bandeiras: [],
        pombos: [], copas: [], nuvens: [], passaros: [], placas: [], lampioes: []
      };
      var flores = []; // {x,y,z,cor,esc} -> InstancedMesh no fim
      function flor(x, y, z, cor, esc) { flores.push({ x: x, y: y, z: z, cor: cor, esc: esc || 0.09 }); }

      // ---------- luz da manhã ----------
      grupo.add(new THREE.HemisphereLight(0xbfe3ff, 0x8a7a56, 0.95));
      var sol = new THREE.DirectionalLight(0xffe3b3, 2.7);
      sol.position.set(20, 28, 12);
      sol.castShadow = true;
      sol.shadow.mapSize.set(2048, 2048);
      sol.shadow.camera.left = -24; sol.shadow.camera.right = 24;
      sol.shadow.camera.top = 24; sol.shadow.camera.bottom = -24;
      sol.shadow.camera.near = 4; sol.shadow.camera.far = 75;
      sol.shadow.bias = -0.0004;
      sol.shadow.normalBias = 0.03;
      grupo.add(sol);
      grupo.add(sol.target);
      // disco do sol no céu (longe, sem neblina)
      var discoSol = new THREE.Mesh(GEO.esferaBaixa,
        new THREE.MeshBasicMaterial({ color: 0xfff2c4, fog: false }));
      discoSol.scale.set(3.2, 3.2, 3.2);
      discoSol.position.set(52, 44, -38);
      grupo.add(discoSol);

      // ---------- chão: grama + ruas de pedra em cruz + praça ----------
      var texGrama = textura(256, 256, desenharGrama); texGrama.repeat.set(30, 30);
      chao(grupo, matTextura(texGrama), 130, 130, 0, 0, -0.02);
      // praça central e ruas
      chao(grupo, matCalcamento(5, 5), 11.4, 11.4, 0, 0, 0.02);
      chao(grupo, matCalcamento(2.4, 14), 5.4, 31, 0, 0, 0.015);   // rua norte-sul
      chao(grupo, matCalcamento(15, 2.4), 33, 5.4, 0, 0, 0.015);   // rua leste-oeste
      // pátios das lojas
      [[-10, -3.95], [10, -3.95], [-10, 3.95], [10, 3.95]].forEach(function (p) {
        chao(grupo, matCalcamento(3.6, 1.3), 8.2, 2.9, p[0], p[1], 0.018);
      });
      // anel decorativo de pedra em volta da fonte + meios-fios da praça
      var anel = addMesh(grupo, new THREE.RingGeometry(2.55, 3.05, 44),
        M(0xb8a888, { roughness: 0.95 }), 0, 0.035, 0, 1, 1, 1, -Math.PI / 2, 0, 0);
      anel.castShadow = false;
      [[0, -5.85, 11.9, 0.28], [0, 5.85, 11.9, 0.28], [-5.85, 0, 0.28, 11.9], [5.85, 0, 0.28, 11.9]]
        .forEach(function (b) { caixa(grupo, MAT.pedra, b[2], 0.14, b[3], b[0], 0.07, b[1]); });

      // ---------- fonte central ----------
      (function fonte() {
        var g = new THREE.Group(); grupo.add(g);
        cil(g, matPedraParede, 2.15, 2.3, 0.8, 0, 0.4, 0, 0, 0, 0, 28);           // bacia
        addMesh(g, geoToro(2.18, 0.17), MAT.pedra, 0, 0.82, 0, 1, 1, 1, Math.PI / 2, 0, 0); // borda
        cil(g, MAT.pedraEscura, 1.95, 1.95, 0.1, 0, 0.62, 0, 0, 0, 0, 28);      // fundo interno
        var aguaMat = matProprio(0x3f9fd8, { transparent: true, opacity: 0.82, roughness: 0.15, metalness: 0.1 });
        var agua = addMesh(g, GEO.circulo, aguaMat, 0, 0.72, 0, 1.92, 1.92, 1, -Math.PI / 2, 0, 0);
        agua.castShadow = false;
        anim.aguas.push({ mesh: agua, mat: aguaMat, base: 1.92, fase: 0 });
        for (var i = 0; i < 3; i++) { // anéis de ondulação
          var rm = matProprio(0xcfeeff, { transparent: true, opacity: 0.5, roughness: 0.2 });
          var anelAgua = addMesh(g, geoToro(1, 0.022), rm, 0, 0.745, 0, 0.4, 0.4, 0.4, Math.PI / 2, 0, 0);
          anelAgua.castShadow = false;
          anim.aneis.push({ mesh: anelAgua, mat: rm, fase: i / 3 });
        }
        cil(g, matPedraParede, 0.34, 0.52, 1.5, 0, 1.15, 0, 0, 0, 0, 14);        // pilar
        cil(g, MAT.pedra, 0.95, 0.45, 0.42, 0, 2.05, 0, 0, 0, 0, 22);            // taça superior
        addMesh(g, geoToro(0.95, 0.09), MAT.pedra, 0, 2.27, 0, 1, 1, 1, Math.PI / 2, 0, 0);
        var aguaTopoMat = matProprio(0x54b6e8, { transparent: true, opacity: 0.85, roughness: 0.15 });
        var aguaTopo = addMesh(g, GEO.circulo, aguaTopoMat, 0, 2.24, 0, 0.88, 0.88, 1, -Math.PI / 2, 0, 0);
        aguaTopo.castShadow = false;
        anim.aguas.push({ mesh: aguaTopo, mat: aguaTopoMat, base: 0.88, fase: 2 });
        cil(g, MAT.pedra, 0.13, 0.2, 0.55, 0, 2.5, 0, 0, 0, 0, 10);
        esf(g, MAT.ouro, 0.17, 0.17, 0.17, 0, 2.88, 0);                           // remate dourado
        // jatos caindo da taça para a bacia
        var jatoMat = matProprio(0x9fdcff, { transparent: true, opacity: 0.55, roughness: 0.1 });
        for (var j = 0; j < 6; j++) {
          var a = (j / 6) * Math.PI * 2;
          var jato = cil(g, jatoMat, 0.035, 0.06, 1.45,
            Math.cos(a) * 1.12, 1.5, Math.sin(a) * 1.12,
            Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32, 8);
          jato.castShadow = false;
          anim.jatos.push(jato);
        }
        anim.jatoMat = jatoMat;
        // partículas de respingo (sobem do topo e caem na bacia)
        var N = 170, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
        for (var p = 0; p < N; p++) { reiniciarGota(pos, vel, p, true); }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var pontos = new THREE.Points(geo, new THREE.PointsMaterial({
          color: 0xbfeaff, size: 0.09, transparent: true, opacity: 0.9, depthWrite: false
        }));
        pontos.frustumCulled = false;
        g.add(pontos);
        anim.fontePart = { pos: pos, vel: vel, geo: geo, n: N };
        colisor(0, 0, 2.45);
      })();
      function reiniciarGota(pos, vel, i, aleatorio) {
        var a = rnd(0, Math.PI * 2), r = rnd(0.05, 0.3);
        pos[i * 3] = Math.cos(a) * r;
        pos[i * 3 + 1] = aleatorio ? rnd(0.8, 3.1) : 3.0;
        pos[i * 3 + 2] = Math.sin(a) * r;
        var forca = rnd(0.55, 1.25);
        vel[i * 3] = Math.cos(a) * forca;
        vel[i * 3 + 1] = rnd(0.6, 1.5);
        vel[i * 3 + 2] = Math.sin(a) * forca;
      }

      // ---------- móveis e objetos reutilizáveis ----------
      var geoBarril = null;
      function barril(pai, x, z, esc, ry, yBase) {
        esc = esc || 1;
        if (!geoBarril) {
          var pts = [];
          [[0.02, 0], [0.33, 0], [0.42, 0.22], [0.46, 0.5], [0.42, 0.78], [0.33, 1], [0.02, 1]]
            .forEach(function (p) { pts.push(new THREE.Vector2(p[0], p[1])); });
          geoBarril = new THREE.LatheGeometry(pts, 16);
        }
        var g = new THREE.Group();
        g.position.set(x, yBase || 0, z); g.rotation.y = ry || 0; pai.add(g);
        addMesh(g, geoBarril, matMadeiraTex, 0, 0, 0, esc, esc, esc);
        [0.2, 0.8].forEach(function (yy) {
          addMesh(g, geoToro(0.435, 0.028), MAT.ferro, 0, yy * esc, 0, esc, esc, esc, Math.PI / 2, 0, 0);
        });
        return g;
      }
      function caixote(pai, x, z, esc, ry, yBase) {
        esc = esc || 0.62;
        var g = new THREE.Group();
        g.position.set(x, (yBase || 0) + esc / 2, z); g.rotation.y = ry || 0; pai.add(g);
        caixa(g, matMadeiraTex, esc, esc, esc, 0, 0, 0);
        var e = esc / 2;
        [[-e, -e], [e, -e], [-e, e], [e, e]].forEach(function (c) {
          caixa(g, MAT.madeiraEscura, 0.09, esc + 0.02, 0.09, c[0], 0, c[1]);
        });
        return g;
      }
      function saco(pai, x, z, esc, yBase) {
        esc = esc || 1;
        esf(pai, MAT.saco, 0.34 * esc, 0.42 * esc, 0.34 * esc, x, (yBase || 0) + 0.38 * esc, z);
        cone(pai, MAT.saco, 0.14 * esc, 0.22 * esc, x, (yBase || 0) + 0.82 * esc, z, 0.25, 0, 0.15);
      }
      function banco(pai, x, z, ry) { // banco de praça com encosto
        var g = new THREE.Group();
        g.position.set(x, 0, z); g.rotation.y = ry; pai.add(g);
        caixa(g, matMadeiraTex, 1.7, 0.08, 0.55, 0, 0.46, 0.02);
        [0.78, 1.0].forEach(function (yy) {
          caixa(g, MAT.madeira, 1.7, 0.14, 0.06, 0, yy, -0.3, -0.16, 0, 0);
        });
        [-0.72, 0.72].forEach(function (dx) {
          caixa(g, MAT.ferro, 0.09, 1.05, 0.5, dx, 0.52, -0.08, -0.1, 0, 0);
        });
        return g;
      }
      function lampiao(pai, x, z, altura) {
        altura = altura || 3.1;
        var g = new THREE.Group();
        g.position.set(x, 0, z); pai.add(g);
        cil(g, MAT.pedra, 0.3, 0.42, 0.35, 0, 0.17, 0, 0, 0, 0, 10);
        cil(g, MAT.ferro, 0.055, 0.085, altura, 0, altura / 2 + 0.3, 0, 0, 0, 0, 10);
        addMesh(g, geoToro(0.16, 0.03), MAT.ferro, 0, altura * 0.55, 0, 1, 1, 1, Math.PI / 2, 0, 0);
        var vidroMat = matProprio(0xffe2a0, { emissive: 0xffb84d, emissiveIntensity: 0.85, roughness: 0.4 });
        caixa(g, MAT.ferro, 0.4, 0.06, 0.4, 0, altura + 0.32, 0);
        caixa(g, vidroMat, 0.3, 0.42, 0.3, 0, altura + 0.56, 0);
        cone(g, MAT.ferro, 0.36, 0.3, 0, altura + 0.92, 0, 0, Math.PI / 4, 0, 4);
        esf(g, MAT.ouro, 0.06, 0.06, 0.06, 0, altura + 1.12, 0);
        anim.lampioes.push({ mat: vidroMat, fase: rnd(0, 6) });
        return g;
      }
      function mesaRedonda(pai, x, z, r) {
        r = r || 0.62;
        cil(pai, matMadeiraTex, r, r, 0.08, x, 0.78, z, 0, 0, 0, 20);
        cil(pai, MAT.madeiraEscura, 0.09, 0.13, 0.74, x, 0.37, z, 0, 0, 0, 10);
        cil(pai, MAT.madeiraEscura, 0.34, 0.4, 0.08, x, 0.04, z, 0, 0, 0, 14);
      }
      function banquinho(pai, x, z) {
        cil(pai, MAT.madeira, 0.27, 0.27, 0.08, x, 0.48, z, 0, 0, 0, 14);
        for (var i = 0; i < 3; i++) {
          var a = (i / 3) * Math.PI * 2;
          cil(pai, MAT.madeiraEscura, 0.035, 0.045, 0.5,
            x + Math.cos(a) * 0.17, 0.24, z + Math.sin(a) * 0.17,
            Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22, 8);
        }
      }
      function caneca(pai, x, y, z, cor) {
        var g = new THREE.Group(); g.position.set(x, y, z); pai.add(g);
        cil(g, M(cor || 0x9a6a3a, { roughness: 0.7 }), 0.085, 0.075, 0.17, 0, 0.085, 0, 0, 0, 0, 12);
        cil(g, M(0xf7e3ac, { roughness: 0.6 }), 0.08, 0.08, 0.035, 0, 0.175, 0, 0, 0, 0, 12); // espuma
        addMesh(g, geoToro(0.065, 0.018, Math.PI), M(cor || 0x9a6a3a, { roughness: 0.7 }),
          0.1, 0.09, 0, 1, 1, 1, 0, 0, -Math.PI / 2);
        return g;
      }
      function espada(pai, x, y, z, rx, ry, rz, esc, corGuarda) {
        esc = esc || 1;
        var g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.set(rx || 0, ry || 0, rz || 0);
        g.scale.set(esc, esc, esc); pai.add(g);
        caixa(g, MAT.ferroClaro, 0.1, 0.82, 0.025, 0, 0.47, 0);                 // lâmina
        var ponta = cone(g, MAT.ferroClaro, 0.07, 0.2, 0, 0.97, 0, 0, Math.PI / 4, 0, 4);
        ponta.scale.z = 0.28;
        caixa(g, M(corGuarda || 0xd9a83c, { roughness: 0.4, metalness: 0.7 }), 0.34, 0.06, 0.07, 0, 0.03, 0); // guarda
        cil(g, MAT.madeiraEscura, 0.04, 0.045, 0.24, 0, -0.12, 0, 0, 0, 0, 10); // cabo
        esf(g, MAT.ouro, 0.06, 0.06, 0.06, 0, -0.28, 0);                         // pomo
        return g;
      }
      function escudo(pai, x, y, z, ry, cor, corDetalhe) {
        var g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.y = ry || 0; pai.add(g);
        cil(g, M(cor, { roughness: 0.55, metalness: 0.25 }), 0.44, 0.44, 0.07, 0, 0, 0, Math.PI / 2, 0, 0, 24);
        addMesh(g, geoToro(0.44, 0.045), MAT.ferro, 0, 0, 0.02);
        caixa(g, M(corDetalhe, { roughness: 0.6 }), 0.13, 0.78, 0.03, 0, 0, 0.055);
        caixa(g, M(corDetalhe, { roughness: 0.6 }), 0.78, 0.13, 0.03, 0, 0, 0.055);
        esf(g, MAT.ferroClaro, 0.13, 0.13, 0.09, 0, 0, 0.08);
        return g;
      }
      function arvore(x, z, esc, comFrutas) {
        esc = esc || 1;
        var g = new THREE.Group(); g.position.set(x, 0, z); grupo.add(g);
        cil(g, MAT.tronco, 0.17 * esc, 0.3 * esc, 1.9 * esc, 0, 0.95 * esc, 0, 0, 0, 0.05, 9);
        for (var i = 0; i < 2; i++) {
          var a = (i / 2) * Math.PI * 2 + rnd(0, 1);
          cil(g, MAT.tronco, 0.05 * esc, 0.1 * esc, 1.1 * esc,
            Math.cos(a) * 0.42 * esc, 2.05 * esc, Math.sin(a) * 0.42 * esc,
            Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75, 7);
        }
        var copa = new THREE.Group(); copa.position.y = 2.15 * esc; g.add(copa);
        var blobs = [[0, 0.75, 0, 1.25], [-0.85, 0.35, 0.25, 0.88], [0.85, 0.4, -0.2, 0.92],
                     [0.1, 0.32, 0.82, 0.82]];
        blobs.forEach(function (b, idx) {
          addMesh(copa, GEO.icosa1, M(pegar(VERDES), { roughness: 1, flatShading: true }),
            b[0] * esc, b[1] * esc, b[2] * esc,
            b[3] * esc, b[3] * 0.88 * esc, b[3] * esc, rnd(0, 3), rnd(0, 3), 0);
          if (comFrutas && idx < 2) {
            for (var f = 0; f < 2; f++) {
              var fa = rnd(0, Math.PI * 2);
              var maca = esf(copa, M(0xd64545, { roughness: 0.5 }), 0.09, 0.09, 0.09,
                (b[0] + Math.cos(fa) * b[3] * 0.92) * esc,
                (b[1] + rnd(-0.4, 0.3)) * esc,
                (b[2] + Math.sin(fa) * b[3] * 0.92) * esc);
              maca.castShadow = false;
            }
          }
        });
        anim.copas.push({ copa: copa, fase: rnd(0, 6) });
        // canteiro de flores no pé
        for (var k = 0; k < 6; k++) {
          var ka = (k / 6) * Math.PI * 2 + rnd(0, 0.6);
          flor(x + Math.cos(ka) * 0.62 * esc, 0.16, z + Math.sin(ka) * 0.62 * esc, pegar(CORES_VIVAS), 0.085);
        }
        colisor(x, z, 0.45 * esc);
        return g;
      }
      function arbusto(pai, x, z, esc) {
        esc = esc || 1;
        addMesh(pai, GEO.icosa1, M(pegar(VERDES), { roughness: 1, flatShading: true }),
          x, 0.34 * esc, z, 0.55 * esc, 0.42 * esc, 0.55 * esc, rnd(0, 3), rnd(0, 3), 0);
        addMesh(pai, GEO.icosa, M(pegar(VERDES), { roughness: 1, flatShading: true }),
          x + 0.34 * esc, 0.26 * esc, z + 0.12 * esc, 0.36 * esc, 0.3 * esc, 0.36 * esc, rnd(0, 3), 0, 0);
      }

      // ---------- casa medieval (loja ou decorativa) ----------
      // Frente local = +z. opts: x,z,rotY,largura,profundidade,parede,telhado,
      // telhadoEscuro,acento,toldo:[corA,corB],loja,nome,icone,chamine,andares
      function janela(pai, x, y, z, ry, w, h, corPersiana, vidro, comFlores, simples) {
        var g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.y = ry; pai.add(g);
        caixa(g, MAT.madeiraEscura, w + 0.18, h + 0.18, 0.12, 0, 0, 0);
        plano(g, vidro, w, h, 0, 0, 0.075);
        if (!simples) {
          caixa(g, MAT.madeiraEscura, 0.055, h, 0.04, 0, 0, 0.09);
          caixa(g, MAT.madeiraEscura, w, 0.055, 0.04, 0, 0, 0.09);
        }
        if (!simples) caixa(g, MAT.madeiraClara, w + 0.3, 0.09, 0.24, 0, -h / 2 - 0.12, 0.05); // peitoril
        if (corPersiana) {
          var mp = M(corPersiana, { roughness: 0.85 });
          caixa(g, mp, w * 0.42, h + 0.05, 0.05, -w / 2 - w * 0.24, 0, 0.06, 0, 0.22, 0);
          caixa(g, mp, w * 0.42, h + 0.05, 0.05, w / 2 + w * 0.24, 0, 0.06, 0, -0.22, 0);
        }
        if (comFlores) {
          caixa(g, MAT.madeiraEscura, w * 0.95, 0.18, 0.26, 0, -h / 2 - 0.26, 0.14);
          var folhagem = caixa(g, M(pegar(VERDES), { roughness: 1, flatShading: true }),
            w * 0.92, 0.16, 0.24, 0, -h / 2 - 0.12, 0.15);
          folhagem.castShadow = false;
          for (var i = 0; i < 3; i++) {
            var fx = -w * 0.32 + i * w * 0.32;
            var florzinha = esf(g, M(pegar(CORES_VIVAS), { roughness: 0.6 }), 0.07, 0.07, 0.07,
              fx + 0.04, -h / 2 - 0.02, 0.2);
            florzinha.castShadow = false;
          }
        }
        return g;
      }
      function casa(o) {
        var L = o.largura, P = o.profundidade;
        var g = new THREE.Group();
        g.position.set(o.x, 0, o.z); g.rotation.y = o.rotY || 0;
        grupo.add(g);
        var texParede = textura(256, 256, desenharParede(o.parede));
        var matParede = matTextura(texParede);
        var texTelhado = textura(256, 256, desenharTelhado(o.telhado, o.telhadoEscuro));
        texTelhado.repeat.set(2.2, 1.4);
        var matTelhado = matTextura(texTelhado);
        var andares = o.andares || 2;
        caixa(g, matPedraParede, L + 0.35, 0.55, P + 0.35, 0, 0.27, 0);          // fundação
        caixa(g, matParede, L, 2.75, P, 0, 1.72, 0);                            // térreo
        var topoParede = 3.1;
        if (andares > 1) {
          caixa(g, MAT.madeiraEscura, L + 0.45, 0.24, P + 0.45, 0, 3.12, 0);    // viga do balanço
          caixa(g, matParede, L + 0.35, 2.0, P + 0.35, 0, 4.22, 0);             // andar de cima
          topoParede = 5.22;
        }
        // cantos com poste de madeira
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
          caixa(g, MAT.madeiraEscura, 0.2, topoParede - 0.4, 0.2,
            c[0] * (L / 2 + 0.02), (topoParede + 0.4) / 2, c[1] * (P / 2 + 0.02));
        });
        // telhado: duas águas + empenas triangulares + cumeeira
        var altTelhado = o.altTelhado || 1.95;
        var meiaProf = P / 2 + 0.62;
        var compInclinado = Math.sqrt(meiaProf * meiaProf + altTelhado * altTelhado);
        var ang = Math.atan2(altTelhado, meiaProf);
        caixa(g, matTelhado, L + 1.15, 0.16, compInclinado, 0, topoParede + altTelhado / 2, meiaProf / 2 - 0.06, ang, 0, 0);
        caixa(g, matTelhado, L + 1.15, 0.16, compInclinado, 0, topoParede + altTelhado / 2, -meiaProf / 2 + 0.06, -ang, 0, 0);
        cil(g, MAT.madeiraEscura, 0.1, 0.1, L + 1.2, 0, topoParede + altTelhado + 0.03, 0, 0, 0, Math.PI / 2, 10);
        caixa(g, MAT.madeiraEscura, L + 0.9, 0.14, 0.14, 0, topoParede - 0.02, P / 2 + 0.55);
        caixa(g, MAT.madeiraEscura, L + 0.9, 0.14, 0.14, 0, topoParede - 0.02, -P / 2 - 0.55);
        var matEmpena = matTextura(texParede, { side: THREE.DoubleSide });
        [-1, 1].forEach(function (lado) {
          var x = lado * (L / 2 + (andares > 1 ? 0.16 : -0.02));
          var geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
            x, topoParede - 0.05, -P / 2 - 0.1,
            x, topoParede - 0.05, P / 2 + 0.1,
            x, topoParede + altTelhado - 0.04, 0
          ]), 3));
          geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0.5, 1]), 2));
          geo.computeVertexNormals();
          var emp = new THREE.Mesh(geo, matEmpena);
          emp.castShadow = true; emp.receiveShadow = true;
          g.add(emp);
          janela(g, lado * (L / 2 + 0.24), topoParede + altTelhado * 0.38, 0,
            lado * Math.PI / 2, 0.5, 0.62, null, MAT.vidroQuente, false, true); // janelinha da empena
        });
        // chaminé + fumaça
        if (o.chamine) {
          var cx = L * 0.3, cz = -0.7;
          caixa(g, matPedraParede, 0.58, 2.3, 0.58, cx, topoParede + altTelhado - 0.35, cz);
          caixa(g, MAT.pedraEscura, 0.78, 0.16, 0.78, cx, topoParede + altTelhado + 0.85, cz);
          var puffs = [];
          for (var i = 0; i < 6; i++) {
            var pm = matProprio(0xf2f2f2, { transparent: true, opacity: 0.3, roughness: 1 });
            var puff = esf(g, pm, 0.3, 0.26, 0.3, cx, topoParede + altTelhado + 1.05, cz);
            puff.castShadow = false;
            puffs.push({ mesh: puff, mat: pm, fase: i / 6 });
          }
          anim.fumacas.push({ puffs: puffs, x: cx, y: topoParede + altTelhado + 1.05, z: cz });
        }
        // porta
        var portaX = o.portaX != null ? o.portaX : -L * 0.27;
        var frente = P / 2;
        caixa(g, MAT.madeiraEscura, 1.14, 2.2, 0.14, portaX, 1.42, frente + 0.03);
        caixa(g, matMadeiraTex, 0.96, 2.05, 0.1, portaX, 1.38, frente + 0.1);
        caixa(g, MAT.ferro, 0.98, 0.09, 0.04, portaX, 2.05, frente + 0.17);
        caixa(g, MAT.ferro, 0.98, 0.09, 0.04, portaX, 0.72, frente + 0.17);
        esf(g, MAT.ouro, 0.065, 0.065, 0.065, portaX + 0.34, 1.38, frente + 0.2);
        caixa(g, MAT.pedra, 1.35, 0.18, 0.62, portaX, 0.09, frente + 0.38);     // degrau
        // lampião ao lado da porta
        caixa(g, MAT.ferro, 0.07, 0.07, 0.5, portaX + 0.82, 2.62, frente + 0.25);
        caixa(g, MAT.vidroQuente, 0.22, 0.3, 0.22, portaX + 0.82, 2.36, frente + 0.46);
        cone(g, MAT.ferro, 0.24, 0.2, portaX + 0.82, 2.6, frente + 0.46, 0, Math.PI / 4, 0, 4);
        // janelas da frente
        if (o.loja) {
          janela(g, L * 0.2, 1.78, frente + 0.05, 0, 2.1, 1.4, null,
            o.vidroQuente ? MAT.vidroQuente : MAT.vidroFrio, true);           // vitrine
          janela(g, -L * 0.27, 4.3, frente + 0.24, 0, 0.85, 1.05, o.acento, MAT.vidroQuente, true, true);
          janela(g, L * 0.27, 4.3, frente + 0.24, 0, 0.85, 1.05, o.acento, MAT.vidroQuente, true, true);
        } else {
          janela(g, L * 0.26, 1.85, frente + 0.05, 0, 0.9, 1.1, o.acento, MAT.vidroQuente, true);
          if (andares > 1) {
            janela(g, -L * 0.26, 4.3, frente + 0.24, 0, 0.8, 1.0, o.acento, MAT.vidroQuente, false, true);
            janela(g, L * 0.26, 4.3, frente + 0.24, 0, 0.8, 1.0, o.acento, MAT.vidroQuente, true, true);
          }
        }
        // janela lateral
        janela(g, L / 2 + 0.05, 1.85, 0.2, Math.PI / 2, 0.85, 1.05, o.acento, MAT.vidroQuente, false, true);
        // toldo da loja
        if (o.toldo) {
          var texToldo = textura(256, 128, desenharListras(o.toldo[0], o.toldo[1]));
          var toldoMat = matTextura(texToldo, { side: THREE.DoubleSide });
          var tw = L * 0.78, tx = L * 0.08;
          caixa(g, toldoMat, tw, 0.07, 1.85, tx, 2.92, frente + 0.82, 0.44, 0, 0);
          for (var s = 0; s < 7; s++) { // borda ondulada
            var onda = esf(g, M(s % 2 ? o.acento : 0xf5f1e6, { roughness: 0.9 }),
              0.2, 0.1, 0.1, tx - tw / 2 + (s + 0.5) * (tw / 7), 2.53, frente + 1.66);
            onda.castShadow = false;
          }
          [-1, 1].forEach(function (lado) {
            cil(g, MAT.madeiraEscura, 0.05, 0.06, 2.5, tx + lado * (tw / 2 - 0.12), 1.25, frente + 1.58, 0, 0, 0, 8);
          });
        }
        // placa pendurada com nome + ícone
        if (o.nome && util && util.placa) {
          var placa = util.placa(o.nome, {
            largura: 2.5, altura: 0.68, fundo: '#4a2f1d', corTexto: '#ffd98a', icone: o.icone
          });
          var pivo = new THREE.Group();
          pivo.position.set(0, 4.02, frente + 0.42);
          g.add(pivo);
          placa.position.set(0, -0.42, 0);
          placa.castShadow = true;
          pivo.add(placa);
          [-0.95, 0.95].forEach(function (dx) {
            cil(g, MAT.ferro, 0.018, 0.018, 0.34, dx, 3.9, frente + 0.42, 0, 0, dx > 0 ? 0.25 : -0.25, 6);
          });
          caixa(g, MAT.madeiraEscura, 2.5, 0.1, 0.1, 0, 4.06, frente + 0.42);
          anim.placas.push({ pivo: pivo, fase: rnd(0, 6) });
        }
        // arbustos e flores junto à fachada
        arbusto(g, -L / 2 + 0.45, frente + 0.55, 1);
        arbusto(g, L / 2 - 0.45, frente + 0.55, 0.9);
        // colisores: três círculos ao longo da largura
        var rCol = Math.max(P / 2 + 0.12, 1.6);
        [-L / 3, 0, L / 3].forEach(function (lx) {
          colisorLocal(o.x, o.z, o.rotY || 0, lx, 0, rCol);
        });
        return g;
      }

      // ---------- objetos temáticos das lojas ----------
      function manequim(pai, x, z, ry, corTunica, corDetalhe) {
        var g = new THREE.Group();
        g.position.set(x, 0, z); g.rotation.y = ry || 0; pai.add(g);
        cil(g, MAT.madeiraEscura, 0.3, 0.38, 0.08, 0, 0.04, 0, 0, 0, 0, 14);
        cil(g, MAT.madeiraEscura, 0.045, 0.045, 0.85, 0, 0.48, 0, 0, 0, 0, 8);
        cil(g, M(corTunica, { roughness: 0.85 }), 0.24, 0.5, 1.0, 0, 1.32, 0, 0, 0, 0, 16); // túnica
        esf(g, M(corTunica, { roughness: 0.85 }), 0.3, 0.26, 0.24, 0, 1.82, 0);              // ombros
        addMesh(g, geoToro(0.31, 0.045), M(corDetalhe, { roughness: 0.8 }), 0, 1.42, 0, 1, 1, 1, Math.PI / 2, 0, 0); // cinto
        cil(g, MAT.madeiraClara, 0.07, 0.09, 0.22, 0, 2.08, 0, 0, 0, 0, 10);               // pescoço
        esf(g, MAT.madeiraClara, 0.13, 0.16, 0.13, 0, 2.3, 0);                              // cabeça de madeira
        caixa(g, M(corDetalhe, { roughness: 0.85 }), 0.34, 0.5, 0.05, 0, 1.55, 0.27, 0.1, 0, 0); // peitoral bordado
        return g;
      }
      function roloTecido(pai, x, y, z, rz, cor) {
        var g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.z = rz || 0; pai.add(g);
        cil(g, M(cor, { roughness: 0.9 }), 0.14, 0.14, 1.25, 0, 0, 0, 0, 0, 0, 14);
        cil(g, MAT.branco, 0.145, 0.145, 0.05, 0, 0.64, 0, 0, 0, 0, 14);
        cil(g, M(cor, { roughness: 0.9 }), 0.07, 0.07, 0.06, 0, 0.65, 0, 0, 0, 0, 12);
        return g;
      }

      // 1) FERREIRO — forja acesa, bigorna, rebolo, espadas
      function propsFerreiro(g, cx, cz, rot) {
        // forja de pedra com fogo
        var fx = -2.55, fz = 3.5;
        caixa(g, matPedraParede, 1.55, 0.95, 1.15, fx, 0.48, fz);
        caixa(g, MAT.carvao, 0.95, 0.55, 0.12, fx, 0.58, fz + 0.56);           // boca da forja
        var coifa = cone(g, matPedraParede, 1.05, 1.0, fx, 1.5, fz, 0, Math.PI / 4, 0, 4);
        coifa.scale.z = 0.78;
        cil(g, matPedraParede, 0.24, 0.3, 1.5, fx, 2.55, fz, 0, 0, 0, 10);     // chaminé da forja
        for (var i = 0; i < 7; i++) { // brasas
          var brasaMat = matProprio(0xff6a1a, { emissive: 0xff4d00, emissiveIntensity: 1.6, roughness: 1 });
          var brasa = esf(g, brasaMat, rnd(0.1, 0.17), rnd(0.07, 0.11), rnd(0.1, 0.15),
            fx + rnd(-0.34, 0.34), 0.42 + rnd(0, 0.14), fz + 0.58);
          brasa.castShadow = false;
          anim.brasas.push({ mat: brasaMat, fase: rnd(0, 6) });
        }
        [[0, 0.62, 0.3, 0xff7a1a], [-0.22, 0.5, 0.2, 0xffa62b], [0.24, 0.52, 0.22, 0xff8c1a], [0.02, 0.42, 0.16, 0xffd23c]]
          .forEach(function (f, idx) { // chamas (cones translúcidos pulsando)
            var fm = matProprio(f[3], { transparent: true, opacity: 0.82, emissive: f[3], emissiveIntensity: 1.5, roughness: 1 });
            var chama = cone(g, fm, f[2] * 0.55, f[1], fx + f[0], 0.48 + f[1] / 2, fz + 0.6, 0, rnd(0, 3), 0, 8);
            chama.castShadow = false;
            anim.chamas.push({ mesh: chama, mat: fm, alt: f[1], raio: f[2] * 0.55, fase: idx * 1.7 });
          });
        var luz = new THREE.PointLight(0xff7a26, 13, 9.5, 2);
        luz.position.set(fx, 1.35, fz + 1.0);
        g.add(luz);
        anim.luzForja = luz;
        // faíscas subindo da forja
        var N = 70, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
        for (var p = 0; p < N; p++) {
          pos[p * 3] = fx + rnd(-0.35, 0.35); pos[p * 3 + 1] = rnd(0.7, 2.6); pos[p * 3 + 2] = fz + rnd(0.3, 0.7);
          vel[p * 3] = rnd(-0.12, 0.12); vel[p * 3 + 1] = rnd(0.7, 1.5); vel[p * 3 + 2] = rnd(-0.05, 0.18);
        }
        var geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        var pontos = new THREE.Points(geo, new THREE.PointsMaterial({
          color: 0xffb347, size: 0.07, transparent: true, opacity: 0.95,
          depthWrite: false, blending: THREE.AdditiveBlending
        }));
        pontos.frustumCulled = false;
        g.add(pontos);
        anim.forjaPart = { pos: pos, vel: vel, geo: geo, n: N, x: fx, z: fz };
        colisorLocal(cx, cz, rot, fx, fz, 1.0);
        // bigorna sobre tronco + martelo
        var bx = -0.85, bz = 4.05;
        cil(g, MAT.tronco, 0.34, 0.4, 0.55, bx, 0.28, bz, 0, 0, 0, 12);
        caixa(g, MAT.ferro, 0.42, 0.3, 0.34, bx, 0.68, bz);
        caixa(g, MAT.ferroClaro, 0.95, 0.16, 0.36, bx, 0.9, bz);
        cone(g, MAT.ferroClaro, 0.16, 0.55, bx + 0.68, 0.9, bz, 0, 0, -Math.PI / 2, 12); // chifre
        var martelo = new THREE.Group();
        martelo.position.set(bx + 0.15, 1.02, bz + 0.1); martelo.rotation.set(0, 0.5, 1.25); g.add(martelo);
        cil(martelo, MAT.madeira, 0.035, 0.04, 0.62, 0, 0, 0, 0, 0, 0, 8);
        caixa(martelo, MAT.ferro, 0.16, 0.16, 0.3, 0, 0.34, 0);
        colisorLocal(cx, cz, rot, bx, bz, 0.6);
        // barril de água para temperar
        barril(g, 0.15, 3.55, 0.92);
        var aguaBarril = addMesh(g, GEO.circulo,
          matProprio(0x3f9fd8, { transparent: true, opacity: 0.85, roughness: 0.15 }),
          0.15, 0.9, 3.55, 0.34, 0.34, 1, -Math.PI / 2, 0, 0);
        aguaBarril.castShadow = false;
        colisorLocal(cx, cz, rot, 0.15, 3.55, 0.55);
        // rebolo girando
        var rebolo = new THREE.Group(); rebolo.position.set(1.25, 0.72, 3.95); g.add(rebolo);
        cil(rebolo, MAT.pedra, 0.44, 0.44, 0.14, 0, 0, 0, 0, 0, Math.PI / 2, 22);
        cil(rebolo, MAT.madeiraEscura, 0.07, 0.07, 0.34, 0, 0, 0, 0, 0, Math.PI / 2, 10);
        anim.rebolo = rebolo;
        [-0.24, 0.24].forEach(function (dx) {
          caixa(g, MAT.madeiraEscura, 0.09, 0.78, 0.5, 1.25 + dx, 0.39, 3.95);
        });
        caixa(g, MAT.madeira, 0.62, 0.07, 0.3, 1.25, 0.1, 4.28, 0.25, 0, 0);    // pedal
        colisorLocal(cx, cz, rot, 1.25, 3.95, 0.62);
        // suporte com espadas encostadas + lingotes + carvão + fole
        caixa(g, MAT.madeiraEscura, 1.5, 0.09, 0.09, 2.65, 1.02, 3.28);
        [-0.68, 0.68].forEach(function (dx) {
          caixa(g, MAT.madeiraEscura, 0.09, 1.05, 0.09, 2.65 + dx, 0.53, 3.28);
        });
        espada(g, 2.25, 0.34, 3.52, -0.3, 0.1, 0.06, 1, 0xd9a83c);
        espada(g, 2.65, 0.34, 3.52, -0.3, -0.08, -0.05, 1.12, 0x8a8f99);
        espada(g, 3.05, 0.34, 3.52, -0.3, 0.15, 0.1, 0.92, 0xb87333);
        colisorLocal(cx, cz, rot, 2.65, 3.45, 0.75);
        for (var li = 0; li < 4; li++) {
          caixa(g, MAT.ferroClaro, 0.52, 0.13, 0.2, -1.75 + (li % 2) * 0.1, 0.08 + Math.floor(li / 2) * 0.14,
            4.35, 0, (li % 2) * 0.35 - 0.15, 0);
        }
        for (var cv = 0; cv < 6; cv++) {
          addMesh(g, GEO.icosa, MAT.carvao, -3.45 + rnd(-0.25, 0.25), 0.14 + rnd(0, 0.18),
            4.3 + rnd(-0.22, 0.22), rnd(0.16, 0.26), rnd(0.13, 0.2), rnd(0.16, 0.26), rnd(0, 3), rnd(0, 3), 0);
        }
        caixa(g, MAT.madeira, 0.55, 0.16, 0.85, -1.6, 0.62, 3.35, 0.35, 0.3, 0); // fole
        caixa(g, M(0xa0522d, { roughness: 0.9 }), 0.45, 0.3, 0.7, -1.6, 0.42, 3.35, 0.35, 0.3, 0);
        caixote(g, 3.45, 4.35, 0.58, 0.4);
        colisorLocal(cx, cz, rot, 3.45, 4.35, 0.5);
      }

      // 2) ARMEIRO — suporte de armas, escudos, arco, alvo
      function propsArmeiro(g, cx, cz, rot) {
        escudo(g, -3.02, 1.92, 2.52, 0, 0xc94f4f, 0xf5f1e6);
        escudo(g, 2.98, 1.92, 2.52, 0, 0x3f7fbf, 0xe0a83c);
        escudo(g, 2.98, 0.62, 3.05, 0.25, 0x4fae62, 0xf5f1e6);
        // suporte principal com espadas, lança e machado
        var sx = 0.75, sz = 3.8;
        [-0.95, 0.95].forEach(function (dx) {
          caixa(g, MAT.madeiraEscura, 0.11, 1.55, 0.11, sx + dx, 0.78, sz);
          caixa(g, MAT.madeiraEscura, 0.4, 0.09, 0.55, sx + dx, 0.05, sz);
        });
        caixa(g, MAT.madeiraEscura, 2.05, 0.1, 0.1, sx, 1.5, sz);
        caixa(g, MAT.madeira, 2.05, 0.09, 0.3, sx, 0.22, sz);
        espada(g, sx - 0.72, 0.52, sz + 0.12, -0.16, 0.06, 0.04, 1.05, 0xd9a83c);
        espada(g, sx - 0.36, 0.52, sz + 0.12, -0.16, -0.1, -0.04, 1.18, 0x8a8f99);
        espada(g, sx, 0.52, sz + 0.12, -0.16, 0.12, 0.07, 0.95, 0xb87333);
        // lança
        cil(g, MAT.madeira, 0.03, 0.04, 2.1, sx + 0.42, 1.15, sz + 0.1, -0.14, 0, 0.05, 8);
        cone(g, MAT.ferroClaro, 0.07, 0.34, sx + 0.47, 2.32, sz - 0.04, -0.14, 0, 0.05, 10);
        // machado
        var machado = new THREE.Group();
        machado.position.set(sx + 0.78, 0.3, sz + 0.14); machado.rotation.set(-0.16, 0, -0.08); g.add(machado);
        cil(machado, MAT.madeira, 0.04, 0.05, 1.15, 0, 0.55, 0, 0, 0, 0, 8);
        caixa(machado, MAT.ferroClaro, 0.34, 0.42, 0.06, 0.16, 1.0, 0, 0, 0, -0.15);
        colisorLocal(cx, cz, rot, sx, sz, 1.05);
        // armadura em suporte
        var ax = -1.35, az = 3.9;
        cil(g, MAT.madeiraEscura, 0.34, 0.42, 0.08, ax, 0.04, az, 0, 0, 0, 14);
        cil(g, MAT.madeiraEscura, 0.05, 0.05, 0.9, ax, 0.5, az, 0, 0, 0, 8);
        esf(g, MAT.ferroClaro, 0.36, 0.48, 0.27, ax, 1.32, az);                 // peitoral
        caixa(g, MAT.ouro, 0.5, 0.09, 0.34, ax, 0.98, az);
        esf(g, MAT.ferroClaro, 0.24, 0.27, 0.24, ax, 1.98, az);                 // elmo
        cil(g, MAT.ferro, 0.27, 0.3, 0.07, ax, 1.84, az, 0, 0, 0, 16);
        caixa(g, MAT.ferro, 0.07, 0.3, 0.05, ax, 1.86, az + 0.24);              // protetor de nariz
        cone(g, M(0xc94f4f, { roughness: 0.9 }), 0.1, 0.42, ax, 2.32, az - 0.05, -0.5, 0, 0, 8); // pluma
        esf(g, MAT.ferroClaro, 0.17, 0.15, 0.17, ax - 0.42, 1.62, az);          // ombreiras
        esf(g, MAT.ferroClaro, 0.17, 0.15, 0.17, ax + 0.42, 1.62, az);
        colisorLocal(cx, cz, rot, ax, az, 0.55);
        // alvo de palha com flecha cravada
        var tx = -2.85, tz = 4.15;
        [-0.4, 0.4].forEach(function (dx) {
          cil(g, MAT.madeiraEscura, 0.04, 0.05, 1.5, tx + dx, 0.7, tz - 0.15, 0.3, 0, dx > 0 ? -0.25 : 0.25, 8);
        });
        cil(g, MAT.madeiraEscura, 0.04, 0.05, 1.5, tx, 0.7, tz - 0.45, -0.45, 0, 0, 8);
        cil(g, MAT.palha, 0.56, 0.56, 0.16, tx, 1.35, tz, Math.PI / 2, 0, 0, 24);
        addMesh(g, geoToro(0.4, 0.035), M(0xc94f4f, { roughness: 0.8 }), tx, 1.35, tz + 0.09);
        addMesh(g, geoToro(0.2, 0.035), M(0x3f7fbf, { roughness: 0.8 }), tx, 1.35, tz + 0.09);
        esf(g, M(0xe0a83c, { roughness: 0.7 }), 0.09, 0.09, 0.05, tx, 1.35, tz + 0.1);
        cil(g, MAT.madeiraClara, 0.018, 0.018, 0.62, tx + 0.14, 1.48, tz + 0.36, 1.25, 0, 0.2, 6);
        cone(g, M(0xc94f4f, { roughness: 0.8 }), 0.07, 0.16, tx + 0.2, 1.62, tz + 0.62, 1.25, 0, 0.2, 6);
        colisorLocal(cx, cz, rot, tx, tz, 0.65);
        // arco encostado + barril de flechas
        var arco = addMesh(g, geoToro(0.72, 0.035, Math.PI * 1.15), MAT.madeira,
          2.45, 0.95, 3.6, 1, 1.25, 1, -0.22, 0.35, 2.45);
        arco.castShadow = true;
        barril(g, 3.2, 4.15, 0.85);
        for (var i = 0; i < 6; i++) {
          var fx2 = 3.2 + rnd(-0.14, 0.14), fz2 = 4.15 + rnd(-0.14, 0.14);
          cil(g, MAT.madeiraClara, 0.016, 0.016, 0.85, fx2, 1.1, fz2, rnd(-0.16, 0.16), 0, rnd(-0.16, 0.16), 6);
          cone(g, M(pegar(CORES_VIVAS), { roughness: 0.8 }), 0.06, 0.15, fx2, 1.55, fz2, Math.PI, 0, 0, 6);
        }
        colisorLocal(cx, cz, rot, 3.2, 4.15, 0.55);
        caixote(g, -3.45, 3.15, 0.58, -0.3);
        colisorLocal(cx, cz, rot, -3.45, 3.15, 0.5);
      }

      // 3) TAVERNA — mesas, canecas, barris, luzinhas
      function propsTaverna(g, cx, cz, rot) {
        [[-1.75, 4.0], [1.45, 4.1]].forEach(function (mesa, idx) {
          mesaRedonda(g, mesa[0], mesa[1], 0.66);
          for (var i = 0; i < 3; i++) {
            var a = (i / 3) * Math.PI * 2 + idx * 0.8;
            banquinho(g, mesa[0] + Math.cos(a) * 0.95, mesa[1] + Math.sin(a) * 0.95);
          }
          caneca(g, mesa[0] - 0.28, 0.82, mesa[1] + 0.15, 0x9a6a3a);
          caneca(g, mesa[0] + 0.3, 0.82, mesa[1] - 0.2, 0x7a7f88);
          cil(g, MAT.branco, 0.24, 0.19, 0.04, mesa[0] + 0.05, 0.84, mesa[1] + 0.28, 0, 0, 0, 16); // prato
          esf(g, M(0xc98d4b, { roughness: 0.9 }), 0.2, 0.11, 0.13, mesa[0] + 0.05, 0.92, mesa[1] + 0.28); // pão
          cil(g, M(0x7a3b2e, { roughness: 0.5 }), 0.09, 0.12, 0.34, mesa[0] - 0.05, 0.99, mesa[1] - 0.32, 0, 0, 0, 12); // garrafa
          cil(g, M(0x7a3b2e, { roughness: 0.5 }), 0.035, 0.07, 0.16, mesa[0] - 0.05, 1.23, mesa[1] - 0.32, 0, 0, 0, 10);
          colisorLocal(cx, cz, rot, mesa[0], mesa[1], 0.85);
        });
        // barris empilhados + caixotes
        barril(g, 2.95, 3.35, 1); barril(g, 3.75, 3.5, 1); barril(g, 3.35, 3.42, 0.92, 0, 0.98);
        colisorLocal(cx, cz, rot, 3.35, 3.42, 0.95);
        caixote(g, -3.35, 3.3, 0.62, 0.3); caixote(g, -3.3, 3.32, 0.5, -0.2, 0.62);
        saco(g, -2.65, 3.25, 0.95);
        colisorLocal(cx, cz, rot, -3.3, 3.3, 0.6);
        // placa de menu em cavalete
        if (util && util.placa) {
          var menu = util.placa('Menu do dia', {
            largura: 1.05, altura: 0.72, fundo: '#3d2c1c', corTexto: '#ffe9b8', icone: '🍺'
          });
          menu.position.set(-3.15, 0.62, 4.45);
          menu.rotation.set(-0.18, 0.35, 0);
          menu.castShadow = true;
          g.add(menu);
          caixa(g, MAT.madeiraEscura, 0.08, 1.0, 0.08, -3.45, 0.5, 4.28, 0.3, 0, 0.15);
          caixa(g, MAT.madeiraEscura, 0.08, 1.0, 0.08, -2.85, 0.5, 4.62, 0.3, 0, -0.15);
        }
        // luzinhas penduradas na borda do toldo
        var x0 = -2.05, x1 = 3.17;
        for (var i = 0; i <= 10; i++) {
          var t = i / 10, lx = x0 + (x1 - x0) * t;
          var ly = 2.42 - Math.sin(t * Math.PI) * 0.28;
          var bulbMat = matProprio(0xffd98a, { emissive: 0xffb84d, emissiveIntensity: 1.2, roughness: 0.4 });
          var bulb = esf(g, bulbMat, 0.055, 0.07, 0.055, lx, ly - 0.07, 4.02);
          bulb.castShadow = false;
          anim.lampioes.push({ mat: bulbMat, fase: i * 0.9 });
        }
        // floreira comprida na frente
        caixa(g, MAT.madeiraEscura, 2.2, 0.34, 0.45, 0.4, 0.17, 4.45);
        for (var f = 0; f < 7; f++) {
          addMesh(g, GEO.icosa, M(pegar(VERDES), { roughness: 1, flatShading: true }),
            -0.55 + f * 0.32, 0.44, 4.45, 0.17, 0.13, 0.17, rnd(0, 3), 0, 0);
          esf(g, M(pegar(CORES_VIVAS), { roughness: 0.6 }), 0.07, 0.07, 0.07,
            -0.5 + f * 0.32, 0.56, 4.53);
        }
        colisorLocal(cx, cz, rot, 0.4, 4.45, 0.75);
      }

      // 4) ROUPAS — manequins, varal balançando, tecidos
      function propsRoupas(g, cx, cz, rot) {
        manequim(g, -2.45, 3.95, 0.15, 0xc94f4f, 0xe0a83c);
        manequim(g, -1.05, 4.15, -0.1, 0x2fa8a0, 0xf5f1e6);
        manequim(g, 0.35, 3.95, 0.2, 0xe0a83c, 0x7d4a7a);
        colisorLocal(cx, cz, rot, -2.45, 3.95, 0.5);
        colisorLocal(cx, cz, rot, -1.05, 4.15, 0.5);
        colisorLocal(cx, cz, rot, 0.35, 3.95, 0.5);
        // arara com roupas penduradas balançando
        var rx = 2.15, rz = 3.6;
        [-0.95, 0.95].forEach(function (dx) {
          cil(g, MAT.madeiraEscura, 0.05, 0.06, 1.85, rx + dx, 0.93, rz, 0, 0, 0, 8);
          caixa(g, MAT.madeiraEscura, 0.42, 0.07, 0.5, rx + dx, 0.04, rz);
        });
        cil(g, MAT.madeira, 0.04, 0.04, 2.05, rx, 1.82, rz, 0, 0, Math.PI / 2, 10);
        var coresRoupa = [0x9b59b6, 0x3f7fbf, 0xe2725b, 0x4fae62, 0xe58bb1];
        coresRoupa.forEach(function (cor, i) {
          var pivo = new THREE.Group();
          pivo.position.set(rx - 0.76 + i * 0.38, 1.82, rz);
          g.add(pivo);
          cil(pivo, MAT.ferro, 0.015, 0.015, 0.16, 0, -0.06, 0, 0, 0, 0, 6);
          caixa(pivo, MAT.madeiraClara, 0.42, 0.045, 0.045, 0, -0.16, 0);
          cil(pivo, M(cor, { roughness: 0.9 }), 0.17, 0.3, 0.85, 0, -0.62, 0, 0, 0, 0, 12);
          esf(pivo, M(cor, { roughness: 0.9 }), 0.22, 0.16, 0.15, 0, -0.24, 0);
          anim.roupasPenduradas.push({ pivo: pivo, fase: i * 1.3 });
        });
        colisorLocal(cx, cz, rot, rx, rz, 0.95);
        // mesa com tecidos dobrados e carretéis
        var mx = 3.15, mz = 4.45;
        caixa(g, matMadeiraTex, 1.35, 0.09, 0.8, mx, 0.82, mz);
        [[-0.58, -0.3], [0.58, -0.3], [-0.58, 0.3], [0.58, 0.3]].forEach(function (c) {
          caixa(g, MAT.madeiraEscura, 0.09, 0.82, 0.09, mx + c[0], 0.41, mz + c[1]);
        });
        [0xc94f4f, 0x3f7fbf, 0xe0a83c, 0x4fae62].forEach(function (cor, i) {
          caixa(g, M(cor, { roughness: 0.95 }), 0.52, 0.11, 0.4,
            mx - 0.32, 0.93 + i * 0.115, mz, 0, (i % 2) * 0.14 - 0.07, 0);
        });
        for (var i = 0; i < 4; i++) {
          var cxr = mx + 0.38 + (i % 2) * 0.24, czr = mz - 0.18 + Math.floor(i / 2) * 0.32;
          cil(g, MAT.madeiraClara, 0.07, 0.07, 0.16, cxr, 0.95, czr, 0, 0, 0, 10);
          cil(g, M(CORES_VIVAS[i], { roughness: 0.9 }), 0.085, 0.085, 0.09, cxr, 0.95, czr, 0, 0, 0, 10);
        }
        colisorLocal(cx, cz, rot, mx, mz, 0.75);
        // caixote com rolos de tecido encostados
        caixote(g, -3.05, 3.3, 0.66, 0.25);
        roloTecido(g, -3.25, 0.78, 3.2, 0.32, 0x9b59b6);
        roloTecido(g, -3.0, 0.82, 3.4, 0.18, 0x2fa8a0);
        roloTecido(g, -2.78, 0.76, 3.23, 0.42, 0xe2725b);
        colisorLocal(cx, cz, rot, -3.05, 3.3, 0.6);
        // varal na frente da loja com tecidos ondulando (vértices animados)
        var vx1 = -3.65, vz1 = 4.72, vx2 = -1.5, vz2 = 4.88;
        [[vx1, vz1], [vx2, vz2]].forEach(function (p) {
          cil(g, MAT.madeiraEscura, 0.05, 0.07, 2.45, p[0], 1.22, p[1], 0, 0, 0, 8);
          caixa(g, MAT.madeiraEscura, 0.08, 0.08, 0.55, p[0], 2.32, p[1]);
          colisorLocal(cx, cz, rot, p[0], p[1], 0.22);
        });
        var curva = new THREE.CatmullRomCurve3([
          new THREE.Vector3(vx1, 2.42, vz1),
          new THREE.Vector3((vx1 + vx2) / 2, 2.28, (vz1 + vz2) / 2),
          new THREE.Vector3(vx2, 2.42, vz2)
        ]);
        var fio = new THREE.Mesh(new THREE.TubeGeometry(curva, 16, 0.016, 5), MAT.carvao);
        g.add(fio);
        var coresVaral = [0xe58bb1, 0xf5f1e6, 0x3f7fbf, 0xe0a83c];
        coresVaral.forEach(function (cor, i) {
          var geoTecido = new THREE.PlaneGeometry(1, 1, 8, 6);
          geoTecido.translate(0, -0.5, 0); // pivô na borda de cima
          var tecido = new THREE.Mesh(geoTecido, matProprio(cor, {
            roughness: 0.95, side: THREE.DoubleSide
          }));
          var tt = (i + 0.5) / 4;
          tecido.position.set(vx1 + (vx2 - vx1) * tt,
            2.38 - Math.sin(tt * Math.PI) * 0.11, vz1 + (vz2 - vz1) * tt);
          tecido.rotation.y = Math.atan2(-(vz2 - vz1), vx2 - vx1);
          tecido.scale.set(0.46, 0.8, 1);
          tecido.castShadow = true;
          g.add(tecido);
          var base = geoTecido.attributes.position.array.slice();
          anim.tecidos.push({ mesh: tecido, geo: geoTecido, base: base, fase: i * 1.6 });
          [-0.17, 0.17].forEach(function (dx) { // pregadores
            caixa(g, MAT.madeiraClara, 0.05, 0.12, 0.05,
              tecido.position.x + dx, tecido.position.y + 0.03, tecido.position.z);
          });
        });
      }

      // ---------- monta as 4 lojas ----------
      var ferreiro = casa({
        x: -10, z: -7.4, rotY: 0, largura: 7, profundidade: 4.8,
        parede: '#f0e2c8', telhado: '#a0522d', telhadoEscuro: '#6e3520',
        acento: 0xb03a2e, toldo: ['#b03a2e', '#f5ead2'], loja: true,
        nome: 'Ferreiro', icone: '⚒', chamine: true
      });
      propsFerreiro(ferreiro, -10, -7.4, 0);
      var armeiro = casa({
        x: 10, z: -7.4, rotY: 0, largura: 7, profundidade: 4.8,
        parede: '#e8e4d2', telhado: '#3f6d8e', telhadoEscuro: '#2a4a63',
        acento: 0x3f6d8e, toldo: ['#3f6d8e', '#f0ead6'], loja: true,
        nome: 'Armeiro', icone: '🗡', chamine: false
      });
      propsArmeiro(armeiro, 10, -7.4, 0);
      var taverna = casa({
        x: -10, z: 7.4, rotY: Math.PI, largura: 7, profundidade: 4.8,
        parede: '#f3e5c3', telhado: '#7a4a26', telhadoEscuro: '#54331a',
        acento: 0x4e7a3a, toldo: ['#4e7a3a', '#f5ead2'], loja: true, vidroQuente: true,
        nome: 'Taverna', icone: '🍺', chamine: true
      });
      propsTaverna(taverna, -10, 7.4, Math.PI);
      var roupas = casa({
        x: 10, z: 7.4, rotY: Math.PI, largura: 7, profundidade: 4.8,
        parede: '#f2e3da', telhado: '#7d4a7a', telhadoEscuro: '#553052',
        acento: 0xc25e7e, toldo: ['#c25e7e', '#fdf3e3'], loja: true,
        nome: 'Roupas', icone: '👕', chamine: false
      });
      propsRoupas(roupas, 10, 7.4, Math.PI);

      // ---------- casas decorativas ao fundo ----------
      var paletas = [
        { parede: '#efe3cb', telhado: '#96503a', telhadoEscuro: '#68351f', acento: 0x96503a },
        { parede: '#e9e7d6', telhado: '#5d7d4a', telhadoEscuro: '#3f5a30', acento: 0x5d7d4a },
        { parede: '#f2e4d4', telhado: '#4a6d8c', telhadoEscuro: '#314e66', acento: 0x4a6d8c },
        { parede: '#eee0c2', telhado: '#8c5a2e', telhadoEscuro: '#5f3c1c', acento: 0x8c5a2e },
        { parede: '#eadfd8', telhado: '#7a4a63', telhadoEscuro: '#52303f', acento: 0x7a4a63 },
        { parede: '#e6ead2', telhado: '#a86a34', telhadoEscuro: '#74451f', acento: 0xa86a34 }
      ];
      var decorativas = [
        { x: -6.0, z: -12.9, rotY: 0, andares: 2, chamine: true },
        { x: 6.0, z: -12.9, rotY: 0, andares: 1, chamine: true },
        { x: -6.0, z: 12.9, rotY: Math.PI, andares: 1, chamine: false },
        { x: 6.0, z: 12.9, rotY: Math.PI, andares: 2, chamine: true },
        { x: -13.4, z: -13, rotY: Math.atan2(13.4, 13), andares: 2, chamine: true, canto: true },
        { x: 13.4, z: -13, rotY: Math.atan2(-13.4, 13), andares: 1, chamine: false, canto: true },
        { x: -13.4, z: 13, rotY: Math.atan2(13.4, -13), andares: 1, chamine: true, canto: true },
        { x: 13.4, z: 13, rotY: Math.atan2(-13.4, -13), andares: 2, chamine: false, canto: true }
      ];
      decorativas.forEach(function (d, i) {
        var p = paletas[i % paletas.length];
        casa({
          x: d.x, z: d.z, rotY: d.rotY,
          largura: d.canto ? 4.8 : 5.1, profundidade: d.canto ? 4 : 4.2,
          parede: p.parede, telhado: p.telhado, telhadoEscuro: p.telhadoEscuro,
          acento: p.acento, andares: d.andares, chamine: d.chamine,
          altTelhado: d.andares > 1 ? 1.7 : 1.55, portaX: (i % 2 ? 1.1 : -1.1)
        });
      });

      // ---------- praça: bancos, lampiões, árvores ----------
      [[2.55, -2.55], [-2.55, -2.55], [2.55, 2.55], [-2.55, 2.55]].forEach(function (p) {
        banco(grupo, p[0], p[1], Math.atan2(-p[0], -p[1]));
        colisor(p[0], p[1], 0.75);
      });
      [[4.55, -4.55], [-4.55, -4.55], [4.55, 4.55], [-4.55, 4.55]].forEach(function (p) {
        lampiao(grupo, p[0], p[1], 3.0);
        cil(grupo, MAT.madeiraEscura, 0.55, 0.62, 0.34, p[0], 0.17, p[1], 0, 0, 0, 14); // floreira
        for (var i = 0; i < 6; i++) {
          var a = (i / 6) * Math.PI * 2;
          flor(p[0] + Math.cos(a) * 0.4, 0.42, p[1] + Math.sin(a) * 0.4, pegar(CORES_VIVAS), 0.09);
        }
        colisor(p[0], p[1], 0.5);
      });
      arvore(-6.15, -4.75, 1.05, true); arvore(6.15, -4.75, 0.95, false);
      arvore(-6.15, 4.75, 0.95, false); arvore(6.15, 4.75, 1.05, true);
      arvore(-3.9, -10.2, 1.1, false); arvore(3.9, -10.2, 1.0, true);
      arvore(-3.9, 10.2, 1.0, true); arvore(3.9, 10.2, 1.1, false);
      arvore(-14.9, -7.6, 1.15, false); arvore(14.9, -7.6, 1.05, true);
      arvore(-14.9, 7.6, 1.05, true); arvore(14.9, 7.6, 1.15, false);
      [[-3.6, -6.4], [3.6, -6.4], [-3.6, 6.4], [3.6, 6.4], [-7.2, -3.3], [7.2, 3.3]].forEach(function (p) {
        arbusto(grupo, p[0], p[1], rnd(0.9, 1.25));
      });

      // caixotes e barris espalhados pelas esquinas
      caixote(grupo, 5.95, -3.25, 0.62, 0.4); caixote(grupo, 5.9, -3.3, 0.48, -0.25, 0.62);
      barril(grupo, -5.95, 3.3, 0.95); saco(grupo, -5.35, 3.55, 0.9);
      barril(grupo, 3.55, -12.6, 0.95); caixote(grupo, -3.55, 12.6, 0.6, 0.5);
      colisor(5.95, -3.25, 0.55); colisor(-5.95, 3.3, 0.55);
      colisor(3.55, -12.6, 0.5); colisor(-3.55, 12.6, 0.5);

      // ---------- carroça com feno e caixotes ----------
      (function carroca() {
        var g = new THREE.Group();
        g.position.set(-4.9, 0, -9.2); g.rotation.y = 0.5; grupo.add(g);
        caixa(g, matMadeiraTex, 1.5, 0.14, 2.3, 0, 0.82, 0);
        [-0.72, 0.72].forEach(function (dx) {
          caixa(g, MAT.madeira, 0.09, 0.5, 2.3, dx, 1.12, 0);
          for (var i = 0; i < 4; i++) caixa(g, MAT.madeiraEscura, 0.1, 0.62, 0.1, dx, 1.1, -1.05 + i * 0.7);
        });
        caixa(g, MAT.madeira, 1.5, 0.5, 0.09, 0, 1.12, -1.12);
        [-0.85, 0.85].forEach(function (dx) { // rodas grandes com raios
          var roda = new THREE.Group(); roda.position.set(dx, 0.68, -0.25); g.add(roda);
          addMesh(roda, geoToro(0.62, 0.07), MAT.madeiraEscura, 0, 0, 0, 1, 1, 1, 0, Math.PI / 2, 0);
          for (var i = 0; i < 4; i++) {
            cil(roda, MAT.madeira, 0.035, 0.035, 1.18, 0, 0, 0, (i / 4) * Math.PI, 0, 0, 7);
          }
          cil(roda, MAT.ferro, 0.13, 0.13, 0.16, 0, 0, 0, 0, 0, Math.PI / 2, 10);
        });
        cil(g, MAT.madeiraEscura, 0.06, 0.06, 1.8, 0, 0.68, -0.25, 0, 0, Math.PI / 2, 8);
        [-0.45, 0.45].forEach(function (dx) { // varais
          cil(g, MAT.madeira, 0.045, 0.055, 1.7, dx, 0.62, 1.85, 1.25, 0, 0, 8);
        });
        esf(g, MAT.palha, 0.62, 0.42, 0.85, 0, 1.28, -0.55);                    // feno
        cone(g, MAT.palha, 0.45, 0.55, 0.15, 1.62, -0.7, 0.2, 0, -0.15, 10);
        caixote(g, -0.32, 0.62, 0.58, 0.2, 0.9);
        saco(g, 0.38, 0.72, 0.85, 0.9);
        colisor(-4.9, -9.2, 1.25);
        colisorLocal(-4.9, -9.2, 0.5, 0, 1.9, 0.7);
      })();

      // ---------- barraquinhas de mercado nas pontas da rua ----------
      function barraca(x, z, rotY, corToldo, nome, icone) {
        var g = new THREE.Group();
        g.position.set(x, 0, z); g.rotation.y = rotY; grupo.add(g);
        caixa(g, matMadeiraTex, 2.5, 0.95, 1.15, 0, 0.48, 0);
        caixa(g, MAT.madeiraClara, 2.65, 0.09, 1.3, 0, 1.0, 0);
        [[-1.18, -0.52], [1.18, -0.52], [-1.18, 0.52], [1.18, 0.52]].forEach(function (c) {
          cil(g, MAT.madeiraEscura, 0.05, 0.06, 2.35, c[0], 1.18, c[1], 0, 0, 0, 8);
        });
        var texToldo = textura(256, 128, desenharListras(corToldo, '#f5ead2'));
        caixa(g, matTextura(texToldo, { side: THREE.DoubleSide }), 2.95, 0.07, 1.85, 0, 2.42, 0.08, 0.32, 0, 0);
        var pilhas = [0xd64545, 0xe0a83c, 0x7fbc5c];
        pilhas.forEach(function (cor, idx) {
          var px = -0.8 + idx * 0.8;
          caixote(g, px, 0.12, 0.55, rnd(-0.15, 0.15), 1.05);
          for (var i = 0; i < 5; i++) {
            var fruta = esf(g, M(cor, { roughness: 0.55 }), 0.12, 0.12, 0.12,
              px + rnd(-0.18, 0.18), 1.68 + (i > 3 ? 0.15 : 0), 0.12 + rnd(-0.16, 0.16));
            fruta.castShadow = false;
          }
        });
        barril(g, -1.55, 0.55, 0.9);
        saco(g, 1.55, 0.5, 0.9);
        if (util && util.placa) {
          var placa = util.placa(nome, {
            largura: 1.35, altura: 0.42, fundo: '#4a2f1d', corTexto: '#ffd98a', icone: icone
          });
          placa.position.set(0, 2.02, 0.68);
          placa.castShadow = true;
          g.add(placa);
        }
        colisorLocal(x, z, rotY, -0.8, 0, 0.85);
        colisorLocal(x, z, rotY, 0.8, 0, 0.85);
      }
      barraca(14.35, 3.75, -Math.PI / 2, '#c94f4f', 'Frutas', '🍎');
      barraca(-14.35, -3.75, Math.PI / 2, '#e0a83c', 'Pães', '🍞');

      // ---------- muros baixos com cerca-viva e portões ----------
      function muro(x, z, w, d) {
        caixa(grupo, matPedraParede, w, 0.55, d, x, 0.28, z);
        caixa(grupo, M(0x4e7d3a, { roughness: 1, flatShading: true }), w, 0.5, d + 0.18, x, 0.78, z);
        var n = Math.floor(Math.max(w, d) / 1.4);
        for (var i = 0; i < n; i++) {
          var t = n === 1 ? 0 : (i / (n - 1) - 0.5);
          flor(x + (w > d ? t * w * 0.9 : rnd(-0.15, 0.15)), 1.08,
            z + (d >= w ? t * d * 0.9 : rnd(-0.15, 0.15)), pegar(CORES_VIVAS), 0.085);
        }
      }
      muro(-6.1, -15.25, 5.9, 0.5); muro(6.1, -15.25, 5.9, 0.5);
      muro(-6.1, 15.25, 5.9, 0.5); muro(6.1, 15.25, 5.9, 0.5);
      muro(-15.85, -6.1, 0.5, 5.9); muro(-15.85, 6.1, 0.5, 5.9);
      muro(15.85, -6.1, 0.5, 5.9); muro(15.85, 6.1, 0.5, 5.9);
      function portao(z, comPlaca) {
        [-3.05, 3.05].forEach(function (dx) {
          caixa(grupo, matPedraParede, 0.72, 3.5, 0.72, dx, 1.75, z);
          cone(grupo, M(0x96503a, { roughness: 0.9 }), 0.62, 0.6, dx, 3.8, z, 0, Math.PI / 4, 0, 4);
          caixa(grupo, MAT.vidroQuente, 0.26, 0.34, 0.26, dx * 0.82, 2.75, z + (z < 0 ? 0.45 : -0.45));
          colisor(dx, z, 0.55);
        });
        caixa(grupo, MAT.madeiraEscura, 6.9, 0.34, 0.4, 0, 3.62, z);
        caixa(grupo, MAT.madeira, 6.9, 0.14, 0.55, 0, 3.86, z);
        if (comPlaca && util && util.placa) {
          var placa = util.placa('Cidade', {
            largura: 2.3, altura: 0.62, fundo: '#4a2f1d', corTexto: '#ffd98a', icone: '🏰'
          });
          placa.position.set(0, 3.15, z + 0.28);
          placa.castShadow = true;
          grupo.add(placa);
        }
      }
      portao(-15.1, true);
      portao(15.1, false);

      // ---------- bandeirinhas de festa atravessando as ruas ----------
      var geoBandeira = null;
      function cordaoBandeiras(x1, z1, x2, z2, altura, n) {
        if (!geoBandeira) {
          var forma = new THREE.Shape();
          forma.moveTo(-0.24, 0); forma.lineTo(0.24, 0); forma.lineTo(0, -0.46); forma.closePath();
          geoBandeira = new THREE.ShapeGeometry(forma);
        }
        var pontos = [];
        for (var i = 0; i <= 10; i++) {
          var t = i / 10;
          pontos.push(new THREE.Vector3(
            x1 + (x2 - x1) * t,
            altura - Math.sin(t * Math.PI) * 0.75,
            z1 + (z2 - z1) * t));
        }
        var fio = new THREE.Mesh(
          new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos), 24, 0.018, 5), MAT.carvao);
        grupo.add(fio);
        var rotY = Math.atan2(-(z2 - z1), x2 - x1);
        for (var j = 0; j < n; j++) {
          var tt = (j + 0.5) / n;
          var pivo = new THREE.Group();
          pivo.position.set(x1 + (x2 - x1) * tt,
            altura - Math.sin(tt * Math.PI) * 0.75, z1 + (z2 - z1) * tt);
          pivo.rotation.y = rotY;
          grupo.add(pivo);
          var bandeira = new THREE.Mesh(geoBandeira,
            M(CORES_VIVAS[j % CORES_VIVAS.length], { roughness: 0.9, side: THREE.DoubleSide }));
          bandeira.castShadow = true;
          pivo.add(bandeira);
          anim.bandeiras.push({ pivo: pivo, fase: rnd(0, 6) });
        }
      }
      [[-4.6, -8.8], [4.6, -8.8], [-4.6, 8.8], [4.6, 8.8],
       [-6.8, -4.9], [-6.8, 4.9], [6.8, -4.9], [6.8, 4.9]].forEach(function (p) {
        cil(grupo, MAT.madeiraEscura, 0.06, 0.09, 5.3, p[0], 2.65, p[1], 0, 0, 0, 8);
        esf(grupo, MAT.ouro, 0.1, 0.1, 0.1, p[0], 5.42, p[1]);
        colisor(p[0], p[1], 0.28);
      });
      cordaoBandeiras(-4.6, -8.8, 4.6, -8.8, 5.3, 9);
      cordaoBandeiras(-4.6, 8.8, 4.6, 8.8, 5.3, 9);
      cordaoBandeiras(-6.8, -4.9, -6.8, 4.9, 5.3, 9);
      cordaoBandeiras(6.8, -4.9, 6.8, 4.9, 5.3, 9);

      // ---------- pombos bicando na praça ----------
      function pombo(x, z) {
        var g = new THREE.Group(); g.position.set(x, 0, z); grupo.add(g);
        esf(g, M(0x9aa0a8, { roughness: 0.95 }), 0.16, 0.15, 0.22, 0, 0.24, 0);
        esf(g, M(0xc9ced6, { roughness: 0.95 }), 0.13, 0.13, 0.14, 0, 0.22, 0.13);
        esf(g, M(0x7d848e, { roughness: 0.95 }), 0.05, 0.1, 0.2, -0.15, 0.27, -0.03, 0, 0, 0.25);
        esf(g, M(0x7d848e, { roughness: 0.95 }), 0.05, 0.1, 0.2, 0.15, 0.27, -0.03, 0, 0, -0.25);
        caixa(g, M(0x6d747e, { roughness: 0.95 }), 0.17, 0.035, 0.26, 0, 0.3, -0.3, -0.45, 0, 0);
        var cabeca = new THREE.Group(); cabeca.position.set(0, 0.36, 0.18); g.add(cabeca);
        esf(cabeca, M(0x8b939e, { roughness: 0.95 }), 0.105, 0.105, 0.105, 0, 0.05, 0.04);
        esf(cabeca, M(0x4f8f7a, { roughness: 0.6, metalness: 0.3 }), 0.09, 0.11, 0.09, 0, -0.05, 0.0);
        cone(cabeca, M(0xe08a3c, { roughness: 0.7 }), 0.035, 0.13, 0, 0.03, 0.18, Math.PI / 2, 0, 0, 8);
        esf(cabeca, MAT.carvao, 0.022, 0.022, 0.022, -0.085, 0.09, 0.09);
        esf(cabeca, MAT.carvao, 0.022, 0.022, 0.022, 0.085, 0.09, 0.09);
        [-0.06, 0.06].forEach(function (dx) {
          cil(g, M(0xc9553c, { roughness: 0.8 }), 0.014, 0.014, 0.13, dx, 0.07, 0.03, 0, 0, 0, 6);
        });
        anim.pombos.push({
          g: g, cabeca: cabeca, baseX: x, baseZ: z,
          raio: rnd(0.45, 0.9), velocidade: rnd(0.25, 0.45) * (rnd(0, 1) > 0.5 ? 1 : -1),
          fase: rnd(0, 6)
        });
      }
      pombo(3.0, 1.7); pombo(-3.15, 2.1); pombo(1.9, -3.35);
      pombo(-2.3, -3.1); pombo(4.35, 0.7); pombo(-4.4, -0.7);

      // ---------- entorno: colinas, pinheiros, nuvens, pássaros ----------
      [[-38, -34, 17, 11], [-8, -46, 22, 14], [26, -40, 18, 12], [44, -14, 15, 9],
       [46, 18, 17, 10], [18, 44, 20, 11], [-20, 42, 18, 10], [-44, 14, 16, 9]]
        .forEach(function (c, i) {
          var colina = cone(grupo, M(i % 2 ? 0x6d9e57 : 0x7fae63, { roughness: 1, flatShading: true }),
            c[2], c[3], c[0], c[3] / 2 - 0.5, c[1], 0, rnd(0, 3), 0, 7);
          colina.castShadow = false; colina.receiveShadow = false;
          if (c[1] < -30) {
            var neve = cone(grupo, M(0xf4f8fb, { roughness: 0.9, flatShading: true }),
              c[2] * 0.34, c[3] * 0.36, c[0], c[3] * 0.82 - 0.5, c[1], 0, rnd(0, 3), 0, 7);
            neve.castShadow = false; neve.receiveShadow = false;
          }
        });
      for (var pi = 0; pi < 16; pi++) {
        var pa = (pi / 16) * Math.PI * 2 + rnd(-0.1, 0.1);
        var pr = rnd(21, 29);
        var px = Math.cos(pa) * pr, pz = Math.sin(pa) * pr;
        if (Math.abs(px) < 5 || Math.abs(pz) < 5) continue; // fora do eixo das ruas
        var escP = rnd(0.9, 1.5);
        cil(grupo, MAT.tronco, 0.14 * escP, 0.22 * escP, 1.4 * escP, px, 0.7 * escP, pz, 0, 0, 0, 7);
        cone(grupo, M(0x3f7040, { roughness: 1, flatShading: true }), 1.15 * escP, 2.6 * escP, px, 2.4 * escP, pz, 0, rnd(0, 3), 0, 8);
        cone(grupo, M(0x4a7f47, { roughness: 1, flatShading: true }), 0.82 * escP, 2.0 * escP, px, 3.7 * escP, pz, 0, rnd(0, 3), 0, 8);
      }
      var matNuvem = matProprio(0xffffff, { transparent: true, opacity: 0.92, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.25 });
      for (var nu = 0; nu < 7; nu++) {
        var nuvem = new THREE.Group();
        nuvem.position.set(rnd(-34, 34), rnd(19, 27), rnd(-34, 30));
        grupo.add(nuvem);
        var escN = rnd(0.8, 1.5);
        [[0, 0, 0, 2.6], [-2.1, -0.3, 0.4, 1.8], [2.1, -0.25, -0.3, 1.95], [0.7, 0.55, 0.2, 1.7]]
          .forEach(function (b) {
            var bolha = esf(nuvem, matNuvem, b[3] * escN, b[3] * 0.42 * escN, b[3] * 0.72 * escN,
              b[0] * escN, b[1] * escN, b[2] * escN);
            bolha.castShadow = false; bolha.receiveShadow = false;
          });
        anim.nuvens.push({ g: nuvem, velocidade: rnd(0.25, 0.5) });
      }
      for (var pa2 = 0; pa2 < 3; pa2++) {
        var passaro = new THREE.Group(); grupo.add(passaro);
        esf(passaro, M(0x3d4450, { roughness: 0.9 }), 0.13, 0.11, 0.3, 0, 0, 0);
        cone(passaro, M(0xe08a3c, { roughness: 0.8 }), 0.05, 0.18, 0, 0.02, 0.36, Math.PI / 2, 0, 0, 8);
        var asas = [];
        [-1, 1].forEach(function (lado) {
          var asa = new THREE.Group(); asa.position.set(lado * 0.1, 0.06, 0); passaro.add(asa);
          caixa(asa, M(0x4a5260, { roughness: 0.9 }), 0.72, 0.035, 0.3, lado * 0.38, 0, -0.03, 0, lado * -0.18, 0);
          asas.push({ asa: asa, lado: lado });
        });
        anim.passaros.push({
          g: passaro, asas: asas, raio: 15 + pa2 * 3.5, altura: 14.5 + pa2 * 1.6,
          velocidade: 0.14 + pa2 * 0.025, fase: pa2 * 2.2
        });
      }

      // ---------- grama e flores instanciadas ----------
      function areaLivre(x, z) {
        if (Math.abs(x) < 3.3 || Math.abs(z) < 3.3) return false;                    // ruas
        if (Math.abs(x) < 6.3 && Math.abs(z) < 6.3) return false;                    // praça
        if (Math.abs(x) > 5.7 && Math.abs(x) < 14.2 && Math.abs(z) > 2.3 && Math.abs(z) < 10.3) return false; // lojas
        if (Math.abs(z) > 10.2) return false;                                        // casas do fundo
        return true;
      }
      var tufos = [];
      var tentativas = 0;
      while (tufos.length < 260 && tentativas < 4000) {
        tentativas++;
        var gx = rnd(-15.4, 15.4), gz = rnd(-14.6, 14.6);
        if (areaLivre(gx, gz)) tufos.push([gx, gz]);
      }
      for (var fl = 0; fl < 70; fl++) {
        var fx3 = rnd(-15.2, 15.2), fz3 = rnd(-14.4, 14.4);
        if (areaLivre(fx3, fz3)) flor(fx3, 0.15, fz3, pegar(CORES_VIVAS), rnd(0.07, 0.11));
      }
      var matriz = new THREE.Matrix4(), quat = new THREE.Quaternion(),
        euler = new THREE.Euler(), vetor = new THREE.Vector3(), escalaV = new THREE.Vector3(),
        corTmp = new THREE.Color();
      var instTufos = new THREE.InstancedMesh(GEO.cone8,
        matProprio(0xffffff, { roughness: 1, flatShading: true }), tufos.length);
      tufos.forEach(function (p, i) {
        var e = rnd(0.75, 1.5);
        euler.set(rnd(-0.12, 0.12), rnd(0, Math.PI * 2), rnd(-0.12, 0.12));
        quat.setFromEuler(euler);
        vetor.set(p[0], 0.17 * e, p[1]);
        escalaV.set(0.17 * e, 0.36 * e, 0.17 * e);
        matriz.compose(vetor, quat, escalaV);
        instTufos.setMatrixAt(i, matriz);
        instTufos.setColorAt(i, corTmp.setHex(pegar(VERDES)));
      });
      instTufos.receiveShadow = true;
      grupo.add(instTufos);
      var instFlores = new THREE.InstancedMesh(GEO.esferaBaixa,
        matProprio(0xffffff, { roughness: 0.65 }), flores.length);
      flores.forEach(function (f, i) {
        euler.set(0, rnd(0, Math.PI * 2), 0);
        quat.setFromEuler(euler);
        vetor.set(f.x, f.y, f.z);
        escalaV.set(f.esc, f.esc * 0.85, f.esc);
        matriz.compose(vetor, quat, escalaV);
        instFlores.setMatrixAt(i, matriz);
        instFlores.setColorAt(i, corTmp.setHex(f.cor));
      });
      grupo.add(instFlores);

      // ---------- animação ----------
      var tempoInterno = 0;
      function atualizar(t, dt) {
        if (typeof dt !== 'number' || !isFinite(dt) || dt <= 0) dt = 0.016;
        if (dt > 0.05) dt = 0.05;
        if (typeof t !== 'number' || !isFinite(t)) { tempoInterno += dt; t = tempoInterno; }
        var i, p;
        // fonte: água pulsante, anéis, jatos e gotas
        anim.aguas.forEach(function (a) {
          var s = a.base * (1 + Math.sin(t * 2.1 + a.fase) * 0.012);
          a.mesh.scale.set(s, s, 1);
          a.mat.opacity = 0.8 + Math.sin(t * 2.7 + a.fase) * 0.07;
        });
        anim.aneis.forEach(function (a) {
          p = (t * 0.26 + a.fase) % 1;
          var s = 0.35 + p * 1.45;
          a.mesh.scale.set(s, s, s);
          a.mat.opacity = 0.55 * (1 - p);
        });
        if (anim.jatoMat) anim.jatoMat.opacity = 0.48 + Math.sin(t * 7) * 0.13;
        if (anim.fontePart) {
          var fp = anim.fontePart;
          for (i = 0; i < fp.n; i++) {
            fp.vel[i * 3 + 1] -= 5.4 * dt;
            fp.pos[i * 3] += fp.vel[i * 3] * dt;
            fp.pos[i * 3 + 1] += fp.vel[i * 3 + 1] * dt;
            fp.pos[i * 3 + 2] += fp.vel[i * 3 + 2] * dt;
            var dx = fp.pos[i * 3], dz = fp.pos[i * 3 + 2];
            if (fp.pos[i * 3 + 1] < 0.74 || dx * dx + dz * dz > 3.8) reiniciarGota(fp.pos, fp.vel, i, false);
          }
          fp.geo.attributes.position.needsUpdate = true;
        }
        // forja: chamas, brasas, luz tremulando, faíscas, rebolo
        anim.chamas.forEach(function (c) {
          var tremor = 1 + Math.sin(t * 11 + c.fase) * 0.2 + Math.sin(t * 23 + c.fase * 2) * 0.09;
          c.mesh.scale.y = c.alt * tremor;
          c.mesh.scale.x = c.raio * (2 - tremor) * 0.92;
          c.mesh.scale.z = c.raio * (2 - tremor) * 0.92;
          c.mesh.position.y = 0.48 + c.mesh.scale.y / 2;
          c.mesh.rotation.y = t * 2.2 + c.fase;
          c.mat.opacity = 0.74 + Math.sin(t * 13 + c.fase) * 0.14;
        });
        anim.brasas.forEach(function (b) {
          b.mat.emissiveIntensity = 1.35 + Math.sin(t * 5 + b.fase) * 0.55;
        });
        if (anim.luzForja) {
          anim.luzForja.intensity = 12.5 + Math.sin(t * 13) * 2.1 + Math.sin(t * 29) * 1.3;
        }
        if (anim.forjaPart) {
          var sp = anim.forjaPart;
          for (i = 0; i < sp.n; i++) {
            sp.pos[i * 3] += (sp.vel[i * 3] + Math.sin(t * 6 + i) * 0.1) * dt;
            sp.pos[i * 3 + 1] += sp.vel[i * 3 + 1] * dt;
            sp.pos[i * 3 + 2] += sp.vel[i * 3 + 2] * dt;
            if (sp.pos[i * 3 + 1] > 2.95) {
              sp.pos[i * 3] = sp.x + rnd(-0.35, 0.35);
              sp.pos[i * 3 + 1] = 0.78;
              sp.pos[i * 3 + 2] = sp.z + rnd(0.3, 0.7);
            }
          }
          sp.geo.attributes.position.needsUpdate = true;
        }
        if (anim.rebolo) anim.rebolo.rotation.x -= dt * 2.6;
        // fumaça das chaminés
        anim.fumacas.forEach(function (f) {
          f.puffs.forEach(function (puff) {
            p = (t * 0.13 + puff.fase) % 1;
            puff.mesh.position.set(f.x + p * 1.15, f.y + p * 2.5, f.z + p * 0.3);
            var s = 0.3 + p * 1.1;
            puff.mesh.scale.set(s, s * 0.82, s);
            puff.mat.opacity = 0.34 * (1 - p) * (p < 0.12 ? p / 0.12 : 1);
          });
        });
        // tecidos do varal ondulando (vértice a vértice)
        anim.tecidos.forEach(function (tc) {
          var posAttr = tc.geo.attributes.position;
          var arr = posAttr.array;
          for (i = 0; i < posAttr.count; i++) {
            var bx = tc.base[i * 3], by = tc.base[i * 3 + 1];
            arr[i * 3 + 2] = Math.sin(t * 3.1 + bx * 4.5 + tc.fase) * 0.13 * (-by)
              + Math.sin(t * 5.3 + by * 3 + tc.fase) * 0.04 * (-by);
          }
          posAttr.needsUpdate = true;
          tc.geo.computeVertexNormals();
        });
        anim.roupasPenduradas.forEach(function (r) {
          r.pivo.rotation.x = Math.sin(t * 1.7 + r.fase) * 0.13;
          r.pivo.rotation.z = Math.sin(t * 1.25 + r.fase) * 0.05;
        });
        anim.bandeiras.forEach(function (b) {
          b.pivo.rotation.x = Math.sin(t * 2.2 + b.fase) * 0.17;
          b.pivo.rotation.z = Math.sin(t * 1.8 + b.fase * 1.3) * 0.07;
        });
        anim.placas.forEach(function (pl) {
          pl.pivo.rotation.x = Math.sin(t * 1.4 + pl.fase) * 0.035;
        });
        // pombos passeando e bicando
        anim.pombos.forEach(function (pb) {
          var a = t * pb.velocidade + pb.fase;
          var nx = pb.baseX + Math.cos(a) * pb.raio;
          var nz = pb.baseZ + Math.sin(a) * pb.raio * 0.75;
          var dirX = -Math.sin(a) * pb.velocidade;
          var dirZ = Math.cos(a) * pb.velocidade * 0.75;
          pb.g.position.set(nx, Math.abs(Math.sin(t * 7 + pb.fase)) * 0.025, nz);
          pb.g.rotation.y = Math.atan2(dirX, dirZ);
          var bicada = Math.max(0, Math.sin(t * 2.1 + pb.fase * 2));
          pb.cabeca.rotation.x = bicada * bicada * bicada * 0.75;
          pb.cabeca.position.z = 0.18 + bicada * bicada * 0.06;
        });
        // copas das árvores, lampiões, nuvens e pássaros
        anim.copas.forEach(function (c) {
          c.copa.rotation.z = Math.sin(t * 0.85 + c.fase) * 0.022;
          c.copa.rotation.x = Math.cos(t * 0.7 + c.fase) * 0.016;
        });
        anim.lampioes.forEach(function (l) {
          l.mat.emissiveIntensity = 0.85 + Math.sin(t * 3.2 + l.fase) * 0.2;
        });
        anim.nuvens.forEach(function (n) {
          n.g.position.x += n.velocidade * dt;
          if (n.g.position.x > 40) n.g.position.x = -40;
        });
        anim.passaros.forEach(function (pb) {
          var a = t * pb.velocidade + pb.fase;
          pb.g.position.set(Math.cos(a) * pb.raio,
            pb.altura + Math.sin(t * 0.9 + pb.fase) * 0.7,
            Math.sin(a) * pb.raio);
          pb.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
          var batida = Math.sin(t * 9 + pb.fase) * 0.55;
          pb.asas.forEach(function (asa) {
            asa.asa.rotation.z = asa.lado * (0.12 + batida);
          });
        });
      }

      return {
        grupo: grupo,
        spawn: { x: 0, z: 13, rotY: Math.PI },
        limites: { minX: -16, maxX: 16, minZ: -15, maxZ: 15 },
        colisores: colisores,
        pontosInteresse: [
          { x: -10, z: -6, raio: 3.2, texto: '⚒ Ferreiro — em breve: forjar e consertar itens' },
          { x: 10, z: -6, raio: 3.2, texto: '🗡 Armeiro — em breve: comprar armas e escudos' },
          { x: -10, z: 6, raio: 3.2, texto: '🍺 Taverna — em breve: comer e descansar' },
          { x: 10, z: 6, raio: 3.2, texto: '👕 Roupas — em breve: trocar a roupa do personagem' }
        ],
        ceu: 0x8ec9e8,
        neblina: { cor: 0xc4e2f0, perto: 45, longe: 120 },
        atualizar: atualizar
      };
    }
  };
})();
