// Cenário: Mar com Navio Pirata — galeão grande jogável em 3 andares ao pôr do sol.
// Popa (castelo + cabine) em z negativo, proa (figura de proa) em z positivo.
// Andares: convés y=0, castelo de popa y=2.6, porão y=-2.7. A cabine do capitão
// fica sob o castelo, no nível do convés, com porta enterável.
// Casco ~10,9 x 34,4 m. alturaEm/contem decidem o andar pelo yRef (último chão
// pisado); escadas são rampas de alturaEm com degraus visuais por cima. A borda
// de contem coincide com barreira visível (amurada/balaustrada, parede da
// cabine, casco do porão) recuada ~0,35 m — sem parede invisível. Pela
// escotilha aberta o jogador cai para o porão; degrau > 0,72 m bloqueia (app.js).
window.CENARIOS = window.CENARIOS || {};
window.CENARIOS['navio'] = {
  nome: 'Navio Pirata',
  construir: function (THREE, util) {
    var grupo = new THREE.Group();
    // O navio balança de leve neste subgrupo; mar, sol e nuvens ficam fora dele.
    // Balanço bem sutil para não desalinhar o convés do jogador (chão fixo).
    var navio = new THREE.Group();
    grupo.add(navio);

    // ---------- planta / lógica dos andares (mesmos números do visual) ----------
    var CASTELO_Y = 2.6, PORAO_Y = -2.7;
    // Escadas do castelo: faixas laterais x=±4,15 (largura 1,3), sobem da
    // frente da cabine (z=-7,4, y=0) até o castelo (z=-11,35, y=2,6).
    var ESC_CAST = { xCentro: 4.15, meiaLarg: 0.65, zBaixo: -7.4, zTopo: -11.35 };
    // Escotilha de carga aberta: retângulo |x|<=1,6, z 2,0..6,8; escada
    // central |x|<=0,75 descendo para a proa. Ao lado da escada é buraco:
    // alturaEm devolve o chão do porão e o jogador cai.
    var ESCOT = { meiaLarg: 1.6, zIni: 2.0, zFim: 6.8, meiaLargEscada: 0.75 };
    // Meia-largura andável do convés por z (amurada recuada ~0,35 m).
    function meiaLargConves(z) {
      if (z < -10.7 || z > 16.9) return -1;
      if (z <= 11) return 4.8;
      if (z <= 13.9) return 4.8 + (3.75 - 4.8) * (z - 11) / 2.9;
      if (z <= 15.95) return 3.75 + (2.15 - 3.75) * (z - 13.9) / 2.05;
      return Math.max(0.3, 2.15 - (z - 15.95) * 1.95);
    }
    // Meia-largura andável do porão por z (casco recuado ~0,35 m).
    function meiaLargPorao(z) {
      if (z < -15.85 || z > 15.9) return -1;
      if (z <= 9) return 4.55;
      if (z <= 12) return 4.55 + (4.3 - 4.55) * (z - 9) / 3;
      if (z <= 14) return 4.3 + (3.4 - 4.3) * (z - 12) / 2;
      if (z <= 15.2) return 3.4 + (1.9 - 3.4) * (z - 14) / 1.2;
      return 1.9 + (0.7 - 1.9) * (z - 15.2) / 0.7;
    }
    function naEscadaCastelo(x, z) {
      return Math.abs(Math.abs(x) - ESC_CAST.xCentro) <= ESC_CAST.meiaLarg &&
        z <= ESC_CAST.zBaixo && z >= ESC_CAST.zTopo;
    }
    function alturaEscadaCastelo(z) {
      var f = (ESC_CAST.zBaixo - z) / (ESC_CAST.zBaixo - ESC_CAST.zTopo);
      return CASTELO_Y * Math.max(0, Math.min(1, f));
    }
    function naEscotilha(x, z) {
      return Math.abs(x) <= ESCOT.meiaLarg && z >= ESCOT.zIni && z <= ESCOT.zFim;
    }
    function naEscadaEscotilha(x, z) {
      return Math.abs(x) <= ESCOT.meiaLargEscada && z >= ESCOT.zIni && z <= ESCOT.zFim;
    }
    function alturaEscadaEscotilha(z) {
      var f = (z - ESCOT.zIni) / (ESCOT.zFim - ESCOT.zIni);
      return PORAO_Y * Math.max(0, Math.min(1, f));
    }
    function noCastelo(x, z) {
      return Math.abs(x) <= 4.8 && z <= -11.35 && z >= -16.4;
    }
    function naCabine(x, z) { // interior da cabine (nível do convés)
      return Math.abs(x) <= 4.5 && z <= -11.65 && z >= -16.2;
    }
    function naPortaCabine(x, z) {
      return Math.abs(x) <= 0.55 && z <= -10.6 && z >= -11.7;
    }
    function andarDe(yRef) {
      if (yRef > 1.3) return 'castelo';
      if (yRef < -1.35) return 'porao';
      return 'conves';
    }
    function alturaEm(x, z, yRef) {
      yRef = (typeof yRef === 'number' && isFinite(yRef)) ? yRef : 0;
      // Rampas primeiro: valem subindo e descendo. A do castelo só acima do
      // porão (embaixo dela, no porão, o chão é o do porão).
      if (yRef > -1.35 && naEscadaCastelo(x, z)) return alturaEscadaCastelo(z);
      if (naEscadaEscotilha(x, z)) return alturaEscadaEscotilha(z);
      var andar = andarDe(yRef);
      if (andar === 'castelo') {
        if (noCastelo(x, z)) return CASTELO_Y;
        // Fora do castelo há o convés embaixo (queda); fora do casco, o mar.
        return (meiaLargConves(z) >= Math.abs(x) || naCabine(x, z)) ? 0 : -3.85;
      }
      if (andar === 'porao') return PORAO_Y;
      // Convés: buraco da escotilha ao lado da escada = queda para o porão.
      if (naEscotilha(x, z)) return PORAO_Y;
      if (meiaLargConves(z) >= Math.abs(x) || naCabine(x, z) || naPortaCabine(x, z)) return 0;
      return -3.85; // mar (contem barra antes; isto é só segurança)
    }
    function contem(x, z, yRef) {
      yRef = (typeof yRef === 'number' && isFinite(yRef)) ? yRef : 0;
      var andar = andarDe(yRef);
      if (andar === 'castelo') {
        // Castelo + faixas das escadas (a balaustrada da frente barra o resto).
        return noCastelo(x, z) || naEscadaCastelo(x, z);
      }
      if (andar === 'porao') {
        return meiaLargPorao(z) >= Math.abs(x) || naEscadaEscotilha(x, z);
      }
      // Convés + interior da cabine + porta + escadas. A escotilha está dentro
      // da planta do convés: andar sobre o buraco (fora da escada) faz cair.
      return meiaLargConves(z) >= Math.abs(x) || naCabine(x, z) ||
        naPortaCabine(x, z) || naEscadaCastelo(x, z);
    }

    // ---------- materiais ----------
    var M = {
      madeiraEscura: util.mat(0x5d3a20, { roughness: 0.9 }),
      madeira: util.mat(0x84552f, { roughness: 0.85 }),
      madeiraClara: util.mat(0xa97c50, { roughness: 0.85 }),
      madeiraVermelha: util.mat(0x7c3436, { roughness: 0.8 }),
      vermelho: util.mat(0x8e2f32, { roughness: 0.85 }),
      dourado: util.mat(0xc9973f, { roughness: 0.35, metalness: 0.75 }),
      ouroBrilho: util.mat(0xe8b84b, { roughness: 0.3, metalness: 0.8, emissive: 0x6b4305, emissiveIntensity: 0.55 }),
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
      silhuetaEscura: util.mat(0x382740, { roughness: 1 }),
      saco: util.mat(0xb08d5a, { roughness: 1 }),
      colchao: util.mat(0xe6dcc4, { roughness: 0.95 })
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
          ctx.strokeStyle = 'rgba(60,35,15,0.25)';
          ctx.lineWidth = 1.5;
          for (j = 0; j < 7; j++) {
            var off = (j + 0.5) * passo / 7 + util.aleatorio(-3, 3);
            ctx.beginPath();
            if (vertical) { ctx.moveTo(i * passo + off, 0); ctx.bezierCurveTo(i * passo + off + 4, h * 0.33, i * passo + off - 4, h * 0.66, i * passo + off, h); }
            else { ctx.moveTo(0, i * passo + off); ctx.bezierCurveTo(w * 0.33, i * passo + off + 4, w * 0.66, i * passo + off - 4, w, i * passo + off); }
            ctx.stroke();
          }
          ctx.fillStyle = corJunta;
          if (vertical) { ctx.fillRect(i * passo - 2, 0, 4, h); ctx.fillRect(i * passo, ((i * 197) % h), passo, 4); }
          else { ctx.fillRect(0, i * passo - 2, w, 4); ctx.fillRect(((i * 197) % w), i * passo, 4, passo); }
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
    var texConves = prepararTextura(texturaTabuas('#8a5a33', ['#91633a', '#7f522c', '#98693e', '#85562f'], '#4c2f16', true), 3, 9);
    var texCasco = prepararTextura(texturaTabuas('#5d3a20', ['#644021', '#54341c', '#6b4526'], '#33200f', false), 7, 1);
    var texBarril = prepararTextura(texturaTabuas('#7a4e2a', ['#825631', '#714726', '#8a5c34'], '#452a12', true), 2, 1);
    // Caixote com moldura e diagonal desenhadas (1 mesh por caixote, instanciado).
    var texCaixote = prepararTextura(util.texturaCanvas(256, 256, function (ctx, w, h) {
      ctx.fillStyle = '#9a6f42'; ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 4; i++) {
        ctx.fillStyle = ['#a27648', '#8f653a', '#a97c50', '#96683c'][i];
        ctx.fillRect(0, i * h / 4, w, h / 4);
        ctx.fillStyle = '#5d3f20'; ctx.fillRect(0, i * h / 4 - 2, w, 4);
      }
      ctx.strokeStyle = '#5d3a20'; ctx.lineWidth = 26;
      ctx.strokeRect(13, 13, w - 26, h - 26);
      ctx.lineWidth = 20;
      ctx.beginPath(); ctx.moveTo(20, h - 20); ctx.lineTo(w - 20, 20); ctx.stroke();
      ctx.fillStyle = 'rgba(30,20,12,0.85)';
      [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill();
      });
    }));
    var texVela = prepararTextura(util.texturaCanvas(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#f1e3c2'; ctx.fillRect(0, 0, w, h);
      var i;
      for (i = 0; i < 9; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(190,160,110,0.18)' : 'rgba(255,250,235,0.15)';
        ctx.fillRect(i * w / 9, 0, w / 9, h);
        ctx.fillStyle = 'rgba(140,110,70,0.55)';
        ctx.fillRect(i * w / 9 - 1, 0, 2, h);
      }
      ctx.fillStyle = 'rgba(160,120,75,0.5)';
      ctx.fillRect(w * 0.62, h * 0.58, 74, 58);
      ctx.strokeStyle = 'rgba(110,80,45,0.8)'; ctx.lineWidth = 3;
      ctx.setLineDash([7, 6]); ctx.strokeRect(w * 0.62, h * 0.58, 74, 58); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(142,47,50,0.85)';
      ctx.fillRect(0, h - 34, w, 34);
      ctx.fillStyle = 'rgba(120,90,55,0.20)';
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
      ctx.lineWidth = 26; ctx.lineCap = 'round';
      [[120, 70, 392, 252], [392, 70, 120, 252]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
        [[l[0], l[1]], [l[2], l[3]]].forEach(function (p) {
          ctx.beginPath(); ctx.arc(p[0] - 14, p[1] - 10, 22, 0, 7); ctx.fill();
          ctx.beginPath(); ctx.arc(p[0] + 14, p[1] + 10, 22, 0, 7); ctx.fill();
        });
      });
      ctx.beginPath(); ctx.arc(256, 138, 86, 0, 7); ctx.fill();
      ctx.fillRect(208, 186, 96, 62);
      ctx.fillStyle = '#101116';
      ctx.beginPath(); ctx.arc(222, 140, 24, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(290, 140, 24, 0, 7); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(256, 166); ctx.lineTo(240, 198); ctx.lineTo(272, 198); ctx.closePath(); ctx.fill();
      ctx.fillRect(230, 214, 8, 30); ctx.fillRect(252, 214, 8, 30); ctx.fillRect(274, 214, 8, 30);
    }));
    var texMapa = prepararTextura(util.texturaCanvas(512, 384, function (ctx, w, h) {
      ctx.fillStyle = '#e8d5a8'; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(140,100,55,0.7)'; ctx.lineWidth = 6; ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = 'rgba(120,150,110,0.75)';
      ctx.beginPath();
      ctx.moveTo(90, 260); ctx.bezierCurveTo(70, 160, 170, 110, 250, 140);
      ctx.bezierCurveTo(340, 110, 430, 180, 405, 265);
      ctx.bezierCurveTo(350, 335, 150, 340, 90, 260); ctx.fill();
      ctx.strokeStyle = 'rgba(90,60,30,0.8)'; ctx.lineWidth = 4; ctx.stroke();
      ctx.fillStyle = 'rgba(90,60,30,0.85)';
      ctx.font = 'bold 30px Georgia, serif'; ctx.textAlign = 'center';
      ctx.fillText('ILHA DO TESOURO', 256, 84);
      ctx.strokeStyle = '#a63a2e'; ctx.lineWidth = 6; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.moveTo(70, 330);
      ctx.bezierCurveTo(170, 290, 210, 320, 275, 255);
      ctx.bezierCurveTo(320, 210, 330, 225, 358, 205); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(338, 182); ctx.lineTo(382, 228);
      ctx.moveTo(382, 182); ctx.lineTo(338, 228); ctx.stroke();
      ctx.strokeStyle = 'rgba(90,60,30,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(448, 66, 34, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(448, 38); ctx.lineTo(460, 66); ctx.lineTo(448, 94); ctx.lineTo(436, 66); ctx.closePath(); ctx.fill();
    }));
    function texturaPlaca(texto) {
      return prepararTextura(util.texturaCanvas(512, 128, function (ctx, w, h) {
        ctx.fillStyle = '#4c2f16'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 6; ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.fillStyle = '#f0d9a0'; ctx.font = 'bold 56px Georgia, serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(texto, w / 2, h / 2 + 2);
      }));
    }
    var texPlacaCapitao = texturaPlaca('C A P I T Ã O');
    var texPlacaNavio = texturaPlaca('K R E L U S A N');
    var texRede = prepararTextura(util.texturaCanvas(256, 256, function (ctx, w, h) {
      var cores = ['#b23a3a', '#e9b44c', '#3f8f7a', '#f3e5c8'];
      for (var i = 0; i < 8; i++) { ctx.fillStyle = cores[i % 4]; ctx.fillRect(0, i * h / 8, w, h / 8); }
    }), 1, 2);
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
      var lado = ctx.createLinearGradient(0, 0, w, 0);
      lado.addColorStop(0, 'rgba(0,0,0,1)');
      lado.addColorStop(0.5, 'rgba(0,0,0,0)');
      lado.addColorStop(1, 'rgba(0,0,0,1)');
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = lado; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = 'rgba(255,225,170,0.8)';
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
    var matCasco = matTextura(texCasco, { side: THREE.DoubleSide });
    var matBarril = matTextura(texBarril);
    var matCaixote = matTextura(texCaixote);
    var matVela = matTextura(texVela, { side: THREE.DoubleSide, roughness: 0.95 });
    var matRede = matTextura(texRede, { side: THREE.DoubleSide, roughness: 1 });

    // ---------- ajudantes (geometrias reutilizadas + instancing) ----------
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
    function cone(r, h, mat, x, y, z, rx, ry, rz, pai, seg) {
      return por(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg || 10), mat), x, y, z, rx, ry, rz, pai);
    }
    function esfera(r, mat, x, y, z, pai, sx, sy, sz) {
      var m = new THREE.Mesh(geoEsfera, mat);
      m.scale.set(r * (sx || 1), r * (sy || 1), r * (sz || 1));
      return por(m, x, y, z, 0, 0, 0, pai);
    }
    function toro(raio, tubo, mat, x, y, z, rx, ry, rz, pai) {
      return por(new THREE.Mesh(new THREE.TorusGeometry(raio, tubo, 8, 24), mat), x, y, z, rx, ry, rz, pai);
    }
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
    // Parede vertical ao longo de um segmento XZ, da base yBase até yBase+altura.
    function paredeEntre(x1, z1, x2, z2, altura, espessura, mat, yBase) {
      var dx = x2 - x1, dz = z2 - z1;
      var comp = Math.sqrt(dx * dx + dz * dz);
      return caixa(comp, altura, espessura, mat,
        (x1 + x2) / 2, (yBase || 0) + altura / 2, (z1 + z2) / 2,
        0, -Math.atan2(dz, dx), 0);
    }
    // Prisma com topo/fundo poligonais (piso da proa, piso do porão etc.).
    // Polígono na ordem popa -> boreste -> proa -> bombordo (a de todos os
    // usos): topo virado para cima, fundo para baixo, laterais para fora.
    // Com o enrolamento invertido o topo some visto de cima (backface
    // culling) e o convés da proa vira um buraco azul até o mar.
    function prisma(topo, yTopo, fundo, yFundo, mat) {
      var pos = [], uv = [], n = topo.length, i, a, b, c, d;
      function tri(p, q, r, uvPlano) {
        [p, q, r].forEach(function (v) {
          pos.push(v[0], v[1], v[2]);
          // Topo/fundo: UV no plano XZ (tábuas na escala do resto do convés);
          // laterais: UV pela altura, como antes.
          if (uvPlano) uv.push(v[0] * 0.09, v[2] * 0.077);
          else uv.push((v[0] + v[2]) * 0.3, v[1] * 0.35);
        });
      }
      for (i = 0; i < n; i++) {
        var j = (i + 1) % n;
        a = [topo[i][0], yTopo, topo[i][1]]; b = [topo[j][0], yTopo, topo[j][1]];
        c = [fundo[j][0], yFundo, fundo[j][1]]; d = [fundo[i][0], yFundo, fundo[i][1]];
        tri(a, c, d); tri(a, b, c);
      }
      for (i = 1; i < n - 1; i++) {
        tri([topo[0][0], yTopo, topo[0][1]], [topo[i + 1][0], yTopo, topo[i + 1][1]],
            [topo[i][0], yTopo, topo[i][1]], true);
        tri([fundo[0][0], yFundo, fundo[0][1]], [fundo[i][0], yFundo, fundo[i][1]],
            [fundo[i + 1][0], yFundo, fundo[i + 1][1]], true);
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = true; m.receiveShadow = true;
      navio.add(m);
      return m;
    }
    // Coletores p/ InstancedMesh (balaústres, barris, caixotes, balas, moedas).
    var inst = { balaustres: [], barris: [], caixotes: [], balas: [], moedas: [] };
    function barril(x, yBase, z, escala) { inst.barris.push({ x: x, y: yBase, z: z, s: escala || 1 }); }
    function caixote(x, yBase, z, tamanho, rotY) {
      inst.caixotes.push({ x: x, y: yBase + tamanho / 2, z: z, s: tamanho, ry: rotY || 0 });
    }
    function pilhaBalas(x, yBase, z) {
      var r = 0.17;
      [[-r, -r], [r, -r], [-r, r], [r, r]].forEach(function (p) {
        inst.balas.push({ x: x + p[0], y: yBase + r, z: z + p[1] });
      });
      inst.balas.push({ x: x, y: yBase + r * 2.55, z: z });
      caixa(0.85, 0.08, 0.85, M.madeiraEscura, x, yBase + 0.04, z);
    }
    // Colisores por andar: convés/cabine, castelo, porão.
    var colisores = [];
    function colisor(x, z, raio, andar) {
      if (andar === 'castelo') colisores.push({ x: x, z: z, raio: raio, yMin: 1.9, yMax: 4.2 });
      else if (andar === 'porao') colisores.push({ x: x, z: z, raio: raio, yMin: -3.4, yMax: -1.5 });
      else colisores.push({ x: x, z: z, raio: raio, yMin: -0.6, yMax: 1.3 });
    }
    var animados = { velas: [], lamparinas: [], bandeirinhas: [], nuvens: [], gaivotas: [], redes: [] };
    var luzesPonto = [];

    // ---------- casco, pisos e amurada ----------
    // Contorno do convés (linha central da amurada), popa -> proa.
    var CONTORNO = [
      [-5.3, -17.05], [5.3, -17.05], [5.3, 11], [4.35, 13.9],
      [2.7, 15.95], [0, 17.2], [-2.7, 15.95], [-4.35, 13.9], [-5.3, 11]
    ];
    // Casco externo/interno: anéis do contorno estreitando para a quilha.
    // DoubleSide: por dentro ele é a parede do porão.
    (function casco() {
      var aneis = [
        { y: 0.25, sx: 1.0, sz: 1.0 },
        { y: -1.5, sx: 0.97, sz: 0.99 },
        { y: -3.1, sx: 0.84, sz: 0.95 },
        { y: -4.35, sx: 0.5, sz: 0.86 },
        { y: -4.75, sx: 0.12, sz: 0.72 }
      ];
      var pos = [], uv = [];
      function ponto(p, anel) { return [p[0] * anel.sx, anel.y, p[1] * anel.sz]; }
      function tri(a, b, c) {
        [a, b, c].forEach(function (p) { pos.push(p[0], p[1], p[2]); uv.push((p[0] + p[2]) * 0.22, p[1] * 0.3); });
      }
      for (var r = 0; r < aneis.length - 1; r++) {
        for (var i = 0; i < CONTORNO.length; i++) {
          var j = (i + 1) % CONTORNO.length;
          var a = ponto(CONTORNO[i], aneis[r]), b = ponto(CONTORNO[j], aneis[r]);
          var c = ponto(CONTORNO[j], aneis[r + 1]), d = ponto(CONTORNO[i], aneis[r + 1]);
          tri(a, d, c); tri(a, c, b);
        }
      }
      // Tampa do fundo: sem ela o último anel fica aberto — uma fenda de
      // ~1,3 m ao longo da quilha mostrando o piso do porão por baixo
      // (o espectador voa e vê o navio oco). A quilha continua por baixo.
      var anelFundo = aneis[aneis.length - 1];
      for (var f = 1; f < CONTORNO.length - 1; f++) {
        tri(ponto(CONTORNO[0], anelFundo), ponto(CONTORNO[f], anelFundo),
            ponto(CONTORNO[f + 1], anelFundo));
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, matCasco);
      m.castShadow = true; m.receiveShadow = true;
      navio.add(m);
      // Faixas decorativas do costado + quilha.
      [-1, 1].forEach(function (lado) {
        caixa(0.1, 0.4, 27.5, M.madeiraVermelha, lado * 5.32, -0.55, -3, 0, 0, lado * 0.05);
        caixa(0.08, 0.12, 27.5, M.dourado, lado * 5.36, -0.28, -3, 0, 0, lado * 0.05);
        caixa(0.08, 0.12, 27.5, M.dourado, lado * 5.3, -0.85, -3, 0, 0, lado * 0.05);
      });
      caixa(0.35, 0.5, 24, M.madeiraEscura, 0, -4.8, -1);
      // Leme atrás da popa.
      caixa(0.16, 3.2, 1.1, M.madeiraEscura, 0, -3.1, -17.35, 0.12, 0, 0);
    })();

    // Pisos: caixas ao redor da escotilha (o buraco fica aberto de verdade).
    // A face de baixo das caixas é o teto do porão/cabine.
    function piso(w, d, x, yTopo, z) {
      var m = caixa(w, 0.3, d, matConves, x, yTopo - 0.15, z);
      m.castShadow = false;
      return m;
    }
    piso(10.6, 13.05, 0, 0, -4.475);              // convés: cabine(z=-11) até a escotilha(z=2)
    piso(3.7, 4.8, -3.45, 0, 4.4);                // faixa esquerda da escotilha
    piso(3.7, 4.8, 3.45, 0, 4.4);                 // faixa direita da escotilha
    piso(10.6, 4.2, 0, 0, 8.9);                   // convés da proa até z=11
    prisma([[-5.3, 11], [5.3, 11], [4.35, 13.9], [2.7, 15.95], [0, 17.2], [-2.7, 15.95], [-4.35, 13.9]],
      0, [[-5.0, 11], [5.0, 11], [4.0, 13.7], [2.4, 15.6], [0, 16.7], [-2.4, 15.6], [-4.0, 13.7]], -0.55, matConves);
    piso(10.6, 5.7, 0, CASTELO_Y, -14.2);         // castelo de popa (teto da cabine)
    piso(7.0, 0.4, 0, CASTELO_Y, -11.15);         // beiral frontal, só entre as escadas
    piso(10.56, 6.05, 0, 0, -14.02);              // piso da cabine, flush no casco
    // Piso do porão em prismas com laterais acompanhando a inclinação do
    // casco: a caixa reta antiga vazava ~0,4 m para fora do costado dos
    // dois lados (laje aparecendo no casco, acima da linha d'água).
    prisma([[-4.66, -16.42], [4.66, -16.42], [4.66, 9.35], [-4.66, 9.35]],
      PORAO_Y, [[-4.4, -16.25], [4.4, -16.25], [4.4, 9.35], [-4.4, 9.35]],
      PORAO_Y - 0.4, matConves).castShadow = false;
    prisma([[-4.68, 9.3], [4.68, 9.3], [4.27, 12], [3.39, 14], [2.47, 15.2], [1.03, 16.0], [-1.03, 16.0], [-2.47, 15.2], [-3.39, 14], [-4.27, 12]],
      PORAO_Y, [[-4.4, 9.3], [4.4, 9.3], [3.95, 12], [3.03, 14], [2.12, 15.2], [0.6, 15.9], [-0.6, 15.9], [-2.12, 15.2], [-3.03, 14], [-3.95, 12]],
      PORAO_Y - 0.4, matConves).castShadow = false;
    // Vigas do teto do porão e da cabine. A largura acompanha o
    // afunilamento da proa, senão a última viga vaza pelo casco.
    for (var vz = -15.5; vz <= 13.5; vz += 2.4) {
      var meiaViga = vz <= 11 ? 4.95 : Math.min(4.95, meiaLargConves(vz) + 0.42);
      caixa(meiaViga * 2, 0.26, 0.3, M.madeiraEscura, 0, -0.44, vz).castShadow = false;
    }
    for (var cz = -16.4; cz <= -11.6; cz += 1.6) {
      caixa(9.7, 0.22, 0.26, M.madeiraEscura, 0, CASTELO_Y - 0.42, cz).castShadow = false;
    }
    // Colunas do porão segurando o convés.
    [-2.9, 2.9].forEach(function (px) {
      [-12.5, -6.5, -0.5, 8.5, 12].forEach(function (pz) {
        cilindro(0.17, 0.2, 2.35, M.madeira, px, PORAO_Y + 1.18, pz, 0, 0, 0, navio, 9).castShadow = false;
        caixa(0.55, 0.18, 0.55, M.madeiraEscura, px, PORAO_Y + 0.09, pz).castShadow = false;
        colisor(px, pz, 0.32, 'porao');
      });
    });

    // Balaustrada: balaústres instanciados + trilho superior/inferior.
    var CANHOES_CONVES_Z = [-5.5, -2, 1.5, 5, 8.5];
    function balaustrada(x1, z1, x2, z2, yBase, altura, pular) {
      var dx = x2 - x1, dz = z2 - z1;
      var comp = Math.sqrt(dx * dx + dz * dz);
      var n = Math.max(1, Math.round(comp / 0.42));
      for (var i = 0; i <= n; i++) {
        var f = i / n, bx = x1 + dx * f, bz = z1 + dz * f;
        if (pular && pular(bx, bz)) continue;
        inst.balaustres.push({ x: bx, y: yBase, z: bz, sy: altura / 0.36 });
      }
      vigaEntre(v3(x1, yBase + altura + 0.05, z1), v3(x2, yBase + altura + 0.05, z2), 0.075, M.madeiraEscura);
      paredeEntre(x1, z1, x2, z2, 0.09, 0.16, M.madeiraEscura, yBase - 0.02);
    }
    // Amurada do convés: painel sólido até 0,72 + balaustrada até ~1,16,
    // em volta de todo o convés (laterais, proa afunilando e popa).
    (function amurada() {
      for (var i = 0; i < CONTORNO.length; i++) {
        var a = CONTORNO[i], b = CONTORNO[(i + 1) % CONTORNO.length];
        // Trecho da popa sob o castelo vira parede da cabine (abaixo).
        var ehPopa = (a[1] === -17.05 && b[1] === -17.05);
        if (!ehPopa) {
          paredeEntre(a[0], a[1], b[0], b[1], 0.72, 0.28, matCasco, 0);
          paredeEntre(a[0], a[1], b[0], b[1], 0.1, 0.34, M.vermelho, 0.58);
          balaustrada(a[0], a[1], b[0], b[1], 0.72, 0.36, function (bx, bz) {
            // Brechas nas portinholas dos canhões do convés.
            if (Math.abs(bx) < 5.1) return false;
            for (var k = 0; k < CANHOES_CONVES_Z.length; k++) {
              if (Math.abs(bz - CANHOES_CONVES_Z[k]) < 0.42) return true;
            }
            return false;
          });
        }
        // Postes de canto com bola dourada.
        caixa(0.2, 1.24, 0.2, M.madeiraEscura, a[0], 0.62, a[1]);
        esfera(0.11, M.dourado, a[0], 1.32, a[1]);
      }
    })();

    // ---------- castelo de popa + cabine do capitão (estrutura) ----------
    (function estruturaPopa() {
      // Parede frontal da cabine (z=-11,15), com vão da porta no centro.
      caixa(4.75, CASTELO_Y, 0.3, matCasco, -2.925, CASTELO_Y / 2, -11.15);
      caixa(4.75, CASTELO_Y, 0.3, matCasco, 2.925, CASTELO_Y / 2, -11.15);
      caixa(1.1, 0.5, 0.3, matCasco, 0, CASTELO_Y - 0.25, -11.15); // verga da porta
      caixa(10.7, 0.22, 0.42, M.vermelho, 0, CASTELO_Y - 0.05, -11.05);
      caixa(10.7, 0.14, 0.4, M.dourado, 0, 0.35, -11.02);
      // Paredes laterais da cabine (flush com a amurada) e parede da popa.
      [-1, 1].forEach(function (lado) {
        caixa(0.45, CASTELO_Y, 6.05, matCasco, lado * 5.075, CASTELO_Y / 2, -14.02);
        caixa(0.12, 0.3, 6.05, M.madeiraVermelha, lado * 5.33, 1.9, -14.02);
      });
      caixa(10.6, CASTELO_Y, 0.5, matCasco, 0, CASTELO_Y / 2, -16.8);
      caixa(10.7, 0.3, 0.56, M.madeiraVermelha, 0, 2.05, -16.8);
      // Porta aberta para dentro + batente + placa.
      caixa(0.14, 2.15, 0.4, M.madeiraEscura, -0.62, 1.07, -11.15);
      caixa(0.14, 2.15, 0.4, M.madeiraEscura, 0.62, 1.07, -11.15);
      var porta = new THREE.Group();
      porta.position.set(-0.55, 0, -11.3); porta.rotation.y = 1.9;
      navio.add(porta);
      caixa(1.05, 2.08, 0.07, M.madeiraVermelha, 0.52, 1.04, 0, 0, 0, 0, porta);
      caixa(0.8, 0.7, 0.04, M.madeiraEscura, 0.52, 1.55, 0.05, 0, 0, 0, porta);
      caixa(0.8, 0.7, 0.04, M.madeiraEscura, 0.52, 0.55, 0.05, 0, 0, 0, porta);
      esfera(0.07, M.dourado, 0.92, 1.02, 0.09, porta);
      var placa = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.47), matTextura(texPlacaCapitao));
      por(placa, 0, 2.32, -10.97, 0, 0, 0);
      // Janelas acesas: frente da cabine, laterais e popa (fora e dentro).
      function janela(x, y, z, ry, w, h) {
        var g = new THREE.Group();
        g.position.set(x, y, z); g.rotation.y = ry;
        navio.add(g);
        caixa(w + 0.22, h + 0.22, 0.1, M.madeiraEscura, 0, 0, 0, 0, 0, 0, g).castShadow = false;
        caixa(w, h, 0.06, M.vidroAceso, 0, 0, 0.04, 0, 0, 0, g).castShadow = false;
        caixa(0.07, h, 0.08, M.madeiraEscura, 0, 0, 0.06, 0, 0, 0, g).castShadow = false;
        caixa(w, 0.07, 0.08, M.madeiraEscura, 0, 0, 0.06, 0, 0, 0, g).castShadow = false;
        caixa(w + 0.36, 0.11, 0.22, M.madeira, 0, -h / 2 - 0.16, 0.05, 0, 0, 0, g).castShadow = false;
      }
      [-3.1, 3.1].forEach(function (x) { janela(x, 1.55, -10.98, 0, 1.15, 1.25); });
      [-1, 1].forEach(function (lado) {
        janela(lado * 5.32, 1.55, -13.2, lado * Math.PI / 2, 1.0, 1.1);
        janela(lado * 5.32, 1.55, -15.2, lado * Math.PI / 2, 1.0, 1.1);
        janela(lado * 4.83, 1.55, -13.2, -lado * Math.PI / 2, 1.0, 1.1);
        janela(lado * 4.83, 1.55, -15.2, -lado * Math.PI / 2, 1.0, 1.1);
      });
      [-3.6, -1.8, 0, 1.8, 3.6].forEach(function (x) {
        janela(x, 1.45, -17.07, Math.PI, 1.05, 1.2);
        janela(x, 1.45, -16.53, 0, 1.05, 1.2);
      });
      var placaNavio = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), matTextura(texPlacaNavio));
      por(placaNavio, 0, 2.45, -17.12, 0, Math.PI, 0);
      // Balaustrada do castelo: laterais, popa e frente (vãos nas escadas).
      balaustrada(-5.3, -17.05, -5.3, -11.05, CASTELO_Y, 0.72);
      balaustrada(5.3, -11.05, 5.3, -17.05, CASTELO_Y, 0.72);
      balaustrada(5.3, -17.05, -5.3, -17.05, CASTELO_Y, 0.72);
      balaustrada(-3.5, -11.05, 3.5, -11.05, CASTELO_Y, 0.72);
      paredeEntre(-3.5, -11.05, 3.5, -11.05, 0.14, 0.24, M.madeiraEscura, CASTELO_Y);
      [[-5.3, -17.05], [5.3, -17.05], [-5.3, -11.05], [5.3, -11.05], [-3.5, -11.05], [3.5, -11.05]]
        .forEach(function (p) {
          caixa(0.2, 0.95, 0.2, M.madeiraEscura, p[0], CASTELO_Y + 0.47, p[1]);
          esfera(0.11, M.dourado, p[0], CASTELO_Y + 1.02, p[1]);
        });
      // Tapete vermelho da porta da cabine até o mastro principal.
      caixa(1.7, 0.035, 9.6, M.vermelho, 0, 0.02, -6.1);
      caixa(1.86, 0.02, 9.76, M.dourado, 0, 0.008, -6.1);
      caixa(2.6, 0.035, 3.6, M.vermelho, 0, 0.02, -13.9); // tapete da cabine
    })();

    // ---------- escadas (degraus visuais sobre a rampa de alturaEm) ----------
    function escadaCastelo(lado) {
      var xC = lado * ESC_CAST.xCentro;
      var degraus = 11, run = ESC_CAST.zBaixo - ESC_CAST.zTopo;
      for (var i = 0; i < degraus; i++) {
        var f = (i + 0.5) / degraus;
        var z = ESC_CAST.zBaixo - run * f;
        var y = CASTELO_Y * (i + 1) / degraus;
        caixa(1.3, 0.14, run / degraus + 0.06, M.madeira, xC, y - 0.07, z);
        caixa(1.3, y, 0.08, M.madeiraEscura, xC, y / 2 - 0.07, z + run / degraus / 2);
      }
      // Laterais fechadas (longarinas) + corrimão interno.
      [-0.68, 0.68].forEach(function (dx) {
        vigaEntre(v3(xC + dx, 0.25, ESC_CAST.zBaixo + 0.15),
                  v3(xC + dx, CASTELO_Y + 0.25, ESC_CAST.zTopo - 0.1), 0.09, M.madeiraEscura);
      });
      vigaEntre(v3(xC - lado * 0.68, 1.05, ESC_CAST.zBaixo + 0.1),
                v3(xC - lado * 0.68, CASTELO_Y + 1.0, ESC_CAST.zTopo), 0.05, M.madeira);
      for (var p = 0; p <= 3; p++) {
        var f2 = p / 3;
        var pz = ESC_CAST.zBaixo - run * f2, py = CASTELO_Y * f2;
        cilindro(0.04, 0.04, 0.95, M.madeiraEscura, xC - lado * 0.68, py + 0.55, pz, 0, 0, 0, navio, 7);
        esfera(0.07, M.dourado, xC - lado * 0.68, py + 1.06, pz);
      }
    }
    escadaCastelo(-1); escadaCastelo(1);

    // Escotilha aberta: moldura alta, tampas abertas, escada p/ o porão,
    // feixe de luz caindo no porão.
    (function escotilha() {
      var zC = (ESCOT.zIni + ESCOT.zFim) / 2, comp = ESCOT.zFim - ESCOT.zIni;
      [-1, 1].forEach(function (lado) {
        caixa(0.24, 0.42, comp + 0.24, M.madeiraEscura, lado * (ESCOT.meiaLarg + 0.1), 0.21, zC);
        caixa(0.3, 0.1, comp + 0.3, M.madeira, lado * (ESCOT.meiaLarg + 0.1), 0.46, zC);
        // Tampa gradeada aberta, encostada na lateral.
        var tampa = new THREE.Group();
        tampa.position.set(lado * (ESCOT.meiaLarg + 0.22), 0.42, zC);
        tampa.rotation.z = lado * 1.25;
        navio.add(tampa);
        caixa(0.08, 1.5, comp, M.madeira, lado * 0.75, 0, 0, 0, 0, 0, tampa);
        for (var gi = -5; gi <= 5; gi++) {
          caixa(0.1, 1.5, 0.13, M.madeiraEscura, lado * 0.75, 0, gi * comp / 11, 0, 0, 0, tampa);
        }
      });
      caixa(2 * ESCOT.meiaLarg + 0.44, 0.42, 0.24, M.madeiraEscura, 0, 0.21, ESCOT.zFim + 0.1);
      caixa(2 * ESCOT.meiaLarg + 0.5, 0.1, 0.3, M.madeira, 0, 0.46, ESCOT.zFim + 0.1);
      // Degraus da escada central.
      var degraus = 12;
      for (var i = 0; i < degraus; i++) {
        var f = (i + 0.5) / degraus;
        var z = ESCOT.zIni + comp * f;
        var y = PORAO_Y * (i + 1) / degraus;
        caixa(1.5, 0.13, comp / degraus + 0.05, M.madeira, 0, y - 0.065, z).castShadow = false;
      }
      [-0.82, 0.82].forEach(function (dx) {
        vigaEntre(v3(dx, 0.75, ESCOT.zIni - 0.25), v3(dx, PORAO_Y + 0.95, ESCOT.zFim + 0.15), 0.045, M.madeira);
        vigaEntre(v3(dx, -0.1, ESCOT.zIni), v3(dx, PORAO_Y + 0.15, ESCOT.zFim), 0.08, M.madeiraEscura);
        cilindro(0.05, 0.05, 0.85, M.madeiraEscura, dx, 0.42, ESCOT.zIni - 0.2, 0, 0, 0, navio, 7);
        esfera(0.075, M.dourado, dx, 0.9, ESCOT.zIni - 0.2);
      });
      // Luz do pôr do sol entrando pela escotilha.
      var feixe = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 4.6),
        new THREE.MeshBasicMaterial({
          color: 0xffb066, transparent: true, opacity: 0.13,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
        }));
      feixe.position.set(0, -1.3, zC + 0.7);
      feixe.rotation.x = 0.62;
      navio.add(feixe);
    })();

    // ---------- mastros, vergas, velas e cordames ----------
    var cordas = [];
    function corda(a, b) { cordas.push(a, b); }
    function vela(largura, altura, x, yTopo, z) {
      var geo = new THREE.PlaneGeometry(largura, altura, 14, 9);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var px = pos.getX(i), py = pos.getY(i);
        var u = px / largura + 0.5, v = py / altura + 0.5;
        pos.setX(i, px * (0.86 + 0.14 * v));
        pos.setY(i, py + Math.sin(u * Math.PI) * (1 - v) * 0.24);
        pos.setZ(i, Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * 0.7);
      }
      geo.computeVertexNormals();
      var m = new THREE.Mesh(geo, matVela);
      m.castShadow = true; m.receiveShadow = false;
      m.position.set(x, yTopo - altura / 2, z);
      navio.add(m);
      animados.velas.push({ mesh: m, fase: util.aleatorio(0, 6) });
      return m;
    }
    function velaTriangular(a, b, c, barriga) {
      var centro = v3((a.x + b.x + c.x) / 3 + (barriga || 0.45), (a.y + b.y + c.y) / 3, (a.z + b.z + c.z) / 3);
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
    // Mastro com base, vergas, velas, escotas e enxárcias (escadas de corda).
    function mastro(z, yBase, altura, vergas, andarColisor) {
      cilindro(0.14, 0.27, altura, M.madeiraEscura, 0, yBase + altura / 2, z, 0, 0, 0, navio, 10);
      cilindro(0.48, 0.62, 0.6, M.madeira, 0, yBase + 0.3, z, 0, 0, 0, navio, 8);
      toro(0.4, 0.08, M.corda, 0, yBase + 0.68, z, Math.PI / 2, 0, 0);
      colisor(0, z, 0.78, andarColisor);
      vergas.forEach(function (vg) {
        cilindro(0.06, 0.06, vg.largura + 0.8, M.madeiraEscura, 0, vg.y, z, 0, 0, Math.PI / 2, navio, 8);
        esfera(0.1, M.madeiraEscura, -(vg.largura + 0.8) / 2, vg.y, z);
        esfera(0.1, M.madeiraEscura, (vg.largura + 0.8) / 2, vg.y, z);
        vela(vg.largura, vg.alturaVela, 0, vg.y - 0.06, z + 0.18);
        corda(v3(-vg.largura * 0.44, vg.y - vg.alturaVela + 0.15, z + 0.22), v3(-5.05, yBase + 1.1, z - 2.0));
        corda(v3(vg.largura * 0.44, vg.y - vg.alturaVela + 0.15, z + 0.22), v3(5.05, yBase + 1.1, z - 2.0));
        corda(v3(-(vg.largura + 0.8) / 2, vg.y, z), v3(0, Math.min(yBase + altura - 0.2, vg.y + 2.6), z));
        corda(v3((vg.largura + 0.8) / 2, vg.y, z), v3(0, Math.min(yBase + altura - 0.2, vg.y + 2.6), z));
      });
      [-1, 1].forEach(function (lado) {
        var topo = v3(0, yBase + altura - 1.9, z);
        var bases = [v3(lado * 5.1, yBase + 1.15, z - 1.9), v3(lado * 5.1, yBase + 1.15, z + 1.9)];
        bases.forEach(function (b) { corda(topo, b); });
        for (var i = 1; i <= 8; i++) {
          var f = i / 9;
          corda(v3(topo.x + (bases[0].x - topo.x) * f, topo.y + (bases[0].y - topo.y) * f, topo.z + (bases[0].z - topo.z) * f),
                v3(topo.x + (bases[1].x - topo.x) * f, topo.y + (bases[1].y - topo.y) * f, topo.z + (bases[1].z - topo.z) * f));
        }
      });
      return { z: z, yBase: yBase, altura: altura, topo: yBase + altura };
    }
    var mastroPrincipal = mastro(-0.5, 0, 15, [
      { y: 7.2, largura: 7.6, alturaVela: 3.6 },
      { y: 10.6, largura: 5.9, alturaVela: 2.9 },
      { y: 13.2, largura: 4.1, alturaVela: 2.1 }
    ], 'conves');
    var mastroProa = mastro(10, 0, 13, [
      { y: 6.6, largura: 6.6, alturaVela: 3.3 },
      { y: 9.7, largura: 5.0, alturaVela: 2.6 },
      { y: 12.0, largura: 3.4, alturaVela: 1.9 }
    ], 'conves');
    var mastroMezena = mastro(-14.6, CASTELO_Y, 10.5, [
      { y: CASTELO_Y + 6.4, largura: 4.6, alturaVela: 2.7 }
    ], 'castelo');
    // Mastros continuam pelo porão/cabine até a quilha (postes internos).
    cilindro(0.2, 0.26, 2.7, M.madeiraEscura, 0, -1.35, -0.5, 0, 0, 0, navio, 9).castShadow = false;
    colisor(0, -0.5, 0.5, 'porao');
    cilindro(0.18, 0.24, 2.7, M.madeiraEscura, 0, -1.35, 10, 0, 0, 0, navio, 9).castShadow = false;
    colisor(0, 10, 0.48, 'porao');
    cilindro(0.17, 0.22, CASTELO_Y, M.madeiraEscura, 0, CASTELO_Y / 2, -14.6, 0, 0, 0, navio, 9).castShadow = false;
    colisor(0, -14.6, 0.5, 'conves'); // poste na cabine
    // Cestos da gávea.
    [[-0.5, 11.9], [10, 10.9]].forEach(function (g) {
      cilindro(0.78, 0.52, 0.8, M.madeira, 0, g[1], g[0], 0, 0, 0, navio, 12);
      toro(0.78, 0.055, M.madeiraEscura, 0, g[1] + 0.42, g[0], Math.PI / 2, 0, 0);
      cilindro(0.58, 0.58, 0.09, M.madeiraEscura, 0, g[1] - 0.42, g[0], 0, 0, 0, navio, 12);
    });
    // Gurupés + bujarronas + estais.
    vigaEntre(v3(0, 0.7, 15.6), v3(0, 3.4, 21.2), 0.11, M.madeiraEscura);
    velaTriangular(v3(0, 3.15, 20.7), v3(0, 12.4, 10.1), v3(0, 4.0, 10.2));
    velaTriangular(v3(0, 2.2, 18.6), v3(0, 9.9, 10.1), v3(0, 3.2, 10.25), 0.35);
    velaTriangular(v3(0, 14.3, -0.4), v3(0, 12.2, 10), v3(0, 4.6, -0.25));
    // Vela latina da mezena (verga inclinada).
    vigaEntre(v3(0, CASTELO_Y + 2.2, -13.2), v3(0, CASTELO_Y + 8.6, -16.9), 0.06, M.madeiraEscura);
    velaTriangular(v3(0, CASTELO_Y + 2.35, -13.35), v3(0, CASTELO_Y + 8.45, -16.75),
                   v3(0, CASTELO_Y + 2.5, -16.9), 0.55);
    corda(v3(0, 15, -0.5), v3(0, 13, 10));
    corda(v3(0, 13, 10), v3(0, 3.4, 21.2));
    corda(v3(0, 15, -0.5), v3(0, CASTELO_Y + 10.5, -14.6));
    corda(v3(0, 15, -0.5), v3(-4.6, CASTELO_Y + 0.9, -16.7));
    corda(v3(0, 15, -0.5), v3(4.6, CASTELO_Y + 0.9, -16.7));
    corda(v3(0, CASTELO_Y + 10.5, -14.6), v3(-4.8, CASTELO_Y + 0.9, -16.8));
    corda(v3(0, CASTELO_Y + 10.5, -14.6), v3(4.8, CASTELO_Y + 0.9, -16.8));
    corda(v3(0, 3.4, 21.2), v3(-2.4, 0.8, 15.9));
    corda(v3(0, 3.4, 21.2), v3(2.4, 0.8, 15.9));
    corda(v3(0, 3.4, 21.2), v3(0, -1.6, 16.9));
    var linhasCordas = new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(cordas),
      new THREE.LineBasicMaterial({ color: 0x3d2c1c, transparent: true, opacity: 0.85 }));
    navio.add(linhasCordas);

    // Bandeira pirata + flâmulas.
    function bandeiraTremulante(largura, altura, mat, x, y, z) {
      var geo = new THREE.PlaneGeometry(largura, altura, 18, 8);
      geo.translate(largura / 2, 0, 0);
      var base = geo.attributes.position.array.slice();
      var m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.userData.animado = true; // vértices ondulam: fora da fusão de estáticos
      m.position.set(x, y, z);
      m.rotation.y = Math.PI / 2;
      navio.add(m);
      return { geo: geo, base: base };
    }
    cilindro(0.04, 0.04, 1.7, M.madeiraEscura, 0, 15.7, -0.5, 0, 0, 0, navio, 7);
    esfera(0.1, M.dourado, 0, 16.6, -0.5);
    var bandeiraPirata = bandeiraTremulante(2.1, 1.25,
      matTextura(texBandeira, { side: THREE.DoubleSide, roughness: 0.95 }), 0, 15.95, -0.5);
    cilindro(0.035, 0.035, 1.3, M.madeiraEscura, 0, 13.5, 10, 0, 0, 0, navio, 7);
    var flamulaProa = bandeiraTremulante(1.4, 0.34,
      util.mat(0xb23a3a, { side: THREE.DoubleSide, roughness: 0.95 }), 0, 13.85, 10);
    cilindro(0.035, 0.035, 1.2, M.madeiraEscura, 0, CASTELO_Y + 10.9, -14.6, 0, 0, 0, navio, 7);
    var flamulaMezena = bandeiraTremulante(1.25, 0.3,
      util.mat(0xe9b44c, { side: THREE.DoubleSide, roughness: 0.95 }), 0, CASTELO_Y + 11.2, -14.6);
    // Bandeirinhas de festa entre os mastros.
    var coresFesta = [0xc94f4f, 0xe9b44c, 0x3f8f7a, 0xf3e5c8, 0x4f7ec9, 0xd97b4f];
    var formaTriangulo = new THREE.Shape();
    formaTriangulo.moveTo(-0.19, 0); formaTriangulo.lineTo(0.19, 0); formaTriangulo.lineTo(0, -0.46); formaTriangulo.closePath();
    var geoBandeirinha = new THREE.ShapeGeometry(formaTriangulo);
    var matsFesta = coresFesta.map(function (c) {
      return util.mat(c, { side: THREE.DoubleSide, roughness: 0.95 });
    });
    function cordaoDeFesta(a, b, quantidade, flecha) {
      var pontos = [];
      for (var i = 0; i <= quantidade; i++) {
        var f = i / quantidade;
        var p = v3(a.x + (b.x - a.x) * f,
                   a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * flecha,
                   a.z + (b.z - a.z) * f);
        pontos.push(p);
        if (i > 0 && i < quantidade) {
          var flag = new THREE.Mesh(geoBandeirinha, matsFesta[i % matsFesta.length]);
          flag.position.copy(p);
          flag.rotation.y = Math.PI / 2;
          navio.add(flag);
          animados.bandeirinhas.push({ mesh: flag, fase: util.aleatorio(0, 6) });
        }
      }
      navio.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pontos),
        new THREE.LineBasicMaterial({ color: 0x3d2c1c, transparent: true, opacity: 0.8 })));
    }
    cordaoDeFesta(v3(0, 14.6, -0.5), v3(0, 12.7, 10), 13, 0.95);
    cordaoDeFesta(v3(0, 14.6, -0.5), v3(0, CASTELO_Y + 10.2, -14.6), 15, 1.3);
    cordaoDeFesta(v3(0, 12.7, 10), v3(0, 3.3, 20.9), 11, 0.8);

    // Figura de proa: dragão dourado de primitivas sob o gurupés.
    (function figuraProa() {
      var g = new THREE.Group();
      g.position.set(0, 0, 16.55);
      navio.add(g);
      // Pescoço curvado subindo da proa.
      cilindro(0.3, 0.46, 1.7, M.dourado, 0, 0.15, 0.15, 0.55, 0, 0, g, 10);
      cilindro(0.24, 0.32, 1.15, M.dourado, 0, 0.95, 0.62, 0.95, 0, 0, g, 10);
      toro(0.42, 0.1, M.vermelho, 0, -0.35, -0.05, 0.5, 0, 0, g);
      // Cabeça: crânio, focinho, mandíbula, chifres, olhos, crista.
      esfera(0.34, M.dourado, 0, 1.42, 1.05, g, 0.85, 0.9, 1.15);
      caixa(0.34, 0.26, 0.72, M.dourado, 0, 1.36, 1.55, 0, 0, 0, g);
      caixa(0.3, 0.12, 0.66, M.madeiraVermelha, 0, 1.16, 1.52, 0.18, 0, 0, g);
      cone(0.09, 0.34, M.branco, -0.13, 1.14, 1.78, Math.PI, 0, 0, g, 6);
      cone(0.09, 0.34, M.branco, 0.13, 1.14, 1.78, Math.PI, 0, 0, g, 6);
      [-1, 1].forEach(function (lado) {
        cone(0.09, 0.72, M.creme, lado * 0.22, 1.78, 0.82, -0.85, 0, lado * 0.35, g, 7);
        esfera(0.075, util.mat(0xc23b4e, { emissive: 0x7a1220, emissiveIntensity: 1.1, roughness: 0.3 }),
          lado * 0.24, 1.55, 1.28, g);
        // Asas abertas para trás.
        var asa = cone(0.55, 1.9, M.madeiraVermelha, lado * 0.85, 0.95, 0.1, 0, 0, lado * 1.95, g, 8);
        asa.scale.z = 0.22;
        var asa2 = cone(0.4, 1.35, M.dourado, lado * 0.7, 0.55, -0.05, 0, 0, lado * 2.25, g, 8);
        asa2.scale.z = 0.22;
        // Garras segurando a proa.
        cilindro(0.09, 0.13, 0.85, M.dourado, lado * 0.42, -0.15, 0.45, 0.7, 0, lado * 0.5, g, 8);
        cone(0.07, 0.3, M.creme, lado * 0.62, -0.52, 0.72, 2.4, 0, 0, g, 6);
      });
      for (var ci = 0; ci < 4; ci++) { // crista dorsal
        cone(0.11, 0.42 - ci * 0.06, M.vermelho, 0, 1.72 - ci * 0.34, 0.78 - ci * 0.3, -0.5, 0, 0, g, 6);
      }
      toro(0.3, 0.08, M.dourado, 0, -0.72, 0.25, 0.6, 0, 0, g); // cauda enrolada
    })();

    // ---------- canhões ----------
    function canhao(x, yBase, z, lado, escala, andar) {
      var g = new THREE.Group();
      g.position.set(x, yBase, z);
      g.rotation.y = lado > 0 ? 0 : Math.PI;
      g.scale.setScalar(escala);
      navio.add(g);
      var semSombra = (andar === 'porao');
      var partes = [];
      partes.push(caixa(1.15, 0.36, 0.68, M.madeira, 0, 0.5, 0, 0, 0, 0, g));
      partes.push(caixa(0.85, 0.34, 0.54, M.madeiraEscura, -0.05, 0.78, 0, 0, 0, 0.1, g));
      [-0.4, 0.4].forEach(function (wz) {
        [-0.42, 0.42].forEach(function (wx) {
          partes.push(cilindro(0.23, 0.23, 0.11, M.madeiraEscura, wx, 0.23, wz, Math.PI / 2, 0, 0, g, 12));
        });
      });
      partes.push(cilindro(0.14, 0.21, 1.95, M.ferro, 0.45, 0.9, 0, 0, 0, -Math.PI / 2 + 0.045, g, 14));
      partes.push(cilindro(0.185, 0.185, 0.18, M.ferroClaro, 1.36, 0.95, 0, 0, 0, Math.PI / 2, g, 14));
      partes.push(cilindro(0.12, 0.12, 0.1, M.preto, 1.46, 0.955, 0, 0, 0, Math.PI / 2, g, 14));
      partes.push(toro(0.21, 0.04, M.ferroClaro, -0.3, 0.87, 0, 0, Math.PI / 2, 0, g));
      partes.push(toro(0.18, 0.035, M.ferroClaro, 0.85, 0.93, 0, 0, Math.PI / 2, 0, g));
      partes.push(esfera(0.12, M.ferro, -0.58, 0.86, 0, g));
      if (semSombra) partes.forEach(function (p) { p.castShadow = false; });
      colisor(x, z, 0.88 * escala, andar);
      return g;
    }
    CANHOES_CONVES_Z.forEach(function (z) {
      [-1, 1].forEach(function (lado) {
        canhao(lado * 4.35, 0, z, lado, 1, 'conves');
        // Moldura da portinhola na amurada.
        caixa(0.1, 0.78, 0.82, M.madeiraEscura, lado * 5.22, 0.92, z);
        caixa(0.12, 0.62, 0.66, M.preto, lado * 5.2, 0.92, z);
      });
    });
    pilhaBalas(3.35, 0, -3.7); pilhaBalas(-3.35, 0, 3.2); pilhaBalas(3.35, 0, 6.9);
    colisor(3.35, -3.7, 0.55, 'conves'); colisor(-3.35, 3.2, 0.55, 'conves'); colisor(3.35, 6.9, 0.55, 'conves');
    // Fileira do porão com portinholas acesas e feixes de luz.
    var CANHOES_PORAO_Z = [-12.5, -8.5, -4.5, -0.5, 3.5, 7.5];
    CANHOES_PORAO_Z.forEach(function (z) {
      [-1, 1].forEach(function (lado) {
        canhao(lado * 3.95, PORAO_Y, z, lado, 0.92, 'porao');
        var disco = new THREE.Mesh(new THREE.CircleGeometry(0.34, 18),
          new THREE.MeshBasicMaterial({ color: 0xffc98a }));
        disco.position.set(lado * 4.98, PORAO_Y + 1.25, z);
        disco.rotation.y = lado > 0 ? -Math.PI / 2 : Math.PI / 2;
        navio.add(disco);
        toro(0.36, 0.05, M.madeiraEscura, lado * 4.96, PORAO_Y + 1.25, z, 0, Math.PI / 2, 0).castShadow = false;
        // Aro externo da portinhola: do mar, o cano sai de um aro no
        // costado, não do casco liso (o disco aceso fica só por dentro).
        toro(0.36, 0.05, M.madeiraEscura, lado * 5.14, PORAO_Y + 1.25, z, 0, Math.PI / 2, 0).castShadow = false;
        var feixe = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.62),
          new THREE.MeshBasicMaterial({
            color: 0xffa95e, transparent: true, opacity: 0.12,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
          }));
        feixe.position.set(lado * 3.75, PORAO_Y + 0.95, z);
        feixe.rotation.z = lado * 0.42;
        feixe.rotation.y = Math.PI / 2;
        navio.add(feixe);
      });
    });
    pilhaBalas(2.95, PORAO_Y, -6.5); pilhaBalas(-2.95, PORAO_Y, 1.5); pilhaBalas(2.95, PORAO_Y, 5.5);
    colisor(2.95, -6.5, 0.55, 'porao'); colisor(-2.95, 1.5, 0.55, 'porao'); colisor(2.95, 5.5, 0.55, 'porao');

    // ---------- timão e castelo ----------
    var rodaTimao;
    (function timao() {
      caixa(0.8, 1.0, 0.6, M.madeiraEscura, 0, CASTELO_Y + 0.5, -12.55);
      caixa(1.0, 0.15, 0.85, M.madeira, 0, CASTELO_Y + 0.08, -12.55);
      cilindro(0.1, 0.1, 0.8, M.ferro, 0, CASTELO_Y + 1.42, -12.62, Math.PI / 2, 0, 0);
      rodaTimao = new THREE.Group();
      rodaTimao.position.set(0, CASTELO_Y + 1.42, -12.25);
      navio.add(rodaTimao);
      toro(0.72, 0.06, M.madeira, 0, 0, 0, 0, 0, 0, rodaTimao);
      toro(0.34, 0.045, M.madeiraEscura, 0, 0, 0, 0, 0, 0, rodaTimao);
      cilindro(0.15, 0.15, 0.22, M.dourado, 0, 0, 0, Math.PI / 2, 0, 0, rodaTimao, 12);
      for (var i = 0; i < 8; i++) {
        var ang = i * Math.PI / 4;
        cilindro(0.04, 0.04, 1.9, M.madeira, 0, 0, 0, 0, 0, ang, rodaTimao, 7);
        esfera(0.07, M.madeiraClara, Math.sin(ang) * 0.95, Math.cos(ang) * 0.95, 0, rodaTimao);
      }
      colisor(0, -12.45, 0.9, 'castelo');
      // Bitácula com bússola ao lado do timão + sino do castelo.
      caixa(0.42, 1.05, 0.42, M.madeiraEscura, 1.25, CASTELO_Y + 0.53, -12.45);
      cilindro(0.2, 0.24, 0.22, M.dourado, 1.25, CASTELO_Y + 1.16, -12.45, 0, 0, 0, navio, 12);
      esfera(0.15, M.vidroAceso, 1.25, CASTELO_Y + 1.3, -12.45);
      colisor(1.25, -12.45, 0.42, 'castelo');
      caixa(0.1, 0.85, 0.1, M.madeiraEscura, -1.35, CASTELO_Y + 0.43, -11.7);
      caixa(0.1, 0.85, 0.1, M.madeiraEscura, -0.85, CASTELO_Y + 0.43, -11.7);
      caixa(0.75, 0.1, 0.12, M.madeiraEscura, -1.1, CASTELO_Y + 0.9, -11.7);
      cilindro(0.17, 0.32, 0.45, M.dourado, -1.1, CASTELO_Y + 0.6, -11.7, 0, 0, 0, navio, 14);
      colisor(-1.1, -11.7, 0.45, 'castelo');
      // Bancos e barril do castelo.
      caixa(1.9, 0.14, 0.5, M.madeira, -3.4, CASTELO_Y + 0.48, -16.1);
      caixa(1.9, 0.42, 0.42, M.madeiraEscura, -3.4, CASTELO_Y + 0.21, -16.1);
      colisor(-3.4, -16.1, 0.85, 'castelo');
      barril(3.9, CASTELO_Y, -15.9); barril(3.15, CASTELO_Y, -16.25, 0.85);
      colisor(3.6, -16.05, 0.8, 'castelo');
      caixa(2.2, 0.035, 2.6, M.vermelho, 0, CASTELO_Y + 0.02, -13.4);
    })();

    // ---------- baú do tesouro (reutilizado no convés, cabine e porão) ----------
    function bau(x, yBase, z, rotY, escala) {
      var g = new THREE.Group();
      g.position.set(x, yBase, z); g.rotation.y = rotY; g.scale.setScalar(escala || 1);
      navio.add(g);
      caixa(0.95, 0.5, 0.6, M.madeiraEscura, 0, 0.25, 0, 0, 0, 0, g);
      caixa(0.85, 0.14, 0.5, M.ouroBrilho, 0, 0.52, 0, 0, 0, 0, g);
      for (var i = 0; i < 9; i++) {
        cilindro(0.07, 0.07, 0.025, M.ouroBrilho,
          util.aleatorio(-0.34, 0.34), 0.6, util.aleatorio(-0.18, 0.18), 0, 0, 0, g, 10);
      }
      esfera(0.09, util.mat(0xc23b4e, { roughness: 0.2, emissive: 0x5e1220, emissiveIntensity: 0.8 }), 0.18, 0.62, 0.05, g);
      esfera(0.07, util.mat(0x2e8f7a, { roughness: 0.2, emissive: 0x0d3d31, emissiveIntensity: 0.8 }), -0.2, 0.62, -0.08, g);
      var tampa = new THREE.Group();
      tampa.position.set(0, 0.5, -0.3); tampa.rotation.x = -1.85;
      g.add(tampa);
      var tampaMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.31, 0.31, 0.95, 14, 1, false, 0, Math.PI), M.madeiraEscura);
      tampaMesh.rotation.z = Math.PI / 2;
      tampaMesh.position.set(0, 0, 0.3);
      tampaMesh.castShadow = true;
      tampa.add(tampaMesh);
      [-0.32, 0.32].forEach(function (bx) { caixa(0.1, 0.52, 0.64, M.ferro, bx, 0.25, 0, 0, 0, 0, g); });
      caixa(0.2, 0.26, 0.08, M.dourado, 0, 0.42, 0.32, 0, 0, 0, g);
      return g;
    }
    // Mesinha de mapas (convés e cabine).
    function mesaMapa(x, yBase, z, rotY) {
      var g = new THREE.Group();
      g.position.set(x, yBase, z); g.rotation.y = rotY;
      navio.add(g);
      caixa(1.5, 0.09, 1.0, M.madeira, 0, 0.84, 0, 0, 0, 0, g);
      [[-0.64, -0.38], [0.64, -0.38], [-0.64, 0.38], [0.64, 0.38]].forEach(function (p) {
        caixa(0.1, 0.84, 0.1, M.madeiraEscura, p[0], 0.42, p[1], 0, 0, 0, g);
      });
      var mapa = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), matTextura(texMapa));
      por(mapa, -0.08, 0.89, 0, -Math.PI / 2, 0, 0.06, g);
      mapa.castShadow = false;
      cilindro(0.06, 0.06, 0.85, M.creme, 0.52, 0.95, 0.26, Math.PI / 2, 0, 0.3, g, 10);
      toro(0.065, 0.016, M.vermelho, 0.52, 0.95, 0.26, 0, 0.3, 0, g);
      cilindro(0.055, 0.055, 0.7, M.creme, -0.55, 0.94, -0.34, 0, 0, Math.PI / 2, g, 10);
      cilindro(0.13, 0.13, 0.045, M.dourado, 0.55, 0.91, -0.3, 0, 0, 0, g, 16);
      caixa(0.025, 0.025, 0.2, M.vermelho, 0.55, 0.94, -0.3, 0, 0.6, 0, g);
      cilindro(0.08, 0.06, 0.16, M.madeiraClara, -0.62, 0.97, 0.34, 0, 0, 0, g, 10);
      cilindro(0.055, 0.08, 0.38, M.verdeGarrafa, 0.68, 1.08, 0.05, 0, 0, 0, g, 10);
      cilindro(0.02, 0.04, 0.18, M.verdeGarrafa, 0.68, 1.35, 0.05, 0, 0, 0, g, 8);
      return g;
    }

    // ---------- convés: cabrestante, bombas, carga e miudezas ----------
    (function convesProps() {
      // Cabrestante da proa.
      cilindro(0.42, 0.58, 1.1, M.madeira, 0, 0.55, 13.15, 0, 0, 0, navio, 10);
      cilindro(0.62, 0.62, 0.14, M.madeiraEscura, 0, 1.16, 13.15, 0, 0, 0, navio, 10);
      cilindro(0.5, 0.5, 0.12, M.madeiraEscura, 0, 0.06, 13.15, 0, 0, 0, navio, 10);
      for (var bi = 0; bi < 4; bi++) {
        var ba = bi * Math.PI / 2 + 0.4;
        vigaEntre(v3(Math.cos(ba) * 0.25, 0.95, 13.15 + Math.sin(ba) * 0.25),
                  v3(Math.cos(ba) * 1.3, 0.95, 13.15 + Math.sin(ba) * 1.3), 0.045, M.madeiraClara);
      }
      colisor(0, 13.15, 0.95, 'conves');
      // Escotilha da proa fechada com grade (dá para andar por cima).
      caixa(2.0, 0.3, 2.0, M.madeiraEscura, 0, 0.15, 11.55);
      caixa(1.7, 0.08, 1.7, M.preto, 0, 0.32, 11.55);
      for (var gi = -3; gi <= 3; gi++) {
        caixa(1.7, 0.07, 0.14, M.madeira, 0, 0.38, 11.55 + gi * 0.24);
        caixa(0.14, 0.07, 1.7, M.madeira, gi * 0.24, 0.42, 11.55);
      }
      // Bombas de porão ao lado do mastro principal.
      [-1.7, 1.7].forEach(function (px) {
        cilindro(0.16, 0.2, 1.05, M.madeira, px, 0.53, -2.3, 0, 0, 0, navio, 9);
        vigaEntre(v3(px, 1.05, -2.3), v3(px * 1.45, 1.35, -2.3), 0.04, M.ferro);
        cilindro(0.07, 0.07, 0.4, M.ferroClaro, px, 0.75, -2.05, Math.PI / 2.4, 0, 0, navio, 8);
        colisor(px, -2.3, 0.42, 'conves');
      });
      // Carga no convés: barris e caixotes (instanciados).
      barril(-3.6, 0, 12.3); barril(-2.85, 0, 12.75); barril(-3.25, 0.84, 12.5);
      colisor(-3.25, 12.5, 0.95, 'conves');
      caixote(3.4, 0, 12.2, 1.05, 0.15); caixote(3.45, 1.05, 12.15, 0.75, -0.2); caixote(2.45, 0, 12.8, 0.7, 0.5);
      colisor(3.4, 12.2, 0.9, 'conves'); colisor(2.45, 12.8, 0.55, 'conves');
      barril(-2.75, 0, -9.75); barril(-2.05, 0, -10.15, 0.9);
      colisor(-2.45, -9.95, 0.8, 'conves');
      caixote(2.75, 0, -9.9, 0.9, -0.12); caixote(2.8, 0.9, -9.85, 0.62, 0.3);
      colisor(2.75, -9.9, 0.75, 'conves');
      barril(-4.35, 0, -8.6, 0.92); colisor(-4.35, -8.6, 0.5, 'conves');
      caixote(-3.9, 0, 7.6, 0.85, 0.2); colisor(-3.9, 7.6, 0.65, 'conves');
      barril(4.3, 0, -7.3, 0.92); colisor(4.3, -7.3, 0.5, 'conves');
      // Baú e mesa de mapas perto da cabine.
      bau(-2.35, 0, -8.65, 0.35, 1);
      colisor(-2.35, -8.65, 0.72, 'conves');
      mesaMapa(2.15, 0, -8.75, -0.25);
      colisor(2.15, -8.75, 0.85, 'conves');
      // Rolos de corda e balde.
      toro(0.48, 0.1, M.corda, -2.0, 0.1, 8.9, Math.PI / 2, 0, 0);
      toro(0.37, 0.09, M.corda, -2.0, 0.27, 8.9, Math.PI / 2, 0, 0);
      toro(0.44, 0.1, M.corda, 2.2, 0.1, -4.1, Math.PI / 2, 0, 0);
      cilindro(0.23, 0.17, 0.38, M.madeira, -1.8, 0.19, -6.9, 0, 0, 0, navio, 12);
      toro(0.23, 0.022, M.ferro, -1.8, 0.38, -6.9, Math.PI / 2, 0, 0);
      // Âncora pendurada no costado da proa (boreste).
      var g = new THREE.Group();
      g.position.set(5.05, -0.7, 12.6);
      g.rotation.z = 0.1;
      navio.add(g);
      cilindro(0.06, 0.06, 1.8, M.ferro, 0, 0, 0, 0, 0, 0, g, 8);
      caixa(0.09, 0.09, 1.15, M.madeiraEscura, 0, 0.75, 0, 0, 0, 0, g);
      toro(0.17, 0.04, M.ferro, 0, 1.05, 0, 0, Math.PI / 2, 0, g);
      [-1, 1].forEach(function (s) {
        vigaEntre(v3(0, -0.85, 0), v3(0, -0.42, s * 0.68), 0.06, M.ferro, g);
        cone(0.2, 0.42, M.ferro, 0, -0.34, s * 0.76, s * 2.4, 0, 0, g, 4);
      });
    })();

    // ---------- cabine do capitão (interior) ----------
    (function cabineInterior() {
      mesaMapa(-2.35, 0, -13.95, 0.18);
      colisor(-2.35, -13.95, 1.05, 'conves');
      // Cadeira do capitão.
      var cadeira = new THREE.Group();
      cadeira.position.set(-2.35, 0, -12.75); cadeira.rotation.y = Math.PI + 0.18;
      navio.add(cadeira);
      caixa(0.62, 0.09, 0.58, M.madeiraVermelha, 0, 0.52, 0, 0, 0, 0, cadeira);
      caixa(0.62, 0.95, 0.09, M.madeiraVermelha, 0, 1.05, -0.27, 0, 0, 0, cadeira);
      caixa(0.5, 0.6, 0.05, M.vermelho, 0, 1.08, -0.21, 0, 0, 0, cadeira);
      [[-0.26, -0.23], [0.26, -0.23], [-0.26, 0.23], [0.26, 0.23]].forEach(function (p) {
        caixa(0.08, 0.52, 0.08, M.madeiraEscura, p[0], 0.26, p[1], 0, 0, 0, cadeira);
      });
      colisor(-2.35, -12.75, 0.45, 'conves');
      // Cama encostada na popa, com cobertor vermelho e cortina.
      caixa(2.3, 0.42, 1.25, M.madeiraEscura, 3.15, 0.21, -15.55);
      caixa(2.15, 0.24, 1.12, M.colchao, 3.15, 0.54, -15.55);
      caixa(1.45, 0.14, 1.16, M.vermelho, 3.5, 0.66, -15.55);
      caixa(0.55, 0.16, 0.8, M.branco, 2.35, 0.72, -15.55);
      caixa(0.12, 1.15, 1.25, M.madeiraEscura, 2.02, 0.85, -15.55);
      caixa(0.12, 0.8, 1.25, M.madeiraEscura, 4.28, 0.65, -15.55);
      colisor(3.15, -15.55, 1.2, 'conves');
      bau(-3.85, 0, -15.65, 0.5, 1.1);
      colisor(-3.85, -15.65, 0.75, 'conves');
      // Estante de livros na parede esquerda.
      caixa(0.34, 1.9, 1.7, M.madeiraEscura, -4.62, 0.95, -12.7);
      var coresLivro = [0x8e2f32, 0x2e5e6b, 0xc9973f, 0x3f6b3a, 0x5b3a6e, 0xb25a30];
      for (var pr = 0; pr < 3; pr++) {
        caixa(0.06, 0.06, 1.55, M.madeira, -4.42, 0.45 + pr * 0.55, -12.7);
        for (var lv = 0; lv < 7; lv++) {
          caixa(0.2, 0.36 + (lv % 3) * 0.05, 0.13,
            util.mat(coresLivro[(pr * 7 + lv) % coresLivro.length], { roughness: 0.9 }),
            -4.48, 0.68 + pr * 0.55, -13.32 + lv * 0.2).castShadow = false;
        }
      }
      colisor(-4.55, -12.7, 0.7, 'conves');
      // Guarda-roupa e globo terrestre.
      caixa(0.5, 2.0, 1.3, M.madeira, 4.55, 1.0, -12.65);
      caixa(0.06, 1.7, 0.55, M.madeiraEscura, 4.28, 1.0, -12.95);
      caixa(0.06, 1.7, 0.55, M.madeiraEscura, 4.28, 1.0, -12.35);
      esfera(0.055, M.dourado, 4.24, 1.0, -12.7);
      colisor(4.5, -12.65, 0.75, 'conves');
      cilindro(0.07, 0.16, 0.85, M.madeiraEscura, 1.95, 0.43, -12.55, 0, 0, 0, navio, 9);
      var globo = esfera(0.42, util.mat(0x3a7ca5, { roughness: 0.6 }), 1.95, 1.28, -12.55);
      globo.rotation.z = 0.41;
      esfera(0.43, util.mat(0x6b9e57, { roughness: 0.8 }), 1.82, 1.42, -12.3, navio, 0.55, 0.4, 0.55);
      toro(0.46, 0.025, M.dourado, 1.95, 1.28, -12.55, 0, 0, 0.41);
      colisor(1.95, -12.55, 0.52, 'conves');
      // Mapa grande na parede + garrafas e candelabro sobre um aparador.
      var mapaParede = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.25), matTextura(texMapa));
      por(mapaParede, -1.7, 1.6, -16.5, 0, 0, 0);
      mapaParede.castShadow = false;
      caixa(1.85, 1.4, 0.06, M.madeiraEscura, -1.7, 1.6, -16.54).castShadow = false;
      caixa(1.5, 0.8, 0.45, M.madeira, 0.9, 0.4, -16.2);
      colisor(0.9, -16.2, 0.8, 'conves');
      cilindro(0.05, 0.075, 0.36, M.verdeGarrafa, 0.45, 0.99, -16.2, 0, 0, 0, navio, 9);
      cilindro(0.05, 0.075, 0.32, util.mat(0x6b2e3a, { roughness: 0.3 }), 0.68, 0.97, -16.28, 0, 0, 0, navio, 9);
      cilindro(0.035, 0.09, 0.3, M.dourado, 1.35, 0.96, -16.2, 0, 0, 0, navio, 9);
      esfera(0.06, M.chama, 1.35, 1.18, -16.2);
      barril(-4.15, 0, -14.6, 0.9);
      colisor(-4.15, -14.6, 0.52, 'conves');
    })();

    // ---------- porão: carga, redes, tesouro ----------
    (function poraoInterior() {
      // Barris e caixotes entre os canhões, corredor central livre.
      [[-3.35, -10.6], [3.35, -10.6], [-3.35, -2.6], [3.35, 9.9], [-3.3, 11.6], [3.3, -6.4]]
        .forEach(function (p) {
          barril(p[0], PORAO_Y, p[1]);
          barril(p[0] + (p[0] > 0 ? -0.72 : 0.72), PORAO_Y, p[1] + 0.35, 0.9);
          colisor(p[0], p[1], 0.85, 'porao');
        });
      barril(-3.35, PORAO_Y + 0.84, -10.6); barril(3.35, PORAO_Y + 0.84, -10.6);
      [[-1.95, -11.2, 1.0], [1.95, -7.2, 0.9], [-1.95, 12.6, 0.95], [2.0, 12.9, 0.8], [-2.0, -13.6, 0.85]]
        .forEach(function (p) {
          caixote(p[0], PORAO_Y, p[1], p[2], util.aleatorio(-0.25, 0.25));
          caixote(p[0], PORAO_Y + p[2], p[1], p[2] * 0.68, util.aleatorio(-0.4, 0.4));
          colisor(p[0], p[1], 0.75, 'porao');
        });
      // Sacos de mantimentos.
      [[1.8, -13.8], [2.45, -13.4], [-1.7, 9.9], [1.75, 10.4]].forEach(function (p) {
        esfera(0.42, M.saco, p[0], PORAO_Y + 0.3, p[1], navio, 1, 0.78, 1).castShadow = false;
        cilindro(0.1, 0.16, 0.22, M.saco, p[0], PORAO_Y + 0.68, p[1], 0, 0, 0, navio, 8).castShadow = false;
        colisor(p[0], p[1], 0.5, 'porao');
      });
      // Redes de dormir penduradas das vigas.
      function rede(x, z) {
        var g = new THREE.Group();
        g.position.set(x, PORAO_Y + 1.28, z);
        navio.add(g);
        var geo = new THREE.PlaneGeometry(0.95, 2.5, 6, 12);
        geo.rotateX(-Math.PI / 2);
        var pos = geo.attributes.position;
        for (var i = 0; i < pos.count; i++) {
          var px = pos.getX(i), pz = pos.getZ(i);
          pos.setY(i, -Math.cos(px / 0.95 * Math.PI) * 0.16 - Math.cos(pz / 2.5 * Math.PI) * 0.3 + 0.16);
          pos.setX(i, px * (0.35 + 0.65 * Math.cos(pz / 2.5 * Math.PI * 0.82)));
        }
        geo.computeVertexNormals();
        var m = new THREE.Mesh(geo, matRede);
        m.castShadow = false; m.receiveShadow = true;
        g.add(m);
        [-1, 1].forEach(function (s) {
          vigaEntre(v3(0, -0.05, s * 1.22), v3(0, 0.85, s * 1.55), 0.025, M.corda, g).castShadow = false;
        });
        animados.redes.push({ grupo: g, fase: util.aleatorio(0, 6) });
        colisor(x, z, 0.72, 'porao');
      }
      rede(-2.25, -9.6); rede(-2.25, -3.6); rede(-2.25, 2.4);
      rede(2.25, -9.6); rede(2.25, -3.6);
      // Tesouro guardado na popa do porão: pilha de ouro, baú, taças, gemas.
      var pilha = cone(1.25, 0.85, M.ouroBrilho, 0, PORAO_Y + 0.42, -14.75, 0, 0, 0, navio, 18);
      pilha.castShadow = false;
      for (var mi = 0; mi < 90; mi++) {
        var ang = util.aleatorio(0, Math.PI * 2), raio = Math.pow(Math.random(), 0.6) * 1.35;
        inst.moedas.push({
          x: Math.cos(ang) * raio,
          y: PORAO_Y + 0.86 * Math.max(0, 1 - raio / 1.25) + 0.03,
          z: -14.75 + Math.sin(ang) * raio,
          ry: util.aleatorio(0, 3), incl: util.aleatorio(-0.5, 0.5)
        });
      }
      bau(1.55, PORAO_Y, -14.9, -0.45, 1.25);
      bau(-1.6, PORAO_Y, -14.75, 0.55, 1.0);
      colisor(0, -14.75, 1.45, 'porao');
      colisor(1.55, -14.9, 0.7, 'porao'); colisor(-1.6, -14.75, 0.62, 'porao');
      [[0.7, -13.9], [-0.75, -13.95], [0.25, -15.6]].forEach(function (p) {
        cilindro(0.16, 0.07, 0.3, M.ouroBrilho, p[0], PORAO_Y + 0.32, p[1], 0, 0, 0, navio, 10).castShadow = false;
        cilindro(0.035, 0.035, 0.18, M.ouroBrilho, p[0], PORAO_Y + 0.1, p[1], 0, 0, 0, navio, 8).castShadow = false;
      });
      esfera(0.13, util.mat(0xc23b4e, { emissive: 0x7a1220, emissiveIntensity: 1.0, roughness: 0.2 }), 0.45, PORAO_Y + 0.78, -14.5);
      esfera(0.11, util.mat(0x2e8f7a, { emissive: 0x0d5e48, emissiveIntensity: 1.0, roughness: 0.2 }), -0.5, PORAO_Y + 0.7, -14.95);
      esfera(0.1, util.mat(0x3a6bc9, { emissive: 0x16336e, emissiveIntensity: 1.0, roughness: 0.2 }), 0.05, PORAO_Y + 0.92, -14.8);
      toro(0.3, 0.045, M.branco, -0.95, PORAO_Y + 0.35, -14.2, Math.PI / 2.3, 0, 0).castShadow = false; // colar de pérolas
      // Espadas cruzadas guardando o tesouro.
      [-1, 1].forEach(function (lado) {
        vigaEntre(v3(lado * 1.15, PORAO_Y + 0.05, -13.55), v3(lado * 0.25, PORAO_Y + 1.25, -13.9), 0.035, M.ferroClaro).castShadow = false;
        toro(0.13, 0.03, M.dourado, lado * 1.02, PORAO_Y + 0.28, -13.62, 0.4, lado * 0.5, 0).castShadow = false;
        cilindro(0.04, 0.04, 0.3, M.madeiraEscura, lado * 1.2, PORAO_Y + 0.1, -13.52, 0.5, 0, lado * 0.6, navio, 7).castShadow = false;
      });
      // Rolos de corda e baldes no porão.
      toro(0.45, 0.1, M.corda, -1.9, PORAO_Y + 0.1, 6.2, Math.PI / 2, 0, 0).castShadow = false;
      cilindro(0.23, 0.17, 0.38, M.madeira, 1.85, PORAO_Y + 0.19, -5.4, 0, 0, 0, navio, 12).castShadow = false;
    })();

    // ---------- lamparinas (emissivo + poucas luzes reais) ----------
    function lamparina(x, y, z, intensidadeLuz, alcance) {
      var pivo = new THREE.Group();
      pivo.position.set(x, y, z);
      navio.add(pivo);
      cilindro(0.018, 0.018, 0.36, M.ferro, 0, -0.18, 0, 0, 0, 0, pivo, 6);
      cilindro(0.05, 0.18, 0.15, M.ferro, 0, -0.42, 0, 0, 0, 0, pivo, 8);
      caixa(0.21, 0.31, 0.21, M.chama, 0, -0.65, 0, 0, 0, 0, pivo);
      caixa(0.27, 0.05, 0.27, M.ferro, 0, -0.47, 0, 0, 0, 0, pivo);
      caixa(0.27, 0.05, 0.27, M.ferro, 0, -0.83, 0, 0, 0, 0, pivo);
      [[-0.125, -0.125], [0.125, -0.125], [-0.125, 0.125], [0.125, 0.125]].forEach(function (p) {
        caixa(0.035, 0.36, 0.035, M.ferro, p[0], -0.65, p[1], 0, 0, 0, pivo);
      });
      if (intensidadeLuz > 0) {
        var luz = new THREE.PointLight(0xffb45e, intensidadeLuz, alcance || 12, 2);
        luz.position.set(0, -0.65, 0);
        pivo.add(luz);
        luzesPonto.push({ luz: luz, base: intensidadeLuz, fase: util.aleatorio(0, 6) });
      }
      animados.lamparinas.push({ pivo: pivo, fase: util.aleatorio(0, 6) });
      return pivo;
    }
    // Convés: braço no mastro principal (1 luz real) + frente da cabine + proa.
    vigaEntre(v3(0, 3.9, -0.5), v3(0, 3.9, 0.45), 0.045, M.madeiraEscura);
    lamparina(0, 3.9, 0.45, 13, 12);
    [-4.35, 4.35].forEach(function (x) {
      vigaEntre(v3(x, 2.85, -11.1), v3(x, 2.85, -10.25), 0.04, M.madeiraEscura);
      lamparina(x, 2.85, -10.3, 0);
    });
    vigaEntre(v3(0, 2.5, 15.9), v3(0, 2.5, 16.85), 0.04, M.madeiraEscura);
    lamparina(0, 2.5, 16.8, 0);
    // Castelo: faróis da popa.
    [-4.7, 4.7].forEach(function (x) {
      cilindro(0.05, 0.07, 1.15, M.madeiraEscura, x, CASTELO_Y + 0.58, -16.55, 0, 0, 0, navio, 8);
      lamparina(x, CASTELO_Y + 1.5, -16.55, 0);
      colisor(x, -16.55, 0.3, 'castelo');
    });
    // Cabine: 1 luz real pendurada da viga.
    lamparina(0, CASTELO_Y - 0.32, -13.95, 11, 10);
    // Porão: 2 luzes reais (popa/tesouro e meio/escotilha).
    lamparina(0, -0.55, -11.5, 15, 13);
    lamparina(0, -0.55, 1.2, 13, 12);
    lamparina(0, -0.55, 11.8, 0);

    // Gaivota pousada no cesto da gávea do mastro principal.
    var gaivotaPousada = new THREE.Group();
    gaivotaPousada.position.set(0.72, 12.35, -0.5);
    gaivotaPousada.rotation.y = -0.7;
    navio.add(gaivotaPousada);
    esfera(0.21, M.branco, 0, 0.24, 0, gaivotaPousada, 0.85, 0.8, 1.35);
    esfera(0.17, M.cinzaGaivota, 0, 0.32, -0.08, gaivotaPousada, 0.95, 0.55, 1.25);
    caixa(0.16, 0.04, 0.3, M.cinzaGaivota, 0, 0.26, -0.38, 0.35, 0, 0, gaivotaPousada);
    var cabecaGaivota = new THREE.Group();
    cabecaGaivota.position.set(0, 0.42, 0.26);
    gaivotaPousada.add(cabecaGaivota);
    esfera(0.13, M.branco, 0, 0.05, 0, cabecaGaivota);
    cilindro(0.005, 0.035, 0.24, M.laranja, 0, 0.02, 0.2, Math.PI / 2, 0, 0, cabecaGaivota, 7);
    esfera(0.025, M.preto, -0.09, 0.1, 0.08, cabecaGaivota);
    esfera(0.025, M.preto, 0.09, 0.1, 0.08, cabecaGaivota);
    [-0.07, 0.07].forEach(function (lx) {
      cilindro(0.015, 0.015, 0.2, M.laranja, lx, 0.02, 0.02, 0, 0, 0, gaivotaPousada, 5);
    });

    // ---------- instancing: balaústres, barris, caixotes, balas, moedas ----------
    (function finalizarInstancias() {
      var dummy = new THREE.Object3D();
      // Balaústre torneado (perfil em lathe, altura 0,36).
      var perfil = [];
      [[0.001, 0], [0.055, 0], [0.055, 0.05], [0.03, 0.1], [0.052, 0.19], [0.03, 0.28], [0.055, 0.32], [0.055, 0.36], [0.001, 0.36]]
        .forEach(function (p) { perfil.push(new THREE.Vector2(p[0], p[1])); });
      var geoBalaustre = new THREE.LatheGeometry(perfil, 9);
      var imBalaustres = new THREE.InstancedMesh(geoBalaustre, M.madeiraEscura, inst.balaustres.length);
      inst.balaustres.forEach(function (b, i) {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, b.sy, 1);
        dummy.updateMatrix();
        imBalaustres.setMatrixAt(i, dummy.matrix);
      });
      imBalaustres.castShadow = true; imBalaustres.receiveShadow = true;
      navio.add(imBalaustres);
      // Barris + aros de ferro.
      var perfilBarril = [];
      [[0.001, -0.42], [0.3, -0.42], [0.37, -0.2], [0.4, 0], [0.37, 0.2], [0.3, 0.42], [0.001, 0.42]]
        .forEach(function (p) { perfilBarril.push(new THREE.Vector2(p[0], p[1])); });
      var geoBarril = new THREE.LatheGeometry(perfilBarril, 14);
      var imBarris = new THREE.InstancedMesh(geoBarril, matBarril, inst.barris.length);
      var geoAro = new THREE.TorusGeometry(1, 0.07, 6, 20);
      var imAros = new THREE.InstancedMesh(geoAro, M.ferro, inst.barris.length * 3);
      inst.barris.forEach(function (b, i) {
        dummy.position.set(b.x, b.y + 0.42 * b.s, b.z);
        dummy.rotation.set(0, (i * 1.7) % 3.14, 0);
        dummy.scale.setScalar(b.s);
        dummy.updateMatrix();
        imBarris.setMatrixAt(i, dummy.matrix);
        [-0.3, 0, 0.3].forEach(function (dy, k) {
          dummy.position.set(b.x, b.y + (0.42 + dy) * b.s, b.z);
          dummy.rotation.set(Math.PI / 2, 0, 0);
          var r = (dy === 0 ? 0.405 : 0.365) * b.s;
          dummy.scale.set(r, r, 0.4 * b.s);
          dummy.updateMatrix();
          imAros.setMatrixAt(i * 3 + k, dummy.matrix);
        });
      });
      imBarris.castShadow = true; imBarris.receiveShadow = true;
      imAros.castShadow = false; imAros.receiveShadow = true;
      navio.add(imBarris); navio.add(imAros);
      // Caixotes.
      var imCaixotes = new THREE.InstancedMesh(geoCaixa, matCaixote, inst.caixotes.length);
      inst.caixotes.forEach(function (c, i) {
        dummy.position.set(c.x, c.y, c.z);
        dummy.rotation.set(0, c.ry, 0);
        dummy.scale.setScalar(c.s);
        dummy.updateMatrix();
        imCaixotes.setMatrixAt(i, dummy.matrix);
      });
      imCaixotes.castShadow = true; imCaixotes.receiveShadow = true;
      navio.add(imCaixotes);
      // Balas de canhão.
      var imBalas = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 9), M.ferro, inst.balas.length);
      inst.balas.forEach(function (b, i) {
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        imBalas.setMatrixAt(i, dummy.matrix);
      });
      imBalas.castShadow = true; imBalas.receiveShadow = true;
      navio.add(imBalas);
      // Moedas do tesouro.
      var imMoedas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 10),
        M.ouroBrilho, inst.moedas.length);
      inst.moedas.forEach(function (m, i) {
        dummy.position.set(m.x, m.y, m.z);
        dummy.rotation.set(m.incl, m.ry, m.incl * 0.6);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        imMoedas.setMatrixAt(i, dummy.matrix);
      });
      imMoedas.castShadow = false; imMoedas.receiveShadow = true;
      navio.add(imMoedas);
    })();

    // ---------- oceano infinito ----------
    var NIVEL_MAR = -3.85;
    var TAM_MAR = 420, SEG_MAR = 64;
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
    var dirSol = v3(-0.72, 0, 0.69).normalize();
    for (var vi = 0; vi < posMar.count; vi++) {
      var vx = posMar.getX(vi), vz = posMar.getZ(vi);
      baseMarX[vi] = vx; baseMarZ[vi] = vz;
      var dist = Math.sqrt(vx * vx + vz * vz);
      corTmp.copy(corProfunda).lerp(corRasa, Math.max(0, 1 - dist / 100) * 0.7);
      if (dist > 8) {
        var alinhamento = Math.max(0, (vx * dirSol.x + vz * dirSol.z) / dist);
        corTmp.lerp(corReflexo, Math.pow(alinhamento, 6) * Math.min(1, dist / 80) * 0.75);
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
    mar.position.y = NIVEL_MAR;
    mar.receiveShadow = true;
    grupo.add(mar);
    // Caminho dourado do sol sobre a água.
    var faixaReflexo = new THREE.Mesh(new THREE.PlaneGeometry(30, 210),
      new THREE.MeshBasicMaterial({
        map: texReflexo, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false
      }));
    faixaReflexo.rotation.x = -Math.PI / 2;
    faixaReflexo.rotation.z = Math.atan2(dirSol.x, dirSol.z);
    faixaReflexo.position.set(dirSol.x * 95, NIVEL_MAR + 0.34, dirSol.z * 95);
    grupo.add(faixaReflexo);
    // Sombra do casco + espuma na linha d'água + esteira da proa.
    var sombraCasco = new THREE.Mesh(new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ color: 0x06222e, transparent: true, opacity: 0.4, depthWrite: false }));
    sombraCasco.rotation.x = -Math.PI / 2;
    sombraCasco.scale.set(6.6, 19.5, 1);
    sombraCasco.position.y = NIVEL_MAR + 0.3;
    grupo.add(sombraCasco);
    var espuma = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 6, 72),
      new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.5, depthWrite: false }));
    espuma.rotation.x = Math.PI / 2;
    espuma.scale.set(5.9, 18.3, 1);
    espuma.position.y = NIVEL_MAR + 0.24;
    grupo.add(espuma);
    [-1, 1].forEach(function (lado) {
      var esteira = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 11),
        new THREE.MeshBasicMaterial({ color: 0xfff3e0, transparent: true, opacity: 0.26, depthWrite: false }));
      esteira.rotation.x = -Math.PI / 2;
      esteira.rotation.z = lado * 0.4;
      esteira.position.set(lado * 3.1, NIVEL_MAR + 0.27, 19.5);
      grupo.add(esteira);
    });

    // ---------- sol, nuvens, ilhas, navio distante, gaivotas ----------
    var posSol = v3(dirSol.x * 165, 11, dirSol.z * 165);
    var sol = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false }));
    sol.position.copy(posSol);
    grupo.add(sol);
    var brilho = new THREE.Sprite(new THREE.SpriteMaterial({
      map: texBrilhoSol, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false
    }));
    brilho.scale.set(105, 105, 1);
    brilho.position.copy(posSol);
    grupo.add(brilho);
    var coresNuvem = [0xf7b8a0, 0xf2a08c, 0xf9cdb4, 0xe8909a];
    for (var ni = 0; ni < 11; ni++) {
      var nuvem = new THREE.Group();
      var angN = (ni / 11) * Math.PI * 2 + util.aleatorio(-0.2, 0.2);
      var distN = util.aleatorio(115, 170);
      nuvem.position.set(Math.cos(angN) * distN, util.aleatorio(19, 46), Math.sin(angN) * distN);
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
      g.position.set(x, NIVEL_MAR - 0.1, z);
      g.scale.setScalar(escala);
      grupo.add(g);
      esfera(9, M.silhueta, 0, 0, 0, g, 1.5, 0.34, 1).castShadow = false;
      cilindro(0.2, 5.5, 7, M.silhuetaEscura, -3, 3.2, -1, 0, 0, 0.12, g, 8).castShadow = false;
      cilindro(0.2, 4, 5, M.silhueta, 4.5, 2.2, 1.5, 0, 0, -0.1, g, 8).castShadow = false;
      for (var pi = 0; pi < 5; pi++) {
        var palmeira = new THREE.Group();
        palmeira.position.set(util.aleatorio(-8, 8), 1.6, util.aleatorio(-3.5, 3.5));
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
    ilha(55, 72, 1.2);
    ilha(-82, -40, 0.9);
    var navioDistante = new THREE.Group();
    navioDistante.position.set(68, NIVEL_MAR + 0.3, -52);
    navioDistante.rotation.y = 0.7;
    grupo.add(navioDistante);
    caixa(2.6, 1.6, 11, M.silhuetaEscura, 0, 0.8, 0, 0, 0, 0, navioDistante).castShadow = false;
    caixa(2.4, 1.8, 2.6, M.silhuetaEscura, 0, 2.2, -4.2, 0, 0, 0, navioDistante).castShadow = false;
    [[7, 2.5], [9, -0.5], [6.5, -3.8]].forEach(function (mm) {
      cilindro(0.09, 0.13, mm[0], M.silhuetaEscura, 0, mm[0] / 2 + 1.4, mm[1], 0, 0, 0, navioDistante, 6).castShadow = false;
      caixa(3.6, mm[0] * 0.42, 0.12, M.silhueta, 0, mm[0] * 0.62 + 1.4, mm[1] + 0.25, 0, 0, 0, navioDistante).castShadow = false;
    });
    for (var gv = 0; gv < 5; gv++) {
      var gVoo = new THREE.Group();
      grupo.add(gVoo);
      esfera(0.16, M.branco, 0, 0, 0, gVoo, 0.8, 0.75, 1.5).castShadow = false;
      esfera(0.1, M.branco, 0, 0.06, 0.26, gVoo).castShadow = false;
      cilindro(0.005, 0.03, 0.18, M.laranja, 0, 0.04, 0.42, Math.PI / 2, 0, 0, gVoo, 6).castShadow = false;
      var asas = [];
      [-1, 1].forEach(function (lado) {
        var pivoAsa = new THREE.Group();
        gVoo.add(pivoAsa);
        caixa(0.95, 0.035, 0.34, M.branco, lado * 0.52, 0, -0.02, 0, lado * 0.18, 0, pivoAsa).castShadow = false;
        caixa(0.5, 0.03, 0.24, M.cinzaGaivota, lado * 1.18, 0, -0.12, 0, lado * 0.35, 0, pivoAsa).castShadow = false;
        asas.push({ pivo: pivoAsa, lado: lado });
      });
      animados.gaivotas.push({
        grupo: gVoo, asas: asas,
        raio: util.aleatorio(19, 31), altura: util.aleatorio(14, 19),
        velocidade: util.aleatorio(0.13, 0.2) * (gv % 2 ? 1 : -1),
        fase: util.aleatorio(0, 6.28)
      });
    }

    // ---------- luz do pôr do sol ----------
    var luzSol = new THREE.DirectionalLight(0xff9a4d, 2.6);
    luzSol.position.set(dirSol.x * 48, 19, dirSol.z * 48);
    luzSol.castShadow = true;
    luzSol.shadow.mapSize.set(2048, 2048);
    luzSol.shadow.camera.left = -22; luzSol.shadow.camera.right = 22;
    luzSol.shadow.camera.top = 22; luzSol.shadow.camera.bottom = -22;
    luzSol.shadow.camera.near = 5; luzSol.shadow.camera.far = 130;
    luzSol.shadow.bias = -0.0006;
    grupo.add(luzSol);
    grupo.add(luzSol.target);
    grupo.add(new THREE.HemisphereLight(0xffd9b0, 0x1d4e5e, 0.9));
    var luzPreenchimento = new THREE.DirectionalLight(0xffc9a3, 0.35);
    luzPreenchimento.position.set(34, 16, -32);
    grupo.add(luzPreenchimento);

    // ---------- animação ----------
    var quadro = 0;
    function ondularBandeira(b, t, amplitude, frequencia) {
      var pos = b.geo.attributes.position;
      var largura = 0, i;
      for (i = 0; i < pos.count; i++) largura = Math.max(largura, b.base[i * 3]);
      for (i = 0; i < pos.count; i++) {
        var bx = b.base[i * 3], by = b.base[i * 3 + 1];
        var f = largura > 0 ? bx / largura : 0;
        pos.setZ(i, Math.sin(bx * 3.4 - t * frequencia) * amplitude * f +
                    Math.sin(by * 4 + t * frequencia * 0.7) * amplitude * 0.35 * f);
        pos.setY(i, by + Math.sin(bx * 2.2 - t * frequencia * 0.85) * amplitude * 0.45 * f);
      }
      pos.needsUpdate = true;
      b.geo.computeVertexNormals();
    }
    function atualizar(t, dt) {
      dt = Math.min(dt || 0.016, 0.05);
      quadro++;
      // Balanço sutil do navio inteiro (não desalinha o chão do jogador).
      navio.rotation.z = Math.sin(t * 0.55) * 0.014;
      navio.rotation.x = Math.sin(t * 0.42 + 1.1) * 0.007;
      navio.position.y = Math.sin(t * 0.7) * 0.03;
      // Ondas do oceano.
      var pos = geoMar.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = baseMarX[i], z = baseMarZ[i];
        var d = Math.sqrt(x * x + z * z);
        var amp = 0.16 + Math.min(0.5, d / 170);
        pos.setY(i, (Math.sin(x * 0.16 + t * 1.25) + Math.cos(z * 0.13 + t * 0.9) +
                     Math.sin((x + z) * 0.07 + t * 0.55)) * amp * 0.62);
      }
      pos.needsUpdate = true;
      if (quadro % 2 === 0) geoMar.computeVertexNormals();
      var pulso = 1 + Math.sin(t * 1.4) * 0.03;
      espuma.scale.set(5.9 * pulso, 18.3 * pulso, 1);
      espuma.material.opacity = 0.42 + Math.sin(t * 1.4) * 0.12;
      faixaReflexo.material.opacity = 0.48 + Math.sin(t * 0.8) * 0.1;
      brilho.scale.set(105 + Math.sin(t * 0.6) * 4, 105 + Math.sin(t * 0.6) * 4, 1);
      // Bandeiras, bandeirinhas e velas.
      ondularBandeira(bandeiraPirata, t, 0.18, 6.2);
      ondularBandeira(flamulaProa, t, 0.11, 8);
      ondularBandeira(flamulaMezena, t, 0.1, 8.6);
      animados.bandeirinhas.forEach(function (b) {
        b.mesh.rotation.y = Math.PI / 2 + Math.sin(t * 3.1 + b.fase) * 0.45;
        b.mesh.rotation.x = Math.sin(t * 2.3 + b.fase * 1.7) * 0.18;
      });
      animados.velas.forEach(function (v) {
        if (v.triangular) {
          v.mesh.position.x = Math.sin(t * 0.9 + v.fase) * 0.07;
        } else {
          v.mesh.scale.z = 1 + Math.sin(t * 0.85 + v.fase) * 0.13;
          v.mesh.rotation.x = Math.sin(t * 0.6 + v.fase) * 0.012;
        }
      });
      // Lamparinas balançando, luz tremulando, redes balançando.
      animados.lamparinas.forEach(function (l) {
        l.pivo.rotation.x = Math.sin(t * 1.7 + l.fase) * 0.13;
        l.pivo.rotation.z = Math.cos(t * 1.35 + l.fase) * 0.1;
      });
      luzesPonto.forEach(function (l) {
        l.luz.intensity = l.base * (0.94 + Math.sin(t * 9 + l.fase) * 0.04 + Math.sin(t * 23 + l.fase * 2) * 0.025);
      });
      animados.redes.forEach(function (r) {
        r.grupo.rotation.z = Math.sin(t * 0.9 + r.fase) * 0.045;
      });
      rodaTimao.rotation.z = Math.sin(t * 0.32) * 0.22;
      cabecaGaivota.rotation.y = Math.sin(t * 0.7) * 0.8;
      cabecaGaivota.rotation.x = Math.max(0, Math.sin(t * 1.9)) * 0.25;
      gaivotaPousada.position.y = 12.35 + Math.sin(t * 2.2) * 0.012;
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
      animados.nuvens.forEach(function (n) {
        n.grupo.position.x += n.velocidade * dt;
        if (n.grupo.position.x > 195) n.grupo.position.x = -195;
      });
      navioDistante.rotation.z = Math.sin(t * 0.5 + 2) * 0.03;
      navioDistante.position.y = NIVEL_MAR + 0.3 + Math.sin(t * 0.65 + 1) * 0.35;
    }

    // Performance: nada abaixo do convés projeta sombra (o sol não chega lá).
    grupo.updateMatrixWorld(true);
    var _posMundo = new THREE.Vector3();
    grupo.traverse(function (obj) {
      if (obj.isMesh && !obj.isInstancedMesh) {
        obj.getWorldPosition(_posMundo);
        if (_posMundo.y < -0.25) obj.castShadow = false;
      }
    });

    // Performance: funde o estático por material; o que anima fica fora.
    // O navio balança como um todo: funde dentro dele (espaço local dele)
    // e marca o grupo para a fusão da raiz não puxar as peças para fora.
    // (bandeira/flâmulas já marcadas na criação: só guardam a geometria)
    util.marcarAnimado([rodaTimao, gaivotaPousada, mar, espuma, faixaReflexo,
      brilho, navioDistante, navio]);
    animados.bandeirinhas.forEach(function (b) { util.marcarAnimado(b.mesh); });
    animados.velas.forEach(function (v) { util.marcarAnimado(v.mesh); });
    animados.lamparinas.forEach(function (l) { util.marcarAnimado(l.pivo); });
    animados.redes.forEach(function (r) { util.marcarAnimado(r.grupo); });
    animados.gaivotas.forEach(function (g) {
      util.marcarAnimado(g.grupo);
      g.asas.forEach(function (a) { util.marcarAnimado(a.pivo); });
    });
    animados.nuvens.forEach(function (n) { util.marcarAnimado(n.grupo); });
    util.marcarAnimado(cabecaGaivota);
    // dentro dos grupos que se movem, as peças são rígidas: funde lá dentro
    animados.lamparinas.forEach(function (l) { util.fundirEstaticos(l.pivo); });
    animados.redes.forEach(function (r) { util.fundirEstaticos(r.grupo); });
    animados.gaivotas.forEach(function (g) { util.fundirEstaticos(g.grupo); });
    animados.nuvens.forEach(function (n) { util.fundirEstaticos(n.grupo); });
    util.fundirEstaticos(rodaTimao);
    util.fundirEstaticos(gaivotaPousada);
    util.fundirEstaticos(navioDistante);
    util.fundirEstaticos(navio);
    util.fundirEstaticos(grupo);

    return {
      grupo: grupo,
      spawn: { x: 0, z: 8.6, rotY: Math.PI },
      limites: { minX: -5.6, maxX: 5.6, minZ: -17.4, maxZ: 17.4 },
      colisores: colisores,
      pontosInteresse: [
        { x: 0, z: 15.7, y: 0, raio: 2.4, texto: 'Figura de proa: o dragão dourado do Krelusan abre caminho pelo mar.' },
        { x: 0, z: 4.4, y: 0, raio: 2.6, texto: 'Escotilha de carga aberta. A escada desce para o porão — cuidado com o buraco ao lado!' },
        { x: 0, z: -0.5, y: 0, raio: 2.4, texto: 'Mastro principal. A bandeira da caveira tremula lá no topo.' },
        { x: 4.35, z: -2, y: 0, raio: 2.1, texto: 'Canhão do convés carregado. Só falta o capitão gritar: FOGO!' },
        { x: 0, z: -10.2, y: 0, raio: 2.2, texto: 'Cabine do capitão. A porta está aberta: mapas, cama e cheiro de rum lá dentro.' },
        { x: 0, z: -13.9, y: 0, raio: 2.6, texto: 'Dentro da cabine: o mapa do tesouro, o globo e a cama do capitão.' },
        { x: 0, z: -12.3, y: CASTELO_Y, raio: 2.4, texto: 'Timão do castelo de popa — daqui se comanda o navio inteiro.' },
        { x: 0, z: -15.6, y: CASTELO_Y, raio: 2.8, texto: 'Castelo de popa: a melhor vista do pôr do sol no navio.' },
        { x: 0, z: 7.6, y: PORAO_Y, raio: 2.6, texto: 'Porão do navio: canhões, redes de dormir e o cheiro de madeira e pólvora.' },
        { x: 3.9, z: -4.5, y: PORAO_Y, raio: 2.2, texto: 'Bateria do porão: luz do pôr do sol entrando pelas portinholas.' },
        { x: 0, z: -13.2, y: PORAO_Y, raio: 2.8, texto: 'O tesouro guardado do capitão: ouro, gemas e baús transbordando!' }
      ],
      ceu: 0xf2a65a,
      neblina: { cor: 0xf7c08a, perto: 55, longe: 150 },
      alturaEm: alturaEm,
      contem: contem,
      atualizar: atualizar
    };
  }
};
