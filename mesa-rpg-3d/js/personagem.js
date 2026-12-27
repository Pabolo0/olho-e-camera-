/* personagem.js — bonequinho estilizado de primitivas (~1,7 de altura).
   Contrato: window.criarPersonagem(THREE, util)
     -> { grupo, animar(velocidade, t, noAr), aplicarAparencia(cfg),
          definirExpressao(nome, duracaoSeg) }
   Cabeça deformada por raça + rosto em textura com expressões
   ('neutro'|'feliz'|'surpresa'|'bravo'|'piscar'; volta ao neutro sozinho).
   Sem cfg, é o aventureiro vinho de sempre (capa + espada nas costas).
   aplicarAparencia(cfg) reconfigura raça/classe/cores/escala ao vivo e pode
   ser chamado muitas vezes (ex.: a cada clique no criador de personagem).
   cfg aceita, além dos campos antigos, os opcionais:
     corOlhos: '#rrggbb' (íris; tiefling/draconato não têm branco do olho)
     estiloCabelo: 'curto'|'longo'|'moicano'|'preso'|'cacheado'|'tranca'
     barba: boolean (sem o campo: anão/gnomo com barba, resto sem;
            draconato ignora cabelo e barba)
   A frente do modelo é +Z; a origem do grupo fica no chão, entre os pés. */
(function () {
  'use strict';

  /* Texturas procedurais compartilhadas entre bonecos: geradas uma vez por
     tipo (padrões em tons claros, tingidos pela cor do material) ou por
     emblema+cor. Nada de canvas novo a cada aplicarAparencia. */
  var cacheTexturas = {};
  /* Geometrias de cabeça deformadas, uma por raça, compartilhadas entre
     jogador, prévia e todos os NPCs (nunca gerar por boneco). */
  var cacheCabecas = {};

  window.criarPersonagem = function (THREE, util) {
    var VINHO = 0x981415;
    var VERMELHO = 0xe0342f;
    var VINHO_ESCURO = 0x4a0a0b;
    var PELE = 0xf0c297;
    var CABELO = 0x3a2417;
    var COURO = 0x5a3a22;
    var CALCA = 0x2e2a33;
    var DOURADO = 0xc9a24b;
    var METAL = 0xc8ccd4;
    var OSSO = 0xf2ead8;

    /* ---------- texturas procedurais (canvas, com cache) ---------- */
    function hexCss(cor) {
      var s = (cor >>> 0).toString(16);
      while (s.length < 6) s = '0' + s;
      return '#' + s;
    }
    function desenharPadrao(ctx, w, h, tipo) {
      var i, j, x, y;
      if (tipo === 'tecido') {
        ctx.fillStyle = '#f4f1ec'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(0,0,0,0.13)'; ctx.lineWidth = 1;
        for (i = 0; i <= w; i += 4) {
          ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
        }
        /* bordado em losangos, tingido junto com o tecido */
        ctx.strokeStyle = 'rgba(0,0,0,0.30)'; ctx.lineWidth = 2;
        for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) {
          x = 16 + i * 32; y = 16 + j * 32;
          ctx.beginPath();
          ctx.moveTo(x, y - 9); ctx.lineTo(x + 9, y); ctx.lineTo(x, y + 9);
          ctx.lineTo(x - 9, y); ctx.closePath(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath(); ctx.arc(x, y, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      } else if (tipo === 'couro') {
        ctx.fillStyle = '#e9e1d6'; ctx.fillRect(0, 0, w, h);
        for (i = 0; i < 70; i++) { /* manchas determinísticas */
          x = (Math.sin(i * 37.7) * 0.5 + 0.5) * w;
          y = (Math.cos(i * 53.3) * 0.5 + 0.5) * h;
          ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.14)';
          ctx.beginPath();
          ctx.ellipse(x, y, 6 + (i % 5) * 3, 4 + (i % 3) * 2, i, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.22)'; ctx.lineWidth = 1.4;
        for (i = 0; i < 12; i++) { /* rachaduras/costuras */
          y = 8 + i * 10;
          ctx.beginPath(); ctx.moveTo(0, y);
          for (x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.11 + i * 2.4) * 2.4);
          ctx.stroke();
        }
        for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { /* rebites */
          x = 16 + i * 32; y = 16 + j * 32;
          ctx.fillStyle = 'rgba(40,26,16,0.75)';
          ctx.beginPath(); ctx.arc(x, y, 3.4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,240,210,0.8)';
          ctx.beginPath(); ctx.arc(x - 1.1, y - 1.1, 1.3, 0, Math.PI * 2); ctx.fill();
        }
      } else if (tipo === 'metal') {
        ctx.fillStyle = '#eef0f2'; ctx.fillRect(0, 0, w, h);
        for (i = 0; i < h; i += 2) { /* metal escovado */
          ctx.strokeStyle = i % 4 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.20)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i + Math.sin(i) * 1.5); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 2.5;
        ctx.strokeRect(3, 3, w - 6, h - 6); /* chapa */
        ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
        [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14],
         [w / 2, 14], [w / 2, h - 14]].forEach(function (p) {
          ctx.fillStyle = 'rgba(30,32,38,0.8)';
          ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.85)';
          ctx.beginPath(); ctx.arc(p[0] - 1.4, p[1] - 1.4, 1.5, 0, Math.PI * 2); ctx.fill();
        });
      } else if (tipo === 'escamas') {
        ctx.fillStyle = '#f0ece6'; ctx.fillRect(0, 0, w, h);
        ctx.lineWidth = 2.4;
        for (j = 0; j < 7; j++) for (i = 0; i < 6; i++) {
          x = i * 24 + (j % 2 ? 12 : 0); y = j * 19;
          ctx.strokeStyle = 'rgba(0,0,0,0.34)';
          ctx.fillStyle = j % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.20)';
          ctx.beginPath(); ctx.arc(x, y, 14, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (tipo === 'cabelo') {
        ctx.fillStyle = '#efe9e2'; ctx.fillRect(0, 0, w, h);
        for (i = 0; i < 42; i++) { /* fios ondulados */
          x = i * 3.1;
          ctx.strokeStyle = i % 3 ? 'rgba(0,0,0,0.20)' : 'rgba(255,255,255,0.35)';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(x, 0);
          for (y = 0; y <= h; y += 12) ctx.lineTo(x + Math.sin(y * 0.09 + i) * 2.6, y);
          ctx.stroke();
        }
      } else if (tipo === 'madeira') {
        ctx.fillStyle = '#ece2d2'; ctx.fillRect(0, 0, w, h);
        for (i = 0; i < 14; i++) {
          y = 5 + i * 9;
          ctx.strokeStyle = i % 3 ? 'rgba(70,42,18,0.30)' : 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(0, y);
          for (x = 0; x <= w; x += 14) ctx.lineTo(x, y + Math.sin(x * 0.05 + i * 1.7) * 2.2);
          ctx.stroke();
        }
      } else if (tipo === 'paginas') {
        ctx.fillStyle = '#f2e8ce'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(90,64,32,0.55)'; ctx.lineWidth = 2;
        for (i = 0; i < 9; i++) {
          y = 16 + i * 12;
          ctx.beginPath(); ctx.moveTo(12, y);
          ctx.lineTo(w - 12 - (i % 3) * 14, y); ctx.stroke();
        }
      }
    }
    function texturaPadrao(tipo) {
      if (cacheTexturas[tipo]) return cacheTexturas[tipo];
      if (!util || !util.texturaCanvas) return null;
      var tex = null;
      try {
        tex = util.texturaCanvas(128, 128, function (ctx, w, h) {
          desenharPadrao(ctx, w, h, tipo);
        });
      } catch (e) { return null; }
      if (THREE.RepeatWrapping) {
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
      }
      if (tex.repeat && tex.repeat.set) tex.repeat.set(2, 2);
      cacheTexturas[tipo] = tex;
      return tex;
    }
    /* Emblema colorido (escudo, tabardo, capa de grimório, chapéu). */
    function texturaEmblema(simbolo, corFundo, corSimbolo) {
      var chave = 'emblema|' + simbolo + '|' + corFundo + '|' + corSimbolo;
      if (cacheTexturas[chave]) return cacheTexturas[chave];
      if (!util || !util.texturaCanvas) return null;
      var tex = null;
      try {
        tex = util.texturaCanvas(256, 256, function (ctx, w, h) {
          var cx = w / 2, cy = h / 2, i, ang;
          ctx.fillStyle = hexCss(corFundo); ctx.fillRect(0, 0, w, h);
          ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 1;
          for (i = 0; i <= w; i += 5) {
            ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
          }
          ctx.strokeStyle = hexCss(corSimbolo); ctx.lineWidth = 9;
          ctx.beginPath(); ctx.arc(cx, cy, 104, 0, Math.PI * 2); ctx.stroke();
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, cy, 88, 0, Math.PI * 2); ctx.stroke();
          ctx.fillStyle = hexCss(corSimbolo);
          ctx.strokeStyle = hexCss(corSimbolo);
          if (simbolo === 'cruz') {
            ctx.fillRect(cx - 17, cy - 74, 34, 148);
            ctx.fillRect(cx - 58, cy - 38, 116, 34);
          } else if (simbolo === 'sol') {
            ctx.lineWidth = 11;
            for (i = 0; i < 8; i++) {
              ang = i * Math.PI / 4;
              ctx.beginPath();
              ctx.moveTo(cx + Math.cos(ang) * 44, cy + Math.sin(ang) * 44);
              ctx.lineTo(cx + Math.cos(ang) * 78, cy + Math.sin(ang) * 78);
              ctx.stroke();
            }
            ctx.beginPath(); ctx.arc(cx, cy, 36, 0, Math.PI * 2); ctx.fill();
          } else if (simbolo === 'folha') {
            ctx.beginPath();
            ctx.moveTo(cx, cy - 78);
            ctx.quadraticCurveTo(cx + 62, cy - 10, cx, cy + 72);
            ctx.quadraticCurveTo(cx - 62, cy - 10, cx, cy - 78);
            ctx.fill();
            ctx.strokeStyle = hexCss(corFundo); ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(cx, cy - 66); ctx.lineTo(cx, cy + 62); ctx.stroke();
          } else if (simbolo === 'olho') {
            ctx.lineWidth = 10;
            ctx.beginPath();
            ctx.moveTo(cx - 80, cy);
            ctx.quadraticCurveTo(cx, cy - 72, cx + 80, cy);
            ctx.quadraticCurveTo(cx, cy + 72, cx - 80, cy);
            ctx.stroke();
            ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.fill();
          } else if (simbolo === 'estrela') {
            ctx.beginPath();
            for (i = 0; i < 10; i++) {
              ang = -Math.PI / 2 + i * Math.PI / 5;
              var r = i % 2 ? 34 : 80;
              var px = cx + Math.cos(ang) * r, py = cy + Math.sin(ang) * r;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.closePath(); ctx.fill();
            [[52, 48], [202, 62], [66, 204], [196, 196], [128, 34]].forEach(function (p) {
              ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, Math.PI * 2); ctx.fill();
            });
          } else { /* vinho: losango com gema, assinatura da casa */
            ctx.beginPath();
            ctx.moveTo(cx, cy - 82); ctx.lineTo(cx + 58, cy);
            ctx.lineTo(cx, cy + 82); ctx.lineTo(cx - 58, cy);
            ctx.closePath(); ctx.fill();
            ctx.fillStyle = hexCss(corFundo);
            ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
          }
        });
      } catch (e) { return null; }
      cacheTexturas[chave] = tex;
      return tex;
    }

    /* Materiais PRÓPRIOS (não cacheados via util.mat): pele, cabelo, roupa e
       capa mudam de cor por personagem sem afetar cenários nem outros bonecos.
       Acessórios usam util.mat (cacheado) ou estes materiais próprios. */
    function matProprio(cor, opcoes) {
      var params = { color: cor, roughness: 0.85, metalness: 0, flatShading: true };
      if (opcoes) {
        Object.keys(opcoes).forEach(function (k) { params[k] = opcoes[k]; });
      }
      return new THREE.MeshStandardMaterial(params);
    }
    function definirMapa(material, tipo) {
      var tex = tipo ? texturaPadrao(tipo) : null;
      if (material.map !== tex) {
        material.map = tex;
        material.needsUpdate = true;
      }
    }
    var matPele = matProprio(PELE, { roughness: 0.62, flatShading: false });
    var matNariz = matProprio(0xe0a878, { roughness: 0.7, flatShading: false });
    var matCabelo = matProprio(CABELO, { roughness: 0.92 });
    definirMapa(matCabelo, 'cabelo');
    var matTronco = matProprio(VINHO, { roughness: 0.88 });
    var matTroncoClaro = matProprio(0xa81c1e, { roughness: 0.88 });
    var matManga = matProprio(VINHO, { roughness: 0.88 });
    var matCapa = matProprio(VINHO_ESCURO, { side: THREE.DoubleSide, roughness: 0.92 });
    var matCapaForro = matProprio(0x7a1a1c, { side: THREE.DoubleSide, roughness: 0.9 });
    var matDetalheCapa = matProprio(DOURADO, { roughness: 0.35, metalness: 0.75 });
    definirMapa(matCapa, 'tecido');
    definirMapa(matCapaForro, 'tecido');
    var matCinto = matProprio(COURO, { roughness: 0.68 });
    var matFaixa = matProprio(VINHO_ESCURO, { roughness: 0.88 });
    var matOmbreira = matProprio(VINHO_ESCURO);
    var matBracelete = matProprio(COURO, { roughness: 0.68 });
    var matBota = matProprio(COURO, { roughness: 0.72 });
    definirMapa(matCinto, 'couro');
    definirMapa(matBracelete, 'couro');
    definirMapa(matBota, 'couro');
    definirMapa(matFaixa, 'tecido');
    /* cabeça: pele + rosto desenhado em textura (olhos/sobrancelhas/boca/
       blush/expressões). A cor do material fica branca quando há textura,
       porque a cor da pele já vai pintada no canvas. */
    var matCabeca = matProprio(PELE, { roughness: 0.62, flatShading: false });
    var matEscuro = matProprio(0x1a1210, { roughness: 0.6, flatShading: false });

    function peca(geometria, material, x, y, z) {
      var m = new THREE.Mesh(geometria, material);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true;
      return m;
    }

    var grupo = new THREE.Group();
    var corpo = new THREE.Group(); // sobe/desce no balanço da passada
    grupo.add(corpo);

    /* ---------- pernas (pivô no quadril, joelho articulado) ---------- */
    function criarPerna(lado) {
      var quadril = new THREE.Group();
      quadril.position.set(0.115 * lado, 0.82, 0);
      var coxa = peca(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 10), util.mat(CALCA), 0, -0.20, 0);
      quadril.add(coxa);

      var joelho = new THREE.Group();
      joelho.position.set(0, -0.40, 0);
      var canela = peca(new THREE.CylinderGeometry(0.062, 0.052, 0.34, 10), util.mat(CALCA), 0, -0.16, 0);
      joelho.add(canela);
      // bota de couro com a ponta para a frente (+Z), solado e punho
      var bota = peca(new THREE.BoxGeometry(0.13, 0.10, 0.27), matBota, 0, -0.365, 0.045);
      joelho.add(bota);
      var biqueira = peca(new THREE.SphereGeometry(0.068, 10, 8), matBota, 0, -0.38, 0.165);
      biqueira.scale.set(0.95, 0.72, 1.0);
      joelho.add(biqueira);
      var solado = peca(new THREE.BoxGeometry(0.14, 0.035, 0.30),
        util.mat(0x2a1a10, { roughness: 0.9 }), 0, -0.405, 0.05);
      joelho.add(solado);
      var canoBota = peca(new THREE.CylinderGeometry(0.075, 0.068, 0.14, 10), matBota, 0, -0.30, 0);
      joelho.add(canoBota);
      var punhoBota = peca(new THREE.CylinderGeometry(0.084, 0.08, 0.065, 10), matBota, 0, -0.245, 0);
      joelho.add(punhoBota);
      var fivelaBota = peca(new THREE.BoxGeometry(0.055, 0.045, 0.02),
        util.mat(DOURADO, { roughness: 0.3, metalness: 0.8 }), 0.075 * lado, -0.30, 0.02);
      joelho.add(fivelaBota);
      quadril.add(joelho);

      corpo.add(quadril);
      return {
        quadril: quadril, joelho: joelho, bota: bota, canoBota: canoBota,
        biqueira: biqueira, solado: solado, punhoBota: punhoBota, fivelaBota: fivelaBota
      };
    }
    var pernaE = criarPerna(-1);
    var pernaD = criarPerna(1);

    /* ---------- tronco: túnica vinho, cinto, capa, espada nas costas ---------- */
    var tronco = new THREE.Group();
    tronco.position.y = 0.82;
    corpo.add(tronco);

    var tunica = peca(
      new THREE.CylinderGeometry(0.205, 0.285, 0.56, 14),
      matTronco, 0, 0.27, 0
    );
    tronco.add(tunica);

    // peito levemente mais claro para dar volume
    var peito = peca(
      new THREE.CylinderGeometry(0.215, 0.235, 0.30, 14),
      matTroncoClaro, 0, 0.40, 0
    );
    tronco.add(peito);

    // gola e barra da túnica
    var gola = peca(new THREE.TorusGeometry(0.125, 0.034, 8, 18), matTroncoClaro, 0, 0.545, 0);
    gola.rotation.x = Math.PI / 2;
    tronco.add(gola);
    var barra = peca(new THREE.TorusGeometry(0.282, 0.02, 8, 20), matFaixa, 0, 0.025, 0);
    barra.rotation.x = Math.PI / 2;
    barra.scale.set(1, 0.94, 1);
    tronco.add(barra);

    // cinto com fivela dourada (moldura + miolo) e furos
    var cinto = peca(new THREE.CylinderGeometry(0.272, 0.282, 0.09, 14), matCinto, 0, 0.10, 0);
    tronco.add(cinto);
    var fivela = peca(new THREE.BoxGeometry(0.12, 0.085, 0.03),
      util.mat(DOURADO, { roughness: 0.28, metalness: 0.85 }), 0, 0.10, 0.275);
    tronco.add(fivela);
    var fivelaMiolo = peca(new THREE.BoxGeometry(0.075, 0.045, 0.034), matCinto, 0, 0.10, 0.276);
    tronco.add(fivelaMiolo);
    [-0.16, -0.11, 0.11, 0.16].forEach(function (x) {
      var furo = peca(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6),
        util.mat(0x1c120a), x, 0.10, 0.262 - Math.abs(x) * 0.12);
      furo.rotation.x = Math.PI / 2;
      tronco.add(furo);
    });

    // faixa diagonal no peito com filete dourado
    var faixa = peca(new THREE.BoxGeometry(0.09, 0.52, 0.02), matFaixa, 0.02, 0.38, 0.225);
    faixa.rotation.z = 0.65;
    tronco.add(faixa);
    var faixaFilete = peca(new THREE.BoxGeometry(0.014, 0.52, 0.024), matDetalheCapa, 0.065, 0.38, 0.226);
    faixaFilete.rotation.z = 0.65;
    tronco.add(faixaFilete);

    // capa nas costas (pivô nos ombros, balança ao andar) com forro e barra
    var capa = new THREE.Group();
    capa.position.set(0, 0.54, -0.20);
    var tecidoCapa = peca(
      new THREE.BoxGeometry(0.46, 0.78, 0.035),
      matCapa, 0, -0.38, -0.03
    );
    capa.add(tecidoCapa);
    var forroCapa = peca(new THREE.PlaneGeometry(0.42, 0.74), matCapaForro, 0, -0.38, -0.011);
    capa.add(forroCapa);
    var barraCapa = peca(new THREE.BoxGeometry(0.47, 0.045, 0.042), matDetalheCapa, 0, -0.755, -0.03);
    capa.add(barraCapa);
    [-1, 1].forEach(function (lado) {
      var lateralCapa = peca(new THREE.BoxGeometry(0.03, 0.78, 0.042),
        matDetalheCapa, 0.222 * lado, -0.38, -0.03);
      capa.add(lateralCapa);
    });
    tronco.add(capa);

    // fecho da capa: broches nos ombros + corrente no peito
    var fechoCapa = new THREE.Group();
    [-1, 1].forEach(function (lado) {
      var broche = peca(new THREE.SphereGeometry(0.038, 10, 8), matDetalheCapa,
        0.155 * lado, 0.52, 0.185);
      broche.scale.z = 0.55;
      fechoCapa.add(broche);
    });
    var corrente = peca(new THREE.CylinderGeometry(0.008, 0.008, 0.30, 6),
      matDetalheCapa, 0, 0.50, 0.205);
    corrente.rotation.z = Math.PI / 2;
    corrente.rotation.y = 0.12;
    fechoCapa.add(corrente);
    tronco.add(fechoCapa);

    // espada cruzada nas costas, por cima da capa
    var espada = new THREE.Group();
    espada.position.set(0.05, 0.34, -0.30);
    espada.rotation.z = 0.62;
    espada.rotation.x = 0.10;
    var lamina = peca(new THREE.BoxGeometry(0.055, 0.62, 0.016),
      util.mat(METAL, { roughness: 0.22, metalness: 0.9 }), 0, -0.36, 0);
    espada.add(lamina);
    var sulco = peca(new THREE.BoxGeometry(0.014, 0.56, 0.02),
      util.mat(0x8a9098, { roughness: 0.35, metalness: 0.85 }), 0, -0.36, 0);
    espada.add(sulco);
    var ponta = peca(new THREE.ConeGeometry(0.04, 0.12, 4),
      util.mat(METAL, { roughness: 0.22, metalness: 0.9 }), 0, -0.72, 0);
    ponta.rotation.x = Math.PI;
    ponta.scale.z = 0.3;
    espada.add(ponta);
    var guarda = peca(new THREE.BoxGeometry(0.20, 0.035, 0.045),
      util.mat(DOURADO, { roughness: 0.28, metalness: 0.85 }), 0, -0.03, 0);
    espada.add(guarda);
    [-1, 1].forEach(function (lado) {
      var pontaGuarda = peca(new THREE.SphereGeometry(0.028, 8, 8),
        util.mat(DOURADO, { roughness: 0.28, metalness: 0.85 }), 0.105 * lado, -0.03, 0);
      espada.add(pontaGuarda);
    });
    var cabo = peca(new THREE.CylinderGeometry(0.026, 0.026, 0.17, 8), util.mat(COURO), 0, 0.075, 0);
    espada.add(cabo);
    [0.03, 0.075, 0.12].forEach(function (y) {
      var anelCabo = peca(new THREE.TorusGeometry(0.028, 0.007, 6, 12),
        util.mat(0x3a2412), 0, y, 0);
      anelCabo.rotation.x = Math.PI / 2;
      espada.add(anelCabo);
    });
    var pomo = peca(new THREE.SphereGeometry(0.04, 10, 8),
      util.mat(VERMELHO, { roughness: 0.25, emissive: 0x550000 }), 0, 0.18, 0);
    espada.add(pomo);
    tronco.add(espada);

    /* ---------- braços (pivô no ombro) ---------- */
    function criarBraco(lado) {
      var ombro = new THREE.Group();
      ombro.position.set(0.27 * lado, 0.50, 0); // y absoluto ≈ 1,32

      var ombreira = peca(new THREE.SphereGeometry(0.115, 12, 9), matOmbreira, 0.015 * lado, 0.01, 0);
      ombreira.scale.y = 0.82;
      ombro.add(ombreira);
      var aroOmbreira = peca(new THREE.TorusGeometry(0.105, 0.016, 8, 18),
        matDetalheCapa, 0.015 * lado, -0.045, 0);
      aroOmbreira.rotation.x = Math.PI / 2;
      ombro.add(aroOmbreira);

      var manga = peca(new THREE.CylinderGeometry(0.082, 0.066, 0.30, 10), matManga, 0.02 * lado, -0.17, 0);
      ombro.add(manga);
      var punhoManga = peca(new THREE.CylinderGeometry(0.07, 0.066, 0.05, 10), matFaixa, 0.02 * lado, -0.31, 0);
      ombro.add(punhoManga);
      var antebraco = peca(new THREE.CylinderGeometry(0.055, 0.048, 0.26, 10), matPele, 0.025 * lado, -0.43, 0);
      ombro.add(antebraco);
      // bracelete de couro com rebites
      var bracelete = peca(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 10), matBracelete, 0.025 * lado, -0.50, 0);
      ombro.add(bracelete);
      var mao = peca(new THREE.SphereGeometry(0.062, 11, 9), matPele, 0.025 * lado, -0.60, 0);
      mao.scale.y = 1.15;
      ombro.add(mao);
      var polegar = peca(new THREE.SphereGeometry(0.026, 8, 8), matPele,
        0.025 * lado - 0.045 * lado, -0.585, 0.035);
      polegar.scale.y = 1.35;
      ombro.add(polegar);

      tronco.add(ombro);
      return {
        ombro: ombro, ombreira: ombreira, aroOmbreira: aroOmbreira, manga: manga,
        punhoManga: punhoManga, antebraco: antebraco, bracelete: bracelete,
        mao: mao, polegar: polegar, lado: lado
      };
    }
    var bracoE = criarBraco(-1);
    var bracoD = criarBraco(1);

    /* ================================================================
       CABEÇA NOVA — geometria deformada por raça + rosto em textura.
       Antes era esfera com olhos/bochechas/queixo colados (o Pablo achou
       estranho de perto). Agora a silhueta vem da deformação dos vértices
       e o rosto (olhos, sobrancelhas, boca, blush, expressões) é desenhado
       num canvas 512x256 aplicado na cabeça.
       UV da esfera do Three: a frente (+Z) cai em u=0,25, o topo em v=1
       (canvas: x=128 é o centro do rosto, y cresce para baixo). Olhos em
       x=128±32, y=124 reproduzem as posições angulares dos olhos 3D antigos.
       ================================================================ */
    function suave01(a, b, v) {
      var k = Math.max(0, Math.min(1, (v - a) / (b - a)));
      return k * k * (3 - 2 * k);
    }
    function gauss(v, centro, largura) {
      var d = (v - centro) / largura;
      return Math.exp(-d * d);
    }
    function rgbaCss(cor, alfa) {
      return 'rgba(' + ((cor >> 16) & 255) + ',' + ((cor >> 8) & 255) + ',' +
        (cor & 255) + ',' + alfa + ')';
    }

    /* Perfil de deformação por raça. sx/sy/sz mantêm a caixa externa perto
       da antiga (cabelo, capuz, elmo e circlet continuam encaixando);
       o resto esculpe mandíbula, bochecha, testa, crista e queixo. */
    var PERFIL_CABECA = {
      humano:     { sx: 0.94, sy: 1.04, sz: 0.98, mandibula: 0.04, bochecha: 0.03, bochechaY: -0.08, taperQueixo: 0.16, taperTopo: 0.05, testa: 0.008, crista: 0,     queixoProj: 0.012 },
      anao:       { sx: 1.03, sy: 0.98, sz: 0.99, mandibula: 0.14, bochecha: 0.05, bochechaY: -0.10, taperQueixo: 0.02, taperTopo: 0.10, testa: 0.012, crista: 0.014, queixoProj: 0.010 },
      elfo:       { sx: 0.87, sy: 1.07, sz: 0.95, mandibula: -0.02, bochecha: 0.07, bochechaY: 0.12, taperQueixo: 0.34, taperTopo: 0.08, testa: 0.006, crista: 0.004, queixoProj: 0.020 },
      halfling:   { sx: 1.00, sy: 0.99, sz: 0.99, mandibula: 0.02, bochecha: 0.08, bochechaY: -0.12, taperQueixo: 0.20, taperTopo: 0.04, testa: 0.010, crista: 0,     queixoProj: 0.006 },
      gnomo:      { sx: 0.98, sy: 1.00, sz: 0.98, mandibula: -0.04, bochecha: 0.04, bochechaY: -0.05, taperQueixo: 0.30, taperTopo: -0.06, testa: 0.030, crista: 0.006, queixoProj: 0.008 },
      'meio-elfo':{ sx: 0.91, sy: 1.06, sz: 0.97, mandibula: 0.01, bochecha: 0.05, bochechaY: 0.06, taperQueixo: 0.26, taperTopo: 0.07, testa: 0.007, crista: 0.002, queixoProj: 0.016 },
      'meio-orc': { sx: 1.00, sy: 1.00, sz: 1.00, mandibula: 0.16, bochecha: 0.02, bochechaY: -0.15, taperQueixo: -0.02, taperTopo: 0.12, testa: -0.020, crista: 0.022, queixoProj: 0.035 },
      tiefling:   { sx: 0.94, sy: 1.06, sz: 0.97, mandibula: 0.02, bochecha: 0.04, bochechaY: 0.02, taperQueixo: 0.24, taperTopo: 0.07, testa: 0.008, crista: 0.006, queixoProj: 0.018 },
      draconato:  { sx: 0.96, sy: 1.02, sz: 1.00, mandibula: 0.06, bochecha: 0,    bochechaY: 0,     taperQueixo: 0.10, taperTopo: 0.14, testa: 0.004, crista: 0.020, queixoProj: 0.010, focinho: 0.155 }
    };

    function geometriaCabeca(raca) {
      if (cacheCabecas[raca]) return cacheCabecas[raca];
      var p = PERFIL_CABECA[raca] || PERFIL_CABECA.humano;
      var R = 0.185;
      var geoCab = new THREE.SphereGeometry(R, 40, 28);
      var pos = geoCab.attributes.position;
      var i, x, y, z, nx, ny, nz, frente, lado, fx, fz, banda;
      for (i = 0; i < pos.count; i++) {
        x = pos.getX(i); y = pos.getY(i); z = pos.getZ(i);
        nx = x / R; ny = y / R; nz = z / R;
        frente = Math.max(0, nz);
        lado = Math.abs(nx);
        fx = p.sx * (1
          + p.mandibula * gauss(ny, -0.55, 0.38)
          + p.bochecha * gauss(ny, p.bochechaY, 0.30)
          - p.taperQueixo * suave01(-0.45, -1, ny)
          - p.taperTopo * suave01(0.55, 1, ny));
        fz = p.sz * (1
          + p.mandibula * 0.5 * gauss(ny, -0.55, 0.40)
          + p.bochecha * 0.35 * gauss(ny, p.bochechaY, 0.30)
          - p.taperQueixo * 0.35 * suave01(-0.45, -1, ny)
          - p.taperTopo * 0.5 * suave01(0.55, 1, ny));
        if (p.focinho) {
          /* focinho integrado: banda entre os olhos e a mandíbula,
             estreitando a frente e projetando o focinho para +Z */
          banda = suave01(0.05, -0.20, ny) * suave01(-1.0, -0.72, ny);
          fx *= 1 - 0.34 * frente * banda;
        } else {
          banda = 0;
        }
        x *= fx;
        y *= p.sy;
        z *= fz;
        z += Math.pow(frente, 1.5) * (
          p.testa * gauss(ny, 0.58, 0.34)
          + p.crista * gauss(ny, 0.30, 0.15) * (0.6 + 0.4 * gauss(lado, 0.38, 0.30))
          + p.queixoProj * gauss(ny, -0.72, 0.30));
        if (p.focinho) {
          z += Math.pow(frente, 1.2) * p.focinho * banda * (1 - 0.45 * lado);
          z -= Math.pow(Math.max(0, -nz), 2) * 0.02; /* crânio alongado atrás */
        }
        pos.setXYZ(i, x, y, z);
      }
      if (geoCab.computeVertexNormals) geoCab.computeVertexNormals();
      /* solda as normais dos vértices coincidentes (costura do UV e polos)
         para não aparecer vinco de sombreado na lateral da cabeça */
      var nor = geoCab.attributes.normal;
      if (nor) {
        var grupos = {}, chave, g;
        for (i = 0; i < pos.count; i++) {
          chave = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) +
            ',' + pos.getZ(i).toFixed(4);
          if (!grupos[chave]) grupos[chave] = [];
          grupos[chave].push(i);
        }
        Object.keys(grupos).forEach(function (k) {
          g = grupos[k];
          if (g.length < 2) return;
          var mx = 0, my = 0, mz = 0, comp;
          g.forEach(function (idx) {
            mx += nor.getX(idx); my += nor.getY(idx); mz += nor.getZ(idx);
          });
          comp = Math.sqrt(mx * mx + my * my + mz * mz) || 1;
          g.forEach(function (idx) {
            nor.setXYZ(idx, mx / comp, my / comp, mz / comp);
          });
        });
        nor.needsUpdate = true;
      }
      pos.needsUpdate = true;
      geoCab.userData = geoCab.userData || {};
      geoCab.userData.cacheada = true;
      cacheCabecas[raca] = geoCab;
      return geoCab;
    }

    /* ---------- rosto desenhado em canvas ---------- */
    var ROSTO_RACA = {
      humano:     { olhoL: 15, olhoA: 16, sobranca: 6,   sobrancaAng: 0.12, bocaL: 40, blush: 0.16, sardas: 0 },
      anao:       { olhoL: 14, olhoA: 14, sobranca: 10,  sobrancaAng: 0.25, bocaL: 30, blush: 0.14, sardas: 0.5 },
      elfo:       { olhoL: 16, olhoA: 13, sobranca: 4.5, sobrancaAng: 0.35, bocaL: 26, blush: 0.10, sardas: 0 },
      halfling:   { olhoL: 15, olhoA: 16, sobranca: 5,   sobrancaAng: 0.10, bocaL: 32, blush: 0.34, sardas: 1 },
      gnomo:      { olhoL: 19, olhoA: 21, sobranca: 8,   sobrancaAng: 0.05, bocaL: 30, blush: 0.26, sardas: 0.6 },
      'meio-elfo':{ olhoL: 15.5, olhoA: 15, sobranca: 5, sobrancaAng: 0.25, bocaL: 29, blush: 0.13, sardas: 0.2 },
      'meio-orc': { olhoL: 13, olhoA: 12, sobranca: 10,  sobrancaAng: 0.40, bocaL: 38, blush: 0.05, sardas: 0 },
      tiefling:   { olhoL: 15, olhoA: 15, sobranca: 6,   sobrancaAng: 0.30, bocaL: 30, blush: 0.12, sardas: 0 },
      draconato:  { olhoL: 14, olhoA: 14, sobranca: 0,   sobrancaAng: 0,    bocaL: 88, blush: 0,    sardas: 0 }
    };

    function desenharRosto(ctx, w, h, estado, expressao) {
      var raca = estado.raca, sub = estado.subraca;
      var pele = estado.corPele, cabelo = estado.corCabelo, olhos = estado.corOlhos;
      var pr = ROSTO_RACA[raca] || ROSTO_RACA.humano;
      var cx = 128, olhoY = 124, olhoDX = 32, bocaY = raca === 'meio-orc' ? 176 : 172;
      var i, j, x, y, grad;

      /* pele: luz no rosto (x=128), sombra nas laterais e atrás da cabeça */
      grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, hexCss(clarear(pele, 0.82)));
      grad.addColorStop(0.25, hexCss(clarear(pele, 1.05)));
      grad.addColorStop(0.5, hexCss(clarear(pele, 0.92)));
      grad.addColorStop(0.75, hexCss(clarear(pele, 0.85)));
      grad.addColorStop(1, hexCss(clarear(pele, 0.82)));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(255,255,255,0.10)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.20)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      if (raca === 'draconato') {
        /* escamas sobrepostas na cabeça inteira + focinho mais claro */
        ctx.lineWidth = 2.2;
        for (j = 0; j < 11; j++) for (i = 0; i < 18; i++) {
          x = i * 30 + (j % 2 ? 15 : 0); y = j * 24;
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.fillStyle = j % 2 ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.09)';
          ctx.beginPath();
          ctx.arc(x, y, 18, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        grad = ctx.createRadialGradient(cx, 168, 6, cx, 168, 62);
        grad.addColorStop(0, rgbaCss(clarear(pele, 1.28), 0.55));
        grad.addColorStop(1, rgbaCss(clarear(pele, 1.28), 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, 168, 62, 52, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      /* blush discreto (some no draconato/meio-orc quase todo) */
      if (pr.blush > 0) {
        [-1, 1].forEach(function (lado) {
          grad = ctx.createRadialGradient(cx + 50 * lado, 150, 2, cx + 50 * lado, 150, 24);
          grad.addColorStop(0, 'rgba(232,120,100,' + pr.blush + ')');
          grad.addColorStop(1, 'rgba(232,120,100,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx + 50 * lado, 150, 24, 16, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      /* sardas determinísticas (halfling/gnomo/anão) */
      if (pr.sardas > 0) {
        ctx.fillStyle = 'rgba(120,72,40,' + (0.35 * pr.sardas) + ')';
        for (i = 0; i < 26; i++) {
          x = cx + Math.sin(i * 2.399) * 52;
          y = 144 + Math.cos(i * 1.71) * 11;
          ctx.beginPath();
          ctx.arc(x, y, 1.4 + (i % 3) * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      /* cicatriz do meio-orc, desenhada (antes era caixinha flutuando) */
      if (raca === 'meio-orc') {
        ctx.strokeStyle = 'rgba(216,200,176,0.85)';
        ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - 58, 132); ctx.lineTo(cx - 44, 158); ctx.stroke();
        ctx.lineWidth = 2;
        [-8, 0, 8].forEach(function (dy) {
          ctx.beginPath();
          ctx.moveTo(cx - 56 + dy * 0.4, 145 + dy);
          ctx.lineTo(cx - 46 + dy * 0.4, 143 + dy);
          ctx.stroke();
        });
      }
      /* pintura de guerra do bárbaro, na textura (antes flutuava no rosto) */
      if (estado.pinturaGuerra) {
        ctx.strokeStyle = 'rgba(176,42,30,0.9)';
        ctx.lineCap = 'round';
        [-1, 1].forEach(function (lado) {
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(cx + 38 * lado, 138);
          ctx.lineTo(cx + 62 * lado, 150);
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(cx + 40 * lado, 150);
          ctx.lineTo(cx + 60 * lado, 160);
          ctx.stroke();
        });
      }


      /* ---------- sobrancelhas ---------- */
      var sobrancaY = raca === 'gnomo' ? 96 : 102;
      if (expressao === 'surpresa') sobrancaY -= 9;
      if (expressao === 'feliz') sobrancaY -= 4;
      if (pr.sobranca > 0) {
        var lumCabelo = ((cabelo >> 16) & 255) * 0.3 +
          ((cabelo >> 8) & 255) * 0.59 + (cabelo & 255) * 0.11;
        ctx.strokeStyle = hexCss(clarear(cabelo, lumCabelo > 175 ? 0.52 : 0.85));
        ctx.lineWidth = pr.sobranca;
        ctx.lineCap = 'round';
        [-1, 1].forEach(function (lado) {
          var x0 = cx + (olhoDX - 15) * lado;   /* ponta interna */
          var x1 = cx + (olhoDX + 16) * lado;   /* ponta externa */
          var y0 = sobrancaY, y1 = sobrancaY;
          if (expressao === 'bravo') { y0 += 9; y1 -= 3; }
          else if (expressao === 'surpresa') { y0 -= 2; y1 -= 5; }
          else { y1 -= pr.sobrancaAng * 14; }
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 4, x1, y1);
          ctx.stroke();
        });
      } else {
        /* draconato: sombra da crista óssea sobre os olhos */
        [-1, 1].forEach(function (lado) {
          grad = ctx.createRadialGradient(cx + olhoDX * lado, 106, 2,
            cx + olhoDX * lado, 106, 26);
          grad.addColorStop(0, 'rgba(0,0,0,0.30)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx + olhoDX * lado, 106, 26, 13, 0, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      /* ---------- olhos ---------- */
      var solido = raca === 'tiefling' || raca === 'draconato' || sub === 'drow';
      [-1, 1].forEach(function (lado) {
        var ex = cx + olhoDX * lado;
        var L = pr.olhoL, A = pr.olhoA;
        ctx.lineCap = 'round';
        if (expressao === 'feliz') {
          /* olhos ^^ */
          ctx.strokeStyle = '#2a1a12';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(ex - L, olhoY + 4);
          ctx.quadraticCurveTo(ex, olhoY - A - 2, ex + L, olhoY + 4);
          ctx.stroke();
          return;
        }
        if (expressao === 'piscar') {
          ctx.strokeStyle = '#2a1a12';
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(ex - L, olhoY - 2);
          ctx.quadraticCurveTo(ex, olhoY + A * 0.55, ex + L, olhoY - 2);
          ctx.stroke();
          /* cílios para baixo */
          ctx.lineWidth = 2.4;
          [-0.55, 0, 0.55].forEach(function (f) {
            ctx.beginPath();
            ctx.moveTo(ex + f * L, olhoY + A * 0.42);
            ctx.lineTo(ex + f * L * 1.15, olhoY + A * 0.42 + 5);
            ctx.stroke();
          });
          return;
        }
        var alturaOlho = A * (expressao === 'surpresa' ? 1.35
          : expressao === 'bravo' ? 0.62 : 1);
        /* amêndoa do olho */
        ctx.beginPath();
        ctx.moveTo(ex - L, olhoY);
        ctx.quadraticCurveTo(ex, olhoY - alturaOlho * 1.25, ex + L, olhoY);
        ctx.quadraticCurveTo(ex, olhoY + alturaOlho * 0.95, ex - L, olhoY);
        ctx.closePath();
        if (solido) {
          grad = ctx.createRadialGradient(ex, olhoY, 2, ex, olhoY, L);
          grad.addColorStop(0, hexCss(clarear(olhos, 1.35)));
          grad.addColorStop(1, hexCss(clarear(olhos, 0.62)));
          ctx.fillStyle = grad;
        } else {
          ctx.fillStyle = '#f7f2e8';
        }
        ctx.fill();
        ctx.save();
        ctx.clip();
        if (!solido || raca === 'draconato' || sub === 'drow') {
          var irisR = L * (expressao === 'surpresa' ? 0.42 : 0.54);
          grad = ctx.createRadialGradient(ex, olhoY, 1, ex, olhoY, irisR);
          grad.addColorStop(0, hexCss(clarear(olhos, 1.3)));
          grad.addColorStop(0.75, hexCss(olhos));
          grad.addColorStop(1, hexCss(clarear(olhos, 0.55)));
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ex, olhoY, irisR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#120c0a';
          ctx.beginPath();
          if (raca === 'draconato') {
            ctx.ellipse(ex, olhoY, irisR * 0.22, irisR * 0.85, 0, 0, Math.PI * 2);
          } else {
            ctx.arc(ex, olhoY, irisR * 0.45, 0, Math.PI * 2);
          }
          ctx.fill();
        } else {
          /* tiefling: olho sólido, centro mais escuro, sem pupila */
          grad = ctx.createRadialGradient(ex, olhoY, 1, ex, olhoY, L * 0.6);
          grad.addColorStop(0, 'rgba(0,0,0,0.45)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ex, olhoY, L * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        /* brilho */
        ctx.fillStyle = 'rgba(255,255,255,0.95)';
        ctx.beginPath();
        ctx.arc(ex - L * 0.28, olhoY - alturaOlho * 0.38, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.beginPath();
        ctx.arc(ex + L * 0.3, olhoY + alturaOlho * 0.3, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        /* cílio superior (+ asa no elfo/meio-elfo/tiefling) */
        ctx.strokeStyle = '#241610';
        ctx.lineWidth = raca === 'elfo' || raca === 'tiefling' ? 4.5 : 4;
        ctx.beginPath();
        ctx.moveTo(ex - L, olhoY);
        ctx.quadraticCurveTo(ex, olhoY - alturaOlho * 1.3, ex + L, olhoY);
        ctx.stroke();
        if (raca === 'elfo' || raca === 'meio-elfo' || raca === 'tiefling') {
          ctx.lineWidth = 3.4;
          ctx.beginPath();
          ctx.moveTo(ex + L * lado, olhoY - 1);
          ctx.lineTo(ex + (L + 7) * lado, olhoY - 6);
          ctx.stroke();
        }
        if (expressao === 'bravo') {
          /* pálpebra pesada por cima */
          ctx.strokeStyle = 'rgba(36,22,16,0.85)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.moveTo(ex - L, olhoY - alturaOlho * 0.55);
          ctx.lineTo(ex + L, olhoY - alturaOlho * 0.55 + (lado > 0 ? -3 : 3));
          ctx.stroke();
        }
      });

      /* ---------- boca ---------- */
      var bocaL = pr.bocaL;
      ctx.lineCap = 'round';
      if (raca === 'draconato') {
        /* linha da boca ao longo do focinho (dentes 3D por cima) */
        ctx.strokeStyle = 'rgba(20,10,8,0.75)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - bocaL / 2, 166);
        ctx.quadraticCurveTo(cx, 174, cx + bocaL / 2, 166);
        ctx.stroke();
      } else if (expressao === 'feliz') {
        /* sorriso aberto com dentes e língua */
        ctx.beginPath();
        ctx.moveTo(cx - bocaL / 2, bocaY - 4);
        ctx.quadraticCurveTo(cx, bocaY + 22, cx + bocaL / 2, bocaY - 4);
        ctx.quadraticCurveTo(cx, bocaY + 4, cx - bocaL / 2, bocaY - 4);
        ctx.closePath();
        ctx.fillStyle = '#6e2a28';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.fillStyle = '#f4ead8';
        ctx.fillRect(cx - bocaL / 2, bocaY - 6, bocaL, 7);
        ctx.fillStyle = '#c65a5e';
        ctx.beginPath();
        ctx.ellipse(cx, bocaY + 15, bocaL * 0.3, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#7a3b34';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx - bocaL / 2, bocaY - 4);
        ctx.quadraticCurveTo(cx, bocaY + 22, cx + bocaL / 2, bocaY - 4);
        ctx.stroke();
      } else if (expressao === 'surpresa') {
        ctx.fillStyle = '#5e2422';
        ctx.beginPath();
        ctx.ellipse(cx, bocaY + 4, 9, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7a3b34';
        ctx.lineWidth = 3;
        ctx.stroke();
      } else if (expressao === 'bravo') {
        ctx.strokeStyle = '#6e322c';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx - bocaL / 2, bocaY + 8);
        ctx.quadraticCurveTo(cx, bocaY - 4, cx + bocaL / 2, bocaY + 8);
        ctx.stroke();
      } else {
        /* sorriso neutro + lábio inferior */
        ctx.strokeStyle = '#7a3b34';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(cx - bocaL / 2, bocaY - 3);
        ctx.quadraticCurveTo(cx, bocaY + 11, cx + bocaL / 2, bocaY - 3);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(198,110,100,0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - bocaL * 0.28, bocaY + 10);
        ctx.quadraticCurveTo(cx, bocaY + 15, cx + bocaL * 0.28, bocaY + 10);
        ctx.stroke();
      }
    }

    function texturaRosto(estado, expressao) {
      var chave = 'rosto|' + estado.raca + '|' + (estado.subraca || '') + '|' +
        estado.corPele + '|' + estado.corCabelo + '|' + estado.corOlhos + '|' +
        (estado.pinturaGuerra ? 'guerra' : '') + '|' + expressao;
      if (cacheTexturas[chave]) return cacheTexturas[chave];
      if (!util || !util.texturaCanvas) return null;
      var tex = null;
      try {
        tex = util.texturaCanvas(512, 256, function (ctx, w, h) {
          desenharRosto(ctx, w, h, estado, expressao);
        });
      } catch (e) { return null; }
      cacheTexturas[chave] = tex;
      return tex;
    }

    /* Estado do rosto deste boneco + API de expressões. A expressão volta
       ao neutro sozinha; piscar só acontece no neutro (idle). */
    var rostoEstado = {
      raca: 'humano', subraca: null, corPele: PELE, corCabelo: CABELO,
      corOlhos: 0x4a2c14, pinturaGuerra: false
    };
    var expressaoAtual = 'neutro';
    var expressaoAte = 0;
    var tempoAtual = 0;
    var piscando = false;
    var EXPRESSOES = ['neutro', 'feliz', 'surpresa', 'bravo', 'piscar'];

    function aplicarTexturaRosto() {
      var nome = (piscando && expressaoAtual === 'neutro')
        ? 'piscar' : expressaoAtual;
      var tex = texturaRosto(rostoEstado, nome);
      if (tex) {
        if (matCabeca.map !== tex) {
          matCabeca.map = tex;
          matCabeca.needsUpdate = true;
        }
        definirCor(matCabeca, 0xffffff);
      } else {
        if (matCabeca.map) {
          matCabeca.map = null;
          matCabeca.needsUpdate = true;
        }
        definirCor(matCabeca, rostoEstado.corPele);
      }
    }
    function definirExpressao(nome, duracao) {
      if (EXPRESSOES.indexOf(nome) < 0) return;
      expressaoAtual = nome;
      expressaoAte = nome === 'neutro' ? 0
        : tempoAtual + (typeof duracao === 'number' && duracao > 0 ? duracao : 3);
      aplicarTexturaRosto();
    }

    /* ---------- cabeça (deformada por raça, rosto em textura) ---------- */
    var cabeca = new THREE.Group();
    cabeca.position.y = 0.58; // y absoluto ≈ 1,40 (base do pescoço)
    tronco.add(cabeca);

    var pescoco = peca(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 10), matPele, 0, 0.02, 0);
    cabeca.add(pescoco);
    // lenço no pescoço (cor trocável por classe)
    var lenco = peca(new THREE.TorusGeometry(0.105, 0.045, 9, 16), util.mat(VERMELHO), 0, 0.045, 0);
    lenco.rotation.x = Math.PI / 2;
    cabeca.add(lenco);
    var noLenco = peca(new THREE.SphereGeometry(0.04, 9, 8), util.mat(VERMELHO), 0.07, 0.01, 0.09);
    cabeca.add(noLenco);

    var rosto = peca(geometriaCabeca('humano'), matCabeca, 0, 0.20, 0);
    cabeca.add(rosto); // topo ≈ 1,40 + 0,20 + 0,19 = 1,79 com cabelo
    aplicarTexturaRosto();

    // cabelo base: calota deslocada para trás + franja (estilos por cima)
    var cabelo = peca(new THREE.SphereGeometry(0.195, 18, 14), matCabelo, 0, 0.245, -0.035);
    cabelo.scale.set(1.05, 0.92, 1.02);
    cabeca.add(cabelo);
    var franja = peca(new THREE.BoxGeometry(0.30, 0.09, 0.10), matCabelo, 0, 0.345, 0.115);
    franja.rotation.x = 0.35;
    cabeca.add(franja);

    // faixa vinho na testa com nó atrás (visual padrão sem classe);
    // grupo único: esconder a faixa esconde nó e pontas junto
    var faixaTesta = new THREE.Group();
    cabeca.add(faixaTesta);
    var aroFaixa = peca(new THREE.TorusGeometry(0.183, 0.032, 9, 22), util.mat(VINHO), 0, 0.30, -0.01);
    aroFaixa.rotation.x = Math.PI / 2 - 0.16;
    aroFaixa.scale.set(0.96, 1.0, 1.0);
    faixaTesta.add(aroFaixa);
    var noFaixa = peca(new THREE.SphereGeometry(0.038, 8, 8), util.mat(VINHO), 0.10, 0.30, -0.16);
    faixaTesta.add(noFaixa);
    [-0.035, 0.035].forEach(function (dx) {
      var pontaFaixa = peca(new THREE.BoxGeometry(0.045, 0.16, 0.016),
        util.mat(VINHO), 0.10 + dx, 0.19, -0.185);
      pontaFaixa.rotation.z = dx * 3;
      faixaTesta.add(pontaFaixa);
    });

    /* Olhos, sobrancelhas e boca vivem na textura do rosto; aqui só as
       orelhas base (raças de orelha pontuda escondem e põem as delas). */
    var orelhasBase = [], orelhasInternas = [];
    [-1, 1].forEach(function (lado) {

      var orelha = peca(new THREE.SphereGeometry(0.04, 10, 9), matPele, 0.172 * lado, 0.19, 0);
      orelha.scale.set(0.55, 1.05, 0.8);
      cabeca.add(orelha);
      orelhasBase.push(orelha);
      var orelhaInt = peca(new THREE.SphereGeometry(0.024, 8, 8), matNariz, 0.188 * lado, 0.19, 0.008);
      orelhaInt.scale.set(0.4, 0.9, 0.65);
      cabeca.add(orelhaInt);
      orelhasInternas.push(orelhaInt);
    });

    /* Nariz com ponte, ponta e narinas (grupo: raça escala/esconde). */
    var nariz = new THREE.Group();
    nariz.position.set(0, 0.155, 0.172);
    cabeca.add(nariz);
    var ponteNariz = peca(new THREE.BoxGeometry(0.026, 0.075, 0.024), matNariz, 0, 0.032, -0.004);
    ponteNariz.rotation.x = 0.22;
    nariz.add(ponteNariz);
    var pontaNariz = peca(new THREE.SphereGeometry(0.027, 10, 8), matNariz, 0, -0.008, 0.014);
    pontaNariz.scale.set(1.05, 0.82, 0.85);
    nariz.add(pontaNariz);
    [-1, 1].forEach(function (lado) {
      var narina = peca(new THREE.SphereGeometry(0.0065, 7, 6), matEscuro, 0.014 * lado, -0.024, 0.026);
      narina.castShadow = false;
      nariz.add(narina);
      var asaNariz = peca(new THREE.SphereGeometry(0.016, 8, 7), matNariz, 0.024 * lado, -0.016, 0.008);
      asaNariz.scale.set(0.8, 0.75, 0.8);
      nariz.add(asaNariz);
    });


    /* ================================================================
       APARÊNCIA — raça, classe, cores e escala (aplicarAparencia)
       ================================================================ */
    var RACAS = ['humano', 'anao', 'elfo', 'halfling', 'draconato', 'gnomo',
      'meio-elfo', 'meio-orc', 'tiefling'];
    var ESTILOS_CABELO = ['curto', 'longo', 'moicano', 'preso', 'cacheado', 'tranca'];
    var LARGURA_RACA = {
      anao: 1.25, 'meio-orc': 1.3, draconato: 1.2,
      elfo: 0.88, 'meio-elfo': 0.88, gnomo: 0.88
    };
    var PESO_REF = {
      halfling: 20, gnomo: 20, anao: 75, elfo: 55, 'meio-elfo': 70,
      humano: 80, tiefling: 80, draconato: 125, 'meio-orc': 105
    };
    /* Defaults dos campos novos por raça (cfg pode sobrescrever). */
    var CABELO_PADRAO = {
      humano: 'curto', anao: 'tranca', elfo: 'longo', halfling: 'cacheado',
      gnomo: 'cacheado', 'meio-elfo': 'longo', 'meio-orc': 'preso',
      tiefling: 'longo', draconato: null
    };
    var OLHO_PADRAO = {
      humano: 0x4a2c14, anao: 0x5a3418, elfo: 0x2e8a5a, halfling: 0x5a3a1a,
      gnomo: 0x4a6ad8, 'meio-elfo': 0x3a9a6a, 'meio-orc': 0x8a2a1a,
      tiefling: 0xd02020, draconato: 0xf0c020
    };
    /* Ancestral dracônico -> cor da escama (chaves com/sem acento). */
    var ANCESTRAL_COR = {
      negro: 0x23232a, preto: 0x23232a, azul: 0x2456a8, latao: 0xb08a3e,
      'latão': 0xb08a3e, bronze: 0x9a6a34, cobre: 0xb05a2e,
      dourado: 0xd8a820, ouro: 0xd8a820, prata: 0xc8ccd4, prateado: 0xc8ccd4,
      verde: 0x2e7a3a, vermelho: 0xb02a1e, branco: 0xe4e8ec
    };
    /* Roupa/capa por classe. capa: null = sem capa.
       ombreira: padrao|metal|pele|oculta. textura: tecido|couro|metal|pele. */
    var CLASSE_VISUAL = {
      guerreiro:  { tronco: 0x6a7078, metal: 0.65, rugoso: 0.42, capa: VINHO_ESCURO, forro: 0x8a1a1e, faixa: VINHO,    ombreira: 'metal', textura: 'metal' },
      paladino:   { tronco: 0xd8dce2, metal: 0.8,  rugoso: 0.28, capa: 0xe8e0cc,     forro: 0xb02a2e, faixa: DOURADO,  ombreira: 'metal', textura: 'metal' },
      barbaro:    { tronco: null,     metal: 0,    rugoso: 0.7,  capa: null,         forro: null,     faixa: COURO,    ombreira: 'pele',  textura: 'pele' },
      mago:       { tronco: 0x4a1440, metal: 0,    rugoso: 0.92, capa: 0x2e0a2e,     forro: 0x8a6a2a, faixa: DOURADO,  ombreira: 'padrao', textura: 'tecido' },
      feiticeiro: { tronco: 0xa81c2e, metal: 0.05, rugoso: 0.62, capa: VINHO_ESCURO, forro: 0xc9a24b, faixa: DOURADO,  ombreira: 'padrao', textura: 'tecido' },
      bruxo:      { tronco: 0x241428, metal: 0,    rugoso: 0.92, capa: 0x120a18,     forro: 0x4a2a6a, faixa: 0x5a2a7a, ombreira: 'padrao', textura: 'tecido' },
      clerigo:    { tronco: 0x8a8f98, metal: 0.6,  rugoso: 0.42, capa: VINHO_ESCURO, forro: 0xe8e0cc, faixa: VINHO,    ombreira: 'metal', textura: 'metal' },
      druida:     { tronco: 0x4a5a2e, metal: 0,    rugoso: 0.95, capa: 0x3a2e1a,     forro: 0x5e7a38, faixa: COURO,    ombreira: 'padrao', textura: 'couro' },
      ladino:     { tronco: 0x2e2620, metal: 0,    rugoso: 0.8,  capa: 0x1c1814,     forro: 0x4a4238, faixa: 0x171310, ombreira: 'padrao', textura: 'couro' },
      patrulheiro:{ tronco: 0x2e4a2e, metal: 0,    rugoso: 0.88, capa: 0x1e3620,     forro: 0x6a7a3a, faixa: COURO,    ombreira: 'padrao', textura: 'couro' },
      bardo:      { tronco: 0x146a6a, metal: 0,    rugoso: 0.72, capa: VINHO_ESCURO, forro: 0xe0b84a, faixa: VERMELHO, ombreira: 'padrao', textura: 'tecido' },
      monge:      { tronco: 0xd8c8a8, metal: 0,    rugoso: 0.95, capa: null,         forro: null,     faixa: 0xe07a1e, ombreira: 'oculta', textura: 'tecido' }
    };

    var gruposAcessorios = []; // todos os grupos removíveis atuais
    var caudaAtual = null;     // balança no animar
    var orbeFlutuante = null;  // { grupo, lado, maoX, altura } — flutua no animar
    var armasMao = [];         // grupos de arma empunhada (guardar/sacar)
    var armaGuardada = false;  // estado visual; sync fica no app/multiplayer
    var cabeloEstiloAtual = null; // grupo do estilo (capuz/chapéu esconde)
    var balancos = [];         // { grupo, baseX, baseZ, amp, fase } cabelo/barba

    function corValida(v) {
      if (typeof v === 'number' && isFinite(v)) return v;
      if (typeof v === 'string') {
        var s = v.replace(/^#/, '');
        if (/^[0-9a-fA-F]{6}$/.test(s)) return parseInt(s, 16);
        if (/^[0-9a-fA-F]{3}$/.test(s)) {
          return parseInt(s[0] + s[0] + s[1] + s[1] + s[2] + s[2], 16);
        }
      }
      return null;
    }
    function clarear(cor, fator) { // fator >1 clareia, <1 escurece
      var r = Math.min(255, Math.round(((cor >> 16) & 255) * fator));
      var g = Math.min(255, Math.round(((cor >> 8) & 255) * fator));
      var b = Math.min(255, Math.round((cor & 255) * fator));
      return (r << 16) | (g << 8) | b;
    }
    function definirCor(material, cor) {
      if (material.color && material.color.setHex) material.color.setHex(cor);
      else material.color = cor;
    }
    function definirEmissivo(material, cor, intensidade) {
      if (material.emissive && material.emissive.setHex) material.emissive.setHex(cor);
      else material.emissive = cor;
      if (typeof intensidade === 'number') material.emissiveIntensity = intensidade;
    }
    function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }

    /* Grupo de acessório removível: um por pai (cabeça, tronco, braços,
       pernas), todos com o mesmo nome ('acessoriosRaca'/'acessoriosClasse'). */
    function novoGrupoAcessorio(nome, pai) {
      var g = new THREE.Group();
      g.name = nome;
      pai.add(g);
      gruposAcessorios.push(g);
      return g;
    }
    function removerAcessorios() {
      gruposAcessorios.forEach(function (g) {
        if (g.parent) g.parent.remove(g);
        /* Geometrias dos construtores vêm do cache (reutilizadas na próxima
           prévia, sem vazar); só descarta o que não for cacheado. Materiais
           são cacheados (util.mat) ou próprios — nunca descartar. */
        g.traverse(function (obj) {
          if (obj.geometry && obj.geometry.dispose &&
              !(obj.geometry.userData && obj.geometry.userData.cacheada)) {
            obj.geometry.dispose();
          }
        });
      });
      gruposAcessorios = [];
      caudaAtual = null;
      orbeFlutuante = null;
      armasMao = [];
      cabeloEstiloAtual = null;
      balancos = [];
    }
    function registrarBalanco(grupoBalanco, amp, fase) {
      balancos.push({
        grupo: grupoBalanco, baseX: grupoBalanco.rotation.x,
        baseZ: grupoBalanco.rotation.z, amp: amp, fase: fase || 0
      });
    }

    /* ---------- construtores de peças (geometria em cache) ---------- */
    var cacheGeometrias = {};
    function geo(chave, criar) {
      if (!cacheGeometrias[chave]) {
        var g = criar();
        g.userData = g.userData || {};
        g.userData.cacheada = true;
        cacheGeometrias[chave] = g;
      }
      return cacheGeometrias[chave];
    }
    function caixa(pai, w, h, d, material, x, y, z) {
      var m = peca(geo('cx' + w + ',' + h + ',' + d, function () {
        return new THREE.BoxGeometry(w, h, d);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function cilindro(pai, rTopo, rBase, h, material, x, y, z, seg) {
      seg = seg || 10;
      var m = peca(geo('cl' + rTopo + ',' + rBase + ',' + h + ',' + seg, function () {
        return new THREE.CylinderGeometry(rTopo, rBase, h, seg);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function esfera(pai, r, material, x, y, z) {
      var m = peca(geo('es' + r, function () {
        return new THREE.SphereGeometry(r, 12, 10);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function cone(pai, r, h, material, x, y, z, seg) {
      seg = seg || 10;
      var m = peca(geo('co' + r + ',' + h + ',' + seg, function () {
        return new THREE.ConeGeometry(r, h, seg);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function torus(pai, r, tubo, material, x, y, z, arco) {
      var m = peca(geo('to' + r + ',' + tubo + ',' + (arco || 0), function () {
        return new THREE.TorusGeometry(r, tubo, 8, 22, arco || Math.PI * 2);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function plano(pai, w, h, material, x, y, z) {
      var m = peca(geo('pl' + w + ',' + h, function () {
        return new THREE.PlaneGeometry(w, h);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    function circulo(pai, r, material, x, y, z) {
      var m = peca(geo('ci' + r, function () {
        return new THREE.CircleGeometry(r, 26);
      }), material, x, y, z);
      pai.add(m); return m;
    }
    /* Estrela 3D achatada (chapéu do mago, grimório, broches). */
    function estrela(pai, r, material, x, y, z) {
      var m;
      if (THREE.Shape && THREE.ShapeGeometry) {
        var g = geo('estrela' + r, function () {
          var forma = new THREE.Shape();
          for (var i = 0; i < 10; i++) {
            var ang = Math.PI / 2 + i * Math.PI / 5;
            var raio = i % 2 ? r * 0.45 : r;
            var px = Math.cos(ang) * raio, py = Math.sin(ang) * raio;
            if (i === 0) forma.moveTo(px, py); else forma.lineTo(px, py);
          }
          forma.closePath();
          return new THREE.ShapeGeometry(forma);
        });
        m = peca(g, material, x, y, z);
      } else {
        m = caixa(pai, r * 1.6, r * 0.45, 0.012, material, x, y, z);
        caixa(pai, r * 0.45, r * 1.6, 0.012, material, x, y, z);
        return m;
      }
      pai.add(m); return m;
    }

    function matTextura(cor, tipo, opcoes) {
      var params = { roughness: 0.88 };
      if (opcoes) Object.keys(opcoes).forEach(function (k) { params[k] = opcoes[k]; });
      var tex = tipo ? texturaPadrao(tipo) : null;
      if (tex) params.map = tex;
      return util.mat(cor, params);
    }
    function matEmblema(simbolo, corFundo, corSimbolo, opcoes) {
      var params = { roughness: 0.55, metalness: 0.25 };
      if (opcoes) Object.keys(opcoes).forEach(function (k) { params[k] = opcoes[k]; });
      var tex = texturaEmblema(simbolo, corFundo, corSimbolo);
      if (tex) { params.map = tex; return util.mat(0xffffff, params); }
      return util.mat(corFundo, params);
    }
    function matMetal() {
      return matTextura(METAL, 'metal', { roughness: 0.24, metalness: 0.9, flatShading: false });
    }
    function matMetalEscuro() {
      return matTextura(0x7a808a, 'metal', { roughness: 0.38, metalness: 0.85, flatShading: false });
    }
    function matDourado() {
      return matTextura(DOURADO, 'metal', { roughness: 0.3, metalness: 0.85, flatShading: false });
    }
    function matCouro(cor) {
      return matTextura(cor || COURO, 'couro', { roughness: 0.7 });
    }
    function matMadeira(cor) {
      return matTextura(cor || 0x6a4a2e, 'madeira', { roughness: 0.85 });
    }
    function matBrilho(cor, emissivo) {
      return util.mat(cor, { roughness: 0.22, emissive: emissivo, emissiveIntensity: 0.95, flatShading: false });
    }

    /* ---------- orelhas, cabelo, barba ---------- */
    function orelhasPontudas(pai, comprimento, inclinacao, raio) {
      [-1, 1].forEach(function (lado) {
        var o = cone(pai, raio || 0.045, comprimento, matPele, 0.185 * lado, 0.27, -0.01);
        o.rotation.z = -lado * inclinacao;
        o.scale.z = 0.52;
        var interna = cone(pai, (raio || 0.045) * 0.55, comprimento * 0.62, matNariz,
          0.20 * lado, 0.26, 0.012);
        interna.rotation.z = -lado * inclinacao;
        interna.scale.z = 0.4;
      });
      orelhasBase.forEach(function (o) { o.visible = false; });
      orelhasInternas.forEach(function (o) { o.visible = false; });
    }

    /* Estilos de cabelo genéricos, reutilizáveis entre raças com cabelo.
       A calota/franja base são ajustadas por estilo; o resto vai no grupo
       de acessórios (some ao trocar de raça/classe, capuz esconde). */
    function montarCabelo(pai, estilo, raca) {
      var g = new THREE.Group();
      pai.add(g);
      cabeloEstiloAtual = g;
      var i, lado;
      if (estilo === 'curto') {
        franja.visible = false;
        [-0.10, 0, 0.10].forEach(function (x, idx) { /* franja em mechas */
          var mecha = caixa(g, 0.105, 0.10, 0.07, matCabelo, x, 0.335 - (idx === 1 ? 0.012 : 0), 0.13);
          mecha.rotation.x = 0.38;
          mecha.rotation.z = -x * 0.7;
        });
        [-1, 1].forEach(function (l) { /* laterais e costeletas */
          var lateral = esfera(g, 0.085, matCabelo, 0.165 * l, 0.24, -0.01);
          lateral.scale.set(0.55, 1.15, 1.05);
          caixa(g, 0.045, 0.13, 0.07, matCabelo, 0.168 * l, 0.14, 0.045);
        });
        var nuca = caixa(g, 0.26, 0.16, 0.07, matCabelo, 0, 0.17, -0.165);
        nuca.rotation.x = -0.25;
      } else if (estilo === 'longo') {
        franja.visible = false;
        [-1, 1].forEach(function (l) { /* repartido ao meio */
          var topo = caixa(g, 0.15, 0.07, 0.16, matCabelo, 0.085 * l, 0.37, 0.06);
          topo.rotation.z = -0.28 * l;
          topo.rotation.x = 0.3;
        });
        var costas = new THREE.Group();
        costas.position.set(0, 0.30, -0.15);
        g.add(costas);
        var manto = esfera(costas, 0.19, matCabelo, 0, -0.24, -0.02);
        manto.scale.set(1.06, 1.6, 0.52);
        var pontaManto = cone(costas, 0.13, 0.24, matCabelo, 0, -0.58, -0.02);
        pontaManto.rotation.x = Math.PI;
        pontaManto.scale.z = 0.45;
        registrarBalanco(costas, 0.045, 0.6);
        [-1, 1].forEach(function (l) { /* mechas sobre os ombros */
          var mecha = cilindro(g, 0.042, 0.03, 0.36, matCabelo, 0.175 * l, 0.02, 0.07);
          mecha.rotation.z = 0.08 * l;
          var ponta = cone(g, 0.032, 0.12, matCabelo, 0.19 * l, -0.20, 0.07);
          ponta.rotation.x = Math.PI;
        });
      } else if (estilo === 'moicano') {
        cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
        for (i = 0; i < 7; i++) { /* crista de frente para trás */
          var z = 0.14 - i * 0.048;
          var altura = 0.13 + Math.sin(i / 6 * Math.PI) * 0.11;
          var laminaCrista = caixa(g, 0.038, altura, 0.055, matCabelo,
            0, 0.36 + altura / 2 - Math.abs(i - 3) * 0.012, z);
          laminaCrista.rotation.x = -0.18 + i * 0.05;
        }
        [-1, 1].forEach(function (l) { /* laterais raspadas (sombra de cabelo) */
          var raspado = esfera(g, 0.16, matCabelo, 0.09 * l, 0.26, -0.03);
          raspado.scale.set(0.75, 0.85, 1.0);
        });
      } else if (estilo === 'preso') {
        franja.visible = false;
        cabelo.scale.set(1.02, 0.88, 1.0);
        [-1, 1].forEach(function (l) {
          var fio = cilindro(g, 0.016, 0.012, 0.20, matCabelo, 0.165 * l, 0.16, 0.09);
          fio.rotation.z = 0.12 * l;
        });
        var coque = esfera(g, 0.085, matCabelo, 0, 0.40, -0.15);
        coque.scale.set(1, 0.9, 1);
        var rabo = new THREE.Group();
        rabo.position.set(0, 0.38, -0.18);
        g.add(rabo);
        var amarra = torus(rabo, 0.052, 0.018, matDourado(), 0, 0, 0);
        amarra.rotation.x = 0.7;
        var fioRabo = cilindro(rabo, 0.052, 0.03, 0.44, matCabelo, 0, -0.24, -0.04);
        fioRabo.rotation.x = 0.16;
        var pontaRabo = cone(rabo, 0.032, 0.14, matCabelo, 0, -0.52, -0.08);
        pontaRabo.rotation.x = Math.PI - 0.16;
        registrarBalanco(rabo, 0.09, 1.2);
      } else if (estilo === 'cacheado') {
        franja.visible = false;
        cabelo.scale.set(1.08, 0.98, 1.06);
        for (i = 0; i < 16; i++) { /* cachos em volta da calota */
          var ang = i / 16 * Math.PI * 2;
          var cacho = esfera(g, 0.058 + (i % 3) * 0.008, matCabelo,
            Math.cos(ang) * 0.155, 0.31 + Math.sin(i * 2.7) * 0.035,
            Math.sin(ang) * 0.155 - 0.02);
          cacho.scale.y = 0.9;
        }
        for (i = 0; i < 7; i++) { /* topo volumoso */
          esfera(g, 0.062, matCabelo,
            Math.cos(i * 2.4) * 0.085, 0.415 + (i % 2) * 0.02, Math.sin(i * 2.4) * 0.085 - 0.02);
        }
        [-1, 1].forEach(function (l) {
          esfera(g, 0.055, matCabelo, 0.175 * l, 0.20, 0.04);
          esfera(g, 0.048, matCabelo, 0.17 * l, 0.12, 0.05);
        });
      } else if (estilo === 'tranca') {
        franja.visible = false;
        var franjaLateral = caixa(g, 0.24, 0.07, 0.09, matCabelo, 0.03, 0.36, 0.115);
        franjaLateral.rotation.x = 0.35;
        franjaLateral.rotation.z = -0.18;
        [-1, 1].forEach(function (l) {
          var lateral = esfera(g, 0.09, matCabelo, 0.16 * l, 0.23, -0.02);
          lateral.scale.set(0.55, 1.3, 1.05);
        });
        /* trança sobre o ombro direito, com anel dourado na ponta */
        var tranca = new THREE.Group();
        tranca.position.set(0.17, 0.20, 0.09);
        g.add(tranca);
        for (i = 0; i < 6; i++) {
          var gomo = esfera(tranca, 0.046 - i * 0.003, matCabelo,
            (i % 2 ? 0.018 : -0.018), -i * 0.072, 0.01 * i);
          gomo.scale.set(1, 0.82, 0.9);
        }
        var anelTranca = torus(tranca, 0.034, 0.012, matDourado(), 0, -0.44, 0.06);
        anelTranca.rotation.x = Math.PI / 2;
        var pontaTranca = cone(tranca, 0.03, 0.11, matCabelo, 0, -0.52, 0.06);
        pontaTranca.rotation.x = Math.PI;
        registrarBalanco(tranca, 0.07, 2.0);
      }
      if (raca === 'anao') cabelo.scale.set(1.14, 1.05, 1.12);
      return g;
    }

    /* Barbas: 'curta' | 'cheia' | 'longa' (anão, tranças+anéis) | 'pontuda' (gnomo). */
    function montarBarba(pai, estiloBarba) {
      var g = new THREE.Group();
      pai.add(g);
      var i;
      /* bigode em duas asas, presente em todos os estilos */
      [-1, 1].forEach(function (l) {
        var asa = caixa(g, 0.095, 0.038, 0.045, matCabelo, 0.052 * l, 0.108, 0.165);
        asa.rotation.z = -0.32 * l;
        asa.rotation.y = 0.25 * l;
      });
      var bochechasBarba = esfera(g, 0.145, matCabelo, 0, 0.075, 0.07);
      bochechasBarba.scale.set(1.08, 0.82, 0.78);
      if (estiloBarba === 'curta') {
        var queixoBarba = esfera(g, 0.105, matCabelo, 0, 0.015, 0.095);
        queixoBarba.scale.set(1.05, 0.85, 0.75);
      } else if (estiloBarba === 'pontuda') {
        var ponta = cone(g, 0.125, 0.36, matCabelo, 0, -0.06, 0.10, 12);
        ponta.rotation.x = Math.PI;
        ponta.scale.z = 0.7;
        [-1, 1].forEach(function (l) { /* pontas do bigode enroladas */
          esfera(g, 0.032, matCabelo, 0.105 * l, 0.085, 0.15);
        });
        var conta = esfera(g, 0.026, matDourado(), 0, -0.20, 0.145);
        conta.scale.y = 1.2;
      } else if (estiloBarba === 'longa') {
        var mantoBarba = cone(g, 0.175, 0.60, matCabelo, 0, -0.10, 0.10, 14);
        mantoBarba.rotation.x = Math.PI;
        mantoBarba.scale.z = 0.68;
        [-1, 1].forEach(function (l) { /* laterais volumosas */
          var lateral = cilindro(g, 0.055, 0.04, 0.34, matCabelo, 0.145 * l, -0.08, 0.06);
          lateral.rotation.z = 0.10 * l;
        });
        /* três tranças na frente, anéis e contas douradas */
        [-0.105, 0, 0.105].forEach(function (x, idx) {
          var tranca = new THREE.Group();
          tranca.position.set(x, -0.02, 0.185 - Math.abs(x) * 0.25);
          g.add(tranca);
          var gomos = idx === 1 ? 6 : 5;
          for (i = 0; i < gomos; i++) {
            var gomo = esfera(tranca, 0.04 - i * 0.0025, matCabelo,
              (i % 2 ? 0.015 : -0.015), -i * 0.066, 0);
            gomo.scale.set(1, 0.8, 0.85);
          }
          var anel = torus(tranca, 0.03, 0.011, matDourado(), 0, -gomos * 0.066, 0);
          anel.rotation.x = Math.PI / 2;
          esfera(tranca, 0.02, matDourado(), 0, -gomos * 0.066 - 0.045, 0);
          registrarBalanco(tranca, 0.05, idx * 1.1);
        });
      } else { /* cheia: humano/meio-elfo/tiefling/halfling/meio-orc/elfo */
        var cheia = cone(g, 0.14, 0.32, matCabelo, 0, -0.045, 0.095, 12);
        cheia.rotation.x = Math.PI;
        cheia.scale.z = 0.72;
      }
      /* bigode/barba cobrem a boca desenhada na textura */
      return g;
    }

    /* Cauda segmentada atrás do tronco; guarda referência p/ balançar.
       placas: espinhos dorsais (draconato). */
    function cauda(pai, segmentos, raio, comprimentoSeg, material, pontaSeta, placas) {
      var raiz = new THREE.Group();
      raiz.position.set(0, 0.16, -0.24);
      pai.add(raiz);
      var atual = raiz;
      for (var i = 0; i < segmentos; i++) {
        var seg = new THREE.Group();
        if (i > 0) seg.position.y = -comprimentoSeg;
        seg.rotation.x = (i === 0) ? 0.68 : -0.30; // desce p/ trás, curva p/ cima
        atual.add(seg);
        var r = raio * (1 - i * 0.16);
        cilindro(seg, r * 0.85, r, comprimentoSeg, material, 0, -comprimentoSeg / 2, 0);
        if (placas) {
          var placa = cone(seg, r * 0.55, r * 1.5, matNariz, 0, -comprimentoSeg / 2, -r * 0.95, 6);
          placa.rotation.x = -0.7;
          placa.scale.x = 0.45;
        }
        atual = seg;
      }
      var pontaCauda = cone(atual, raio * (pontaSeta ? 1.5 : 0.9),
        pontaSeta ? 0.15 : 0.14, material, 0, -comprimentoSeg - 0.05, 0, pontaSeta ? 4 : 8);
      pontaCauda.rotation.x = Math.PI;
      if (pontaSeta) pontaCauda.scale.z = 0.3;
      caudaAtual = raiz;
      return raiz;
    }

    function capuz(pai, cor) {
      var g = new THREE.Group();
      pai.add(g);
      var m = matTextura(cor, 'tecido', { roughness: 0.92 });
      var calota = esfera(g, 0.215, m, 0, 0.24, -0.07);
      calota.scale.set(1, 1.06, 1);
      var pontaCapuz = cone(g, 0.09, 0.26, m, 0, 0.32, -0.25);
      pontaCapuz.rotation.x = -1.95; // ponta caída nas costas
      var aro = torus(g, 0.165, 0.034, m, 0, 0.21, 0.085);
      aro.scale.y = 1.12;
      var fechoCapuz = esfera(g, 0.026, matDourado(), 0, 0.045, 0.155);
      fechoCapuz.scale.z = 0.6;
      cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
      if (cabeloEstiloAtual) cabeloEstiloAtual.visible = false;
      return g;
    }

    /* Circlet/tiara dourada com gema (elfo, feiticeiro, clérigo). */
    function circlet(pai, corGema) {
      var aro = torus(pai, 0.182, 0.016, matDourado(), 0, 0.315, -0.01);
      aro.rotation.x = Math.PI / 2 - 0.14;
      aro.scale.set(0.96, 1, 1);
      var gema = esfera(pai, 0.028, matBrilho(corGema, clarear(corGema, 0.45)), 0, 0.30, 0.175);
      gema.scale.set(0.8, 1.25, 0.55);
      var pingente = cone(pai, 0.016, 0.05, matDourado(), 0, 0.245, 0.175, 6);
      pingente.rotation.x = Math.PI;
      faixaTesta.visible = false;
    }

    /* ---------- armas e itens de mão ---------- */
    /* Ponto de empunhadura: centro da mao (0.025*lado, -0.60), empurrado
       um pouco pra fora e pra frente pra lamina nao atravessar o tronco
       quando o braco balanca. Quem chama gira o grupo pra arma apontar
       pra frente/baixo (carregada), nao pra cima colada no braco. */
    function grupoMao(pai, lado) {
      var g = new THREE.Group();
      g.position.set(0.045 * lado, -0.60, 0.03);
      pai.add(g);
      armasMao.push(g);
      return g;
    }
    function definirArmaGuardada(guardada) {
      armaGuardada = !!guardada;
      armasMao.forEach(function (g) { g.visible = !armaGuardada; });
      return armaGuardada;
    }
    function caboArma(g, comprimento, corCabo) {
      cilindro(g, 0.024, 0.024, comprimento, matCouro(corCabo || COURO), 0, 0, 0);
      [-0.35, 0, 0.35].forEach(function (f) {
        var anel = torus(g, 0.026, 0.006, util.mat(0x2e1c0e), 0, f * comprimento, 0);
        anel.rotation.x = Math.PI / 2;
      });
    }
    function espadaMao(pai, lado, compLamina, corPomo) {
      var g = grupoMao(pai, lado);
      g.rotation.x = 1.05; /* lamina pra frente, ponta levemente baixa */
      g.rotation.z = -0.08 * lado;
      caboArma(g, 0.16);
      esfera(g, 0.038, matBrilho(corPomo, clarear(corPomo, 0.3)), 0, -0.10, 0);
      caixa(g, 0.19, 0.032, 0.042, matDourado(), 0, 0.095, 0);
      [-1, 1].forEach(function (l) {
        esfera(g, 0.027, matDourado(), 0.10 * l, 0.095, 0);
      });
      caixa(g, 0.052, compLamina, 0.015, matMetal(), 0, 0.11 + compLamina / 2, 0);
      caixa(g, 0.013, compLamina * 0.92, 0.019, matMetalEscuro(), 0, 0.11 + compLamina / 2, 0);
      var p = cone(g, 0.037, 0.11, matMetal(), 0, 0.11 + compLamina + 0.05, 0, 4);
      p.scale.z = 0.3;
      return g;
    }
    function adagaMao(pai, lado) {
      var g = grupoMao(pai, lado);
      g.rotation.x = 1.15;
      g.rotation.z = -0.10 * lado;
      caboArma(g, 0.11, 0x2a2018);
      caixa(g, 0.11, 0.025, 0.035, matDourado(), 0, 0.065, 0);
      caixa(g, 0.04, 0.24, 0.012, matMetal(), 0, 0.20, 0);
      var p = cone(g, 0.028, 0.08, matMetal(), 0, 0.36, 0, 4);
      p.scale.z = 0.3;
      return g;
    }
    function escudoBraco(pai, corFundo, simbolo, corSimbolo) {
      var g = new THREE.Group();
      g.position.set(-0.14, -0.44, 0.01); // braço esquerdo, face p/ fora (-X)
      pai.add(g);
      var disco = cilindro(g, 0.21, 0.21, 0.035,
        matTextura(corFundo, 'metal', { roughness: 0.42, metalness: 0.6 }), 0, 0, 0, 22);
      disco.rotation.z = Math.PI / 2;
      /* face com emblema desenhado em canvas */
      var face = circulo(g, 0.198,
        matEmblema(simbolo, corFundo, corSimbolo || DOURADO,
          { roughness: 0.45, metalness: 0.35 }), -0.021, 0, 0);
      face.rotation.y = -Math.PI / 2;
      var aro = torus(g, 0.21, 0.02, matMetal(), -0.012, 0, 0);
      aro.rotation.y = Math.PI / 2;
      for (var i = 0; i < 10; i++) { /* rebites no aro */
        var ang = i / 10 * Math.PI * 2;
        esfera(g, 0.014, matDourado(), -0.028, Math.cos(ang) * 0.21, Math.sin(ang) * 0.21);
      }
      var umbo = esfera(g, 0.045, matMetal(), -0.035, 0, 0);
      umbo.scale.x = 0.7;
      /* correias atrás */
      caixa(g, 0.02, 0.05, 0.24, matCouro(), 0.035, 0.05, 0);
      caixa(g, 0.02, 0.24, 0.05, matCouro(), 0.035, -0.02, 0);
      return g;
    }
    function grimorioMao(pai, corCapa, simbolo) {
      var g = new THREE.Group();
      g.position.set(-0.07, -0.62, 0.09);
      g.rotation.set(-0.5, 0.25, 0.15);
      pai.add(g);
      caixa(g, 0.17, 0.23, 0.055, matTextura(corCapa, 'couro', { roughness: 0.62 }), 0, 0, 0);
      var capaFrente = plano(g, 0.165, 0.225,
        matEmblema(simbolo || 'estrela', corCapa, DOURADO, { roughness: 0.6 }),
        0, 0, 0.029);
      capaFrente.castShadow = false;
      /* páginas com linhas e lombada */
      var paginas = caixa(g, 0.15, 0.21, 0.045,
        matTextura(0xffffff, 'paginas', { roughness: 0.95 }), 0.012, 0, 0.004);
      paginas.position.z = -0.002;
      var lombada = cilindro(g, 0.032, 0.032, 0.23, matCouro(clarear(corCapa, 0.75)), -0.085, 0, 0);
      lombada.scale.z = 0.8;
      [-0.07, 0, 0.07].forEach(function (y) {
        var nervura = torus(g, 0.033, 0.007, matDourado(), -0.085, y, 0);
        nervura.rotation.x = Math.PI / 2;
        nervura.scale.y = 0.8;
      });
      /* fecho dourado + correia + marcador de fita */
      caixa(g, 0.055, 0.07, 0.016, matDourado(), 0.055, 0, 0.034);
      caixa(g, 0.17, 0.028, 0.06, matCouro(0x3a2412), 0, 0.055, 0);
      var fita = caixa(g, 0.028, 0.16, 0.006, util.mat(VERMELHO), 0.03, -0.17, 0.01);
      fita.rotation.z = 0.08;
      return g;
    }
    function cajadoMao(pai, lado, tipo) {
      var g = grupoMao(pai, lado);
      g.position.x += 0.05 * lado; /* bordao ao lado da perna, sem atravessar */
      g.position.z += 0.04;
      g.rotation.x = 0.10;
      g.rotation.z = -0.05 * lado;
      if (tipo === 'druida') {
        var baixo = cilindro(g, 0.026, 0.032, 0.75, matMadeira(0x5a4028), 0, 0.05, 0);
        baixo.rotation.z = 0.06;
        var alto = cilindro(g, 0.02, 0.026, 0.62, matMadeira(0x6a4a2e), 0.045, 0.68, 0);
        alto.rotation.z = -0.14; // torto
        esfera(g, 0.075, matTextura(0x4a7a2e, 'tecido'), 0.09, 1.0, 0);
        esfera(g, 0.055, matTextura(0x5e9438, 'tecido'), 0.02, 1.06, 0.04);
        esfera(g, 0.05, matTextura(0x3a6624, 'tecido'), 0.15, 0.94, -0.03);
        [-0.02, 0.10].forEach(function (x) { /* bolotas */
          esfera(g, 0.026, matMadeira(0x9a6a34), x, 0.90, 0.05);
          var capuzBolota = cone(g, 0.028, 0.03, matMadeira(0x5a4028), x, 0.93, 0.05, 8);
          capuzBolota.rotation.x = Math.PI;
        });
        var amarra = torus(g, 0.034, 0.01, matCouro(0x3a2a18), 0.01, 0.42, 0);
        amarra.rotation.x = Math.PI / 2;
      } else { // mago: cristal brilhante preso por garras douradas
        cilindro(g, 0.024, 0.03, 1.3, matMadeira(0x3a2a4a), 0, 0.35, 0);
        [0.05, 0.45, 0.85].forEach(function (y) {
          var anel = torus(g, 0.03, 0.008, matDourado(), 0, y, 0);
          anel.rotation.x = Math.PI / 2;
        });
        var garra = cone(g, 0.058, 0.13, matDourado(), 0, 1.02, 0);
        garra.rotation.x = Math.PI;
        var cristalBaixo = cone(g, 0.052, 0.11, matBrilho(0xb04ae0, 0x6a1a9a), 0, 1.10, 0, 6);
        cristalBaixo.rotation.x = Math.PI;
        cone(g, 0.052, 0.15, matBrilho(0xc46af0, 0x7a2ab0), 0, 1.23, 0, 6);
      }
      return g;
    }
    /* Bainha na cintura com cabo aparecendo. */
    function bainha(pai, lado, corBainha) {
      var g = new THREE.Group();
      g.position.set(0.255 * lado, 0.06, 0.10);
      g.rotation.z = lado * 0.32;
      pai.add(g);
      caixa(g, 0.05, 0.28, 0.032, matCouro(corBainha || COURO), 0, -0.10, 0);
      caixa(g, 0.056, 0.045, 0.038, matDourado(), 0, 0.045, 0);
      var pontaBainha = cone(g, 0.032, 0.07, matDourado(), 0, -0.27, 0, 6);
      pontaBainha.rotation.x = Math.PI;
      pontaBainha.scale.z = 0.55;
      cilindro(g, 0.018, 0.018, 0.09, matCouro(0x2a2018), 0, 0.11, 0);
      esfera(g, 0.026, matDourado(), 0, 0.17, 0);
      return g;
    }
    /* Bolsinha de cinto com aba e fivela. */
    function bolsinha(pai, x, y, z, cor) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      pai.add(g);
      var corpoBolsa = esfera(g, 0.062, matCouro(cor || 0x6a4526), 0, 0, 0);
      corpoBolsa.scale.set(1, 1.1, 0.72);
      var aba = caixa(g, 0.11, 0.055, 0.05, matCouro(clarear(cor || 0x6a4526, 0.8)), 0, 0.045, 0.012);
      aba.rotation.x = 0.25;
      caixa(g, 0.035, 0.04, 0.014, matDourado(), 0, 0.015, 0.048);
      return g;
    }
    function frascoPocao(pai, x, y, z, corLiquido) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      pai.add(g);
      esfera(g, 0.038, matBrilho(corLiquido, clarear(corLiquido, 0.4)), 0, 0, 0);
      cilindro(g, 0.016, 0.02, 0.045, matBrilho(corLiquido, clarear(corLiquido, 0.4)), 0, 0.045, 0);
      cilindro(g, 0.017, 0.017, 0.028, matMadeira(0xb08a5a), 0, 0.078, 0);
      return g;
    }

    /* ---------- acessórios de raça ---------- */
    function montarRaca(cfg, corPele, corCabelo) {
      var cab = novoGrupoAcessorio('acessoriosRaca', cabeca);
      var cor = novoGrupoAcessorio('acessoriosRaca', tronco);
      var raca = cfg.raca, sub = cfg.subraca;
      var estilo = cfg.estiloCabelo;
      var querBarba = cfg.barba; // boolean já resolvido (default por raça)

      if (raca !== 'draconato' && estilo) montarCabelo(cab, estilo, raca);

      if (raca === 'elfo') {
        orelhasPontudas(cab, sub === 'alto' ? 0.36 : 0.32, 0.85, 0.038);
        nariz.scale.set(0.8, 1.05, 0.9);
        circlet(cab, sub === 'drow' ? 0x9a4ae0 : 0x2e8a5a);
        if (querBarba) montarBarba(cab, 'curta');
      } else if (raca === 'meio-elfo') {
        orelhasPontudas(cab, 0.17, 0.65, 0.042);
        if (querBarba) montarBarba(cab, 'cheia');
      } else if (raca === 'gnomo') {
        orelhasPontudas(cab, 0.21, 0.75, 0.045);
        nariz.scale.set(1.75, 1.55, 1.75); /* nariz grande */
        if (querBarba) montarBarba(cab, 'pontuda');
      } else if (raca === 'anao') {
        nariz.scale.set(1.6, 1.25, 1.35); /* nariz largo */
        [bracoE, bracoD].forEach(function (b) { /* mãos e antebraços grandes */
          b.mao.scale.set(1.35, 1.45, 1.35);
          b.polegar.scale.set(1.3, 1.7, 1.3);
          b.antebraco.scale.set(1.3, 1, 1.3);
        });
        if (querBarba) montarBarba(cab, 'longa');
      } else if (raca === 'halfling') {
        orelhasPontudas(cab, 0.11, 0.95, 0.04); /* levemente pontudas */
        /* pés grandes peludos e descalços: bota vira pele, sem cano/solado */
        [pernaE, pernaD].forEach(function (p) {
          p.bota.scale.set(1.3, 0.8, 1.4);
          p.biqueira.scale.set(1.25, 0.6, 1.2);
          p.canoBota.visible = false;
          p.punhoBota.visible = false;
          p.solado.visible = false;
          p.fivelaBota.visible = false;
          var pe = novoGrupoAcessorio('acessoriosRaca', p.joelho);
          [-0.045, -0.015, 0.015, 0.045].forEach(function (x, idx) { /* dedos */
            var dedo = esfera(pe, 0.026 - Math.abs(idx - 1.5) * 0.003, matPele,
              x, -0.395, 0.235 - Math.abs(idx - 1.5) * 0.012);
            dedo.scale.set(1, 0.8, 1.25);
          });
          for (var i = 0; i < 5; i++) { /* tufo de pelo no peito do pé */
            esfera(pe, 0.028, matCabelo,
              Math.cos(i * 2.5) * 0.045, -0.315, 0.10 + Math.sin(i * 2.5) * 0.05);
          }
        });
        definirCor(matBota, corPele);
        if (querBarba) montarBarba(cab, 'curta');
      } else if (raca === 'draconato') {
        cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
        nariz.visible = false;
        orelhasBase.forEach(function (o) { o.visible = false; });
        orelhasInternas.forEach(function (o) { o.visible = false; });
        /* focinho vem da deformação da cabeça; aqui narinas e dentes */
        [-1, 1].forEach(function (lado) {
          var narina = esfera(cab, 0.016, util.mat(0x1a1210), 0.033 * lado, 0.165, 0.332);
          narina.scale.set(1, 0.8, 0.6);
          /* fileira de dentes pequenos, cima e baixo */
          [-0.055, -0.02, 0.02, 0.055].forEach(function (x) {
            var denteCima = cone(cab, 0.011, 0.042, util.mat(OSSO), x, 0.085, 0.318, 6);
            denteCima.rotation.x = Math.PI;
            cone(cab, 0.009, 0.032, util.mat(OSSO), x * 0.85, 0.065, 0.308, 6);
          });
          var presa = cone(cab, 0.015, 0.06, util.mat(OSSO), 0.066 * lado, 0.078, 0.29, 6);
          presa.rotation.x = Math.PI;
          /* chifre curvado para trás em dois segmentos */
          var chifre1 = cone(cab, 0.045, 0.24, util.mat(0xe0d4b8, { roughness: 0.55 }),
            0.11 * lado, 0.385, -0.06);
          chifre1.rotation.x = -0.95;
          chifre1.rotation.z = lado * 0.20;
          var chifre2 = cone(cab, 0.03, 0.20, util.mat(0xd8c8a8, { roughness: 0.55 }),
            0.135 * lado, 0.40, -0.20);
          chifre2.rotation.x = -1.45;
          chifre2.rotation.z = lado * 0.28;
          /* barbatana lateral */
          var barbatana = cone(cab, 0.055, 0.17, matNariz, 0.185 * lado, 0.20, -0.05, 6);
          barbatana.rotation.z = -lado * 1.25;
          barbatana.scale.z = 0.35;
          /* placas no ombro */
          var ombroPlacas = novoGrupoAcessorio('acessoriosRaca',
            lado < 0 ? bracoE.ombro : bracoD.ombro);
          [0, 1, 2].forEach(function (i) {
            var placa = esfera(ombroPlacas, 0.075 - i * 0.012, matNariz,
              0.03 * lado, 0.055 - i * 0.055, 0.045 - i * 0.02);
            placa.scale.set(1.15, 0.55, 1.05);
          });
          /* garras nas mãos */
          var garraMao = novoGrupoAcessorio('acessoriosRaca',
            lado < 0 ? bracoE.ombro : bracoD.ombro);
          [-0.035, 0, 0.035].forEach(function (dx) {
            var garra = cone(garraMao, 0.013, 0.065, util.mat(OSSO),
              0.025 * lado + dx, -0.685, 0.03, 6);
            garra.rotation.x = Math.PI - 0.5;
          });
          /* garras nos pés */
          var garraPe = novoGrupoAcessorio('acessoriosRaca',
            lado < 0 ? pernaE.joelho : pernaD.joelho);
          [-0.04, 0, 0.04].forEach(function (dx) {
            var garra = cone(garraPe, 0.014, 0.07, util.mat(OSSO), dx, -0.40, 0.225, 6);
            garra.rotation.x = Math.PI / 2 + 0.35;
          });
        });
        /* crista central atrás da cabeça */
        [0, 1, 2, 3].forEach(function (i) {
          var espinho = cone(cab, 0.038 - i * 0.006, 0.17 - i * 0.025, matNariz,
            0, 0.375 - i * 0.085, -0.12 - i * 0.04, 6);
          espinho.rotation.x = -0.9;
          espinho.scale.x = 0.5;
        });
        /* placas/escamas sobrepostas no peito */
        [0.46, 0.37, 0.28].forEach(function (y, linha) {
          [-0.11, -0.037, 0.037, 0.11].forEach(function (x) {
            var placa = esfera(cor, 0.052, matNariz,
              x + (linha % 2 ? 0.018 : 0), y, 0.225 - Math.abs(x) * 0.35);
            placa.scale.set(1.05, 0.8, 0.38);
          });
        });
        cauda(cor, 3, 0.082, 0.21, matPele, false, true); /* cauda grossa com placas */
      } else if (raca === 'meio-orc') {
        orelhasPontudas(cab, 0.13, 0.85, 0.042); /* levemente pontudas */
        nariz.scale.set(1.45, 1.1, 1.2);
        [-1, 1].forEach(function (lado) {
          /* presa inferior grande, curvada para fora */
          cone(cab, 0.021, 0.085, util.mat(OSSO), 0.062 * lado, 0.085, 0.175, 7);
          var pontaPresa = cone(cab, 0.014, 0.055, util.mat(OSSO), 0.07 * lado, 0.145, 0.172, 7);
          pontaPresa.rotation.z = -lado * 0.3;
        });
        /* mandíbula pesada e queixo projetado vêm da deformação */
        /* cicatriz desenhada na textura do rosto */
        if (querBarba) montarBarba(cab, 'cheia');
      } else if (raca === 'tiefling') {
        orelhasPontudas(cab, 0.16, 0.7, 0.042);
        var matChifre = matTextura(0x3a2e2a, 'couro', { roughness: 0.5 });
        [-1, 1].forEach(function (lado) {
          /* chifre curvo em 2 segmentos, com anéis */
          var seg1 = cone(cab, 0.048, 0.22, matChifre, 0.125 * lado, 0.40, -0.01);
          seg1.rotation.z = -lado * 0.5;
          var seg2 = cone(cab, 0.032, 0.20, matChifre, 0.21 * lado, 0.50, 0.03);
          seg2.rotation.z = -lado * 1.15;
          seg2.rotation.x = 0.35;
          [0.35, 0.62].forEach(function (f) {
            var anel = torus(cab, 0.048 - f * 0.018, 0.009, matChifre,
              (0.125 + f * 0.085) * lado, 0.40 + f * 0.10, -0.01 + f * 0.04);
            anel.rotation.z = -lado * (0.5 + f * 0.65);
            anel.rotation.x = Math.PI / 2 - 0.3;
          });
          /* canino pontudo */
          var canino = cone(cab, 0.011, 0.045, util.mat(OSSO), 0.045 * lado, 0.078, 0.168, 6);
          canino.rotation.x = Math.PI;
        });
        cauda(cor, 4, 0.042, 0.21, matPele, true); /* cauda longa, ponta de seta */
        if (querBarba) montarBarba(cab, 'cheia');
      } else { /* humano */
        if (querBarba) montarBarba(cab, 'cheia');
      }
      /* drow (subraca de elfo): mesma forma do elfo, cores vêm do cfg. */
    }

    /* Detalhes comuns de classe: bolsas, poção, bainha, joelheiras,
       ombreiras enfeitadas, tabardo/filetes. Reconhecível de longe. */
    function detalhesClasse(classe, cab, cor, maoE, maoD) {
      var metalica = classe === 'guerreiro' || classe === 'paladino' || classe === 'clerigo';
      var conjurador = ['mago', 'feiticeiro', 'bruxo', 'clerigo', 'druida', 'bardo']
        .indexOf(classe) >= 0;

      if (classe !== 'monge') {
        bolsinha(cor, -0.235, 0.045, 0.14);
        bolsinha(cor, 0.235, 0.045, 0.14, 0x54381e);
      } else {
        bolsinha(cor, -0.235, 0.045, 0.14, 0x8a6a3a);
      }
      if (conjurador) frascoPocao(cor, 0.19, 0.06, 0.20,
        classe === 'bruxo' ? 0x9a4ae0 : classe === 'druida' ? 0x5e9438 : 0xe0342f);
      if (['guerreiro', 'paladino', 'ladino', 'patrulheiro', 'bardo'].indexOf(classe) >= 0) {
        bainha(cor, -1);
      }
      if (classe === 'mago' || classe === 'patrulheiro' || classe === 'bardo') {
        /* tubo de pergaminho nas costas */
        var tubo = cilindro(cor, 0.038, 0.038, 0.34, matCouro(0x7a5230), -0.17, 0.38, -0.24);
        tubo.rotation.z = 0.5;
        var tampaTubo = cilindro(cor, 0.042, 0.042, 0.05, matDourado(), -0.255, 0.52, -0.24);
        tampaTubo.rotation.z = 0.5;
      }

      /* joelheiras por tipo de armadura */
      [pernaE, pernaD].forEach(function (p) {
        var g = novoGrupoAcessorio('acessoriosClasse', p.joelho);
        var joelheira = esfera(g, 0.068,
          metalica ? matMetal() : matCouro(classe === 'monge' ? 0xd8c8a8 : COURO),
          0, 0.01, 0.055);
        joelheira.scale.set(1, 1.05, 0.55);
        if (metalica) esfera(g, 0.02, matDourado(), 0, 0.01, 0.095);
      });

      /* enfeite nas ombreiras: rebites de metal, pele ou folhas */
      [bracoE, bracoD].forEach(function (b) {
        var g = novoGrupoAcessorio('acessoriosClasse', b.ombro);
        if (metalica) {
          [-0.06, 0, 0.06].forEach(function (dz) {
            esfera(g, 0.018, matDourado(), 0.10 * b.lado, 0.075, dz);
          });
          var crista = caixa(g, 0.03, 0.07, 0.16, matMetal(), 0.06 * b.lado, 0.11, 0);
          crista.rotation.z = -0.2 * b.lado;
        } else if (classe === 'barbaro' || classe === 'druida') {
          for (var i = 0; i < 5; i++) {
            var tufo = esfera(g, 0.052,
              matTextura(classe === 'druida' ? 0x4a5a2e : 0x6a4a2e, 'tecido'),
              0.05 * b.lado + Math.cos(i * 2.4) * 0.05, 0.06, Math.sin(i * 2.4) * 0.07);
            tufo.scale.y = 0.8;
          }
        } else if (classe !== 'monge') {
          var gemaOmbro = esfera(g, 0.026, matDourado(), 0.115 * b.lado, 0.045, 0);
          gemaOmbro.scale.set(0.6, 1, 1);
        }
      });

      /* tabardo com emblema (classes marciais/sagradas) */
      var tabardo = {
        guerreiro: ['vinho', VINHO, DOURADO],
        paladino: ['cruz', 0xf2ead8, 0xb02a2e],
        clerigo: ['sol', VINHO_ESCURO, DOURADO]
      }[classe];
      if (tabardo) {
        var pano = plano(cor, 0.25, 0.44,
          matEmblema(tabardo[0], tabardo[1], tabardo[2],
            { roughness: 0.85, side: THREE.DoubleSide }), 0, 0.27, 0.248);
        pano.rotation.x = -0.09; /* acompanha o afunilamento da túnica */
        var pontaTabardo = cone(cor, 0.125, 0.14,
          matTextura(tabardo[1], 'tecido'), 0, -0.01, 0.255, 4);
        pontaTabardo.rotation.x = Math.PI;
        pontaTabardo.rotation.y = Math.PI / 4;
        pontaTabardo.scale.z = 0.12;
      }
      /* filetes dourados verticais (conjuradores e bardo) */
      if (['mago', 'feiticeiro', 'bruxo', 'bardo'].indexOf(classe) >= 0) {
        [-1, 1].forEach(function (l) {
          var filete = caixa(cor, 0.018, 0.44, 0.014, matDourado(), 0.075 * l, 0.30, 0.232);
          filete.rotation.x = -0.06;
        });
        var brochePeito = estrela(cor, 0.045, matDourado(), 0, 0.47, 0.245);
        brochePeito.rotation.x = 0.1;
      }
    }

    /* ---------- kit de classe ---------- */
    function montarClasse(cfg) {
      var classe = cfg.classe;
      var cab = novoGrupoAcessorio('acessoriosClasse', cabeca);
      var cor = novoGrupoAcessorio('acessoriosClasse', tronco);
      var maoD = novoGrupoAcessorio('acessoriosClasse', bracoD.ombro);
      var maoE = novoGrupoAcessorio('acessoriosClasse', bracoE.ombro);

      if (!classe) {
        /* aventureiro padrão: bolsas e poção, espada nas costas fica */
        bolsinha(cor, -0.235, 0.045, 0.14);
        bolsinha(cor, 0.235, 0.045, 0.14, 0x54381e);
        frascoPocao(cor, 0.19, 0.06, 0.20, 0xe0342f);
        bainha(cor, -1);
        return;
      }
      faixaTesta.visible = false; /* cada classe tem seu adorno de cabeça */
      detalhesClasse(classe, cab, cor, maoE, maoD);

      if (classe === 'guerreiro' || classe === 'paladino') {
        espadaMao(maoD, 1, classe === 'paladino' ? 0.72 : 0.55,
          classe === 'paladino' ? DOURADO : VERMELHO);
        escudoBraco(maoE, classe === 'paladino' ? 0xd8dce2 : 0x7a808a,
          classe === 'paladino' ? 'cruz' : 'vinho',
          classe === 'paladino' ? 0xb02a2e : DOURADO);
        /* elmo com nasal; paladino ganha crista e halo */
        var elmo = esfera(cab, 0.205, classe === 'paladino' ? matMetal() : matMetalEscuro(),
          0, 0.30, -0.02);
        elmo.scale.set(1.06, 0.82, 1.02);
        var abaElmo = torus(cab, 0.195, 0.02, matDourado(), 0, 0.245, -0.015);
        abaElmo.rotation.x = Math.PI / 2 - 0.08;
        caixa(cab, 0.045, 0.13, 0.025, classe === 'paladino' ? matMetal() : matMetalEscuro(),
          0, 0.19, 0.175);
        cabelo.visible = false; franja.visible = false;
        if (cabeloEstiloAtual) cabeloEstiloAtual.visible = false;
        if (classe === 'paladino') {
          for (var i = 0; i < 5; i++) { /* crista vermelha */
            var pluma = caixa(cab, 0.03, 0.11 - Math.abs(i - 2) * 0.018, 0.055,
              matTextura(0xb02a2e, 'tecido'), 0, 0.50, 0.10 - i * 0.065);
            pluma.rotation.x = -0.25 + i * 0.12;
          }
          var halo = torus(cab, 0.13, 0.014,
            matBrilho(DOURADO, 0x8a6414), 0, 0.60, -0.02);
          halo.rotation.x = Math.PI / 2 - 0.25;
          /* símbolo sagrado no peito com corrente */
          var simbolo = cilindro(cor, 0.05, 0.05, 0.018,
            matBrilho(DOURADO, 0x6a4a10), 0, 0.44, 0.26, 14);
          simbolo.rotation.x = Math.PI / 2;
        } else {
          [-1, 1].forEach(function (l) { /* chifres curtos do elmo */
            var chifreElmo = cone(cab, 0.03, 0.13, util.mat(OSSO), 0.19 * l, 0.38, -0.02, 7);
            chifreElmo.rotation.z = -l * 0.9;
          });
        }
      } else if (classe === 'barbaro') {
        var g = grupoMao(maoD, 1);
        g.rotation.x = 0.95; /* cabeca do machado pra frente, fora do corpo */
        g.rotation.z = -0.06;
        cilindro(g, 0.028, 0.032, 0.98, matMadeira(0x4a3018), 0, 0.22, 0);
        [0.0, 0.35, 0.62].forEach(function (y) { /* amarras de couro no cabo */
          var amarra = torus(g, 0.033, 0.009, matCouro(0x2e1c0e), 0, y, 0);
          amarra.rotation.x = Math.PI / 2;
        });
        [-1, 1].forEach(function (lado) { /* lâmina dupla */
          var lam = cone(g, 0.17, 0.32, matMetal(), 0.17 * lado, 0.60, 0, 6);
          lam.rotation.z = -lado * Math.PI / 2;
          lam.scale.z = 0.2;
          var fio = cone(g, 0.175, 0.10, matMetalEscuro(), 0.30 * lado, 0.60, 0, 6);
          fio.rotation.z = -lado * Math.PI / 2;
          fio.scale.z = 0.16;
        });
        cone(g, 0.035, 0.15, matMetal(), 0, 0.77, 0, 6);
        esfera(g, 0.04, matCouro(0x3a2412), 0, -0.30, 0);
        [bracoE, bracoD].forEach(function (b) { /* braceletes largos com cravos */
          b.bracelete.scale.set(1.18, 2.1, 1.18);
        });
        [maoE, maoD].forEach(function (maoG, idx) {
          var lado = idx === 0 ? -1 : 1;
          for (var i = 0; i < 6; i++) {
            var ang = i * Math.PI / 3;
            cone(maoG, 0.014, 0.04, matMetal(),
              0.025 * lado + Math.cos(ang) * 0.075, -0.50, Math.sin(ang) * 0.075, 6)
              .rotation.z = -Math.PI / 2;
          }
        });
        faixa.scale.x = 1.7; /* faixa de couro larga no peito nu */
        /* manto de pele nos ombros + colar de ossos + pintura de guerra */
        for (var j = 0; j < 7; j++) {
          var angPele = -0.9 + j * 0.3;
          var tufo = esfera(cor, 0.075, matTextura(0x6a4a2e, 'tecido'),
            Math.sin(angPele) * 0.20, 0.54, Math.cos(angPele) * 0.13 - 0.06);
          tufo.scale.y = 0.75;
        }
        [-0.09, -0.045, 0, 0.045, 0.09].forEach(function (x) {
          var osso = cone(cor, 0.016, 0.07, util.mat(OSSO), x, 0.44 - Math.abs(x) * 0.35, 0.225, 6);
          osso.rotation.x = Math.PI;
        });
        /* pintura de guerra desenhada na textura (rostoEstado.pinturaGuerra) */
        var bandana = torus(cab, 0.185, 0.03, matCouro(0x4a3018), 0, 0.31, -0.01);
        bandana.rotation.x = Math.PI / 2 - 0.12;
      } else if (classe === 'mago') {
        cajadoMao(maoD, 1, 'mago');
        grimorioMao(maoE, 0x4a1440, 'estrela');
        var aba = cilindro(cab, 0.27, 0.29, 0.03,
          matEmblema('estrela', 0x4a1440, DOURADO, { roughness: 0.9 }), 0, 0.37, 0, 20);
        aba.rotation.z = 0.05;
        var chapeu = cone(cab, 0.175, 0.46,
          matEmblema('estrela', 0x5a1a4e, 0xe8c98f, { roughness: 0.9 }), 0.01, 0.60, -0.01, 14);
        chapeu.rotation.z = 0.10;
        var pontaChapeu = cone(cab, 0.07, 0.20,
          matTextura(0x5a1a4e, 'tecido'), 0.09, 0.83, -0.01, 10);
        pontaChapeu.rotation.z = 0.85; /* ponta dobrada */
        esfera(cab, 0.032, matBrilho(DOURADO, 0x8a6414), 0.17, 0.88, -0.01);
        var banda = cilindro(cab, 0.182, 0.188, 0.06, matTextura(VINHO, 'tecido'), 0, 0.40, 0, 16);
        banda.rotation.z = 0.05;
        estrela(cab, 0.05, matBrilho(DOURADO, 0x8a6414), 0.01, 0.52, 0.155);
        cabelo.visible = false; franja.visible = false;
        if (cabeloEstiloAtual) cabeloEstiloAtual.visible = false;
        /* barba longa de mago só se o cfg pediu barba (montada na raça) */
      } else if (classe === 'feiticeiro') {
        /* Orbe flutua SOBRE a palma: o braço esquerdo levanta pra frente
           no animar() e a posição do orbe é recalculada a cada quadro a
           partir do ângulo do braço (ver orbeFlutuante no animar). A
           posição inicial abaixo já é a da pose idle, pra prévia nascer
           certa antes do primeiro quadro. Antes ele ficava em y=-0.44,
           na altura do antebraço/bracelete, atravessando o braço. */
        var orbe = new THREE.Group();
        orbe.position.set(-0.025, -0.539, 0.151);
        maoE.add(orbe);
        armasMao.push(orbe); /* guardar/sacar (X) esconde o orbe junto */
        esfera(orbe, 0.07, matBrilho(0xe0342f, 0x8a0f0f), 0, 0, 0);
        var anel = torus(orbe, 0.098, 0.012, matDourado(), 0, 0, 0);
        anel.rotation.x = Math.PI / 2.6;
        for (var k = 0; k < 3; k++) { /* fragmentos orbitando */
          var angF = k * Math.PI * 2 / 3;
          var frag = cone(orbe, 0.02, 0.06, matBrilho(0xf0603a, 0x8a2a0f),
            Math.cos(angF) * 0.12, 0.03, Math.sin(angF) * 0.12, 5);
          frag.rotation.z = -angF;
        }
        orbeFlutuante = { grupo: orbe, lado: -1, maoX: -0.025, altura: 0.17 };
        circlet(cab, 0xe0342f);
        adagaMao(maoD, 1);
      } else if (classe === 'bruxo') {
        grimorioMao(maoE, 0x241428, 'olho');
        capuz(cab, 0x1c1024);
        /* mesmo sistema do orbe do feiticeiro, na mão direita */
        var foco = new THREE.Group();
        foco.position.set(0.025, -0.555, 0.125);
        maoD.add(foco);
        armasMao.push(foco);
        esfera(foco, 0.045, matBrilho(0x9a4ae0, 0x4a1a7a), 0, 0, 0);
        var anelFoco = torus(foco, 0.065, 0.009, matMetalEscuro(), 0, 0, 0);
        anelFoco.rotation.x = Math.PI / 2.4;
        orbeFlutuante = { grupo: foco, lado: 1, maoX: 0.025, altura: 0.14 };
        /* corrente com olho do pacto no peito */
        for (var c = 0; c < 7; c++) {
          var elo = torus(cor, 0.018, 0.006, matMetalEscuro(),
            -0.09 + c * 0.03, 0.50 - Math.sin(c / 6 * Math.PI) * 0.05, 0.225);
          elo.rotation.y = (c % 2) * Math.PI / 2;
        }
        var olhoPacto = circulo(cor, 0.055,
          matEmblema('olho', 0x241428, 0xb46af0, { roughness: 0.6 }), 0, 0.415, 0.245);
        olhoPacto.rotation.x = 0.08;
      } else if (classe === 'clerigo') {
        var m = grupoMao(maoD, 1);
        m.rotation.x = 1.0;
        m.rotation.z = -0.08;
        caboArma(m, 0.44);
        m.children.forEach(function (filho) { filho.position.y += 0.10; });
        esfera(m, 0.085, matMetal(), 0, 0.40, 0);
        [0, 1, 2, 3].forEach(function (i) { /* flanges da maça */
          var ang = i * Math.PI / 2;
          var flange = caixa(m, 0.025, 0.13, 0.07, matMetal(),
            Math.cos(ang) * 0.085, 0.40, Math.sin(ang) * 0.085);
          flange.rotation.y = -ang;
          var cravo = cone(m, 0.026, 0.085, matMetal(),
            Math.cos(ang) * 0.105, 0.40, Math.sin(ang) * 0.105, 6);
          cravo.rotation.z = -Math.PI / 2;
          cravo.rotation.y = -ang;
        });
        cone(m, 0.03, 0.09, matDourado(), 0, 0.52, 0, 6);
        escudoBraco(maoE, 0x8a8f98, 'sol', DOURADO);
        circlet(cab, DOURADO);
        /* símbolo sagrado brilhante com corrente */
        var correnteSimbolo = torus(cor, 0.11, 0.009, matDourado(), 0, 0.52, 0.16);
        correnteSimbolo.rotation.x = 0.5;
        var simbolo = cilindro(cor, 0.055, 0.055, 0.018,
          matBrilho(DOURADO, 0x6a4a10), 0, 0.42, 0.262, 16);
        simbolo.rotation.x = Math.PI / 2;
        estrela(cor, 0.038, matBrilho(0xffe8a8, 0xa87a1e), 0, 0.42, 0.275);
      } else if (classe === 'druida') {
        cajadoMao(maoD, 1, 'druida');
        /* escudo redondo de madeira com folha */
        var escudoMadeira = new THREE.Group();
        escudoMadeira.position.set(-0.14, -0.44, 0.01);
        maoE.add(escudoMadeira);
        var discoMadeira = cilindro(escudoMadeira, 0.20, 0.20, 0.035,
          matMadeira(0x7a5230), 0, 0, 0, 20);
        discoMadeira.rotation.z = Math.PI / 2;
        var faceFolha = circulo(escudoMadeira, 0.19,
          matEmblema('folha', 0x5a4028, 0x8ac25e, { roughness: 0.85 }), -0.021, 0, 0);
        faceFolha.rotation.y = -Math.PI / 2;
        var aroMadeira = torus(escudoMadeira, 0.20, 0.018, matMadeira(0x4a3018), -0.01, 0, 0);
        aroMadeira.rotation.y = Math.PI / 2;
        var coroa = torus(cab, 0.175, 0.028, matTextura(0x4a7a2e, 'tecido'), 0, 0.335, -0.01);
        coroa.rotation.x = Math.PI / 2 - 0.14;
        [-0.12, 0, 0.12].forEach(function (x) {
          var folha = esfera(cab, 0.045, matTextura(0x5e9438, 'tecido'), x, 0.40, 0.10);
          folha.scale.set(1, 1.5, 0.45);
          folha.rotation.z = -x * 2.2;
        });
        [-0.07, 0.07].forEach(function (x) { /* frutinhas vermelhas */
          esfera(cab, 0.02, matBrilho(0xc22a2a, 0x550000), x, 0.37, 0.14);
        });
      } else if (classe === 'ladino') {
        adagaMao(maoD, 1);
        adagaMao(maoE, -1);
        capuz(cab, 0x2a211a);
        /* máscara cobrindo nariz/boca (barba, se houver, fica por cima) */
        if (!cfg.barba) {
          var mascara = caixa(cab, 0.24, 0.11, 0.06, matTextura(0x241c16, 'tecido'), 0, 0.10, 0.152);
          mascara.rotation.x = 0.15;
        }
        /* ferramentas de ladrão no cinto */
        [-0.02, 0.015, 0.05].forEach(function (dx, idx) {
          var ferramenta = cilindro(cor, 0.007, 0.007, 0.11, matMetal(),
            0.16 + dx, 0.02, 0.22, 6);
          ferramenta.rotation.z = 0.25 - idx * 0.18;
        });
        bolsinha(cor, 0, 0.03, 0.25, 0x3a2c1e);
      } else if (classe === 'patrulheiro') {
        capuz(cab, 0x2e4a2e);
        /* arco nas costas + corda + empunhadura enrolada */
        var arco = new THREE.Group();
        arco.position.set(0.04, 0.36, -0.30);
        arco.rotation.z = 0.5;
        cor.add(arco);
        var curva = torus(arco, 0.36, 0.021, matMadeira(0x5a3a22), 0, 0, 0, Math.PI * 1.05);
        curva.rotation.z = -Math.PI * 0.525;
        cilindro(arco, 0.006, 0.006, 0.68, util.mat(0xd8d0bc), -0.20, 0, 0, 5);
        var empunhadura = cilindro(arco, 0.028, 0.028, 0.13, matCouro(0x3a2412), 0.345, 0, 0);
        empunhadura.rotation.z = 0.1;
        [-1, 1].forEach(function (l) {
          esfera(arco, 0.026, matDourado(), -0.20, 0.34 * l, 0);
        });
        /* aljava com flechas do outro lado das costas */
        var aljava = new THREE.Group();
        aljava.position.set(-0.16, 0.30, -0.27);
        aljava.rotation.z = -0.45;
        cor.add(aljava);
        cilindro(aljava, 0.055, 0.045, 0.42, matCouro(0x4a5a2e), 0, 0, 0);
        var bocaAljava = torus(aljava, 0.055, 0.012, matCouro(0x3a2a18), 0, 0.21, 0);
        bocaAljava.rotation.x = Math.PI / 2;
        [-0.025, 0, 0.025].forEach(function (dx, idx) {
          cilindro(aljava, 0.007, 0.007, 0.30, matMadeira(0x9a7a4e), dx, 0.32, 0, 6);
          var penaFlecha = cone(aljava, 0.028, 0.09,
            util.mat(idx === 1 ? VERMELHO : 0xe8e0cc), dx, 0.47, 0, 6);
          penaFlecha.scale.z = 0.35;
        });
        bainha(cor, 1);
        var folhaBroche = esfera(cor, 0.035, matTextura(0x5e9438, 'tecido'), 0.155, 0.52, 0.19);
        folhaBroche.scale.set(1, 1.4, 0.45);
      } else if (classe === 'bardo') {
        /* alaúde nas costas, diagonal como a espada, com cordas */
        var alaude = new THREE.Group();
        alaude.position.set(0.05, 0.34, -0.30);
        alaude.rotation.z = 0.62;
        cor.add(alaude);
        var corpoAlaude = esfera(alaude, 0.17, matMadeira(0x9a6a34), 0, -0.22, 0);
        corpoAlaude.scale.set(1, 1.25, 0.42);
        var bocaAlaude = cilindro(alaude, 0.05, 0.05, 0.02, util.mat(0x2a1a0e), 0, -0.18, -0.065, 14);
        bocaAlaude.rotation.x = Math.PI / 2;
        var roseta = torus(alaude, 0.058, 0.01, matDourado(), 0, -0.18, -0.072);
        roseta.rotation.x = 0;
        caixa(alaude, 0.11, 0.022, 0.018, matMadeira(0x4a2e18), 0, -0.33, -0.068);
        var bracoAlaude = caixa(alaude, 0.055, 0.42, 0.035, matMadeira(0x5a3a22), 0, 0.16, 0);
        bracoAlaude.rotation.x = 0.06;
        [-0.10, 0.02, 0.14, 0.26].forEach(function (y) { /* trastes */
          caixa(alaude, 0.06, 0.01, 0.04, matDourado(), 0, y, -0.012);
        });
        caixa(alaude, 0.075, 0.11, 0.04, matMadeira(0x4a2e18), 0, 0.41, -0.015);
        [-1, 1].forEach(function (l) { /* cravelhas */
          [0.36, 0.44].forEach(function (y) {
            var cravelha = cilindro(alaude, 0.011, 0.011, 0.06, matMadeira(0x2e1c0e),
              0.055 * l, y, -0.015, 6);
            cravelha.rotation.z = Math.PI / 2;
          });
        });
        [-0.027, -0.009, 0.009, 0.027].forEach(function (x) { /* cordas */
          cilindro(alaude, 0.0028, 0.0028, 0.78,
            util.mat(0xe8dfc8, { roughness: 0.4 }), x, 0.02, -0.075, 4);
        });
        /* rapieira fina na mão direita */
        var rapieira = grupoMao(maoD, 1);
        rapieira.rotation.x = 1.10;
        rapieira.rotation.z = -0.08;
        caboArma(rapieira, 0.13, 0x2a2018);
        var copoGuarda = esfera(rapieira, 0.055, matDourado(), 0, 0.085, 0);
        copoGuarda.scale.set(1, 0.65, 1);
        cilindro(rapieira, 0.011, 0.004, 0.62, matMetal(), 0, 0.42, 0, 8);
        esfera(rapieira, 0.03, matBrilho(0x146a6a, 0x0a3333), 0, -0.085, 0);
        /* chapéu com pena + guizos no cinto */
        cilindro(cab, 0.24, 0.26, 0.028, matTextura(0x146a6a, 'tecido'), 0, 0.40, 0, 18);
        cilindro(cab, 0.155, 0.17, 0.15, matTextura(0x0f5252, 'tecido'), 0, 0.48, 0, 16);
        var bandaChapeu = cilindro(cab, 0.172, 0.178, 0.045, matTextura(VERMELHO, 'tecido'), 0, 0.425, 0, 16);
        bandaChapeu.rotation.z = 0.02;
        var pena = cone(cab, 0.035, 0.28, matTextura(VERMELHO, 'tecido'), 0.17, 0.62, -0.02, 7);
        pena.rotation.z = -0.45;
        pena.scale.z = 0.35;
        franja.visible = false;
        [-0.18, -0.09, 0.09, 0.18].forEach(function (x) {
          esfera(cor, 0.022, matBrilho(DOURADO, 0x6a4a10), x, 0.035, 0.24 - Math.abs(x) * 0.25);
        });
      } else if (classe === 'monge') {
        cinto.scale.y = 1.9; /* faixa laranja larga na cintura */
        var noFaixaMonge = caixa(cor, 0.09, 0.07, 0.04, matTextura(0xe07a1e, 'tecido'), 0.14, 0.10, 0.24);
        noFaixaMonge.rotation.z = 0.3;
        [-0.03, 0.03].forEach(function (dx) {
          var pontaFaixaMonge = caixa(cor, 0.045, 0.22, 0.014,
            matTextura(0xe07a1e, 'tecido'), 0.16 + dx, -0.05, 0.24);
          pontaFaixaMonge.rotation.z = dx * 2.5;
        });
        /* faixa diagonal laranja sobre a túnica clara */
        faixa.scale.x = 1.35;
        /* faixa na cabeça com pontas atrás */
        var faixaCabeca = torus(cab, 0.185, 0.028, matTextura(0xe07a1e, 'tecido'), 0, 0.315, -0.01);
        faixaCabeca.rotation.x = Math.PI / 2 - 0.12;
        [-0.04, 0.04].forEach(function (dx) {
          var ponta = caixa(cab, 0.045, 0.20, 0.014, matTextura(0xe07a1e, 'tecido'),
            dx, 0.17, -0.19);
          ponta.rotation.z = dx * 2;
          registrarBalanco(ponta, 0.06, dx * 20);
        });
        [bracoE, bracoD].forEach(function (b, idx) {
          b.bracelete.visible = false;
          /* contas de oração no pulso */
          var contas = novoGrupoAcessorio('acessoriosClasse', b.ombro);
          for (var i = 0; i < 8; i++) {
            var ang = i * Math.PI / 4;
            esfera(contas, 0.021, matMadeira(0x6a3a1a),
              0.025 * (idx === 0 ? -1 : 1) + Math.cos(ang) * 0.058,
              -0.50, Math.sin(ang) * 0.058);
          }
          /* faixas de tecido enroladas no antebraço */
          [-0.40, -0.455].forEach(function (y) {
            cilindro(contas, 0.06, 0.058, 0.045,
              matTextura(0xe8dcc0, 'tecido'), 0.025 * (idx === 0 ? -1 : 1), y, 0);
          });
        });
        /* sandálias: tiras sobre o pé (halfling continua descalço por baixo) */
        [pernaE, pernaD].forEach(function (p) {
          var g = novoGrupoAcessorio('acessoriosClasse', p.joelho);
          var tira1 = caixa(g, 0.13, 0.02, 0.045, matCouro(0x7a5230), 0, -0.325, 0.10);
          tira1.rotation.x = 0.2;
          var tira2 = caixa(g, 0.045, 0.02, 0.20, matCouro(0x7a5230), 0, -0.33, 0.06);
          tira2.rotation.x = 0.12;
        });
      }
    }

    /* ================================================================
       FUSÃO DE MESHES (performance, sem mudar o visual)
       Cada boneco tinha 95–186 meshes visíveis (média ~130);
       com jogador + 17–22 NPCs isso derruba o FPS. Ao fim da construção
       e de cada aplicarAparencia, as peças estáticas de cada articulação
       (tronco, cabeça, cada braço, cada perna, capa, espada das costas,
       cauda, orbe, cabelo/barba que balança) são fundidas numa mesh só
       por textura+lado. Cor, roughness, metalness, emissivo e
       flatShading de cada peça vão gravados por vértice (atributos
       aFundidoParams/aFundidoEmissivo + vertexColors), então o material
       fundido reproduz o de cada peça sem achatar o visual.
       Peças que animam sozinhas ficam fora ou viram raiz própria:
       rosto (textura de expressão), peito (respiração escala), capa,
       espada, cauda, orbe/fragmentos e os balanços (cabelo longo,
       rabo, tranças, pontas da faixa do monge).
       Os originais saem da árvore (não contam nem são percorridos) e
       ficam registrados; desfundir() os devolve ao pai/índice exatos e
       descarta geometrias/materiais fundidos antes de remontar a
       aparência, então trocar raça/classe na prévia não vaza nem deixa
       resíduo. Grupo com uma peça só fica como está (sem clone).
       ================================================================ */
    var meshesFundidas = [];    // proxies fundidas na árvore
    var materiaisFundidos = []; // clones criados na fusão (descartar)
    var pecasRemovidas = [];    // { mesh, pai, indice } originais fora
    var fundido = false;

    function materialFundido(base, cache) {
      var chave = (base.map ? base.map.uuid : 'sem-mapa') + '|' + base.side +
        '|' + base.opacity + '|' + base.alphaTest + '|' +
        (base.transparent ? 't' : 'o') + '|' + (base.depthWrite ? 'w' : 'n');
      if (cache[chave]) return cache[chave];
      var m = base.clone();
      m.color.setHex(0xffffff); /* cor real vai no vertex color */
      m.vertexColors = true;
      m.flatShading = false;    /* flat real vai em aFundidoParams.z */
      m.roughness = 1;          /* substituído por aFundidoParams.x */
      m.metalness = 0;          /* substituído por aFundidoParams.y */
      if (m.emissive) m.emissive.setHex(0xffffff);
      m.emissiveIntensity = 1;  /* emissivo real vai em aFundidoEmissivo */
      m.extensions = m.extensions || {};
      m.extensions.derivatives = true; /* dFdx do flat (WebGL1) */
      m.onBeforeCompile = function (shader) {
        shader.vertexShader =
          'attribute vec3 aFundidoParams;\n' +
          'attribute vec3 aFundidoEmissivo;\n' +
          'varying vec3 vFundidoParams;\n' +
          'varying vec3 vFundidoEmissivo;\n' +
          shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n' +
            'vFundidoParams = aFundidoParams;\n' +
            'vFundidoEmissivo = aFundidoEmissivo;');
        shader.fragmentShader =
          'varying vec3 vFundidoParams;\n' +
          'varying vec3 vFundidoEmissivo;\n' +
          shader.fragmentShader
            .replace('#include <roughnessmap_fragment>',
              'float roughnessFactor = vFundidoParams.x;')
            .replace('#include <metalnessmap_fragment>',
              'float metalnessFactor = vFundidoParams.y;')
            .replace('#include <emissivemap_fragment>',
              'totalEmissiveRadiance *= vFundidoEmissivo;')
            .replace('#include <normal_fragment_begin>',
              '#include <normal_fragment_begin>\n' +
              'if (vFundidoParams.z > 0.5) {\n' +
              '  vec3 fdxF = dFdx(vViewPosition);\n' +
              '  vec3 fdyF = dFdy(vViewPosition);\n' +
              '  normal = normalize(cross(fdxF, fdyF));\n' +
              '  nonPerturbedNormal = normal;\n' +
              '}');
      };
      /* mesmo programa para todos os fundidos (mapa/lado ainda separam) */
      m.customProgramCacheKey = function () { return 'personagem-fundido-v1'; };
      cache[chave] = m;
      materiaisFundidos.push(m);
      return m;
    }
    function chaveFusao(material) {
      return (material.map ? material.map.uuid : 'sem-mapa') + '|' +
        material.side + '|' + material.opacity + '|' + material.alphaTest +
        '|' + (material.transparent ? 't' : 'o') + '|' +
        (material.depthWrite ? 'w' : 'n');
    }
    function fundivel(mesh) {
      var m = mesh.material;
      return !!(m && m.isMeshStandardMaterial && mesh.geometry &&
        mesh.geometry.attributes && mesh.geometry.attributes.position &&
        mesh.geometry.attributes.normal);
    }
    /* Matriz da peça relativa à raiz da articulação (a raiz em si fica
       fora: é ela que a animação gira/escala depois). */
    function matrizRelativa(mesh, raiz) {
      var pilha = [];
      var no = mesh;
      while (no && no !== raiz) { pilha.push(no); no = no.parent; }
      var matriz = new THREE.Matrix4();
      for (var i = pilha.length - 1; i >= 0; i--) {
        pilha[i].updateMatrix();
        matriz.multiply(pilha[i].matrix);
      }
      return matriz;
    }
    function geometriaFundida(itens, raiz) {
      var totalVerts = 0, totalIndices = 0;
      itens.forEach(function (item) {
        var g = item.mesh.geometry;
        totalVerts += g.attributes.position.count;
        totalIndices += g.index ? g.index.count : g.attributes.position.count;
      });
      var posicao = new Float32Array(totalVerts * 3);
      var normal = new Float32Array(totalVerts * 3);
      var uv = new Float32Array(totalVerts * 2);
      var cor = new Float32Array(totalVerts * 3);
      var params = new Float32Array(totalVerts * 3);
      var emissivo = new Float32Array(totalVerts * 3);
      var indices = new Uint32Array(totalIndices);
      var baseVert = 0, baseIndice = 0;
      itens.forEach(function (item) {
        var mesh = item.mesh;
        var g = mesh.geometry;
        var material = mesh.material;
        var matriz = matrizRelativa(mesh, raiz);
        var me = matriz.elements;
        var ne = new THREE.Matrix3().getNormalMatrix(matriz).elements;
        var p = g.attributes.position;
        var pa = p.array;
        var na = g.attributes.normal.array;
        var ua = g.attributes.uv ? g.attributes.uv.array : null;
        var c = material.color;
        var e = material.emissive;
        var ei = typeof material.emissiveIntensity === 'number'
          ? material.emissiveIntensity : 1;
        var er = e ? e.r * ei : 0, eg = e ? e.g * ei : 0, eb = e ? e.b * ei : 0;
        var flat = material.flatShading ? 1 : 0;
        var i, o, x, y, z, nx, ny, nz, comp;
        for (i = 0; i < p.count; i++) {
          x = pa[i * 3]; y = pa[i * 3 + 1]; z = pa[i * 3 + 2];
          o = (baseVert + i) * 3;
          posicao[o] = me[0] * x + me[4] * y + me[8] * z + me[12];
          posicao[o + 1] = me[1] * x + me[5] * y + me[9] * z + me[13];
          posicao[o + 2] = me[2] * x + me[6] * y + me[10] * z + me[14];
          x = na[i * 3]; y = na[i * 3 + 1]; z = na[i * 3 + 2];
          nx = ne[0] * x + ne[3] * y + ne[6] * z;
          ny = ne[1] * x + ne[4] * y + ne[7] * z;
          nz = ne[2] * x + ne[5] * y + ne[8] * z;
          comp = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          normal[o] = nx / comp; normal[o + 1] = ny / comp;
          normal[o + 2] = nz / comp;
          cor[o] = c.r; cor[o + 1] = c.g; cor[o + 2] = c.b;
          params[o] = material.roughness;
          params[o + 1] = material.metalness;
          params[o + 2] = flat;
          emissivo[o] = er; emissivo[o + 1] = eg; emissivo[o + 2] = eb;
          uv[(baseVert + i) * 2] = ua ? ua[i * 2] : 0;
          uv[(baseVert + i) * 2 + 1] = ua ? ua[i * 2 + 1] : 0;
        }
        if (g.index) {
          var ia = g.index.array;
          for (i = 0; i < g.index.count; i++) {
            indices[baseIndice + i] = baseVert + ia[i];
          }
          baseIndice += g.index.count;
        } else {
          for (i = 0; i < p.count; i++) indices[baseIndice + i] = baseVert + i;
          baseIndice += p.count;
        }
        baseVert += p.count;
      });
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(posicao, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('color', new THREE.BufferAttribute(cor, 3));
      geo.setAttribute('aFundidoParams', new THREE.BufferAttribute(params, 3));
      geo.setAttribute('aFundidoEmissivo',
        new THREE.BufferAttribute(emissivo, 3));
      geo.setIndex(new THREE.BufferAttribute(indices, 1));
      geo.computeBoundingSphere();
      return geo;
    }
    function fundir() {
      if (fundido) return;
      fundido = true;
      /* raízes articuladas: nada funde atravessando uma delas */
      var raizes = [pernaE.quadril, pernaE.joelho, pernaD.quadril,
        pernaD.joelho, tronco, cabeca, bracoE.ombro, bracoD.ombro,
        capa, espada];
      balancos.forEach(function (b) {
        if (b.grupo && !b.grupo.isMesh) raizes.push(b.grupo);
      });
      if (caudaAtual) raizes.push(caudaAtual);
      if (orbeFlutuante) raizes.push(orbeFlutuante.grupo);
      /* arma empunhada: raiz propria, pra guardar/sacar esconder o grupo
         inteiro (a mesh fundida nasce filha do grupo da arma) */
      armasMao.forEach(function (g) { raizes.push(g); });
      /* peças solo: rosto (expressão) e peito (respiração) e balanços
         que são a própria mesh (pontas da faixa do monge) */
      var solos = [rosto, peito];
      balancos.forEach(function (b) {
        if (b.grupo && b.grupo.isMesh) solos.push(b.grupo);
      });

      var grupos = []; /* { raiz, chave, materialBase, itens } */
      function grupoPara(raiz, mesh) {
        var chave = chaveFusao(mesh.material);
        for (var i = 0; i < grupos.length; i++) {
          if (grupos[i].raiz === raiz && grupos[i].chave === chave) {
            return grupos[i];
          }
        }
        var g = { raiz: raiz, chave: chave, materialBase: mesh.material, itens: [] };
        grupos.push(g);
        return g;
      }
      function registrar(mesh) {
        return {
          mesh: mesh, pai: mesh.parent,
          indice: mesh.parent ? mesh.parent.children.indexOf(mesh) : 0
        };
      }
      function visitar(no, raiz, visivel) {
        var vis = visivel && no.visible !== false;
        if (raizes.indexOf(no) >= 0) raiz = no;
        /* mesh com filhos fica (removê-la levaria os filhos junto) */
        if (no.isMesh && solos.indexOf(no) < 0 && no.children.length === 0) {
          if (!vis) {
            /* oculta nesta aparência: sai da árvore, volta no desfundir */
            pecasRemovidas.push(registrar(no));
          } else if (fundivel(no)) {
            grupoPara(raiz, no).itens.push(registrar(no));
          }
          /* material não padrão: fica como está */
        }
        var filhos = no.children.slice();
        filhos.forEach(function (filho) { visitar(filho, raiz, vis); });
      }
      visitar(corpo, corpo, true);

      var cacheMateriais = {};
      grupos.forEach(function (g) {
        if (g.itens.length < 2) return; /* peça única: fica original */
        var mesh = new THREE.Mesh(
          geometriaFundida(g.itens, g.raiz),
          materialFundido(g.materialBase, cacheMateriais));
        mesh.name = 'fundido';
        /* sombra: projeta se alguma peça projetava (jogador); NPC tem o
           castShadow zerado por fora depois, como antes */
        mesh.castShadow = g.itens.some(function (item) {
          return item.mesh.castShadow;
        });
        mesh.receiveShadow = g.itens.some(function (item) {
          return item.mesh.receiveShadow;
        });
        g.raiz.add(mesh);
        meshesFundidas.push(mesh);
        g.itens.forEach(function (item) { pecasRemovidas.push(item); });
      });
      pecasRemovidas.forEach(function (item) {
        if (item.mesh.parent) item.mesh.parent.remove(item.mesh);
      });
    }
    function desfundir() {
      if (!fundido) return;
      fundido = false;
      meshesFundidas.forEach(function (mesh) {
        if (mesh.parent) mesh.parent.remove(mesh);
        mesh.geometry.dispose();
      });
      meshesFundidas = [];
      materiaisFundidos.forEach(function (m) { m.dispose(); });
      materiaisFundidos = [];
      /* devolve cada original ao pai e índice de onde saiu */
      pecasRemovidas.slice().sort(function (a, b) {
        return a.indice - b.indice;
      }).forEach(function (item) {
        item.pai.add(item.mesh);
        var filhos = item.pai.children;
        filhos.splice(filhos.indexOf(item.mesh), 1);
        filhos.splice(Math.min(item.indice, filhos.length), 0, item.mesh);
      });
      pecasRemovidas = [];
    }

    /* ---------- aplicarAparencia(cfg) ---------- */
    function aplicarAparencia(cfg) {
      desfundir(); /* originais de volta antes de remontar; refunde no fim */
      cfg = cfg || {};
      var raca = RACAS.indexOf(cfg.raca) >= 0 ? cfg.raca : 'humano';
      var classe = CLASSE_VISUAL[cfg.classe] ? cfg.classe : null;
      var subraca = cfg.subraca || null;
      var estiloCabelo = ESTILOS_CABELO.indexOf(cfg.estiloCabelo) >= 0
        ? cfg.estiloCabelo : CABELO_PADRAO[raca];
      if (raca === 'draconato') estiloCabelo = null;
      var barbaCfg = typeof cfg.barba === 'boolean' ? cfg.barba
        : (raca === 'anao' || raca === 'gnomo');
      if (raca === 'draconato') barbaCfg = false;
      var normalizado = {
        raca: raca, subraca: subraca, ancestral: cfg.ancestral || null,
        classe: classe,
        altura: (typeof cfg.altura === 'number' && cfg.altura > 0) ? cfg.altura : 1.70,
        peso: (typeof cfg.peso === 'number' && cfg.peso > 0) ? cfg.peso : null,
        corPele: corValida(cfg.corPele), corCabelo: corValida(cfg.corCabelo),
        corEscama: corValida(cfg.corEscama),
        corOlhos: corValida(cfg.corOlhos),
        estiloCabelo: estiloCabelo, barba: barbaCfg
      };

      /* cores: defaults por raça quando null */
      var corPele = normalizado.corPele;
      var corCabelo = normalizado.corCabelo;
      if (subraca === 'drow') {
        if (corPele === null) corPele = 0x2e2438;
        if (corCabelo === null) corCabelo = 0xe8e4f0;
      }
      if (corPele === null) {
        if (raca === 'meio-orc') corPele = 0x7a8a6a;
        else if (raca === 'tiefling') corPele = 0xb05a4a;
        else if (raca === 'draconato') {
          corPele = normalizado.corEscama !== null ? normalizado.corEscama
            : (ANCESTRAL_COR[String(cfg.ancestral || '').toLowerCase()] || 0xb02a1e);
        }
        else if (raca === 'gnomo' && subraca === 'rochas') corPele = 0x9a8a7a;
        else corPele = PELE;
      }
      if (corCabelo === null) {
        if (raca === 'tiefling') corCabelo = 0x1a1216;
        else if (raca === 'anao') corCabelo = 0x6a3a1a;
        else if (raca === 'gnomo') corCabelo = 0xd8d3c8;
        else if (raca === 'elfo' || raca === 'meio-elfo') corCabelo = 0xc9a24b;
        else if (raca === 'halfling') corCabelo = 0x5a3a22;
        else corCabelo = CABELO;
      }
      definirCor(matPele, corPele);
      definirCor(matNariz, clarear(corPele, 0.86));
      definirCor(matCabelo, corCabelo);
      definirCor(matBota, COURO);
      definirMapa(matPele, raca === 'draconato' ? 'escamas' : null);

      /* rosto em textura: íris do cfg ou default da raça (tiefling,
         draconato e drow têm olho sólido/brilhante desenhado no canvas) */
      var corOlhos = normalizado.corOlhos !== null ? normalizado.corOlhos
        : (subraca === 'drow' ? 0xc02050 : OLHO_PADRAO[raca]);
      rostoEstado = {
        raca: raca, subraca: subraca, corPele: corPele, corCabelo: corCabelo,
        corOlhos: corOlhos, pinturaGuerra: classe === 'barbaro'
      };
      rosto.geometry = geometriaCabeca(raca);

      /* escala: altura final = cfg.altura; largura por raça ± peso */
      var escalaY = 0.94 * (normalizado.altura / 1.70);
      var fatorLargura = LARGURA_RACA[raca] || 1.0;
      if (raca === 'anao' && subraca === 'montanha') fatorLargura *= 1.05;
      if (raca === 'halfling' && subraca === 'robusto') fatorLargura *= 1.08;
      if (normalizado.peso !== null) {
        var ref = PESO_REF[raca] || 80;
        fatorLargura *= limitar(normalizado.peso / ref, 0.8, 1.2);
      }
      grupo.scale.set(escalaY * fatorLargura, escalaY, escalaY * fatorLargura);

      /* volta ao estado base antes de remontar os acessórios */
      removerAcessorios();
      cabelo.visible = true; franja.visible = true; faixaTesta.visible = true;
      noFaixa.visible = true;
      cabelo.scale.set(1.05, 0.92, 1.02);
      nariz.visible = true; nariz.scale.set(1, 1, 1);
      orelhasBase.forEach(function (o) { o.visible = true; });
      orelhasInternas.forEach(function (o) { o.visible = true; });
      [pernaE, pernaD].forEach(function (p) {
        p.bota.scale.set(1, 1, 1);
        p.biqueira.scale.set(0.95, 0.72, 1.0);
        p.canoBota.visible = true;
        p.punhoBota.visible = true;
        p.solado.visible = true;
        p.fivelaBota.visible = true;
      });
      capa.visible = true;
      fechoCapa.visible = true;
      espada.visible = !classe; /* kit de classe substitui a espada das costas */
      cinto.scale.y = 1;
      faixa.scale.x = 1;
      [bracoE, bracoD].forEach(function (b) {
        b.bracelete.visible = true;
        b.bracelete.scale.set(1, 1, 1);
        b.ombreira.visible = true;
        b.ombreira.scale.set(1, 0.82, 1);
        b.aroOmbreira.visible = true;
        b.mao.scale.set(1, 1.15, 1);
        b.polegar.scale.set(1, 1.35, 1);
        b.antebraco.scale.set(1, 1, 1);
        b.punhoManga.visible = true;
      });

      /* roupa do tronco / manga / capa / ombreira por classe */
      var visual = classe ? CLASSE_VISUAL[classe] : null;
      var corTronco = visual ? (visual.tronco === null ? corPele : visual.tronco) : VINHO;
      var texturaRoupa = visual ? visual.textura : 'tecido';
      definirCor(matTronco, corTronco);
      definirCor(matTroncoClaro, clarear(corTronco, 1.18));
      definirCor(matManga, classe === 'barbaro' ? corPele : corTronco);
      definirMapa(matTronco, texturaRoupa === 'pele' ? null : texturaRoupa);
      definirMapa(matTroncoClaro, texturaRoupa === 'pele' ? null : texturaRoupa);
      definirMapa(matManga, classe === 'barbaro' ? null : texturaRoupa);
      matTronco.metalness = visual ? visual.metal : 0;
      matTronco.roughness = visual ? visual.rugoso : 0.88;
      matTroncoClaro.metalness = matTronco.metalness;
      matTroncoClaro.roughness = matTronco.roughness;
      matManga.metalness = matTronco.metalness;
      matManga.roughness = matTronco.roughness;
      definirCor(matFaixa, visual ? visual.faixa : VINHO_ESCURO);
      definirCor(matCinto, classe === 'monge' ? 0xe07a1e : COURO);
      definirMapa(matCinto, classe === 'monge' ? 'tecido' : 'couro');
      if (visual && visual.capa === null) {
        capa.visible = false;
        fechoCapa.visible = false;
      } else {
        definirCor(matCapa, visual ? visual.capa : VINHO_ESCURO);
        definirCor(matCapaForro, visual ? visual.forro : 0x7a1a1c);
        definirCor(matDetalheCapa,
          classe === 'druida' || classe === 'patrulheiro' ? 0x8a6a3a : DOURADO);
      }
      /* lenço acompanha a faixa da classe */
      var matLenco = util.mat(visual ? visual.faixa : VERMELHO, { roughness: 0.85 });
      lenco.material = matLenco;
      noLenco.material = matLenco;
      var tipoOmbreira = visual ? visual.ombreira : 'padrao';
      [bracoE, bracoD].forEach(function (b) {
        if (tipoOmbreira === 'oculta') {
          b.ombreira.visible = false;
          b.aroOmbreira.visible = false;
        } else if (tipoOmbreira === 'metal') b.ombreira.scale.set(1.35, 1.1, 1.35);
        else if (tipoOmbreira === 'pele') b.ombreira.scale.set(0.85, 0.7, 0.85);
      });
      definirCor(matOmbreira,
        tipoOmbreira === 'metal' ? 0x9aa0a8
        : tipoOmbreira === 'pele' ? corPele : VINHO_ESCURO);
      definirMapa(matOmbreira, tipoOmbreira === 'metal' ? 'metal' : 'tecido');
      matOmbreira.metalness = tipoOmbreira === 'metal' ? 0.75 : 0;
      matOmbreira.roughness = tipoOmbreira === 'metal' ? 0.38 : 0.85;
      definirCor(matBracelete, COURO);
      if (classe === 'monge' || classe === 'barbaro') {
        [bracoE, bracoD].forEach(function (b) { b.punhoManga.visible = false; });
      }

      montarRaca(normalizado, corPele, corCabelo);
      montarClasse(normalizado);

      aplicarTexturaRosto();
      fundir(); /* peças estáticas viram poucas meshes por articulação */
      /* guardar/sacar reaplicado DEPOIS de fundir: esconder antes faria
         a fusao descartar as pecas da arma da arvore */
      definirArmaGuardada(armaGuardada);
      return normalizado;
    }

    /* ---------- animação ---------- */
    var fase = 0;          // fase da passada
    var amplitude = 0;     // 0 parado → 1 correndo (suavizado)
    var pulo = 0;          // 0 no chão → 1 no ar (suavizado)
    var tAnterior = null;

    function aproximar(atual, alvo, taxa, dt) {
      var k = 1 - Math.exp(-taxa * dt);
      return atual + (alvo - atual) * k;
    }
    function misturar(a, b, k) { return a + (b - a) * k; }

    function animar(velocidade, t, noAr) {
      var dt = (tAnterior === null) ? 0.016 : Math.min(Math.max(t - tAnterior, 0), 0.05);
      tAnterior = t;
      tempoAtual = t;
      if (expressaoAte && t >= expressaoAte) {
        expressaoAtual = 'neutro';
        expressaoAte = 0;
        aplicarTexturaRosto();
      }

      var andando = velocidade > 0.15 && !noAr;
      var alvoAmplitude = andando ? 0.38 + 0.62 * Math.min(velocidade / 7.5, 1) : 0;
      amplitude = aproximar(amplitude, alvoAmplitude, 9, dt);
      pulo = aproximar(pulo, noAr ? 1 : 0, 10, dt);

      if (andando) fase += dt * (2.6 + velocidade * 1.45);
      var balanco = Math.sin(fase) * 0.78 * amplitude;
      var respiracao = Math.sin(t * 1.7);
      var parado = 1 - amplitude;

      // pernas: passada alternada; no ar, uma à frente e outra dobrada atrás
      pernaE.quadril.rotation.x = misturar(balanco, -0.72, pulo);
      pernaD.quadril.rotation.x = misturar(-balanco, 0.52, pulo);
      pernaE.joelho.rotation.x = misturar(Math.max(0, -Math.cos(fase)) * 0.85 * amplitude, 0.55, pulo);
      pernaD.joelho.rotation.x = misturar(Math.max(0, Math.cos(fase)) * 0.85 * amplitude, 1.05, pulo);

      // braços: contrapeso das pernas; no ar, levantados para cima
      var balancoBraco = -balanco * 0.82 + respiracao * 0.045 * parado;
      bracoE.ombro.rotation.x = misturar(balancoBraco, -0.35, pulo);
      bracoD.ombro.rotation.x = misturar(-balancoBraco, -0.35, pulo);
      var abertura = 0.13 + respiracao * 0.02 * parado;
      bracoE.ombro.rotation.z = -misturar(abertura, 2.35, pulo);
      bracoD.ombro.rotation.z = misturar(abertura, 2.35, pulo);
      /* ombros sobem/desce com a respiração no idle */
      bracoE.ombro.position.y = 0.50 + respiracao * 0.008 * parado;
      bracoD.ombro.position.y = 0.50 + respiracao * 0.008 * parado;
      /* orbe/foco (feiticeiro/bruxo): o braço dele levanta pra frente,
         palma pra cima, pra esfera flutuar sobre a mão — com o braço
         pendurado ela ficava colada no antebraço. No idle levanta quase
         tudo; andando, mistura com o balanço; guardado (X) ou pulando,
         o braço volta ao normal. A posição do orbe é recalculada no
         fim do animar a partir do ângulo final deste braço. */
      if (orbeFlutuante && !armaGuardada) {
        var bracoOrbe = orbeFlutuante.lado < 0 ? bracoE : bracoD;
        var forcaOrbe = (0.92 - amplitude * 0.40) * (1 - pulo);
        bracoOrbe.ombro.rotation.x =
          misturar(bracoOrbe.ombro.rotation.x, -1.25, forcaOrbe);
      }

      // corpo: quique da passada, inclinação ao correr, respiração parado
      corpo.position.y = Math.abs(Math.cos(fase)) * 0.055 * amplitude + respiracao * 0.008 * parado;
      corpo.rotation.y = Math.sin(fase) * 0.07 * amplitude;
      tronco.rotation.x = 0.05 * amplitude + 0.10 * amplitude * amplitude - 0.06 * pulo;
      tronco.rotation.z = Math.sin(fase) * 0.035 * amplitude;
      /* respiração: peito e tronco expandem de leve parado */
      peito.scale.set(1 + respiracao * 0.025 * parado,
        1 + respiracao * 0.02 * parado, 1 + respiracao * 0.025 * parado);
      tronco.scale.set(1 + respiracao * 0.012 * parado, 1,
        1 + respiracao * 0.012 * parado);
      /* cabeça deriva devagar e o olhar acompanha (idle vivo) */
      cabeca.rotation.y = (Math.sin(t * 0.42) * 0.11 + Math.sin(t * 0.17) * 0.05) * parado;
      cabeca.rotation.x = -0.05 * amplitude + Math.sin(t * 1.7 + 0.6) * 0.02 * parado;
      cabeca.rotation.z = Math.sin(t * 0.31) * 0.025 * parado;
      /* piscada rápida a cada ~3,7s, trocando a textura do rosto */
      var piscandoAgora = ((t + 1.3) % 3.7) < 0.13;
      if (piscandoAgora !== piscando) {
        piscando = piscandoAgora;
        if (expressaoAtual === 'neutro') aplicarTexturaRosto();
      }
      /* capa balança com senoide no idle e abre ao andar/pular */
      capa.rotation.x = 0.10 + amplitude * 0.38 +
        Math.sin(fase) * 0.05 * amplitude + pulo * 0.35 +
        Math.sin(t * 1.35) * 0.035 * parado;
      capa.rotation.z = Math.sin(t * 0.9) * 0.04 * parado +
        Math.sin(fase) * 0.03 * amplitude;
      espada.rotation.x = 0.10 + amplitude * 0.06;

      /* cabelo longo/trança/rabo e tranças da barba balançam */
      balancos.forEach(function (b) {
        b.grupo.rotation.x = b.baseX +
          Math.sin(t * 1.8 + b.fase) * b.amp * parado +
          Math.sin(fase + b.fase) * b.amp * 1.8 * amplitude;
        b.grupo.rotation.z = b.baseZ +
          Math.cos(t * 1.45 + b.fase) * b.amp * 0.6 * parado;
      });

      // cauda balança de leve; orbe/foco flutua sobre a mão
      if (caudaAtual) {
        caudaAtual.rotation.y = Math.sin(t * 2.1) * 0.14 + Math.sin(fase) * 0.10 * amplitude;
        caudaAtual.rotation.x = Math.sin(t * 1.6) * 0.05;
      }
      if (orbeFlutuante) {
        /* Orbe `altura` acima da palma no MUNDO (+ respiro), em qualquer
           pose (idle, andando, pulo com braços pra cima): pega o centro
           da mão em mundo, soma o deslocamento pra cima e converte de
           volta pro espaço do ombro, pai do orbe. Folga da mão (raio
           0.062) e do antebraço garantida pela altura (0.17/0.14). */
        var ombroOrbe = (orbeFlutuante.lado < 0 ? bracoE : bracoD).ombro;
        ombroOrbe.updateWorldMatrix(true, false);
        var posOrbe = ombroOrbe.localToWorld(
          new THREE.Vector3(orbeFlutuante.maoX, -0.60, 0));
        posOrbe.y += orbeFlutuante.altura + Math.sin(t * 2.6) * 0.022;
        orbeFlutuante.grupo.position.copy(ombroOrbe.worldToLocal(posOrbe));
        orbeFlutuante.grupo.rotation.y = t * 1.4;
      }
    }

    grupo.scale.setScalar(0.94); // altura final ≈ 1,7
    animar(0, 0, false);
    fundir(); /* aventureiro padrão também nasce fundido */
    /* partes expostas para poses de NPC (sentado, bebendo, tocando...):
       quem usa chama animar() primeiro e depois sobrescreve as rotações */
    return {
      grupo: grupo, animar: animar, aplicarAparencia: aplicarAparencia,
      definirExpressao: definirExpressao,
      definirArmaGuardada: definirArmaGuardada,
      armaGuardada: function () { return armaGuardada; },
      temArmaMao: function () { return armasMao.length > 0; },
      partes: {
        corpo: corpo, tronco: tronco, cabeca: cabeca,
        bracoE: bracoE, bracoD: bracoD, pernaE: pernaE, pernaD: pernaD
      }
    };
  };
})();
