// Cenário: Mar com Navio Pirata — convés jogável ao pôr do sol.
// Popa (cabine + timão) em z negativo, proa em z positivo. Chão do convés em y = 0.
window.CENARIOS = window.CENARIOS || {};
window.CENARIOS['navio'] = {
  nome: 'Navio Pirata',
  construir: function (THREE, util) {
    var grupo = new THREE.Group();
    // O navio balança de leve neste subgrupo; mar, sol e nuvens ficam fora dele.
    // Balanço bem sutil (±0.016 rad) para não desalinhar o convés do jogador (y=0 fixo).
    var navio = new THREE.Group();
    grupo.add(navio);

    // ---------- materiais ----------
    var M = {
      madeiraEscura: util.mat(0x5d3a20, { roughness: 0.9 }),
      madeira: util.mat(0x84552f, { roughness: 0.85 }),
      madeiraClara: util.mat(0xa97c50, { roughness: 0.85 }),
      madeiraVermelha: util.mat(0x7c3436, { roughness: 0.8 }),
      vermelho: util.mat(0x8e2f32, { roughness: 0.85 }),
      dourado: util.mat(0xc9973f, { roughness: 0.35, metalness: 0.75 }),
      ferro: util.mat(0x24262a, { roughness: 0.45, metalness: 0.7 }),
      ferroClaro: util.mat(0x3a3e45, { roughness: 0.4, metalness: 0.7 }),
      corda: util.mat(0xb99a68, { roughness: 1 }),
      creme: util.mat(0xf3e5c8, { roughness: 0.95 }),
      preto: util.mat(0x14151a, { roughness: 0.9 }),
      branco: util.mat(0xf6f2ea, { roughness: 0.9 }),
      cinzaGaivota: util.mat(0xb9c2c9, { roughness: 0.9 }),
      laranja: util.mat(0xe8833a, { roughness: 0.7 }),
      vidroAceso: util.mat(0xffc46b, { emissive: 0xffa63e, emissiveIntensity: 1.6, roughness: 0.4 }),
      chama: util.mat(0xffd98a, { emissive: 0xffb84d, emissiveIntensity: 2.4, roughness: 0.5 }),
      verdeGarrafa: util.mat(0x2e6b4f, { roughness: 0.25, metalness: 0.1 }),
      silhueta: util.mat(0x4a3550, { roughness: 1 }),
      silhuetaEscura: util.mat(0x382740, { roughness: 1 })
    };

    // ---------- texturas em canvas ----------
    function prepararTextura(tex, repX, repY) {
      if (tex && tex.wrapS !== undefined) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        if (repX) tex.repeat.set(repX, repY || repX);
        if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
      }
      return tex;
    }

    function texturaTabuas(corBase, corVariacao, corJunta, vertical) {
      return util.texturaCanvas(512, 512, function (ctx, w, h) {
        ctx.fillStyle = corBase; ctx.fillRect(0, 0, w, h);
        var n = 6, passo = w / n, i, j;
        for (i = 0; i < n; i++) {
          ctx.fillStyle = corVariacao[i % corVariacao.length];
          if (vertical) ctx.fillRect(i * passo, 0, passo, h);
          else ctx.fillRect(0, i * passo, w, passo);
          // veios da madeira
          ctx.strokeStyle = 'rgba(60,35,15,0.25)';
          ctx.lineWidth = 1.5;
          for (j = 0; j < 7; j++) {
            var off = (j + 0.5) * passo / 7 + util.aleatorio(-3, 3);
            ctx.beginPath();
            if (vertical) { ctx.moveTo(i * passo + off, 0); ctx.bezierCurveTo(i * passo + off + 4, h * 0.33, i * passo + off - 4, h * 0.66, i * passo + off, h); }
            else { ctx.moveTo(0, i * passo + off); ctx.bezierCurveTo(w * 0.33, i * passo + off + 4, w * 0.66, i * passo + off - 4, w, i * passo + off); }
            ctx.stroke();
          }
          // junta entre tábuas + emenda transversal
          ctx.fillStyle = corJunta;
          if (vertical) { ctx.fillRect(i * passo - 2, 0, 4, h); ctx.fillRect(i * passo, ((i * 197) % h), passo, 4); }
          else { ctx.fillRect(0, i * passo - 2, w, 4); ctx.fillRect(((i * 197) % w), i * passo, 4, passo); }
          // pregos
          ctx.fillStyle = 'rgba(30,20,12,0.8)';
          var emenda = (i * 197) % (vertical ? h : w);
          [[10, 10], [passo - 10, 10], [10, -10], [passo - 10, -10]].forEach(function (p) {
            ctx.beginPath();
            if (vertical) ctx.arc(i * passo + p[0], emenda + p[1], 3, 0, 7);
            else ctx.arc(emenda + p[1], i * passo + p[0], 3, 0, 7);
            ctx.fill();
          });
        }
      });
    }

    var texConves = prepararTextura(texturaTabuas('#8a5a33', ['#91633a', '#7f522c', '#98693e', '#85562f'], '#4c2f16', true), 2, 7);
    var texCasco = prepararTextura(texturaTabuas('#5d3a20', ['#644021', '#54341c', '#6b4526'], '#33200f', false), 6, 1);
    var texBarril = prepararTextura(texturaTabuas('#7a4e2a', ['#825631', '#714726', '#8a5c34'], '#452a12', true), 2, 1);
    var texCaixote = prepararTextura(texturaTabuas('#9a6f42', ['#a27648', '#8f653a', '#a97c50'], '#5d3f20', false), 1, 1);

    var texVela = prepararTextura(util.texturaCanvas(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#f1e3c2'; ctx.fillRect(0, 0, w, h);
      var i;
      for (i = 0; i < 9; i++) { // faixas de lona costuradas
        ctx.fillStyle = i % 2 ? 'rgba(190,160,110,0.18)' : 'rgba(255,250,235,0.15)';
        ctx.fillRect(i * w / 9, 0, w / 9, h);
        ctx.fillStyle = 'rgba(140,110,70,0.55)';
        ctx.fillRect(i * w / 9 - 1, 0, 2, h);
      }
      ctx.fillStyle = 'rgba(160,120,75,0.5)'; // remendo
      ctx.fillRect(w * 0.62, h * 0.58, 74, 58);
      ctx.strokeStyle = 'rgba(110,80,45,0.8)'; ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]); ctx.strokeRect(w * 0.62, h * 0.58, 74, 58); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(142,47,50,0.85)'; // faixa vermelha na barra
      ctx.fillRect(0, h - 34, w, 34);
      ctx.fillStyle = 'rgba(120,90,55,0.20)'; // sujeira leve
      for (i = 0; i < 26; i++) {
        ctx.beginPath();
        ctx.arc(util.aleatorio(0, w), util.aleatorio(0, h), util.aleatorio(12, 46), 0, 7);
        ctx.fill();
      }
    }));

    var texBandeira = prepararTextura(util.texturaCanvas(512, 320, function (ctx, w, h) {
      ctx.fillStyle = '#101116'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = '#f2ead8'; ctx.strokeStyle = '#f2ead8';
      // ossos cruzados
      ctx.lineWidth = 26; ctx.lineCap = 'round';
      [[120, 70, 392, 252], [392, 70, 120, 252]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
        [[l[0], l[1]], [l[2], l[3]]].forEach(function (p) {
          ctx.beginPath(); ctx.arc(p[0] - 14, p[1] - 10, 22, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(p[0] + 14, p[1] + 10, 22, 0, 7); ctx.fill();
        });
      });
      // caveira
      ctx.beginPath(); ctx.arc(256, 138, 86, 0, 7); ctx.fill();
      ctx.fillRect(208, 186, 96, 62);
      ctx.fillStyle = '#101116';
      ctx.beginPath(); ctx.arc(222, 140, 24, 0, 7); ctx.fill();   // olhos
      ctx.beginPath(); ctx.arc(290, 140, 24, 0, 7); ctx.fill();
      ctx.beginPath();                                            // nariz
      ctx.moveTo(256, 166); ctx.lineTo(240, 198); ctx.lineTo(272, 198); ctx.closePath(); ctx.fill();
      ctx.fillRect(230, 214, 8, 30); ctx.fillRect(252, 214, 8, 30); ctx.fillRect(274, 214, 8, 30); // dentes
    }));

    var texMapa = prepararTextura(util.texturaCanvas(512, 384, function (ctx, w, h) {
      ctx.fillStyle = '#e8d5a8'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(140,100,55,0.7)'; ctx.lineWidth = 6; ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = 'rgba(120,150,110,0.75)'; // ilha
      ctx.beginPath();
      ctx.moveTo(90, 260); ctx.bezierCurveTo(70, 160, 170, 110, 250, 140);
      ctx.bezierCurveTo(340, 110, 430, 180, 405, 265);
      ctx.bezierCurveTo(350, 335, 150, 340, 90, 260); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,0.8)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = 'rgba(90,60,30,0.85)';
      ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('ILHA DO TESOURO', 256, 84);
      ctx.strokeStyle = '#a63a2e'; ctx.lineWidth = 6; ctx.setLineDash([14, 12]); // rota
      ctx.beginPath(); ctx.moveTo(70, 330);
      ctx.bezierCurveTo(170, 290, 210, 320, 275, 255);
      ctx.bezierCurveTo(320, 210, 330, 225, 358, 205); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = 12; ctx.lineCap = 'round'; // X marca o lugar
      ctx.beginPath();
      ctx.moveTo(338, 182); ctx.lineTo(382, 228);
      ctx.moveTo(382, 182); ctx.lineTo(338, 228); ctx.stroke();
      ctx.strokeStyle = 'rgba(90,60,30,0.9)'; ctx.lineWidth = 4; // bússola
      ctx.beginPath(); ctx.arc(448, 66, 34, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(448, 38); ctx.lineTo(460, 66); ctx.lineTo(448, 94); ctx.lineTo(436, 66); ctx.closePath(); ctx.fill();
    }));

    var texPlacaCapitao = prepararTextura(util.texturaCanvas(512, 128, function (ctx, w, h) {
      ctx.fillStyle = '#4c2f16'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#f0d9a0'; ctx.font = 'bold 58px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('C A P I T Ã O', w / 2, h / 2 + 2);
    }));

    var texBrilhoSol = util.texturaCanvas(256, 256, function (ctx, w, h) {
      var g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,214,140,0.95)');
      g.addColorStop(0.25, 'rgba(255,160,80,0.55)');
      g.addColorStop(0.6, 'rgba(244,110,60,0.18)');
      g.addColorStop(1, 'rgba(244,110,60,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });

    var texReflexo = util.texturaCanvas(256, 512, function (ctx, w, h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,170,90,0)');
      g.addColorStop(0.45, 'rgba(255,150,75,0.35)');
      g.addColorStop(1, 'rgba(255,190,110,0.85)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      var lado = ctx.createLinearGradient(0, 0, w, 0); // apaga as bordas laterais
      lado.addColorStop(0, 'rgba(0,0,0,1)');
      lado.addColorStop(0.5, 'rgba(0,0,0,0)');
      lado.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = lado; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(255,225,170,0.8)'; // cintilâncias
      for (var i = 0; i < 240; i++) {
        var y = util.aleatorio(0, h);
        ctx.fillRect(w / 2 + util.aleatorio(-1, 1) * w * 0.36 * (y / h), y, util.aleatorio(6, 30), 2.5);
      }
    });

    function matTextura(tex, opcoes) {
      var o = { map: tex, roughness: 0.9, flatShading: true };
      if (opcoes) for (var k in opcoes) o[k] = opcoes[k];
      var m = new THREE.MeshStandardMaterial(o);
      m.userData.descartavel = true;
      return m;
    }
    var matConves = matTextura(texConves);
    var matCasco = matTextura(texCasco);
    var matCascoPrisma = matTextura(prepararTextura(texturaTabuas('#5d3a20', ['#644021', '#54341c', '#6b4526'], '#33200f', false), 1, 1));
    var matBarril = matTextura(texBarril);
    var matCaixote = matTextura(texCaixote);
    var matVela = matTextura(texVela, { side: THREE.DoubleSide, roughness: 0.95 });

    // ---------- ajudantes de construção (geometrias reutilizadas) ----------
    var geoCaixa = new THREE.BoxGeometry(1, 1, 1);
    var geoEsfera = new THREE.SphereGeometry(1, 14, 10);
    var cacheCilindro = {};
    function geoCilindro(rt, rb, h, seg) {
      var chave = rt + '|' + rb + '|' + h + '|' + (seg || 12);
      if (!cacheCilindro[chave]) cacheCilindro[chave] = new THREE.CylinderGeometry(rt, rb, h, seg || 12);
      return cacheCilindro[chave];
    }
    function por(mesh, x, y, z, rx, ry, rz, pai) {
      mesh.position.set(x || 0, y || 0, z || 0);
      mesh.rotation.set(rx || 0, ry || 0, rz || 0);
      mesh.castShadow = true; mesh.receiveShadow = true;
      (pai || navio).add(mesh);
      return mesh;
    }
    function caixa(w, h, d, mat, x, y, z, rx, ry, rz, pai) {
      var m = new THREE.Mesh(geoCaixa, mat);
      m.scale.set(w, h, d);
      return por(m, x, y, z, rx, ry, rz, pai);
    }
    function cilindro(rt, rb, h, mat, x, y, z, rx, ry, rz, pai, seg) {
      return por(new THREE.Mesh(geoCilindro(rt, rb, h, seg), mat), x, y, z, rx, ry, rz, pai);
    }
    function esfera(r, mat, x, y, z, pai, sx, sy, sz) {
      var m = new THREE.Mesh(geoEsfera, mat);
      m.scale.set(r * (sx || 1), r * (sy || 1), r * (sz || 1));
      return por(m, x, y, z, 0, 0, 0, pai);
    }
    function toro(raio, tubo, mat, x, y, z, rx, ry, rz, pai) {
      return por(new THREE.Mesh(new THREE.TorusGeometry(raio, tubo, 8, 24), mat), x, y, z, rx, ry, rz, pai);
    }
    // Viga/corda cilíndrica entre dois pontos.
    var _dir = new THREE.Vector3(), _meio = new THREE.Vector3(), _eixoY = new THREE.Vector3(0, 1, 0);
    function vigaEntre(a, b, raio, mat, pai) {
      _dir.subVectors(b, a);
      var comp = _dir.length();
      var m = new THREE.Mesh(geoCilindro(raio, raio, comp, 7), mat);
      _meio.addVectors(a, b).multiplyScalar(0.5);
      m.position.copy(_meio);
      m.quaternion.setFromUnitVectors(_eixoY, _dir.normalize());
      m.castShadow = true; m.receiveShadow = true;
      (pai || navio).add(m);
      return m;
    }
    function v3(x, y, z) { return new THREE.Vector3(x, y, z); }
    // Parede vertical ao longo de um segmento no plano XZ (balaustrada da proa).
    function paredeEntre(x1, z1, x2, z2, altura, espessura, mat, yBase) {
      var dx = x2 - x1, dz = z2 - z1;
      var comp = Math.sqrt(dx * dx + dz * dz);
      return caixa(comp, altura, espessura, mat,
        (x1 + x2) / 2, (yBase || 0) + altura / 2, (z1 + z2) / 2,
        0, -Math.atan2(dz, dx), 0);
    }
    // Prisma com topo e fundo poligonais (casco da proa/popa).
    function prisma(topo, yTopo, fundo, yFundo, mat) {
      var pos = [], n = topo.length, i, a, b, c, d;
      function tri(p, q, r) { pos.push(p[0], p[1], p[2], q[0], q[1], q[2], r[0], r[1], r[2]); }
      for (i = 0; i < n; i++) {
        var j = (i + 1) % n;
        a = [topo[i][0], yTopo, topo[i][1]]; b = [topo[j][0], yTopo, topo[j][1]];
        c = [fundo[j][0], yFundo, fundo[j][1]]; d = [fundo[i][0], yFundo, fundo[i][1]];
        tri(a, d, c); tri(a, c, b);
      }
      for (i = 1; i < n - 1; i++) { // tampa de cima
        tri([topo[0][0], yTopo, topo[0][1]], [topo[i][0], yTopo, topo[i][1]], [topo[i + 1][0], yTopo, topo[i + 1][1]]);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      var uv = [];
      for (i = 0; i < pos.length / 3; i++) uv.push((pos[i * 3] + pos[i * 3 + 2]) * 0.3, pos[i * 3 + 1] * 0.35);
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      navio.add(m);
      return m;
    }

    var animados = { velas: [], lamparinas: [], bandeirinhas: [], nuvens: [], gaivotas: [] };

    // ---------- convés e casco ----------
    var conves = caixa(7.2, 0.3, 22.6, matConves, 0, -0.15, 0);
    conves.castShadow = false;
    // Proa afunilando além da área jogável (piso triangular até a ponta).
    prisma([[-3.6, 11.2], [3.6, 11.2], [1.9, 13.3], [0, 14.7], [-1.9, 13.3]], 0,
           [[-1.5, 11.2], [1.5, 11.2], [0.7, 12.6], [0, 13.4], [-0.7, 12.6]], -2.7, matCascoPrisma);
    // Casco lateral inclinado para dentro + quilha.
    [-1, 1].forEach(function (lado) {
      caixa(0.28, 2.9, 22.6, matCasco, lado * 3.55, -1.45, 0, 0, 0, lado * 0.16);
      caixa(0.1, 0.34, 22.6, M.madeiraVermelha, lado * 3.83, -0.55, 0, 0, 0, lado * 0.16); // faixa do casco
      caixa(0.08, 0.1, 22.6, M.dourado, lado * 3.86, -0.32, 0, 0, 0, lado * 0.16);
    });
    caixa(3.4, 0.5, 20, matCasco, 0, -2.85, 0);
    // Popa: fecha o casco atrás, com janelas acesas da cabine.
    prisma([[-3.6, -11.3], [3.6, -11.3], [3.6, -9.6], [-3.6, -9.6]], 0,
           [[-2.2, -11.0], [2.2, -11.0], [2.2, -9.6], [-2.2, -9.6]], -2.7, matCascoPrisma);
    [-1.9, -0.65, 0.65, 1.9].forEach(function (x) {
      caixa(0.85, 1.0, 0.08, M.vidroAceso, x, -0.9, -11.34);
      caixa(1.0, 0.12, 0.1, M.dourado, x, -0.34, -11.34);
      caixa(1.0, 0.12, 0.1, M.dourado, x, -1.46, -11.34);
    });

    // Balaustrada sólida ao redor do convés, com trilho superior e postes.
    [-1, 1].forEach(function (lado) {
      caixa(0.2, 0.92, 22.6, matCasco, lado * 3.58, 0.46, 0);
      caixa(0.42, 0.14, 22.6, M.madeiraEscura, lado * 3.58, 0.98, 0);       // trilho
      caixa(0.06, 0.16, 22.6, M.vermelho, lado * 3.46, 0.78, 0);           // filete interno
      for (var z = -10.8; z <= 11; z += 2.18) {
        caixa(0.16, 1.02, 0.16, M.madeiraEscura, lado * 3.42, 0.51, z);
        esfera(0.09, M.dourado, lado * 3.42, 1.08, z);
      }
    });
    // Balaustrada da proa seguindo o afunilamento.
    [[-3.58, 11.2, -1.9, 13.3], [-1.9, 13.3, 0, 14.65], [0, 14.65, 1.9, 13.3], [1.9, 13.3, 3.58, 11.2]].forEach(function (s) {
      paredeEntre(s[0], s[1], s[2], s[3], 0.92, 0.2, matCasco);
      vigaEntre(v3(s[0], 1.0, s[1]), v3(s[2], 1.0, s[3]), 0.11, M.madeiraEscura);
    });
    caixa(7.3, 0.92, 0.2, matCasco, 0, 0.46, -11.25); // popa (atrás da cabine)
    caixa(7.4, 0.14, 0.42, M.madeiraEscura, 0, 0.98, -11.25);

    // Tapete vermelho do capitão, da cabine até o mastro principal.
    caixa(1.5, 0.035, 7.6, M.vermelho, 0, 0.02, -5.2);
    caixa(1.66, 0.02, 7.76, M.dourado, 0, 0.008, -5.2);

    // Escotilha de carga entre os mastros, com grade de madeira.
    caixa(2.3, 0.34, 2.3, M.madeiraEscura, 0, 0.17, 4.55);
    caixa(2.0, 0.1, 2.0, M.preto, 0, 0.36, 4.55);
    for (var gi = -3; gi <= 3; gi++) {
      caixa(2.0, 0.07, 0.14, M.madeira, 0, 0.42, 4.55 + gi * 0.28);
      caixa(0.14, 0.07, 2.0, M.madeira, gi * 0.28, 0.46, 4.55);
    }

    // ---------- cabine do capitão (popa elevada) ----------
    var cabine = new THREE.Group(); navio.add(cabine);
    caixa(5.5, 2.7, 1.9, matCasco, 0, 1.35, -10.35, 0, 0, 0, cabine);
    caixa(5.9, 0.22, 2.3, M.madeiraEscura, 0, 2.82, -10.35, 0, 0, 0, cabine); // teto / convés da popa
    caixa(5.9, 0.16, 0.3, M.vermelho, 0, 2.62, -9.42, 0, 0, 0, cabine);
    // Porta central com arco, maçaneta dourada e placa.
    caixa(1.05, 2.05, 0.1, M.madeiraEscura, 0, 1.03, -9.38, 0, 0, 0, cabine);
    caixa(0.85, 1.85, 0.06, M.madeiraVermelha, 0, 0.98, -9.32, 0, 0, 0, cabine);
    cilindro(0.53, 0.53, 0.1, M.madeiraEscura, 0, 2.05, -9.38, Math.PI / 2, 0, 0, cabine, 16);
    esfera(0.07, M.dourado, 0.32, 1.0, -9.26, cabine);
    var placa = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), matTextura(texPlacaCapitao));
    por(placa, 0, 2.38, -9.36, 0, 0, 0, cabine);
    // Janelas acesas com caixilhos.
    [-1.85, 1.85].forEach(function (x) {
      caixa(1.15, 1.25, 0.1, M.madeiraEscura, x, 1.55, -9.38, 0, 0, 0, cabine);
      caixa(0.95, 1.05, 0.06, M.vidroAceso, x, 1.55, -9.33, 0, 0, 0, cabine);
      caixa(0.07, 1.05, 0.08, M.madeiraEscura, x, 1.55, -9.31, 0, 0, 0, cabine);
      caixa(0.95, 0.07, 0.08, M.madeiraEscura, x, 1.55, -9.31, 0, 0, 0, cabine);
      caixa(1.3, 0.12, 0.24, M.madeira, x, 0.88, -9.34, 0, 0, 0, cabine); // peitoril
    });
    // Escadinhas laterais para o teto da cabine.
    [-1, 1].forEach(function (lado) {
      for (var i = 0; i < 7; i++) {
        caixa(0.78, 0.16, 0.42, M.madeira, lado * 3.08, 0.28 + i * 0.38, -7.9 - i * 0.34);
      }
      vigaEntre(v3(lado * 2.72, 0.95, -7.7), v3(lado * 2.72, 3.15, -9.9), 0.045, M.madeiraEscura);
    });
    // Grade do teto da cabine + sino do navio.
    for (var px = -2.7; px <= 2.71; px += 0.9) caixa(0.09, 0.62, 0.09, M.madeiraEscura, px, 3.24, -9.35);
    caixa(5.7, 0.09, 0.09, M.madeiraEscura, 0, 3.58, -9.35);
    cilindro(0.16, 0.3, 0.42, M.dourado, 2.35, 3.35, -10.5, 0, 0, 0, cabine, 14);
    caixa(0.08, 0.55, 0.08, M.madeiraEscura, 2.35, 3.75, -10.5, 0, 0, 0, cabine);

    // ---------- timão ----------
    caixa(0.7, 0.95, 0.55, M.madeiraEscura, 0, 0.48, -8.95);
    caixa(0.9, 0.14, 0.75, M.madeira, 0, 0.07, -8.95);
    cilindro(0.09, 0.09, 0.7, M.ferro, 0, 1.32, -9.05, Math.PI / 2, 0, 0);
    var rodaTimao = new THREE.Group();
    rodaTimao.position.set(0, 1.32, -8.72);
    navio.add(rodaTimao);
    toro(0.62, 0.055, M.madeira, 0, 0, 0, 0, 0, 0, rodaTimao);
    toro(0.3, 0.04, M.madeiraEscura, 0, 0, 0, 0, 0, 0, rodaTimao);
    cilindro(0.13, 0.13, 0.2, M.dourado, 0, 0, 0, Math.PI / 2, 0, 0, rodaTimao, 12);
    for (var raioI = 0; raioI < 8; raioI++) {
      var ang = raioI * Math.PI / 4;
      cilindro(0.035, 0.035, 1.62, M.madeira, 0, 0, 0, 0, 0, ang, rodaTimao, 7);
      esfera(0.06, M.madeiraClara, Math.sin(ang) * 0.81, Math.cos(ang) * 0.81, 0, rodaTimao);
    }

    // ---------- mastros, vergas e velas ----------
    function vela(largura, altura, x, yTopo, z) {
      var geo = new THREE.PlaneGeometry(largura, altura, 14, 9);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var px = pos.getX(i), py = pos.getY(i);
        var u = px / largura + 0.5, v = py / altura + 0.5; // v=1 no topo
        pos.setX(i, px * (0.86 + 0.14 * v));
        pos.setY(i, py + Math.sin(u * Math.PI) * (1 - v) * 0.22); // barra curvada
        pos.setZ(i, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.62); // barriga da vela
      }
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, matVela);
      m.castShadow = true; m.receiveShadow = false;
      m.position.set(x, yTopo - altura / 2, z);
      navio.add(m);
      animados.velas.push({ mesh: m, fase: util.aleatorio(0, 6) });
      return m;
    }
    function velaTriangular(a, b, c) { // bujarrona / vela de estai, com barriga lateral
      var centro = v3((a.x + b.x + c.x) / 3 + 0.4, (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
      var verts = [a, b, centro, b, c, centro, c, a, centro];
      var pos = [], uv = [];
      verts.forEach(function (p) { pos.push(p.x, p.y, p.z); uv.push(p.z * 0.12, p.y * 0.12); });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, matVela);
      m.castShadow = true;
      navio.add(m);
      animados.velas.push({ mesh: m, fase: util.aleatorio(0, 6), triangular: true });
      return m;
    }

    var cordas = []; // pares de pontos para as linhas de cordame
    function corda(a, b) { cordas.push(a, b); }

    function mastro(z, altura, vergas) {
      cilindro(0.13, 0.24, altura, M.madeiraEscura, 0, altura / 2, z, 0, 0, 0, navio, 10);
      cilindro(0.42, 0.55, 0.55, M.madeira, 0, 0.28, z, 0, 0, 0, navio, 8); // base octogonal
      toro(0.34, 0.07, M.corda, 0, 0.62, z, Math.PI / 2, 0, 0);
      vergas.forEach(function (vg) {
        cilindro(0.055, 0.055, vg.largura + 0.7, M.madeiraEscura, 0, vg.y, z, 0, 0, Math.PI / 2, navio, 8);
        esfera(0.09, M.madeiraEscura, -(vg.largura + 0.7) / 2, vg.y, z);
        esfera(0.09, M.madeiraEscura, (vg.largura + 0.7) / 2, vg.y, z);
        vela(vg.largura, vg.alturaVela, 0, vg.y - 0.06, z + 0.16);
        // escotas dos cantos da vela até a balaustrada
        corda(v3(-vg.largura * 0.44, vg.y - vg.alturaVela + 0.15, z + 0.2), v3(-3.4, 1.0, z - 1.6));
        corda(v3(vg.largura * 0.44, vg.y - vg.alturaVela + 0.15, z + 0.2), v3(3.4, 1.0, z - 1.6));
        corda(v3(-(vg.largura + 0.7) / 2, vg.y, z), v3(0, Math.min(altura - 0.2, vg.y + 2.2), z)); // amantilhos
        corda(v3((vg.largura + 0.7) / 2, vg.y, z), v3(0, Math.min(altura - 0.2, vg.y + 2.2), z));
      });
      // enxárcias (escadas de corda) dos dois lados
      [-1, 1].forEach(function (lado) {
        var topo = v3(0, altura - 1.6, z);
        var bases = [v3(lado * 3.45, 1.0, z - 1.5), v3(lado * 3.45, 1.0, z + 1.5)];
        bases.forEach(function (b) { corda(topo, b); });
        for (var i = 1; i <= 7; i++) {
          var f = i / 8;
          corda(v3(topo.x + (bases[0].x - topo.x) * f, topo.y + (1.0 - topo.y) * f, topo.z + (bases[0].z - topo.z) * f),
                v3(topo.x + (bases[1].x - topo.x) * f, topo.y + (1.0 - topo.y) * f, topo.z + (bases[1].z - topo.z) * f));
        }
      });
      return { z: z, altura: altura };
    }

    var mastroPrincipal = mastro(0.5, 12, [
      { y: 6.9, largura: 5.0, alturaVela: 3.0 },
      { y: 9.7, largura: 3.7, alturaVela: 2.3 }
    ]);
    var mastroProa = mastro(7.5, 10.5, [
      { y: 6.2, largura: 4.3, alturaVela: 2.7 },
      { y: 8.8, largura: 3.1, alturaVela: 2.1 }
    ]);

    // Cesto da gávea no mastro principal.
    cilindro(0.68, 0.46, 0.72, M.madeira, 0, 10.55, 0.5, 0, 0, 0, navio, 12);
    toro(0.68, 0.05, M.madeiraEscura, 0, 10.92, 0.5, Math.PI / 2, 0, 0);
    cilindro(0.5, 0.5, 0.08, M.madeiraEscura, 0, 10.22, 0.5, 0, 0, 0, navio, 12);

    // Gurupés (mastro inclinado da proa) + figura de proa dourada.
    vigaEntre(v3(0, 0.55, 11.3), v3(0, 2.7, 16.1), 0.1, M.madeiraEscura);
    esfera(0.3, M.dourado, 0, 0.55, 14.55);                                   // cabeça
    cilindro(0.16, 0.34, 0.95, M.dourado, 0, -0.05, 14.35, 0.5, 0, 0, navio, 10); // torso
    [-1, 1].forEach(function (lado) {
      var asa = cilindro(0.02, 0.34, 1.15, M.dourado, lado * 0.55, 0.35, 14.1, 0, 0, lado * 1.15, navio, 8);
      asa.scale.z = 0.35;
    });
    toro(0.34, 0.09, M.dourado, 0, -0.62, 14.15, 0.4, 0, 0);

    // Velas triangulares e estais principais.
    velaTriangular(v3(0, 2.55, 15.7), v3(0, 9.9, 7.6), v3(0, 3.4, 7.7));       // bujarrona
    velaTriangular(v3(0, 11.2, 0.6), v3(0, 9.6, 7.5), v3(0, 4.2, 0.75));       // vela de estai
    corda(v3(0, 12, 0.5), v3(0, 10.5, 7.5));
    corda(v3(0, 10.5, 7.5), v3(0, 2.7, 16.1));
    corda(v3(0, 12, 0.5), v3(-2.6, 3.0, -10.6));
    corda(v3(0, 12, 0.5), v3(2.6, 3.0, -10.6));
    corda(v3(0, 2.7, 16.1), v3(-1.8, 0.6, 13.2));
    corda(v3(0, 2.7, 16.1), v3(1.8, 0.6, 13.2));

    // Cordame todo num LineSegments só.
    var geoCordas = new THREE.BufferGeometry().setFromPoints(cordas);
    var linhasCordas = new THREE.LineSegments(geoCordas,
      new THREE.LineBasicMaterial({ color: 0x3d2c1c, transparent: true, opacity: 0.85 }));
    navio.add(linhasCordas);

    // Bandeira pirata no topo do mastro principal (tremula no atualizar).
    cilindro(0.035, 0.035, 1.5, M.madeiraEscura, 0, 12.6, 0.5, 0, 0, 0, navio, 7);
    esfera(0.09, M.dourado, 0, 13.38, 0.5);
    var geoBandeira = new THREE.PlaneGeometry(1.75, 1.05, 18, 8);
    geoBandeira.translate(0.875, 0, 0); // borda esquerda presa ao mastro
    var baseBandeira = geoBandeira.attributes.position.array.slice();
    var bandeira = new THREE.Mesh(geoBandeira,
      matTextura(texBandeira, { side: THREE.DoubleSide, roughness: 0.95 }));
    bandeira.castShadow = true;
    bandeira.position.set(0, 12.82, 0.5);
    bandeira.rotation.y = Math.PI / 2; // voa para a popa (-z)
    navio.add(bandeira);
    // Flâmula vermelha no mastro da proa.
    var geoFlamula = new THREE.PlaneGeometry(1.15, 0.3, 12, 2);
    geoFlamula.translate(0.575, 0, 0);
    var baseFlamula = geoFlamula.attributes.position.array.slice();
    var flamula = new THREE.Mesh(geoFlamula,
      util.mat(0xb23a3a, { side: THREE.DoubleSide, roughness: 0.95 }));
    flamula.position.set(0, 10.78, 7.5);
    flamula.rotation.y = Math.PI / 2;
    navio.add(flamula);

    // Bandeirinhas coloridas penduradas em catenárias entre os mastros e a popa.
    var coresFesta = [0xc94f4f, 0xe9b44c, 0x3f8f7a, 0xf3e5c8, 0x4f7ec9, 0xd97b4f];
    var formaTriangulo = new THREE.Shape();
    formaTriangulo.moveTo(-0.17, 0); formaTriangulo.lineTo(0.17, 0); formaTriangulo.lineTo(0, -0.42); formaTriangulo.closePath();
    var geoBandeirinha = new THREE.ShapeGeometry(formaTriangulo);
    function cordaoDeFesta(a, b, quantidade, flecha) {
      var pontos = [];
      for (var i = 0; i <= quantidade; i++) {
        var f = i / quantidade;
        var p = v3(a.x + (b.x - a.x) * f,
                   a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * flecha,
                   a.z + (b.z - a.z) * f);
        pontos.push(p);
        if (i > 0 && i < quantidade) {
          var cor = coresFesta[i % coresFesta.length];
          var flag = new THREE.Mesh(geoBandeirinha,
            util.mat(cor, { side: THREE.DoubleSide, roughness: 0.95 }));
          flag.position.copy(p);
          flag.rotation.y = Math.PI / 2;
          navio.add(flag);
          animados.bandeirinhas.push({ mesh: flag, fase: util.aleatorio(0, 6) });
        }
      }
      var linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pontos),
        new THREE.LineBasicMaterial({ color: 0x3d2c1c, transparent: true, opacity: 0.8 }));
      navio.add(linha);
    }
    cordaoDeFesta(v3(0, 11.7, 0.5), v3(0, 10.3, 7.5), 11, 0.85);
    cordaoDeFesta(v3(0, 11.7, 0.5), v3(0, 3.7, -10.9), 15, 1.5);
    cordaoDeFesta(v3(0, 10.3, 7.5), v3(0, 2.6, 15.9), 9, 0.7);

    // ---------- canhões ----------
    function canhao(x, z, lado) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = lado > 0 ? 0 : Math.PI; // construído apontando para +x
      navio.add(g);
      caixa(1.05, 0.34, 0.62, M.madeira, 0, 0.48, 0, 0, 0, 0, g);            // carreta
      caixa(0.8, 0.3, 0.5, M.madeiraEscura, -0.05, 0.72, 0, 0, 0, 0.1, g);
      [-0.36, 0.36].forEach(function (wz) {
        [-0.38, 0.38].forEach(function (wx) {
          cilindro(0.21, 0.21, 0.1, M.madeiraEscura, wx, 0.21, wz, Math.PI / 2, 0, 0, g, 12);
          cilindro(0.07, 0.07, 0.13, M.ferro, wx, 0.21, wz, Math.PI / 2, 0, 0, g, 8);
        });
      });
      cilindro(0.13, 0.19, 1.75, M.ferro, 0.42, 0.82, 0, 0, 0, -Math.PI / 2 + 0.045, g, 14); // cano
      cilindro(0.17, 0.17, 0.16, M.ferroClaro, 1.22, 0.86, 0, 0, 0, Math.PI / 2, g, 14);    // boca
      cilindro(0.11, 0.11, 0.1, M.preto, 1.31, 0.865, 0, 0, 0, Math.PI / 2, g, 14);
      toro(0.19, 0.035, M.ferroClaro, -0.28, 0.79, 0, 0, Math.PI / 2, 0, g);               // anéis
      toro(0.165, 0.03, M.ferroClaro, 0.75, 0.84, 0, 0, Math.PI / 2, 0, g);
      esfera(0.11, M.ferro, -0.52, 0.78, 0, g);                                              // culatra
      // Portinhola preta na balaustrada, por onde o cano sai.
      caixa(0.08, 0.62, 0.62, M.preto, lado * 3.46, 0.82, z);
      caixa(0.06, 0.74, 0.74, M.madeiraEscura, lado * 3.44, 0.82, z);
      caixa(0.08, 0.62, 0.62, M.preto, lado * 3.43, 0.82, z);
    }
    canhao(2.62, -4.6, 1); canhao(2.62, 3.4, 1);
    canhao(-2.62, -4.6, -1); canhao(-2.62, 3.4, -1);

    // Pilha de balas de canhão junto a um deles.
    (function pilhaBalas(x, z) {
      var r = 0.17;
      [[-r, -r], [r, -r], [-r, r], [r, r], [0, 0]].forEach(function (p, i) {
        esfera(r, M.ferro, x + p[0], i < 4 ? r : r * 2.55, z + p[1]);
      });
      esfera(r, M.ferro, x + 0.55, r, z + 0.4);
      caixa(0.85, 0.08, 0.85, M.madeiraEscura, x, 0.04, z);
    })(1.95, -3.35);

    // ---------- barris, caixotes, baú e miudezas ----------
    var perfilBarril = [];
    [[0.001, -0.42], [0.3, -0.42], [0.37, -0.2], [0.4, 0], [0.37, 0.2], [0.3, 0.42], [0.001, 0.42]]
      .forEach(function (p) { perfilBarril.push(new THREE.Vector2(p[0], p[1])); });
    var geoBarril = new THREE.LatheGeometry(perfilBarril, 14);
    function barril(x, z, y) {
      var m = new THREE.Mesh(geoBarril, matBarril);
      por(m, x, (y || 0) + 0.42, z);
      [-0.3, 0, 0.3].forEach(function (dy) {
        toro(dy === 0 ? 0.405 : 0.365, 0.028, M.ferro, x, (y || 0) + 0.42 + dy, z, Math.PI / 2, 0, 0);
      });
      return m;
    }
    barril(-2.75, 9.7); barril(-2.05, 10.25); barril(-2.45, 9.85, 0.84);
    barril(-3.0, -6.3);
    barril(-2.85, -1.9);

    function caixote(x, z, tamanho, y, rotY) {
      var g = new THREE.Group();
      g.position.set(x, (y || 0) + tamanho / 2, z);
      g.rotation.y = rotY || 0;
      navio.add(g);
      caixa(tamanho, tamanho, tamanho, matCaixote, 0, 0, 0, 0, 0, 0, g);
      var e = tamanho / 2, t = tamanho * 0.13;
      [-e, e].forEach(function (sy) {
        caixa(tamanho + 0.03, t, t, M.madeiraEscura, 0, sy, -e, 0, 0, 0, g);
        caixa(tamanho + 0.03, t, t, M.madeiraEscura, 0, sy, e, 0, 0, 0, g);
        caixa(t, t, tamanho + 0.03, M.madeiraEscura, -e, sy, 0, 0, 0, 0, g);
        caixa(t, t, tamanho + 0.03, M.madeiraEscura, e, sy, 0, 0, 0, 0, g);
      });
      return g;
    }
    caixote(2.65, 9.9, 0.95, 0, 0.15);
    caixote(2.7, 9.85, 0.7, 0.95, -0.2);
    caixote(1.85, 10.35, 0.65, 0, 0.5);
    caixote(-2.7, 5.9, 0.8, 0, -0.12);
    caixote(2.85, -1.7, 0.75, 0, 0.3);

    // Baú do tesouro entreaberto, com moedas douradas.
    (function bau(x, z, rotY) {
      var g = new THREE.Group();
      g.position.set(x, 0, z); g.rotation.y = rotY;
      navio.add(g);
      caixa(0.95, 0.5, 0.6, M.madeiraEscura, 0, 0.25, 0, 0, 0, 0, g);
      caixa(0.85, 0.14, 0.5, M.dourado, 0, 0.52, 0, 0, 0, 0, g);
      for (var i = 0; i < 9; i++) {
        cilindro(0.07, 0.07, 0.025, M.dourado,
          util.aleatorio(-0.34, 0.34), 0.6, util.aleatorio(-0.18, 0.18), 0, 0, 0, g, 10);
      }
      esfera(0.09, util.mat(0xc23b4e, { roughness: 0.2, emissive: 0x5e1220, emissiveIntensity: 0.7 }), 0.18, 0.62, 0.05, g);
      esfera(0.07, util.mat(0x2e8f7a, { roughness: 0.2, emissive: 0x0d3d31, emissiveIntensity: 0.7 }), -0.2, 0.62, -0.08, g);
      var tampa = new THREE.Group();
      tampa.position.set(0, 0.5, -0.3); tampa.rotation.x = -1.85;
      g.add(tampa);
      var geoTampa = new THREE.CylinderGeometry(0.31, 0.31, 0.95, 14, 1, false, 0, Math.PI);
      var tampaMesh = new THREE.Mesh(geoTampa, M.madeiraEscura);
      tampaMesh.rotation.z = Math.PI / 2;
      tampaMesh.position.set(0, 0, 0.3);
      tampaMesh.castShadow = true;
      tampa.add(tampaMesh);
      [-0.32, 0.32].forEach(function (bx) { caixa(0.1, 0.52, 0.64, M.ferro, bx, 0.25, 0, 0, 0, 0, g); });
      caixa(0.2, 0.26, 0.08, M.dourado, 0, 0.42, 0.32, 0, 0, 0, g); // fechadura
    })(-2.45, -7.15, 0.35);

    // Mesinha do navegador: mapa aberto, rolos, bússola e caneca.
    (function mesaMapa(x, z) {
      var g = new THREE.Group();
      g.position.set(x, 0, z); g.rotation.y = -0.25;
      navio.add(g);
      caixa(1.25, 0.08, 0.85, M.madeira, 0, 0.82, 0, 0, 0, 0, g);
      [[-0.52, -0.32], [0.52, -0.32], [-0.52, 0.32], [0.52, 0.32]].forEach(function (p) {
        caixa(0.09, 0.82, 0.09, M.madeiraEscura, p[0], 0.41, p[1], 0, 0, 0, g);
      });
      var mapa = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.7), matTextura(texMapa));
      por(mapa, -0.05, 0.865, 0, -Math.PI / 2, 0, 0.08, g);
      mapa.castShadow = false;
      cilindro(0.055, 0.055, 0.75, M.creme, 0.42, 0.92, 0.22, Math.PI / 2, 0, 0.3, g, 10); // mapa enrolado
      toro(0.06, 0.015, M.vermelho, 0.42, 0.92, 0.22, 0, 0.3, 0, g);
      cilindro(0.05, 0.05, 0.6, M.creme, -0.45, 0.91, -0.28, 0, 0, Math.PI / 2, g, 10);
      cilindro(0.11, 0.11, 0.04, M.dourado, 0.45, 0.88, -0.25, 0, 0, 0, g, 16);            // bússola
      caixa(0.02, 0.02, 0.17, M.vermelho, 0.45, 0.91, -0.25, 0, 0.6, 0, g);
      cilindro(0.07, 0.055, 0.14, M.madeiraClara, -0.52, 0.93, 0.28, 0, 0, 0, g, 10);       // caneca
      cilindro(0.05, 0.07, 0.34, M.verdeGarrafa, 0.58, 1.03, 0.05, 0, 0, 0, g, 10);         // garrafa
      cilindro(0.018, 0.035, 0.16, M.verdeGarrafa, 0.58, 1.27, 0.05, 0, 0, 0, g, 8);
    })(2.35, -6.7);

    // Cabrestante da proa (guincho da âncora) + rolos de corda + balde.
    cilindro(0.34, 0.46, 0.95, M.madeira, 0, 0.48, 10.15, 0, 0, 0, navio, 10);
    cilindro(0.5, 0.5, 0.12, M.madeiraEscura, 0, 1.0, 10.15, 0, 0, 0, navio, 10);
    for (var bi = 0; bi < 4; bi++) {
      var ba = bi * Math.PI / 2 + 0.4;
      vigaEntre(v3(Math.cos(ba) * 0.2, 0.82, 10.15 + Math.sin(ba) * 0.2),
                v3(Math.cos(ba) * 1.05, 0.82, 10.15 + Math.sin(ba) * 1.05), 0.04, M.madeiraClara);
    }
    toro(0.42, 0.09, M.corda, -1.7, 0.09, 8.6, Math.PI / 2, 0, 0);
    toro(0.32, 0.08, M.corda, -1.7, 0.24, 8.6, Math.PI / 2, 0, 0);
    toro(0.38, 0.09, M.corda, 1.85, 0.09, -2.6, Math.PI / 2, 0, 0);
    cilindro(0.2, 0.15, 0.34, M.madeira, -1.55, 0.17, -6.2, 0, 0, 0, navio, 12);
    toro(0.2, 0.02, M.ferro, -1.55, 0.34, -6.2, Math.PI / 2, 0, 0);

    // Âncora pendurada no costado da proa.
    (function ancora(lado) {
      var g = new THREE.Group();
      g.position.set(lado * 3.85, -0.5, 9.6);
      g.rotation.z = lado * 0.1;
      navio.add(g);
      cilindro(0.05, 0.05, 1.5, M.ferro, 0, 0, 0, 0, 0, 0, g, 8);
      caixa(0.08, 0.08, 0.95, M.madeiraEscura, 0, 0.62, 0, 0, 0, 0, g);
      toro(0.14, 0.035, M.ferro, 0, 0.88, 0, 0, Math.PI / 2, 0, g);
      [-1, 1].forEach(function (s) {
        vigaEntre(v3(0, -0.7, 0), v3(0, -0.35, s * 0.55), 0.05, M.ferro, g);
        cilindro(0.01, 0.16, 0.34, M.ferro, 0, -0.28, s * 0.62, s * 0.7, 0, 0, g, 4);
      });
    })(1);

    // ---------- lamparinas acesas balançando ----------
    var luzesLamparina = [];
    function lamparina(x, y, z, comLuz) {
      var pivo = new THREE.Group();
      pivo.position.set(x, y, z);
      navio.add(pivo);
      cilindro(0.018, 0.018, 0.34, M.ferro, 0, -0.17, 0, 0, 0, 0, pivo, 6);
      cilindro(0.05, 0.17, 0.14, M.ferro, 0, -0.4, 0, 0, 0, 0, pivo, 8);       // chapéu
      caixa(0.2, 0.3, 0.2, M.chama, 0, -0.62, 0, 0, 0, 0, pivo);               // vidro aceso
      caixa(0.26, 0.05, 0.26, M.ferro, 0, -0.45, 0, 0, 0, 0, pivo);
      caixa(0.26, 0.05, 0.26, M.ferro, 0, -0.79, 0, 0, 0, 0, pivo);
      [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]].forEach(function (p) {
        caixa(0.035, 0.34, 0.035, M.ferro, p[0], -0.62, p[1], 0, 0, 0, pivo);
      });
      if (comLuz) {
        var luz = new THREE.PointLight(0xffb45e, 13, 11, 2);
        luz.position.set(0, -0.62, 0);
        pivo.add(luz);
        luzesLamparina.push({ luz: luz, fase: util.aleatorio(0, 6) });
      }
      animados.lamparinas.push({ pivo: pivo, fase: util.aleatorio(0, 6) });
      return pivo;
    }
    vigaEntre(v3(-2.55, 2.75, -9.45), v3(-2.55, 2.75, -8.55), 0.04, M.madeiraEscura);
    vigaEntre(v3(2.55, 2.75, -9.45), v3(2.55, 2.75, -8.55), 0.04, M.madeiraEscura);
    lamparina(-2.55, 2.75, -8.6, true);
    lamparina(2.55, 2.75, -8.6, false);
    vigaEntre(v3(0, 3.65, 0.5), v3(0, 3.65, 1.35), 0.04, M.madeiraEscura);
    lamparina(0, 3.65, 1.35, true);         // pendurada no braço do mastro principal
    vigaEntre(v3(0, 2.35, 12.6), v3(0, 2.35, 13.5), 0.04, M.madeiraEscura);
    lamparina(0, 2.35, 13.45, false);       // farol da proa

    // ---------- gaivota pousada no cesto da gávea ----------
    var gaivotaPousada = new THREE.Group();
    gaivotaPousada.position.set(0.62, 10.95, 0.5);
    gaivotaPousada.rotation.y = -0.7;
    navio.add(gaivotaPousada);
    esfera(0.21, M.branco, 0, 0.24, 0, gaivotaPousada, 0.85, 0.8, 1.35);       // corpo
    esfera(0.17, M.cinzaGaivota, 0, 0.32, -0.08, gaivotaPousada, 0.95, 0.55, 1.25); // asas dobradas
    caixa(0.16, 0.04, 0.3, M.cinzaGaivota, 0, 0.26, -0.38, 0.35, 0, 0, gaivotaPousada); // rabo
    var cabecaGaivota = new THREE.Group();
    cabecaGaivota.position.set(0, 0.42, 0.26);
    gaivotaPousada.add(cabecaGaivota);
    esfera(0.13, M.branco, 0, 0.05, 0, cabecaGaivota);
    cilindro(0.005, 0.035, 0.24, M.laranja, 0, 0.02, 0.2, Math.PI / 2, 0, 0, cabecaGaivota, 7); // bico
    esfera(0.025, M.preto, -0.09, 0.1, 0.08, cabecaGaivota);
    esfera(0.025, M.preto, 0.09, 0.1, 0.08, cabecaGaivota);
    [-0.07, 0.07].forEach(function (lx) {
      cilindro(0.015, 0.015, 0.2, M.laranja, lx, 0.02, 0.02, 0, 0, 0, gaivotaPousada, 5);
    });

    // ---------- oceano infinito ----------
    var TAM_MAR = 380, SEG_MAR = 64;
    var geoMar = new THREE.PlaneGeometry(TAM_MAR, TAM_MAR, SEG_MAR, SEG_MAR);
    geoMar.rotateX(-Math.PI / 2);
    var posMar = geoMar.attributes.position;
    var baseMarX = new Float32Array(posMar.count);
    var baseMarZ = new Float32Array(posMar.count);
    var coresMar = new Float32Array(posMar.count * 3);
    var corProfunda = new THREE.Color(0x0d3550);
    var corRasa = new THREE.Color(0x1a6a7d);
    var corReflexo = new THREE.Color(0xd97742);
    var corTmp = new THREE.Color();
    var dirSol = v3(-0.72, 0, 0.69).normalize(); // direção do sol no horizonte
    for (var vi = 0; vi < posMar.count; vi++) {
      var vx = posMar.getX(vi), vz = posMar.getZ(vi);
      baseMarX[vi] = vx; baseMarZ[vi] = vz;
      var dist = Math.sqrt(vx * vx + vz * vz);
      corTmp.copy(corProfunda).lerp(corRasa, Math.max(0, 1 - dist / 90) * 0.7);
      if (dist > 6) { // caminho dourado do reflexo do pôr do sol
        var alinhamento = Math.max(0, (vx * dirSol.x + vz * dirSol.z) / dist);
        corTmp.lerp(corReflexo, Math.pow(alinhamento, 6) * Math.min(1, dist / 70) * 0.75);
      }
      var variacao = util.aleatorio(-0.03, 0.03);
      coresMar[vi * 3] = corTmp.r + variacao;
      coresMar[vi * 3 + 1] = corTmp.g + variacao;
      coresMar[vi * 3 + 2] = corTmp.b + variacao;
    }
    geoMar.setAttribute('color', new THREE.BufferAttribute(coresMar, 3));
    var mar = new THREE.Mesh(geoMar, new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.5, metalness: 0.08
    }));
    mar.position.y = -2.35;
    mar.receiveShadow = true;
    grupo.add(mar);

    // Faixa cintilante do reflexo do sol sobre a água.
    var faixaReflexo = new THREE.Mesh(new THREE.PlaneGeometry(26, 190),
      new THREE.MeshBasicMaterial({
        map: texReflexo, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
    faixaReflexo.rotation.x = -Math.PI / 2;
    faixaReflexo.rotation.z = Math.atan2(dirSol.x, dirSol.z);
    faixaReflexo.position.set(dirSol.x * 85, -2.02, dirSol.z * 85);
    grupo.add(faixaReflexo);

    // Sombra suave do casco + espuma ao redor da linha d'água.
    var sombraCasco = new THREE.Mesh(new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ color: 0x06222e, transparent: true, opacity: 0.4, depthWrite: false }));
    sombraCasco.rotation.x = -Math.PI / 2;
    sombraCasco.scale.set(5.2, 15.5, 1);
    sombraCasco.position.y = -2.06;
    grupo.add(sombraCasco);
    var espuma = new THREE.Mesh(new THREE.TorusGeometry(1, 0.055, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.5, depthWrite: false }));
    espuma.rotation.x = Math.PI / 2;
    espuma.scale.set(4.3, 13.6, 1);
    espuma.position.y = -2.12;
    grupo.add(espuma);
    [-1, 1].forEach(function (lado) { // esteira em V na proa
      var esteira = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 9),
        new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.28, depthWrite: false }));
      esteira.rotation.x = -Math.PI / 2;
      esteira.rotation.z = lado * 0.42;
      esteira.position.set(lado * 2.4, -2.1, 15.5);
      grupo.add(esteira);
    });

    // ---------- sol, nuvens, ilhas e navio distante ----------
    var posSol = v3(dirSol.x * 150, 10, dirSol.z * 150);
    var sol = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }));
    sol.position.copy(posSol);
    grupo.add(sol);
    var brilho = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texBrilhoSol, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    brilho.scale.set(95, 95, 1);
    brilho.position.copy(posSol);
    grupo.add(brilho);

    var coresNuvem = [0xf7b8a0, 0xf2a08c, 0xf9cdb4, 0xe8909a];
    for (var ni = 0; ni < 11; ni++) {
      var nuvem = new THREE.Group();
      var angN = (ni / 11) * Math.PI * 2 + util.aleatorio(-0.2, 0.2);
      var distN = util.aleatorio(105, 155);
      nuvem.position.set(Math.cos(angN) * distN, util.aleatorio(17, 42), Math.sin(angN) * distN);
      var matNuvem = new THREE.MeshBasicMaterial({
        color: coresNuvem[ni % coresNuvem.length], transparent: true,
        opacity: util.aleatorio(0.55, 0.8), fog: false
      });
      var bolas = 4 + Math.floor(util.aleatorio(0, 3));
      for (var nb = 0; nb < bolas; nb++) {
        var bola = new THREE.Mesh(geoEsfera, matNuvem);
        var br = util.aleatorio(3.5, 7.5);
        bola.scale.set(br * 1.7, br * 0.42, br);
        bola.position.set((nb - bolas / 2) * 5.2 + util.aleatorio(-1.5, 1.5), util.aleatorio(-0.8, 0.8), util.aleatorio(-2, 2));
        nuvem.add(bola);
      }
      nuvem.lookAt(0, nuvem.position.y, 0);
      grupo.add(nuvem);
      animados.nuvens.push({ grupo: nuvem, velocidade: util.aleatorio(0.25, 0.6) });
    }

    function ilha(x, z, escala) {
      var g = new THREE.Group();
      g.position.set(x, -2.4, z);
      g.scale.setScalar(escala);
      grupo.add(g);
      esfera(9, M.silhueta, 0, 0, 0, g, 1.5, 0.34, 1).castShadow = false;
      cilindro(0.2, 5.5, 7, M.silhuetaEscura, -3, 3.2, -1, 0, 0, 0.12, g, 8).castShadow = false;
      cilindro(0.2, 4, 5, M.silhueta, 4.5, 2.2, 1.5, 0, 0, -0.1, g, 8).castShadow = false;
      for (var pi = 0; pi < 5; pi++) { // palmeiras em silhueta
        var px = util.aleatorio(-8, 8), pz = util.aleatorio(-3.5, 3.5);
        var palmeira = new THREE.Group();
        palmeira.position.set(px, 1.6, pz);
        palmeira.rotation.z = util.aleatorio(-0.25, 0.25);
        g.add(palmeira);
        cilindro(0.09, 0.14, 3.4, M.silhuetaEscura, 0, 1.7, 0, 0, 0, 0, palmeira, 6).castShadow = false;
        for (var fi = 0; fi < 6; fi++) {
          var folha = cilindro(0.01, 0.3, 2.1, M.silhuetaEscura, 0, 3.55, 0, 0, 0, 0, palmeira, 5);
          folha.castShadow = false;
          folha.rotation.set(Math.cos(fi) * 1.15, fi * Math.PI / 3, Math.sin(fi) * 1.15);
          folha.position.set(Math.sin(fi * Math.PI / 3) * 0.8, 3.7, Math.cos(fi * Math.PI / 3) * 0.8);
          folha.scale.z = 0.3;
        }
      }
      return g;
    }
    ilha(48, 63, 1.15);
    ilha(-72, -34, 0.85);

    // Navio distante em silhueta, balançando no horizonte.
    var navioDistante = new THREE.Group();
    navioDistante.position.set(60, -2.1, -44);
    navioDistante.rotation.y = 0.7;
    grupo.add(navioDistante);
    caixa(2.6, 1.6, 11, M.silhuetaEscura, 0, 0.8, 0, 0, 0, 0, navioDistante).castShadow = false;
    caixa(2.4, 1.8, 2.6, M.silhuetaEscura, 0, 2.2, -4.2, 0, 0, 0, navioDistante).castShadow = false;
    [[7, 2.5], [9, -0.5], [6.5, -3.8]].forEach(function (mm) {
      cilindro(0.09, 0.13, mm[0], M.silhuetaEscura, 0, mm[0] / 2 + 1.4, mm[1], 0, 0, 0, navioDistante, 6).castShadow = false;
      caixa(3.6, mm[0] * 0.42, 0.12, M.silhueta, 0, mm[0] * 0.62 + 1.4, mm[1] + 0.25, 0, 0, 0, navioDistante).castShadow = false;
    });

    // Gaivotas voando em círculo ao redor do navio.
    for (var gv = 0; gv < 4; gv++) {
      var gVoo = new THREE.Group();
      grupo.add(gVoo);
      esfera(0.16, M.branco, 0, 0, 0, gVoo, 0.8, 0.75, 1.5).castShadow = false;
      esfera(0.1, M.branco, 0, 0.06, 0.26, gVoo).castShadow = false;
      cilindro(0.005, 0.03, 0.18, M.laranja, 0, 0.04, 0.42, Math.PI / 2, 0, 0, gVoo, 6).castShadow = false;
      var asas = [];
      [-1, 1].forEach(function (lado) {
        var pivoAsa = new THREE.Group();
        gVoo.add(pivoAsa);
        var asaMesh = caixa(0.95, 0.035, 0.34, M.branco, lado * 0.52, 0, -0.02, 0, lado * 0.18, 0, pivoAsa);
        asaMesh.castShadow = false;
        var ponta = caixa(0.5, 0.03, 0.24, M.cinzaGaivota, lado * 1.18, 0, -0.12, 0, lado * 0.35, 0, pivoAsa);
        ponta.castShadow = false;
        asas.push({ pivo: pivoAsa, lado: lado });
      });
      animados.gaivotas.push({
        grupo: gVoo, asas: asas,
        raio: util.aleatorio(16, 27), altura: util.aleatorio(12.5, 17),
        velocidade: util.aleatorio(0.14, 0.22) * (gv % 2 ? 1 : -1),
        fase: util.aleatorio(0, 6.28)
      });
    }

    // ---------- luz do pôr do sol ----------
    var luzSol = new THREE.DirectionalLight(0xff9a4d, 2.6);
    luzSol.position.set(dirSol.x * 42, 17, dirSol.z * 42);
    luzSol.castShadow = true;
    luzSol.shadow.mapSize.set(2048, 2048);
    luzSol.shadow.camera.left = -17; luzSol.shadow.camera.right = 17;
    luzSol.shadow.camera.top = 17; luzSol.shadow.camera.bottom = -17;
    luzSol.shadow.camera.near = 5; luzSol.shadow.camera.far = 110;
    luzSol.shadow.bias = -0.0006;
    grupo.add(luzSol);
    grupo.add(luzSol.target);
    var luzAmbiente = new THREE.HemisphereLight(0xffd9b0, 0x1d4e5e, 0.9);
    grupo.add(luzAmbiente);
    var luzPreenchimento = new THREE.DirectionalLight(0xffc9a3, 0.35); // rebate rosado do lado oposto
    luzPreenchimento.position.set(30, 14, -28);
    grupo.add(luzPreenchimento);

    // ---------- animação ----------
    var quadro = 0;
    function ondularBandeira(geo, base, t, amplitude, frequencia) {
      var pos = geo.attributes.position;
      var largura = 0;
      for (var i = 0; i < pos.count; i++) largura = Math.max(largura, base[i * 3]);
      for (var j = 0; j < pos.count; j++) {
        var bx = base[j * 3], by = base[j * 3 + 1];
        var f = largura > 0 ? bx / largura : 0;
        pos.setZ(j, Math.sin(bx * 3.4 - t * frequencia) * amplitude * f +
                    Math.sin(by * 4 + t * frequencia * 0.7) * amplitude * 0.35 * f);
        pos.setY(j, by + Math.sin(bx * 2.2 - t * frequencia * 0.85) * amplitude * 0.45 * f);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    }

    function atualizar(t, dt) {
      dt = Math.min(dt || 0.016, 0.05);
      quadro++;

      // Balanço sutil do navio (não desalinha o convés do jogador).
      navio.rotation.z = Math.sin(t * 0.55) * 0.016;
      navio.rotation.x = Math.sin(t * 0.42 + 1.1) * 0.008;
      navio.position.y = Math.sin(t * 0.7) * 0.03;

      // Ondas do oceano.
      var pos = geoMar.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = baseMarX[i], z = baseMarZ[i];
        var d = Math.sqrt(x * x + z * z);
        var amp = 0.16 + Math.min(0.5, d / 160);
        pos.setY(i, (Math.sin(x * 0.16 + t * 1.25) + Math.cos(z * 0.13 + t * 0.9) +
                     Math.sin((x + z) * 0.07 + t * 0.55)) * amp * 0.62);
      }
      pos.needsUpdate = true;
      if (quadro % 2 === 0) geoMar.computeVertexNormals();

      // Espuma e reflexo pulsando.
      var pulso = 1 + Math.sin(t * 1.4) * 0.035;
      espuma.scale.set(4.3 * pulso, 13.6 * pulso, 1);
      espuma.material.opacity = 0.42 + Math.sin(t * 1.4) * 0.12;
      faixaReflexo.material.opacity = 0.48 + Math.sin(t * 0.8) * 0.1;
      brilho.scale.setScalar(95 + Math.sin(t * 0.6) * 4);

      // Bandeiras tremulando e bandeirinhas dançando.
      ondularBandeira(geoBandeira, baseBandeira, t, 0.16, 6.2);
      ondularBandeira(geoFlamula, baseFlamula, t, 0.1, 8);
      animados.bandeirinhas.forEach(function (b) {
        b.mesh.rotation.y = Math.PI / 2 + Math.sin(t * 3.1 + b.fase) * 0.45;
        b.mesh.rotation.x = Math.sin(t * 2.3 + b.fase * 1.7) * 0.18;
      });

      // Velas respirando com o vento.
      animados.velas.forEach(function (v) {
        if (v.triangular) {
          v.mesh.position.x = Math.sin(t * 0.9 + v.fase) * 0.07;
        } else {
          v.mesh.scale.z = 1 + Math.sin(t * 0.85 + v.fase) * 0.13;
          v.mesh.rotation.x = Math.sin(t * 0.6 + v.fase) * 0.012;
        }
      });

      // Lamparinas balançando e luz tremulando.
      animados.lamparinas.forEach(function (l) {
        l.pivo.rotation.x = Math.sin(t * 1.7 + l.fase) * 0.14;
        l.pivo.rotation.z = Math.cos(t * 1.35 + l.fase) * 0.11;
      });
      luzesLamparina.forEach(function (l) {
        l.luz.intensity = 12.5 + Math.sin(t * 9 + l.fase) * 0.7 + Math.sin(t * 23 + l.fase * 2) * 0.4;
      });

      // Timão girando devagar, como se o mar o empurrasse.
      rodaTimao.rotation.z = Math.sin(t * 0.32) * 0.22;

      // Gaivota pousada olhando ao redor; as outras voando em círculo.
      cabecaGaivota.rotation.y = Math.sin(t * 0.7) * 0.8;
      cabecaGaivota.rotation.x = Math.max(0, Math.sin(t * 1.9)) * 0.25;
      gaivotaPousada.position.y = 10.95 + Math.sin(t * 2.2) * 0.012;
      animados.gaivotas.forEach(function (g) {
        var a = t * g.velocidade + g.fase;
        var px = Math.cos(a) * g.raio, pz = Math.sin(a) * g.raio;
        var py = g.altura + Math.sin(t * 0.9 + g.fase) * 0.9;
        g.grupo.position.set(px, py, pz);
        var a2 = a + 0.05 * Math.sign(g.velocidade);
        g.grupo.lookAt(Math.cos(a2) * g.raio, py, Math.sin(a2) * g.raio);
        var batida = Math.sin(t * 7 + g.fase * 3) * 0.55;
        g.asas.forEach(function (asa) { asa.pivo.rotation.z = asa.lado * batida; });
      });

      // Nuvens derivando e navio distante balançando.
      animados.nuvens.forEach(function (n) {
        n.grupo.position.x += n.velocidade * dt;
        if (n.grupo.position.x > 175) n.grupo.position.x = -175;
      });
      navioDistante.rotation.z = Math.sin(t * 0.5 + 2) * 0.03;
      navioDistante.position.y = -2.1 + Math.sin(t * 0.65 + 1) * 0.35;
    }

    return {
      grupo: grupo,
      spawn: { x: 0, z: 6, rotY: Math.PI },
      limites: { minX: -3.4, maxX: 3.4, minZ: -11, maxZ: 11 },
      colisores: [
        { x: 0, z: 0.5, raio: 0.7 },      // mastro principal
        { x: 0, z: 7.5, raio: 0.65 },     // mastro da proa
        { x: 0, z: -8.85, raio: 0.8 },    // timão
        { x: -2.1, z: -10.5, raio: 1.7 }, // cabine do capitão
        { x: 0, z: -10.5, raio: 1.7 },
        { x: 2.1, z: -10.5, raio: 1.7 },
        { x: -3.05, z: -8.55, raio: 0.85 }, // escadinhas
        { x: 3.05, z: -8.55, raio: 0.85 },
        { x: 2.62, z: -4.6, raio: 0.85 },   // canhões
        { x: 2.62, z: 3.4, raio: 0.85 },
        { x: -2.62, z: -4.6, raio: 0.85 },
        { x: -2.62, z: 3.4, raio: 0.85 },
        { x: 0, z: 4.55, raio: 1.35 },    // escotilha de carga
        { x: 0, z: 10.15, raio: 0.85 },   // cabrestante
        { x: -2.45, z: 9.9, raio: 0.95 }, // barris da proa
        { x: 2.65, z: 9.9, raio: 0.85 },  // caixotes da proa
        { x: 1.85, z: 10.35, raio: 0.55 },
        { x: -2.7, z: 5.9, raio: 0.65 },  // caixote
        { x: 2.85, z: -1.7, raio: 0.6 },  // caixote
        { x: -2.85, z: -1.9, raio: 0.55 },// barril
        { x: -3.0, z: -6.3, raio: 0.5 },  // barril da popa
        { x: -2.45, z: -7.15, raio: 0.7 },// baú do tesouro
        { x: 2.35, z: -6.7, raio: 0.8 },  // mesa do mapa
        { x: 1.95, z: -3.35, raio: 0.6 }  // balas de canhão
      ],
      pontosInteresse: [
        { x: 0, z: -8.9, raio: 2.5, texto: 'Timão — rumo ao tesouro!' },
        { x: 0, z: -9.4, raio: 2.2, texto: 'Cabine do capitão. Janelas acesas, cheiro de rum e mapas.' },
        { x: 0, z: 10.3, raio: 2.4, texto: 'Proa — o horizonte dourado chama. Terra à vista?' },
        { x: 0, z: 0.5, raio: 2.2, texto: 'Mastro principal. A bandeira da caveira tremula no topo.' },
        { x: 2.6, z: -4.6, raio: 2.0, texto: 'Canhão carregado. Só falta o capitão gritar: FOGO!' },
        { x: -2.45, z: -7.15, raio: 1.8, texto: 'Baú entreaberto... moedas de ouro e pedras preciosas!' },
        { x: 2.35, z: -6.7, raio: 1.8, texto: 'Mapa do tesouro: o X marca o lugar na ilha.' }
      ],
      ceu: 0xf2a65a,
      neblina: { cor: 0xf7c08a, perto: 45, longe: 130 },
      atualizar: atualizar
    };
  }
};
