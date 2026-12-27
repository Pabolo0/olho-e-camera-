/* npcs.js — gente viva na taberna e na cidade.
   Contrato: window.NPCS = { entrar(chave, dados), atualizar(t, dt, posJogador),
     textoProximo(pos), interagir(pos), empurrar(pos, raio), posicoes() }
   Cada NPC é um boneco de js/personagem.js (raça/classe/cores das paletas
   válidas de js/dnd-dados.js) com nome, papel, falas próprias e um
   comportamento animado por código. Os NPCs entram no grupo do cenário,
   então somem junto quando o jogador troca de lugar. Sem som. */
(function () {
  'use strict';

  var lista = [];          // NPCs do cenário atual
  var grupoNPCs = null;    // grupo dentro do cenário atual
  var colisores = [];      // colisores do cenário (desvio de quem anda)
  var tempoGlobal = 0;
  var npcProximo = null;   // NPC ao alcance de conversa

  /* ---------------- utilidades ---------------- */
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function suave(x) { x = limitar(x, 0, 1); return x * x * (3 - 2 * x); }
  /* pulso 0..1 dentro de uma janela [inicio, inicio+dur] do ciclo */
  function pulso(ciclo, inicio, dur) {
    var x = (ciclo - inicio) / dur;
    if (x < 0 || x > 1) return 0;
    return Math.sin(x * Math.PI);
  }
  function difAng(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function escolherDeterministico(arr, semente) {
    if (!arr || !arr.length) return null;
    return arr[Math.abs(semente) % arr.length];
  }

  /* ---------------- sprites (♪, Zzz, balões...) ---------------- */
  var cacheSprites = {};
  function texturaTexto(texto, cor, fundo) {
    var chave = texto + '|' + cor + '|' + (fundo || '');
    if (cacheSprites[chave]) return cacheSprites[chave];
    var tex = null;
    if (window.util && window.util.texturaCanvas) {
      var ehBalao = texto.length > 2;
      tex = window.util.texturaCanvas(ehBalao ? 256 : 96, ehBalao ? 80 : 96,
        function (ctx, w, h) {
          ctx.clearRect(0, 0, w, h);
          if (fundo) {
            ctx.fillStyle = fundo;
            ctx.strokeStyle = 'rgba(232,201,143,0.85)';
            ctx.lineWidth = 3;
            var r = 18;
            ctx.beginPath();
            ctx.moveTo(6 + r, 6);
            ctx.lineTo(w - 6 - r, 6); ctx.quadraticCurveTo(w - 6, 6, w - 6, 6 + r);
            ctx.lineTo(w - 6, h - 22 - r);
            ctx.quadraticCurveTo(w - 6, h - 22, w - 6 - r, h - 22);
            ctx.lineTo(w / 2 + 12, h - 22); ctx.lineTo(w / 2, h - 4);
            ctx.lineTo(w / 2 - 12, h - 22);
            ctx.lineTo(6 + r, h - 22);
            ctx.quadraticCurveTo(6, h - 22, 6, h - 22 - r);
            ctx.lineTo(6, 6 + r); ctx.quadraticCurveTo(6, 6, 6 + r, 6);
            ctx.closePath(); ctx.fill(); ctx.stroke();
          }
          ctx.fillStyle = cor;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = ehBalao ? '600 25px Inter, sans-serif'
                             : '700 62px Georgia, serif';
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = ehBalao ? 0 : 6;
          ctx.fillText(texto, w / 2, fundo ? (h - 16) / 2 : h / 2);
        });
    }
    cacheSprites[chave] = tex;
    return tex;
  }

  var particulas = [];
  var MAX_PARTICULAS = 130;
  function soltarParticula(texto, cor, x, y, z, opcoes) {
    if (!grupoNPCs || particulas.length >= MAX_PARTICULAS) return;
    opcoes = opcoes || {};
    var tex = texturaTexto(texto, cor, opcoes.fundo);
    if (!tex) return;
    var mat = new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0, depthWrite: false
    });
    mat.userData = { descartavel: true };
    var sprite = new THREE.Sprite(mat);
    var escala = opcoes.escala || 0.34;
    if (texto.length > 2) sprite.scale.set(escala * 3.2, escala, 1);
    else sprite.scale.set(escala, escala, 1);
    sprite.position.set(x, y, z);
    grupoNPCs.add(sprite);
    particulas.push({
      sprite: sprite, mat: mat, vida: 0,
      duracao: opcoes.duracao || 2.2,
      vx: opcoes.vx || 0, vy: opcoes.vy !== undefined ? opcoes.vy : 0.42,
      vz: opcoes.vz || 0, gravidade: opcoes.gravidade || 0,
      balanco: opcoes.balanco || 0, fase: Math.random() * 6.28,
      xBase: x
    });
  }
  function atualizarParticulas(dt) {
    for (var i = particulas.length - 1; i >= 0; i--) {
      var p = particulas[i];
      p.vida += dt;
      var k = p.vida / p.duracao;
      if (k >= 1) {
        grupoNPCs.remove(p.sprite);
        p.mat.dispose();
        particulas.splice(i, 1);
        continue;
      }
      p.vy -= p.gravidade * dt;
      p.sprite.position.x += p.vx * dt +
        (p.balanco ? Math.sin(tempoGlobal * 2.4 + p.fase) * p.balanco * dt : 0);
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      p.mat.opacity = Math.min(1, k * 6) * (1 - suave((k - 0.55) / 0.45));
    }
  }

  /* ---------------- props simples (caneca, bandeja, martelo...) ---------------- */
  var geoCache = {};
  function geo(chave, criar) {
    if (!geoCache[chave]) geoCache[chave] = criar();
    return geoCache[chave];
  }
  function pecaProp(pai, geometria, material, x, y, z) {
    var m = new THREE.Mesh(geometria, material);
    m.position.set(x || 0, y || 0, z || 0);
    pai.add(m);
    return m;
  }
  function mat(cor, opcoes) { return window.util.mat(cor, opcoes); }

  function criarCaneca() {
    var g = new THREE.Group();
    pecaProp(g, geo('caneca-corpo', function () {
      return new THREE.CylinderGeometry(0.062, 0.052, 0.13, 12);
    }), mat(0x9a6a3a, { roughness: 0.6 }), 0, 0, 0);
    pecaProp(g, geo('caneca-espuma', function () {
      return new THREE.SphereGeometry(0.056, 10, 8);
    }), mat(0xf7ead0, { roughness: 0.9 }), 0, 0.07, 0).scale.y = 0.45;
    var alca = pecaProp(g, geo('caneca-alca', function () {
      return new THREE.TorusGeometry(0.042, 0.011, 8, 18);
    }), mat(0x9a6a3a, { roughness: 0.6 }), 0.072, 0, 0);
    alca.scale.y = 1.25;
    return g;
  }
  function criarBandeja() {
    var g = new THREE.Group();
    pecaProp(g, geo('bandeja', function () {
      return new THREE.CylinderGeometry(0.30, 0.26, 0.03, 18);
    }), mat(0x8a5a30, { roughness: 0.55 }), 0, 0, 0);
    var c1 = criarCaneca(); c1.position.set(-0.13, 0.085, 0.05); g.add(c1);
    var c2 = criarCaneca(); c2.position.set(0.14, 0.085, -0.08); g.add(c2);
    pecaProp(g, geo('garrafa-npc', function () {
      return new THREE.CylinderGeometry(0.045, 0.055, 0.24, 10);
    }), mat(0x3f6d3a, { roughness: 0.3 }), 0.05, 0.135, 0.14);
    return g;
  }
  function criarMartelo() {
    var g = new THREE.Group();
    var cabo = pecaProp(g, geo('martelo-cabo', function () {
      return new THREE.CylinderGeometry(0.028, 0.034, 0.62, 8);
    }), mat(0x7a4a26, { roughness: 0.8 }), 0, 0.24, 0);
    cabo.rotation.x = 0.15;
    pecaProp(g, geo('martelo-cabeca', function () {
      return new THREE.BoxGeometry(0.17, 0.17, 0.34);
    }), mat(0x4a4e57, { roughness: 0.4, metalness: 0.8 }), 0, 0.56, 0.05);
    return g;
  }
  function criarEspadaPedra() {
    var g = new THREE.Group();
    var lamina = pecaProp(g, geo('lamina-npc', function () {
      return new THREE.BoxGeometry(0.05, 0.72, 0.014);
    }), mat(0xc8ccd4, { roughness: 0.22, metalness: 0.9 }), 0, 0.30, 0);
    lamina.rotation.z = 0.5;
    pecaProp(g, geo('guarda-npc', function () {
      return new THREE.BoxGeometry(0.18, 0.03, 0.04);
    }), mat(0xc9a24b, { roughness: 0.3, metalness: 0.85 }), -0.16, 0.02, 0);
    var pedra = pecaProp(g, geo('pedra-afiar', function () {
      return new THREE.BoxGeometry(0.22, 0.05, 0.09);
    }), mat(0x8a8f99, { roughness: 0.95 }), 0.05, -0.02, 0.03);
    pedra.rotation.z = 0.5;
    return g;
  }
  function criarTecido(cor) {
    var g = new THREE.Group();
    var pano = pecaProp(g, geo('tecido-npc', function () {
      return new THREE.BoxGeometry(0.46, 0.62, 0.035);
    }), mat(cor, { roughness: 0.92 }), 0, -0.28, 0);
    pano.rotation.x = 0.12;
    pecaProp(g, geo('tecido-dobra', function () {
      return new THREE.BoxGeometry(0.46, 0.09, 0.05);
    }), mat(cor, { roughness: 0.92 }), 0, 0.02, 0);
    return g;
  }
  function criarBanquinho(x, z) {
    var g = new THREE.Group();
    g.position.set(x, 0, z);
    pecaProp(g, geo('banco-assento', function () {
      return new THREE.CylinderGeometry(0.21, 0.19, 0.06, 14);
    }), mat(0x8a5a30, { roughness: 0.8 }), 0, 0.46, 0);
    for (var i = 0; i < 3; i++) {
      var a = (i / 3) * Math.PI * 2;
      var perna = pecaProp(g, geo('banco-perna', function () {
        return new THREE.CylinderGeometry(0.028, 0.034, 0.48, 8);
      }), mat(0x5a3a22, { roughness: 0.85 }),
        Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14);
      perna.rotation.z = Math.cos(a) * 0.18;
      perna.rotation.x = -Math.sin(a) * 0.18;
    }
    g.traverse(function (o) { o.castShadow = true; o.receiveShadow = true; });
    return g;
  }
  /* segura um prop na mão: preso ao grupo do ombro, na altura da mão */
  function segurar(npc, prop, lado, dx, dy, dz) {
    var braco = lado < 0 ? npc.partes.bracoE : npc.partes.bracoD;
    prop.position.set(0.025 * lado + (dx || 0), -0.62 + (dy || 0), dz || 0);
    braco.ombro.add(prop);
    return prop;
  }

  /* ---------------- criação de NPC ---------------- */
  var contadorSemente = 0;
  function aparenciaDe(def) {
    var DND = window.DND || {};
    var raca = def.raca || 'humano';
    var dadosRaca = (DND.RACAS || {})[raca] || {};
    var paleta = (DND.APARENCIA || {})[raca] || {};
    if (def.subraca && paleta.subracas && paleta.subracas[def.subraca]) {
      var sub = paleta.subracas[def.subraca];
      paleta = {
        pele: sub.pele || paleta.pele,
        cabelo: sub.cabelo || paleta.cabelo,
        olhos: sub.olhos || paleta.olhos,
        estilosCabelo: paleta.estilosCabelo,
        podeBarba: paleta.podeBarba
      };
    }
    var s = ++contadorSemente * 7 + (def.semente || 0);
    var altura = def.altura || dadosRaca.alturaPadrao || 1.7;
    return {
      raca: raca,
      subraca: def.subraca || null,
      ancestral: def.ancestral || null,
      classe: def.classe || null,
      altura: altura,
      peso: def.peso || dadosRaca.pesoPadrao || null,
      corPele: def.corPele || escolherDeterministico(paleta.pele, s),
      corCabelo: def.corCabelo || escolherDeterministico(paleta.cabelo, s + 3),
      corOlhos: def.corOlhos || escolherDeterministico(paleta.olhos, s + 5),
      estiloCabelo: def.estiloCabelo ||
        escolherDeterministico(paleta.estilosCabelo, s + 1),
      barba: typeof def.barba === 'boolean' ? def.barba : undefined
    };
  }

  function novoNPC(def) {
    var boneco = window.criarPersonagem(THREE, window.util);
    var cfg = aparenciaDe(def);
    boneco.aplicarAparencia(cfg);
    /* NPC não projeta sombra: 12-18 bonecos com sombra derrubam o FPS */
    boneco.grupo.traverse(function (o) {
      o.castShadow = false;
      o.receiveShadow = false;
    });
    var npc = {
      nome: def.nome,
      papel: def.papel || '',
      falas: def.falas || ['…'],
      falaIdx: 0,
      boneco: boneco,
      partes: boneco.partes,
      grupo: boneco.grupo,
      altura: cfg.altura,
      escalaY: 0.94 * (cfg.altura / 1.7),
      x: def.x, z: def.z,
      rotY: def.rotY || 0,
      rotBase: def.rotY || 0,
      velocidade: 0,
      fase: Math.random() * 20,
      tempo: Math.random() * 10,
      estado: { yBase: def.y || 0, yExtra: def.yExtra || 0 },
      comportamento: def.comportamento,
      acenando: 0,
      olhandoJogador: 0,
      raioColisao: def.raioColisao !== undefined ? def.raioColisao : 0.34
    };
    npc.grupo.position.set(def.x, def.y || 0, def.z);
    npc.grupo.rotation.y = npc.rotY;
    grupoNPCs.add(npc.grupo);
    lista.push(npc);
    if (def.preparar) def.preparar(npc);
    return npc;
  }

  /* ---------------- poses base (depois do animar) ---------------- */
  function poseSentado(npc, alturaAssento) {
    var p = npc.partes;
    npc.grupo.position.y = (npc.estado.yBase || 0) +
      (alturaAssento || 0.46) + 0.06 - 0.82 * npc.escalaY;
    p.pernaE.quadril.rotation.x = -1.42;
    p.pernaD.quadril.rotation.x = -1.42;
    p.pernaE.joelho.rotation.x = 1.38;
    p.pernaD.joelho.rotation.x = 1.38;
  }
  function poseEmPe(npc) { npc.grupo.position.y = npc.estado.yBase || 0; }
  /* braço: rx negativo levanta para a frente; rz afasta do corpo */
  function braco(npc, lado, rx, rz) {
    var ombro = (lado < 0 ? npc.partes.bracoE : npc.partes.bracoD).ombro;
    ombro.rotation.x = rx;
    ombro.rotation.z = rz * (lado < 0 ? -1 : 1);
  }
  function cabeca(npc, rx, ry, rz) {
    npc.partes.cabeca.rotation.x = rx || 0;
    npc.partes.cabeca.rotation.y = ry || 0;
    npc.partes.cabeca.rotation.z = rz || 0;
  }
  function tronco(npc, rx, ry, rz) {
    npc.partes.tronco.rotation.x = rx || 0;
    npc.partes.tronco.rotation.y = ry || 0;
    npc.partes.tronco.rotation.z = rz || 0;
  }
  /* beber: caneca na mão direita sobe até a boca dentro do ciclo */
  function gestoBeber(npc, ciclo, inicio, dur) {
    var k = suave(pulso(ciclo, inicio, dur));
    braco(npc, 1, -0.55 - k * 1.05, 0.22 - k * 0.10);
    cabeca(npc, -k * 0.28, Math.sin(npc.tempo * 0.7 + npc.fase) * 0.08, 0);
    return k;
  }
  /* conversar: cabeça balança, mão gesticula de leve */
  function gestoConversa(npc, intensidade) {
    var t = npc.tempo + npc.fase;
    cabeca(npc,
      Math.sin(t * 1.9) * 0.07 * intensidade,
      Math.sin(t * 0.83) * 0.16 * intensidade,
      Math.sin(t * 1.3) * 0.05 * intensidade);
    braco(npc, -1, -0.45 + Math.sin(t * 2.3) * 0.22 * intensidade, 0.30);
  }
  function gestoRir(npc, k) {
    if (k <= 0) return;
    var tremor = Math.sin(npc.tempo * 16 + npc.fase) * 0.045 * k;
    tronco(npc, -0.10 * k + tremor, 0, tremor * 0.6);
    cabeca(npc, -0.22 * k, 0, tremor);
    if (Math.random() < 0.03) {
      var pos = npc.grupo.position;
      soltarParticula('♪', '#ffd98a', pos.x, pos.y + npc.altura * 0.92, pos.z,
        { escala: 0.22, duracao: 1.4, vy: 0.5, balanco: 0.25 });
    }
  }
  function acenar(npc, k) {
    if (k <= 0) return;
    braco(npc, 1, -2.75, 0.35 + Math.sin(npc.tempo * 9) * 0.45 * k);
  }

  /* ---------------- comportamentos ---------------- */
  /* sentado à mesa: conversa, bebe, ri — ciclo próprio por NPC */
  function compSentadoMesa(opcoes) {
    opcoes = opcoes || {};
    return function (npc, t, dt) {
      poseSentado(npc, opcoes.assento);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.5 + npc.fase) * 0.06;
      var ciclo = (npc.tempo + npc.fase * 3) % 11;
      gestoConversa(npc, 1);
      braco(npc, 1, -0.55, 0.22);
      gestoBeber(npc, ciclo, 3.2, 2.4);
      gestoRir(npc, pulso(ciclo, 7.6, 1.8));
      if (opcoes.balao && Math.random() < dt * 0.05) {
        var pos = npc.grupo.position;
        soltarParticula(opcoes.balao, '#3a2417', pos.x, pos.y + npc.altura * 0.86, pos.z,
          { escala: 0.30, duracao: 2.6, vy: 0.16, fundo: 'rgba(247,234,208,0.95)' });
      }
    };
  }
  /* plateia do bardo: sentado, bate palma quando a música anima */
  function compPlateia() {
    return function (npc, t, dt) {
      poseSentado(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var ciclo = (npc.tempo + npc.fase * 2) % 9;
      var palma = pulso(ciclo, 4.5, 3.2);
      if (palma > 0.05) {
        var batida = Math.abs(Math.sin(npc.tempo * 7 + npc.fase)) * 0.35;
        braco(npc, -1, -1.15, 0.55 - batida);
        braco(npc, 1, -1.15, 0.55 - batida);
        tronco(npc, Math.sin(npc.tempo * 7 + npc.fase) * 0.05, 0, 0);
        cabeca(npc, -0.08, Math.sin(npc.tempo * 3.5) * 0.12, 0);
      } else {
        gestoConversa(npc, 0.5);
        braco(npc, 1, -0.5, 0.25);
        gestoBeber(npc, ciclo, 0.8, 2.2);
      }
    };
  }
  /* bardo: toca alaúde (o kit da classe bardo já traz o instrumento),
     balança no ritmo e solta notas ♪ */
  function compBardo() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      var ritmo = npc.tempo * 2.6 + npc.fase;
      npc.grupo.rotation.y = npc.rotBase + Math.sin(npc.tempo * 0.45) * 0.22;
      npc.grupo.position.y = (npc.estado.yBase || 0) +
        Math.abs(Math.sin(ritmo)) * 0.035;
      tronco(npc, 0.06, Math.sin(ritmo) * 0.10, Math.sin(ritmo * 0.5) * 0.06);
      cabeca(npc, -0.10 + Math.sin(ritmo * 0.5) * 0.08,
        Math.sin(npc.tempo * 0.6) * 0.25, Math.sin(ritmo) * 0.07);
      /* mão direita dedilha, esquerda segura o braço do alaúde */
      braco(npc, 1, -0.95 + Math.sin(ritmo * 2) * 0.16, 0.38);
      braco(npc, -1, -1.05, 0.62 + Math.sin(ritmo) * 0.05);
      npc.estado.nota = (npc.estado.nota || 0) - dt;
      if (npc.estado.nota <= 0) {
        npc.estado.nota = 0.55 + Math.random() * 0.7;
        var pos = npc.grupo.position;
        var notas = ['♪', '♫', '♩'];
        soltarParticula(notas[Math.floor(Math.random() * 3)],
          ['#ffd98a', '#f0a8b8', '#a8d8f0'][Math.floor(Math.random() * 3)],
          pos.x + (Math.random() - 0.5) * 0.5, pos.y + npc.altura * 0.95,
          pos.z + (Math.random() - 0.5) * 0.5,
          { escala: 0.30, duracao: 2.6, vy: 0.45, balanco: 0.35 });
      }
    };
  }
  /* taverneiro: limpa caneca, serve deslizando outra, apoia no balcão */
  function compTaverneiro() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      var ciclo = (npc.tempo + npc.fase) % 14;
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.35) * 0.18;
      if (ciclo < 5.5) {
        /* limpa a caneca com o pano: mão esquerda gira sobre a direita */
        braco(npc, 1, -0.85, 0.30);
        braco(npc, -1, -0.95 + Math.sin(npc.tempo * 5.2) * 0.14,
          0.34 + Math.cos(npc.tempo * 5.2) * 0.10);
        cabeca(npc, 0.30, Math.sin(npc.tempo * 0.8) * 0.10, 0);
        tronco(npc, 0.08, 0, 0);
      } else if (ciclo < 8.5) {
        /* serve: empurra a caneca pelo balcão */
        var k = suave(pulso(ciclo, 5.5, 3));
        braco(npc, 1, -0.7 - k * 0.55, 0.25);
        braco(npc, -1, -0.35, 0.35);
        tronco(npc, 0.10 + k * 0.10, 0, 0);
        cabeca(npc, 0.12, 0.15, 0);
        if (npc.estado.canecaServida) {
          npc.estado.canecaServida.position.z = -5.95 + k * 0.62;
          npc.estado.canecaServida.rotation.y += dt * k * 2;
        }
      } else {
        /* apoia os antebraços no balcão e olha o salão */
        braco(npc, 1, -0.78, 0.42);
        braco(npc, -1, -0.78, 0.42);
        tronco(npc, 0.16, 0, 0);
        cabeca(npc, -0.05, Math.sin(npc.tempo * 0.4) * 0.45, 0);
      }
    };
  }
  /* andar por rota de pontos, parando em cada um */
  function compRota(pontos, opcoes) {
    opcoes = opcoes || {};
    return function (npc, t, dt) {
      poseEmPe(npc);
      var e = npc.estado;
      if (e.alvo === undefined) { e.alvo = 0; e.espera = 0; }
      var destino = pontos[e.alvo];
      var dx = destino.x - npc.grupo.position.x;
      var dz = destino.z - npc.grupo.position.z;
      var dist = Math.hypot(dx, dz);
      npc.velocidade = 0;
      if (e.espera > 0) {
        e.espera -= dt;
        if (destino.rotY !== undefined) {
          npc.rotY += difAng(destino.rotY, npc.rotY) * Math.min(1, dt * 4);
        }
        if (opcoes.aoParar) opcoes.aoParar(npc, destino, t, dt);
        else gestoConversa(npc, 0.35);
        if (e.espera <= 0) {
          e.alvo = opcoes.idaEVolta
            ? (e.alvo + (e.sentido || 1) + pontos.length) % pontos.length
            : (e.alvo + 1) % pontos.length;
          if (opcoes.idaEVolta &&
              (e.alvo === 0 || e.alvo === pontos.length - 1)) {
            e.sentido = -(e.sentido || 1);
          }
        }
      } else if (dist < 0.30) {
        e.melhorDist = undefined; e.semProgresso = 0; e.tentativas = 0;
        e.espera = destino.espera !== undefined ? destino.espera
          : (opcoes.espera || 2.5);
        if (opcoes.aoChegar) opcoes.aoChegar(npc, destino);
      } else {
        var vel = opcoes.velocidade || 1.55;
        npc.velocidade = vel;
        /* direcao com desvio tangencial: colisor perto empurra de lado
           (contorna fonte/barraca/predio em vez de empurrar reto e travar) */
        var mx = dx / dist, mz = dz / dist;
        for (var j = 0; j < colisores.length; j++) {
          var cj = colisores[j];
          if (cj.yMin !== undefined && (npc.estado.yBase || 0) < cj.yMin) continue;
          if (cj.yMax !== undefined && (npc.estado.yBase || 0) > cj.yMax) continue;
          var ax = npc.grupo.position.x - cj.x;
          var az = npc.grupo.position.z - cj.z;
          var alcance = cj.raio + 1.15;
          var da = Math.hypot(ax, az);
          if (da > 0.001 && da < alcance) {
            var forca = (1 - da / alcance) * 1.6;
            /* tangente que mais aponta pro destino */
            var tx = -az / da, tz = ax / da;
            if (tx * mx + tz * mz < 0) { tx = -tx; tz = -tz; }
            mx += tx * forca + (ax / da) * forca * 0.55;
            mz += tz * forca + (az / da) * forca * 0.55;
          }
        }
        /* watchdog anti-travamento: sem progredir, desvia de lado por
           um instante; insistindo, pula o ponto (nunca fica preso) */
        if (e.melhorDist === undefined || dist < e.melhorDist - 0.08) {
          e.melhorDist = dist; e.semProgresso = 0;
        } else {
          e.semProgresso = (e.semProgresso || 0) + dt;
        }
        if (e.desvioAte && t < e.desvioAte) {
          var ladoDesvio = e.ladoDesvio || 1;
          var px = -mz * ladoDesvio, pz = mx * ladoDesvio;
          mx += px * 1.8; mz += pz * 1.8;
        } else if (e.semProgresso > 2.2) {
          e.tentativas = (e.tentativas || 0) + 1;
          e.semProgresso = 0; e.melhorDist = undefined;
          if (e.tentativas >= 3) {
            e.tentativas = 0;
            e.espera = 0.4; /* desiste deste ponto e segue a rota */
          } else {
            e.ladoDesvio = -(e.ladoDesvio || 1);
            e.desvioAte = t + 1.1;
          }
        }
        var normaM = Math.hypot(mx, mz) || 1;
        var passo = Math.min(dist, vel * dt);
        npc.grupo.position.x += (mx / normaM) * passo;
        npc.grupo.position.z += (mz / normaM) * passo;
        /* desvio suave dos colisores do cenário */
        for (var i = 0; i < colisores.length; i++) {
          var c = colisores[i];
          if (c.yMin !== undefined && (npc.estado.yBase || 0) < c.yMin) continue;
          if (c.yMax !== undefined && (npc.estado.yBase || 0) > c.yMax) continue;
          var cx = npc.grupo.position.x - c.x;
          var cz = npc.grupo.position.z - c.z;
          var minimo = c.raio + 0.30;
          var d2 = cx * cx + cz * cz;
          if (d2 < minimo * minimo && d2 > 0.0001) {
            var d = Math.sqrt(d2);
            npc.grupo.position.x = c.x + (cx / d) * minimo;
            npc.grupo.position.z = c.z + (cz / d) * minimo;
          }
        }
        var rotAlvo = Math.atan2(mx, mz);
        npc.rotY += difAng(rotAlvo, npc.rotY) * Math.min(1, dt * 6);
        if (opcoes.aoAndar) opcoes.aoAndar(npc, t, dt);
      }
      npc.grupo.rotation.y = npc.rotY;
      npc.x = npc.grupo.position.x;
      npc.z = npc.grupo.position.z;
    };
  }
  /* garçom/garçonete: rota com bandeja na mão esquerda levantada */
  function compGarcom(pontos) {
    var rota = compRota(pontos, {
      velocidade: 1.7,
      aoAndar: function (npc) {
        braco(npc, -1, -1.35, 0.55);
        tronco(npc, 0.04, 0, 0.05);
      },
      aoParar: function (npc, destino) {
        braco(npc, -1, -1.35, 0.55);
        var ciclo = (npc.tempo + npc.fase) % 4;
        braco(npc, 1, -0.8 - pulso(ciclo, 0.6, 1.6) * 0.5, 0.3);
        cabeca(npc, 0.15, Math.sin(npc.tempo * 0.9) * 0.2, 0);
        tronco(npc, 0.10, 0, 0.03);
      }
    });
    return function (npc, t, dt) {
      rota(npc, t, dt);
      if (npc.estado.bandeja) {
        npc.estado.bandeja.rotation.z = Math.sin(npc.tempo * 2.2) * 0.03;
        npc.estado.bandeja.rotation.x = Math.cos(npc.tempo * 1.9) * 0.03;
      }
    };
  }
  /* jogador de dados que arremessa */
  function compDadosJoga() {
    return function (npc, t, dt) {
      poseSentado(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var ciclo = (npc.tempo + npc.fase) % 8;
      if (ciclo < 2.2) {
        /* sacode os dados na mão */
        braco(npc, 1, -1.25 + Math.sin(npc.tempo * 14) * 0.22, 0.3);
        cabeca(npc, 0.25, 0.1, 0);
        tronco(npc, 0.14, 0, 0);
      } else if (ciclo < 3.4) {
        /* arremessa */
        var k = suave((ciclo - 2.2) / 1.2);
        braco(npc, 1, -1.25 + k * 0.85, 0.3);
        tronco(npc, 0.14 + k * 0.12, 0, 0);
        cabeca(npc, 0.3, 0, 0);
        if (!npc.estado.jogou && ciclo > 2.7) {
          npc.estado.jogou = true;
          var pos = npc.grupo.position;
          var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
          soltarParticula('🎲', '#ffffff',
            pos.x + frente.x * 0.7, pos.y + 0.95, pos.z + frente.z * 0.7,
            { escala: 0.26, duracao: 0.9, vy: 1.1, gravidade: 3.2,
              vx: frente.x * 0.8, vz: frente.z * 0.8 });
        }
      } else {
        npc.estado.jogou = false;
        gestoConversa(npc, 0.8);
        braco(npc, 1, -0.55, 0.22);
        gestoBeber(npc, ciclo, 5.4, 2.2);
      }
    };
  }
  /* oponente: comemora ou reclama a cada rodada */
  function compDadosReage() {
    return function (npc, t, dt) {
      poseSentado(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var ciclo = (npc.tempo + npc.fase) % 8;
      if (npc.estado.rodada === undefined) npc.estado.rodada = 0;
      if (ciclo < 0.2 && !npc.estado.trocou) {
        npc.estado.trocou = true;
        npc.estado.rodada++;
      }
      if (ciclo > 1) npc.estado.trocou = false;
      var ganhou = npc.estado.rodada % 2 === 0;
      if (ciclo > 3.4 && ciclo < 5.6) {
        if (npc.estado.expressaoRodada !== npc.estado.rodada) {
          npc.estado.expressaoRodada = npc.estado.rodada;
          if (npc.boneco.definirExpressao) {
            npc.boneco.definirExpressao(ganhou ? 'feliz' : 'bravo', 2.2);
          }
        }
        var k = pulso(ciclo, 3.4, 2.2);
        if (ganhou) {
          braco(npc, -1, -2.6 * k - 0.4, 0.5);
          braco(npc, 1, -2.6 * k - 0.4, 0.5);
          cabeca(npc, -0.3 * k, 0, Math.sin(npc.tempo * 10) * 0.08 * k);
          tronco(npc, -0.08 * k, 0, 0);
          npc.grupo.position.y += Math.abs(Math.sin(npc.tempo * 8)) * 0.05 * k;
        } else {
          tronco(npc, 0.42 * k, 0, 0);
          cabeca(npc, 0.45 * k, Math.sin(npc.tempo * 6) * 0.14 * k, 0);
          braco(npc, -1, -0.9 * k - 0.3, 0.3);
          braco(npc, 1, -0.9 * k - 0.3, 0.3);
        }
      } else {
        gestoConversa(npc, 0.7);
        braco(npc, 1, -0.55, 0.22);
        gestoBeber(npc, ciclo, 6.2, 1.8);
      }
    };
  }
  /* dorminhoco: cabeça na mesa, Zzz e bolha de ronco */
  function compDormindo() {
    return function (npc, t, dt) {
      if (!npc.estado.olhosFechados) {
        npc.estado.olhosFechados = true;
        if (npc.boneco.definirExpressao) npc.boneco.definirExpressao('piscar', 9999);
      }
      poseSentado(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var ronco = Math.sin(npc.tempo * 1.15 + npc.fase);
      tronco(npc, 0.52 + ronco * 0.025, 0, 0.10);
      cabeca(npc, 0.55, 0.35, 0.30);
      braco(npc, -1, -1.05, 0.55);
      braco(npc, 1, -0.95, 0.62);
      npc.estado.zzz = (npc.estado.zzz || 0) - dt;
      if (npc.estado.zzz <= 0) {
        npc.estado.zzz = 1.6;
        var pos = npc.grupo.position;
        var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
        soltarParticula('Z', '#a8c8e8',
          pos.x + frente.x * 0.45, pos.y + npc.altura * 0.62, pos.z + frente.z * 0.45,
          { escala: 0.30, duracao: 2.8, vy: 0.34, balanco: 0.3 });
        soltarParticula('○', '#cfe4f5',
          pos.x + frente.x * 0.5, pos.y + npc.altura * 0.58, pos.z + frente.z * 0.5,
          { escala: 0.16 + Math.max(0, ronco) * 0.12, duracao: 1.5, vy: 0.22 });
      }
    };
  }
  /* contador de histórias: gesticula largo, balões de conto */
  function compContador() {
    var contos = ['...e aí o dragão...', '...a ponte caiu!', '...ninguém acreditou...'];
    return function (npc, t, dt) {
      poseSentado(npc);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.4) * 0.15;
      var t2 = npc.tempo + npc.fase;
      braco(npc, -1, -1.0 + Math.sin(t2 * 1.7) * 0.45, 0.75);
      braco(npc, 1, -1.0 + Math.cos(t2 * 1.45) * 0.45, 0.75);
      tronco(npc, 0.08 + Math.sin(t2 * 0.9) * 0.05,
        Math.sin(t2 * 0.7) * 0.14, 0);
      cabeca(npc, -0.06, Math.sin(t2 * 0.55) * 0.3, Math.sin(t2 * 1.1) * 0.06);
      if (Math.random() < dt * 0.07) {
        var pos = npc.grupo.position;
        soltarParticula(contos[Math.floor(Math.random() * contos.length)],
          '#3a2417', pos.x, pos.y + npc.altura * 0.9, pos.z,
          { escala: 0.32, duracao: 3, vy: 0.14, fundo: 'rgba(247,234,208,0.95)' });
      }
    };
  }
  /* cliente em pé no balcão, cotovelo apoiado */
  function compClienteBalcao() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.3 + npc.fase) * 0.12;
      braco(npc, -1, -0.82, 0.48);
      tronco(npc, 0.10, 0.12, 0.06);
      gestoConversa(npc, 0.4);
      braco(npc, -1, -0.82, 0.48);
      var ciclo = (npc.tempo + npc.fase * 2) % 10;
      gestoBeber(npc, ciclo, 4, 2.6);
    };
  }
  /* criança correndo em círculo na praça */
  function compCriancaCirculo(centro, raio, sentido, faseInicial) {
    return function (npc, t, dt) {
      poseEmPe(npc);
      var ang = faseInicial + npc.tempo * 0.62 * sentido;
      var nx = centro.x + Math.cos(ang) * raio;
      var nz = centro.z + Math.sin(ang) * raio;
      var dx = nx - npc.grupo.position.x;
      var dz = nz - npc.grupo.position.z;
      npc.velocidade = Math.min(4.5, Math.hypot(dx, dz) / Math.max(dt, 0.001));
      npc.grupo.position.x = nx;
      npc.grupo.position.z = nz;
      npc.grupo.position.y = (npc.estado.yBase || 0) +
        Math.abs(Math.sin(npc.tempo * 7 + npc.fase)) * 0.05;
      npc.rotY = Math.atan2(dx, dz);
      npc.grupo.rotation.y = npc.rotY;
      npc.x = nx; npc.z = nz;
      if (Math.random() < dt * 0.10) {
        soltarParticula('♪', '#f0a8b8', nx, npc.grupo.position.y + npc.altura * 1.02, nz,
          { escala: 0.24, duracao: 1.6, vy: 0.5, balanco: 0.3 });
      }
    };
  }
  /* ferreiro: martela a bigorna com faíscas, examina a peça */
  function compFerreiro() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var ciclo = (npc.tempo + npc.fase) % 6.5;
      if (ciclo < 4.2) {
        var batida = Math.pow(Math.abs(Math.sin(npc.tempo * 3.4)), 1.6);
        braco(npc, 1, -0.55 - batida * 1.55, 0.28);
        braco(npc, -1, -0.95, 0.34);
        tronco(npc, 0.14 + batida * 0.13, 0.08, 0);
        cabeca(npc, 0.32, 0, 0);
        if (batida > 0.96 && Math.random() < 0.55) {
          var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
          var pos = npc.grupo.position;
          for (var i = 0; i < 3; i++) {
            soltarParticula('✦', '#ffb347',
              pos.x + frente.x * 0.85, pos.y + 1.02, pos.z + frente.z * 0.85,
              { escala: 0.13, duracao: 0.55, vy: 1.3 + Math.random(),
                vx: (Math.random() - 0.5) * 1.6,
                vz: (Math.random() - 0.5) * 1.6, gravidade: 4.5 });
          }
        }
      } else {
        /* levanta a peça e examina contra a luz */
        var k = pulso(ciclo, 4.2, 2.3);
        braco(npc, -1, -0.6 - k * 1.3, 0.3);
        braco(npc, 1, -0.4, 0.35);
        tronco(npc, 0.05 - k * 0.06, 0, 0);
        cabeca(npc, -0.18 * k, Math.sin(npc.tempo * 2) * 0.12 * k, 0);
      }
    };
  }
  /* aprendiz no fole: empurra e puxa */
  function compFole() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase;
      var empurra = Math.sin(npc.tempo * 1.9 + npc.fase);
      braco(npc, -1, -0.95 + empurra * 0.30, 0.32);
      braco(npc, 1, -0.95 + empurra * 0.30, 0.32);
      tronco(npc, 0.16 + empurra * 0.09, 0, 0);
      cabeca(npc, 0.22, 0, 0);
      npc.grupo.position.z = npc.z + Math.cos(npc.rotBase) * empurra * 0.05;
      npc.grupo.position.x = npc.x + Math.sin(npc.rotBase) * empurra * 0.05;
    };
  }
  /* armeiro afiando: espada vai e vem na pedra */
  function compArmeiro() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.25) * 0.10;
      var ciclo = (npc.tempo + npc.fase) % 9;
      if (ciclo < 6) {
        var vai = Math.sin(npc.tempo * 4.6);
        braco(npc, 1, -0.95 + vai * 0.20, 0.30);
        braco(npc, -1, -0.88 - vai * 0.10, 0.36);
        tronco(npc, 0.14, vai * 0.05, 0);
        cabeca(npc, 0.34, 0.05, 0);
        if (Math.random() < dt * 0.7) {
          var pos = npc.grupo.position;
          var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
          soltarParticula('✦', '#ffe9a8',
            pos.x + frente.x * 0.55, pos.y + 0.95, pos.z + frente.z * 0.55,
            { escala: 0.10, duracao: 0.4, vy: 0.5,
              vx: (Math.random() - 0.5), vz: (Math.random() - 0.5),
              gravidade: 3.5 });
        }
      } else {
        /* ergue a lâmina e confere o fio */
        var k = pulso(ciclo, 6, 3);
        braco(npc, 1, -0.8 - k * 1.15, 0.32);
        braco(npc, -1, -0.45, 0.4);
        cabeca(npc, -0.22 * k, 0.18 * k, 0);
        tronco(npc, 0.04, 0, 0);
      }
    };
  }
  /* vendedora de roupas: arruma e mostra tecidos */
  function compRoupas() {
    var cores = [0x9b59b6, 0x3f7fbf, 0xe2725b, 0x4fae62, 0xe58bb1, 0xe0a83c];
    return function (npc, t, dt) {
      poseEmPe(npc);
      var ciclo = (npc.tempo + npc.fase) % 10;
      if (ciclo < 5) {
        /* alisa o tecido na arara */
        npc.grupo.rotation.y = npc.rotBase;
        braco(npc, -1, -1.25 + Math.sin(npc.tempo * 2.4) * 0.25, 0.45);
        braco(npc, 1, -1.25 + Math.cos(npc.tempo * 2.4) * 0.25, 0.45);
        tronco(npc, 0.08, Math.sin(npc.tempo * 1.2) * 0.08, 0);
        cabeca(npc, 0.18, Math.sin(npc.tempo * 0.8) * 0.15, 0);
      } else {
        /* vira para a rua mostrando o tecido */
        var k = pulso(ciclo, 5, 5);
        npc.grupo.rotation.y = npc.rotBase + Math.PI * suave(k);
        braco(npc, -1, -1.5, 0.85);
        braco(npc, 1, -1.5, 0.85);
        tronco(npc, -0.04, Math.sin(npc.tempo * 1.6) * 0.10, 0);
        cabeca(npc, -0.08, Math.sin(npc.tempo * 0.9) * 0.2, 0);
        if (npc.estado.tecido && ciclo > 5.2 && !npc.estado.trocouCor) {
          npc.estado.trocouCor = true;
          npc.estado.corIdx = ((npc.estado.corIdx || 0) + 1) % cores.length;
          npc.estado.tecido.traverse(function (o) {
            if (o.isMesh) o.material = mat(cores[npc.estado.corIdx],
              { roughness: 0.92 });
          });
        }
        if (ciclo < 5.2) npc.estado.trocouCor = false;
      }
    };
  }
  /* velhinha no banco alimentando pombos */
  function compVelhinha() {
    return function (npc, t, dt) {
      poseSentado(npc, 0.46);
      npc.grupo.rotation.y = npc.rotBase;
      var ciclo = (npc.tempo + npc.fase) % 7;
      tronco(npc, 0.20, 0, 0.04);
      if (ciclo < 2.4) {
        /* joga migalhas */
        var k = pulso(ciclo, 0.4, 1.6);
        braco(npc, 1, -0.7 - k * 0.75, 0.35);
        braco(npc, -1, -0.55, 0.4);
        cabeca(npc, 0.30, 0.1, 0);
        if (k > 0.9 && Math.random() < 0.4) {
          var pos = npc.grupo.position;
          var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
          soltarParticula('·', '#e8d8a8',
            pos.x + frente.x * 0.6, pos.y + 0.8, pos.z + frente.z * 0.6,
            { escala: 0.14, duracao: 0.8, vy: 0.4, gravidade: 2.6,
              vx: frente.x * 0.9, vz: frente.z * 0.9 });
        }
      } else {
        gestoConversa(npc, 0.35);
        braco(npc, 1, -0.5, 0.35);
        cabeca(npc, 0.16, Math.sin(npc.tempo * 0.5) * 0.25, 0.06);
      }
    };
  }
  /* cliente provando roupa: gira devagar se olhando */
  function compProvandoRoupa() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.55 + npc.fase) * 1.5;
      braco(npc, -1, -0.35, 0.95);
      braco(npc, 1, -0.35, 0.95);
      tronco(npc, 0.03, 0, Math.sin(npc.tempo * 1.1) * 0.05);
      cabeca(npc, 0.28, Math.sin(npc.tempo * 0.8) * 0.2, 0);
    };
  }

  /* cozinheira: mexe a panela em círculos, prova e tempera */
  function compCozinheira() {
    return function (npc, t, dt) {
      poseEmPe(npc);
      npc.grupo.rotation.y = npc.rotBase +
        Math.sin(npc.tempo * 0.35 + npc.fase) * 0.10;
      var ciclo = (npc.tempo + npc.fase) % 9;
      if (ciclo < 6.5) {
        var giro = npc.tempo * 3.1;
        braco(npc, 1, -0.95 + Math.sin(giro) * 0.22, 0.30 + Math.cos(giro) * 0.16);
        braco(npc, -1, -0.55, 0.42);
        tronco(npc, 0.16 + Math.sin(giro) * 0.03, Math.cos(giro) * 0.05, 0);
        cabeca(npc, 0.34, Math.sin(npc.tempo * 0.8) * 0.12, 0);
        if (Math.random() < dt * 0.8) {
          var pos = npc.grupo.position;
          var frente = { x: Math.sin(npc.rotBase), z: Math.cos(npc.rotBase) };
          soltarParticula('○', '#f5e6c8',
            pos.x + frente.x * 0.62, pos.y + 1.15, pos.z + frente.z * 0.62,
            { escala: 0.16, duracao: 1.8, vy: 0.42, balanco: 0.3 });
        }
      } else {
        /* prova a colher e aprova com a cabeça */
        var k = pulso(ciclo, 6.5, 2.5);
        braco(npc, 1, -0.95 - k * 0.85, 0.30 - k * 0.12);
        braco(npc, -1, -0.45, 0.5);
        tronco(npc, 0.10 - k * 0.06, 0, 0);
        cabeca(npc, 0.30 - k * 0.42 + Math.sin(npc.tempo * 5) * 0.05 * k, 0, 0);
      }
    };
  }

  /* ---------------- elenco: taberna ---------------- */
  function montarTaberna() {
    /* taverneiro atrás do balcão (balcão em z=-5.55, salão para +z) */
    novoNPC({
      nome: 'Bram', papel: 'taverneiro', raca: 'anao', subraca: 'colina',
      classe: 'monge', barba: true, estiloCabelo: 'preso',
      x: -2.2, z: -6.28, rotY: 0,
      falas: [
        'Bem-vindo ao Javali! A cerveja tá gelada e o ensopado, quente.',
        'Se for brigar, briga lá fora. Aqui dentro só dado e conversa.',
        'Ouviu o Finn tocar? O rapaz cobra em cerveja, sai barato pra mim.',
        'Quarto pra noite toda é dois cobres. Café da manhã, cortesia.'
      ],
      comportamento: compTaverneiro(),
      preparar: function (npc) {
        segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06);
        var pano = new THREE.Mesh(
          geo('pano-npc', function () {
            return new THREE.BoxGeometry(0.20, 0.26, 0.03);
          }), mat(0xe8dcc0, { roughness: 0.95 }));
        segurar(npc, pano, -1, 0, -0.08, 0.05);
        var servida = criarCaneca();
        servida.position.set(-1.55, 1.20, -5.95);
        grupoNPCs.add(servida);
        npc.estado.canecaServida = servida;
      }
    });

    /* garçonete em rota balcão -> mesas */
    novoNPC({
      nome: 'Lina', papel: 'garçonete', raca: 'meio-elfo', classe: 'monge',
      estiloCabelo: 'tranca', x: -0.4, z: -4.25, rotY: 0,
      falas: [
        'Já levo! Só um instante que a bandeja tá cheia.',
        'O ensopado de hoje tá de lamber a tigela, confia.',
        'Se o Bram perguntar, eu não parei um segundo, tá?',
        'A mesa de dados já tá na terceira rodada de cerveja...'
      ],
      comportamento: compGarcom([
        { x: -0.4, z: -4.25, rotY: Math.PI, espera: 2.2 },
        { x: 1.75, z: -1.2, rotY: -Math.PI / 2, espera: 2.6 },
        { x: -2.05, z: 2.6, rotY: -Math.PI / 2, espera: 2.6 },
        { x: 2.05, z: 2.8, rotY: Math.PI / 2, espera: 2.6 },
        { x: -5.9, z: -2.9, rotY: Math.PI / 2, espera: 2.2 }
      ]),
      preparar: function (npc) {
        npc.estado.bandeja = segurar(npc, criarBandeja(), -1, -0.05, 0.10, 0.10);
      }
    });

    /* bardo no canto da lareira, sobre um palquinho */
    var palco = new THREE.Group();
    palco.position.set(-7.15, 0, 4.75);
    var tablado = pecaProp(palco, geo('palco', function () {
      return new THREE.CylinderGeometry(0.95, 1.05, 0.16, 18);
    }), mat(0x6b4423, { roughness: 0.85 }), 0, 0.08, 0);
    tablado.castShadow = true; tablado.receiveShadow = true;
    grupoNPCs.add(palco);
    novoNPC({
      nome: 'Finn', papel: 'bardo da casa', raca: 'elfo', subraca: 'floresta',
      classe: 'bardo', estiloCabelo: 'longo',
      x: -7.15, z: 4.75, y: 0.16, rotY: 2.05,
      falas: [
        'Essa próxima é sobre um dragão que só queria dormir!',
        'Aceito pedidos… e moedas. Principalmente moedas.',
        '♪ …e o javali dançou a noite inteira… ♪',
        'Se a música agradou, a caneca cheia é o aplauso que eu prefiro.'
      ],
      comportamento: compBardo(),
      preparar: function (npc) { npc.estado.yExtra = 0.16; }
    });
    /* plateia do bardo */
    grupoNPCs.add(criarBanquinho(-5.55, 4.05));
    novoNPC({
      nome: 'Tilda', papel: 'cliente', raca: 'halfling', classe: 'ladino',
      estiloCabelo: 'cacheado', x: -5.55, z: 4.05, rotY: -2.05,
      falas: [
        'Shhh! Essa é a minha música favorita.',
        'Ele inventa metade, mas inventa bonito.',
        'Na última vez ele rimou “dragão” com “refeição”. Amei.'
      ],
      comportamento: compPlateia(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });

    /* casal na mesa central (0.2,-1.2) */
    novoNPC({
      nome: 'Rurik', papel: 'aventureiro', raca: 'humano', classe: 'guerreiro',
      barba: true, estiloCabelo: 'curto', x: -1.12, z: -1.2, rotY: Math.PI / 2,
      falas: [
        'E então o ogro olhou pra mim e… pediu desculpas. Juro.',
        'A gente devia ter cobrado o dobro daquela escolta.',
        'Não conta pra ninguém, mas eu tenho medo de aranha. Das grandes.'
      ],
      comportamento: compSentadoMesa({ balao: '...e aí o ogro...' }),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });
    novoNPC({
      nome: 'Sylvi', papel: 'feiticeira', raca: 'humano', classe: 'feiticeiro',
      estiloCabelo: 'longo', x: 1.52, z: -1.2, rotY: -Math.PI / 2,
      falas: [
        'Você conta essa história toda vez, Rurik. Toda. Vez.',
        'Amanhã a gente parte cedo. Sem “só mais uma”, ouviu?',
        'A cerveja daqui é boa, mas a do porto é melhor.'
      ],
      comportamento: compSentadoMesa(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });

    /* mesa de dados (3.8,2.8) */
    novoNPC({
      nome: 'Pip', papel: 'jogador de dados', raca: 'gnomo', subraca: 'rochas',
      classe: 'ladino', estiloCabelo: 'moicano', barba: true,
      x: 2.48, z: 2.8, rotY: Math.PI / 2,
      falas: [
        'Sente o cheiro? É cheiro de vinte natural chegando.',
        'Esses dados são de família. Ninguém toca neles.',
        'Se eu perder de novo, eu como o dado. Anota aí.'
      ],
      comportamento: compDadosJoga(),
      preparar: function (npc) { segurar(npc, criarCaneca(), -1, 0, 0.02, 0.06); }
    });
    novoNPC({
      nome: 'Grumm', papel: 'jogador de dados', raca: 'meio-orc',
      classe: 'barbaro', estiloCabelo: 'preso', barba: false,
      x: 5.12, z: 2.8, rotY: -Math.PI / 2,
      falas: [
        'Dado pequeno. Sorte grande. Grumm ganha.',
        'Se perder, Grumm paga cerveja. Se ganhar, Pip paga duas.',
        'Não aperta o dado, Pip. Dado não gosta.'
      ],
      comportamento: compDadosReage(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });

    /* dorminhoco na mesa da janela (5.0,-2.6) */
    novoNPC({
      nome: 'Vex', papel: 'cliente dormindo', raca: 'tiefling', classe: 'bruxo',
      estiloCabelo: 'longo', x: 5.0, z: -1.28, rotY: Math.PI,
      falas: [
        'Zzz… só mais cinco minutinhos, mãe…',
        'Hm? Quê? Eu tava só descansando os olhos…',
        'Não me acorda antes do meio-dia, por favor.'
      ],
      comportamento: compDormindo()
    });

    /* dupla na mesa da lareira (-4.6,-2.9), brindando */
    novoNPC({
      nome: 'Dagna', papel: 'ferreira de passagem', raca: 'anao',
      subraca: 'montanha', classe: 'guerreiro', barba: true,
      estiloCabelo: 'tranca', x: -5.92, z: -2.9, rotY: Math.PI / 2,
      falas: [
        'Um brinde a quem forjou essa caneca: eu mesma!',
        'A estrada da montanha tá cheia de neve. Fiquem mais um dia.',
        'Meu martelo já viu coisa que nem conto bebendo.'
      ],
      comportamento: compSentadoMesa({ balao: 'Um brinde!' }),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });
    novoNPC({
      nome: 'Milo', papel: 'mercador', raca: 'halfling', classe: 'bardo',
      estiloCabelo: 'cacheado', x: -3.28, z: -2.9, rotY: -Math.PI / 2,
      falas: [
        'Tenho tecidos, especiarias e um mapa “quase” verdadeiro!',
        'Preço de amigo, só pra você. E pra ela também.',
        'Se a Dagna brindar mais uma vez, eu durmo embaixo da mesa.'
      ],
      comportamento: compSentadoMesa(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });

    /* draconato em pé no balcão */
    novoNPC({
      nome: 'Kaida', papel: 'paladina', raca: 'draconato', ancestral: 'vermelho',
      classe: 'paladino', x: 1.15, z: -4.32, rotY: Math.PI,
      falas: [
        'Um suco de maçã, Bram. Estou de vigília esta noite.',
        'A estrada do norte está segura de novo. Por enquanto.',
        'Juramento nenhum me impede de apreciar um bom ensopado.'
      ],
      comportamento: compClienteBalcao(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });

    /* contador de histórias perto da lareira */
    grupoNPCs.add(criarBanquinho(-6.55, 0.75));
    novoNPC({
      nome: 'Velho Tam', papel: 'contador de histórias', raca: 'humano',
      classe: 'druida', barba: true, estiloCabelo: 'longo',
      corCabelo: '#8e8e93', x: -6.55, z: 0.75, rotY: Math.PI / 2.4,
      falas: [
        'Senta aqui, jovem. Já te contei do dragão do rio?',
        'Na minha época, aventureiro tinha respeito… e joelhos bons.',
        'Essa cicatriz? Foi um coelho. Um coelho muito bravo.'
      ],
      comportamento: compContador()
    });

    /* cozinheira no fogão da cozinha nova */
    novoNPC({
      nome: 'Marta', papel: 'cozinheira', raca: 'humano', classe: 'monge',
      estiloCabelo: 'preso', x: 5.6, z: -11.55, rotY: Math.PI,
      falas: [
        'Sai da frente do fogão, querido, que o ensopado não espera.',
        'O segredo? Paciência, sal e um Bram que não belisque.',
        'Se ouvir a panela cantar, é porque tá quase pronto.'
      ],
      comportamento: compCozinheira()
    });
    /* hóspede no corrimão do mezanino, olhando o salão */
    novoNPC({
      nome: 'Sera', papel: 'hóspede do quarto 2', raca: 'meio-elfo',
      classe: 'patrulheiro', estiloCabelo: 'longo',
      x: -2.2, z: 4.18, y: 3.1, rotY: Math.PI,
      falas: [
        'Daqui de cima dá pra ver quem chega antes de todo mundo.',
        'O quarto é pequeno, mas a cama é macia. Recomendo.',
        'Amanhã pego a estrada do norte. Hoje, só observo.'
      ],
      comportamento: compClienteBalcao(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });
    /* provador de vinhos na adega */
    novoNPC({
      nome: 'Bento', papel: 'provador de vinhos', raca: 'halfling',
      classe: 'bardo', estiloCabelo: 'cacheado',
      x: -3.2, z: -9.55, rotY: 0.6,
      falas: [
        'Esse aqui tem notas de ameixa e de adega mal ventilada.',
        'O Bram me deixa provar em troca de não contar o preço.',
        'Shhh. Vinho bom se ouve antes de beber.'
      ],
      comportamento: compClienteBalcao(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });
    /* lenhador passeando pelo quintal */
    novoNPC({
      nome: 'Tomás', papel: 'lenhador', raca: 'humano', classe: 'barbaro',
      barba: true, estiloCabelo: 'curto',
      x: 10.7, z: 1.35, rotY: -Math.PI / 2,
      falas: [
        'A lenha do inverno já tá cortada. Quase toda.',
        'O cavalo do estábulo morde quem não conhece. Cuidado.',
        'Quintal bom é quintal com cheiro de feno.'
      ],
      comportamento: compRota([
        { x: 10.7, z: 1.35, espera: 3 },
        { x: 12.5, z: 6, espera: 2 },
        { x: 17, z: 5, espera: 2.5 },
        { x: 18, z: -4, espera: 2 },
        { x: 12, z: -6, espera: 2.5 }
      ], { velocidade: 1.5 })
    });
  }

  /* ---------------- elenco: cidade ---------------- */
  function montarCidade() {
    /* ferreiro na bigorna (mundo: bigorna em (-10.85,-3.35)) */
    novoNPC({
      nome: 'Dorin', papel: 'ferreiro', raca: 'anao', subraca: 'montanha',
      classe: 'barbaro', barba: true, estiloCabelo: 'preso',
      x: -10.85, z: -2.45, rotY: Math.PI,
      falas: [
        'Cuidado com as faíscas, viajante!',
        'Espada boa é espada bem temperada. A minha dura gerações.',
        'Se o martelo parar, é porque a peça ficou pronta. Ou eu cansei.'
      ],
      comportamento: compFerreiro(),
      preparar: function (npc) {
        segurar(npc, criarMartelo(), 1, 0, -0.05, 0.05);
        var pecaQuente = new THREE.Mesh(
          geo('peca-quente', function () {
            return new THREE.BoxGeometry(0.5, 0.045, 0.09);
          }),
          mat(0xff8c3a, { emissive: 0xff5a00, emissiveIntensity: 1.8,
            roughness: 0.5 }));
        pecaQuente.position.set(-10.85, 1.0, -3.35);
        grupoNPCs.add(pecaQuente);
      }
    });
    /* aprendiz no fole, ao lado da forja */
    novoNPC({
      nome: 'Nix', papel: 'aprendiz de ferreiro', raca: 'gnomo',
      subraca: 'floresta', classe: 'monge', estiloCabelo: 'cacheado',
      barba: false, x: -11.75, z: -2.75, rotY: Math.PI,
      falas: [
        'Um dia eu forjo uma espada lendária. Hoje eu sopro o fogo.',
        'O Dorin diz que fole é o coração da forja. Eu sou o coração!',
        'Não encosta nisso, tá quente. Tudo aqui tá quente.'
      ],
      comportamento: compFole()
    });
    /* armeiro afiando perto do suporte (10.75,-3.6) */
    novoNPC({
      nome: 'Sera', papel: 'armeira', raca: 'humano', classe: 'guerreiro',
      estiloCabelo: 'preso', x: 9.55, z: -2.75, rotY: -2.6,
      falas: [
        'Fio bom corta papel. Fio meu corta o vento.',
        'Procurando lâmina? Tenho pra todo tamanho de herói.',
        'Escudo amassado conta história. Mas proteja-se com um novo.'
      ],
      comportamento: compArmeiro(),
      preparar: function (npc) {
        segurar(npc, criarEspadaPedra(), 1, 0, -0.02, 0.08);
      }
    });
    /* vendedora de roupas na arara (7.85,3.8) */
    novoNPC({
      nome: 'Mira', papel: 'vendedora de roupas', raca: 'meio-elfo',
      classe: 'bardo', estiloCabelo: 'longo',
      x: 7.85, z: 2.05, rotY: 0.35,
      falas: [
        'Esse tecido combina com os seus olhos, acredite!',
        'Capa nova, vida nova. É o que eu sempre digo.',
        'O inverno vem aí. Quem tem lã, não treme.'
      ],
      comportamento: compRoupas(),
      preparar: function (npc) {
        npc.estado.tecido = segurar(npc, criarTecido(0x9b59b6), -1, 0.1, 0.12, 0.22);
      }
    });
    /* cliente provando roupa em frente à arara */
    novoNPC({
      nome: 'Borg', papel: 'cliente', raca: 'meio-orc', classe: 'barbaro',
      estiloCabelo: 'moicano', barba: false,
      x: 5.55, z: 5.35, rotY: 2.2,
      falas: [
        'Borg bonito? Borg acha que sim.',
        'Tecido macio. Não aperta o braço. Bom.',
        'Se rasgar na batalha, Borg volta. Mira troca.'
      ],
      comportamento: compProvandoRoupa()
    });
    /* taverna da cidade: cliente sentado + atendente com bandeja */
    novoNPC({
      nome: 'Otto', papel: 'cliente da taverna', raca: 'humano',
      classe: 'patrulheiro', barba: true, estiloCabelo: 'curto',
      x: -8.25, z: 4.35, rotY: Math.PI,
      falas: [
        'O pão daqui é o melhor da vila, sem discussão.',
        'Senta aí, a sombra é boa e a cerveja é melhor.',
        'Já viu o tamanho dos pombos da praça? Suspeitos.'
      ],
      comportamento: compSentadoMesa(),
      preparar: function (npc) { segurar(npc, criarCaneca(), 1, 0, 0.02, 0.06); }
    });
    novoNPC({
      nome: 'Rosa', papel: 'atendente', raca: 'humano', classe: 'monge',
      estiloCabelo: 'preso', x: -9.6, z: 2.55, rotY: 2.6,
      falas: [
        'Mesa pra um? Temos pão, queijo e cerveja gelada.',
        'O Otto vem todo dia. Já é quase da família.',
        'Se chover, corre pra dentro que eu guardo seu lugar.'
      ],
      comportamento: compGarcom([
        { x: -9.6, z: 1.55, rotY: 2.6, espera: 3.5 },
        { x: -7.0, z: 2.2, rotY: -Math.PI / 2, espera: 3 },
        { x: -10.5, z: 4.3, rotY: Math.PI / 2, espera: 3 }
      ]),
      preparar: function (npc) {
        npc.estado.bandeja = segurar(npc, criarBandeja(), -1, -0.05, 0.10, 0.10);
      }
    });
    /* bardo de rua perto da fonte */
    novoNPC({
      nome: 'Elowen', papel: 'barda de rua', raca: 'elfo', subraca: 'alto',
      classe: 'bardo', estiloCabelo: 'longo',
      x: -3.55, z: -3.55, rotY: 2.36,
      falas: [
        'Uma moeda pela canção, duas pelo refrão!',
        'A praça tem a melhor acústica da vila, sabia?',
        '♪ …a fonte canta e a vila dança… ♪'
      ],
      comportamento: compBardo()
    });
    /* velhinha no banco da praça (2.55,2.55), de frente pra fonte */
    novoNPC({
      nome: 'Dona Zefa', papel: 'moradora antiga', raca: 'humano',
      classe: 'druida', estiloCabelo: 'preso', corCabelo: '#d8d0c0',
      x: 2.55, z: 2.55, rotY: -2.36,
      falas: [
        'Os pombos me conhecem pelo nome, sabia?',
        'Senta aqui um pouco, jovem. A praça tá bonita hoje.',
        'Na minha época, isso tudo era só mato e um poço.'
      ],
      comportamento: compVelhinha()
    });
    /* guarda patrulhando de portão a portão */
    novoNPC({
      nome: 'Capitã Iara', papel: 'guarda da vila', raca: 'humano',
      classe: 'paladino', estiloCabelo: 'preso',
      x: 2.6, z: -13.2, rotY: 0,
      falas: [
        'Tudo tranquilo na vila. E vai continuar assim.',
        'Se vir algo estranho, me chama. Eu resolvo.',
        'Patrulha é chata até o dia em que não é.'
      ],
      comportamento: compRota([
        { x: 2.6, z: -24, rotY: Math.PI, espera: 3 },
        { x: 2.6, z: -13.2, espera: 1.2 },
        { x: 2.6, z: -5.5, espera: 1.2 },
        { x: 2.6, z: 5.5, espera: 1.2 },
        { x: 2.6, z: 13.2, espera: 1.2 },
        { x: 2.6, z: 24, rotY: 0, espera: 3 },
        { x: 2.6, z: 13.2, espera: 1.2 },
        { x: 2.6, z: 5.5, espera: 1.2 },
        { x: 2.6, z: -5.5, espera: 1.2 },
        { x: 2.6, z: -13.2, espera: 1.2 }
      ], { velocidade: 1.9 })
    });
    /* crianças correndo em volta da fonte */
    novoNPC({
      nome: 'Léo', papel: 'criança', raca: 'humano', classe: 'monge',
      estiloCabelo: 'cacheado', altura: 1.12, peso: 34,
      x: 4.2, z: 0, rotY: 0,
      falas: ['Você não me pega!', 'Eu sou o cavaleiro mais rápido da vila!'],
      comportamento: compCriancaCirculo({ x: 0, z: 0 }, 4.2, 1, 0)
    });
    novoNPC({
      nome: 'Mia', papel: 'criança', raca: 'humano', classe: 'monge',
      estiloCabelo: 'tranca', altura: 1.06, peso: 30,
      x: -4.2, z: 0, rotY: 0,
      falas: ['Espera, Léo! Eu também sou cavaleira!', 'A fonte é o castelo!'],
      comportamento: compCriancaCirculo({ x: 0, z: 0 }, 4.2, 1, Math.PI)
    });
    /* cidadãos passeando */
    var passeios = [
      { nome: 'Alric', papel: 'morador', raca: 'humano', classe: 'clerigo',
        barba: true, estiloCabelo: 'curto',
        falas: ['Bom dia! Que a luz te acompanhe.',
          'A feira de amanhã promete, ouvi dizer.'],
        rota: [{ x: -5.5, z: -5.5, espera: 2 }, { x: 5.5, z: -5.5, espera: 2 },
               { x: 5.5, z: 5.5, espera: 2 }, { x: -5.5, z: 5.5, espera: 2 }] },
      { nome: 'Fenn', papel: 'mensageiro', raca: 'halfling', classe: 'ladino',
        estiloCabelo: 'cacheado',
        falas: ['Com licença, com licença! Carta urgente!',
          'Eu conheço cada beco dessa vila de olhos fechados.'],
        rota: [{ x: -1.8, z: -24, espera: 1.5 }, { x: -1.8, z: 24, espera: 1.5 }],
        idaEVolta: true, velocidade: 2.3 },
      { nome: 'Nyx', papel: 'viajante', raca: 'tiefling', classe: 'bruxo',
        estiloCabelo: 'longo',
        falas: ['Só de passagem. A vila é… acolhedora.',
          'Não, os chifres não doem. Obrigada por perguntar.'],
        rota: [{ x: 24, z: 1.8, espera: 2.5 }, { x: -20, z: 1.8, espera: 2.5 }],
        idaEVolta: true, velocidade: 1.4 },
      { nome: 'Thalan', papel: 'estudioso', raca: 'elfo', subraca: 'alto',
        classe: 'mago', estiloCabelo: 'longo',
        falas: ['Estou catalogando as árvores da praça. Fascinante.',
          'Cem anos e essa fonte continua a mesma. Admirável.'],
        rota: [{ x: 5.5, z: 5.5, espera: 3 }, { x: -5.5, z: 5.5, espera: 3 },
               { x: -5.5, z: -5.5, espera: 3 }, { x: 5.5, z: -5.5, espera: 3 }] }
    ];
    /* feirante atrás da barraca do mercado novo */
    novoNPC({
      nome: 'Rute', papel: 'feirante', raca: 'humano', classe: 'bardo',
      estiloCabelo: 'preso', x: -26.9, z: -9.5, rotY: Math.PI / 2,
      falas: [
        'Maçã fresquinha! Colhida hoje, ou quase hoje!',
        'Leva três que eu faço preço de duas e meia.',
        'O mercado novo ficou bonito, né? Eu tava aqui antes dele.'
      ],
      comportamento: compClienteBalcao()
    });
    /* sacerdote nos degraus do templo */
    novoNPC({
      nome: 'Padre Anselmo', papel: 'sacerdote do templo', raca: 'humano',
      classe: 'clerigo', barba: true, estiloCabelo: 'curto',
      corCabelo: '#d8d0c0', x: 12.5, z: -19.3, rotY: 0,
      falas: [
        'O templo está aberto para quem busca silêncio.',
        'O sino toca ao meio-dia. E quando o vento quer.',
        'Aventureiros são bem-vindos. As armas, nem tanto.'
      ],
      comportamento: compClienteBalcao()
    });
    /* guarda patrulhando do portão até a ponte quebrada */
    novoNPC({
      nome: 'Rui', papel: 'guarda do portão', raca: 'humano',
      classe: 'guerreiro', estiloCabelo: 'curto',
      x: 1.9, z: 26.8, rotY: Math.PI,
      falas: [
        'A ponte caiu faz dois invernos. Ninguém conserta.',
        'Do portão pra fora, a estrada é por sua conta.',
        'Se for até o rio, não tenta atravessar. Sério.'
      ],
      comportamento: compRota([
        { x: 1.9, z: 26.8, rotY: 0, espera: 3.5 },
        { x: 1.6, z: 33, espera: 1.5 },
        { x: 1.6, z: 36.8, rotY: 0, espera: 4 },
        { x: 1.6, z: 33, espera: 1.5 }
      ], { velocidade: 1.7 })
    });
    /* hortelão na horta */
    novoNPC({
      nome: 'Seu Dito', papel: 'hortelão', raca: 'halfling',
      classe: 'druida', estiloCabelo: 'cacheado',
      x: -17, z: 23.5, rotY: -0.8,
      falas: [
        'A abóbora desse ano vai ganhar prêmio. De novo.',
        'O espantalho trabalha mais que muito guarda por aí.',
        'Pisa fora do canteiro, por favor. Obrigado.'
      ],
      comportamento: compClienteBalcao()
    });
    /* cidadãos passeando pelas ruas do anel novo */
    var anel = [
      { nome: 'Célia', papel: 'moradora', raca: 'humano', classe: 'monge',
        estiloCabelo: 'longo',
        falas: ['A cidade cresceu tanto que me perco no caminho de casa.',
          'Já viu o mercado novo? Tem de tudo.'],
        rota: [{ x: -20, z: -10, espera: 2 }, { x: -20, z: 10, espera: 2 },
               { x: -10, z: 18, espera: 2 }, { x: 10, z: 18, espera: 2 }] },
      { nome: 'Orin', papel: 'viajante anão', raca: 'anao',
        subraca: 'colina', classe: 'guerreiro', barba: true,
        estiloCabelo: 'tranca',
        falas: ['Vim pelo templo, fiquei pela cerveja da taverna.',
          'Muralha nova, cidade nova. Gostei.'],
        rota: [{ x: 20, z: 10, espera: 2.5 }, { x: 20, z: -10, espera: 2.5 },
               { x: 10, z: -18, espera: 2.5 }, { x: -10, z: -18, espera: 2.5 }] }
    ];
    anel.forEach(function (def) {
      novoNPC({
        nome: def.nome, papel: def.papel, raca: def.raca,
        subraca: def.subraca, classe: def.classe, barba: def.barba,
        estiloCabelo: def.estiloCabelo,
        x: def.rota[0].x, z: def.rota[0].z, rotY: 0,
        falas: def.falas,
        comportamento: compRota(def.rota, { velocidade: 1.5 })
      });
    });

    passeios.forEach(function (def) {
      novoNPC({
        nome: def.nome, papel: def.papel, raca: def.raca,
        subraca: def.subraca, classe: def.classe, barba: def.barba,
        estiloCabelo: def.estiloCabelo,
        x: def.rota[0].x, z: def.rota[0].z, rotY: 0,
        falas: def.falas,
        comportamento: compRota(def.rota, {
          velocidade: def.velocidade || 1.5,
          idaEVolta: def.idaEVolta,
          aoParar: function (npc) { gestoConversa(npc, 0.3); }
        })
      });
    });
  }

  /* ---------------- API ---------------- */
  var ELENCOS = { taberna: montarTaberna, cidade: montarCidade };
  var alturaEmCenario = null;

  function entrar(chave, dados) {
    lista = [];
    particulas = [];
    npcProximo = null;
    grupoNPCs = null;
    colisores = (dados && dados.colisores) || [];
    alturaEmCenario = (dados && typeof dados.alturaEm === 'function')
      ? dados.alturaEm : null;
    if (!ELENCOS[chave] || !dados || !dados.grupo) return;
    grupoNPCs = new THREE.Group();
    dados.grupo.add(grupoNPCs);
    ELENCOS[chave]();
  }

  function atualizar(t, dt, posJogador) {
    tempoGlobal = t;
    if (!lista.length) return;
    npcProximo = null;
    var menorDist = 2.3;
    for (var i = 0; i < lista.length; i++) {
      var npc = lista[i];
      npc.tempo += dt;
      var dx = posJogador.x - npc.grupo.position.x;
      var dz = posJogador.z - npc.grupo.position.z;
      var dist = Math.hypot(dx, dz);
      if (dist < menorDist &&
          Math.abs((posJogador.y || 0) - npc.grupo.position.y) < 1.9) {
        menorDist = dist; npcProximo = npc;
      }
      /* chão do cenário (rampa, mezanino, porão): yBase acompanha */
      if (alturaEmCenario) {
        npc.estado.yBase = alturaEmCenario(
          npc.grupo.position.x, npc.grupo.position.z,
          npc.estado.yBase || 0) + (npc.estado.yExtra || 0);
      }
      /* longe demais: nao anima detalhe, mas o comportamento continua
         (quem anda por rota nao congela longe do jogador) */
      if (dist > 34) {
        if (npc.comportamento) npc.comportamento(npc, t, dt);
        npc.grupo.visible = dist <= 55;
        continue;
      }
      npc.grupo.visible = true;
      /* ordem: primeiro o animar() do boneco (idle/passada, com a
         velocidade do frame anterior), depois o comportamento
         sobrescreve as partes que ele manda (sentado, bebendo...) */
      npc.boneco.animar(npc.velocidade, t + npc.fase, false);
      npc.velocidade = 0;
      if (npc.comportamento) npc.comportamento(npc, t, dt);
      /* interação: acena e olha para o jogador por alguns segundos */
      if (npc.acenando > 0) {
        npc.acenando -= dt;
        acenar(npc, Math.min(1, npc.acenando));
      }
      if (npc.olhandoJogador > 0) {
        npc.olhandoJogador -= dt;
        var angJogador = Math.atan2(dx, dz);
        var rel = difAng(angJogador, npc.grupo.rotation.y);
        npc.partes.cabeca.rotation.y =
          limitar(rel, -0.75, 0.75);
        if (npc.velocidade === 0 && Math.abs(rel) > 0.75) {
          npc.grupo.rotation.y += difAng(angJogador, npc.grupo.rotation.y) *
            Math.min(1, dt * 2.5);
        }
      }
    }
    atualizarParticulas(dt);
  }

  function textoProximo(pos) {
    if (!npcProximo) return null;
    var npc = npcProximo;
    return '💬 ' + npc.nome + ' (' + npc.papel + '): “' +
      npc.falas[npc.falaIdx % npc.falas.length] + '”  [E] conversar';
  }

  function interagir(pos) {
    if (!npcProximo) return false;
    var npc = npcProximo;
    npc.falaIdx = (npc.falaIdx + 1) % npc.falas.length;
    npc.acenando = 1.6;
    if (npc.boneco.definirExpressao) npc.boneco.definirExpressao('feliz', 2.6);
    npc.olhandoJogador = 3.2;
    var p = npc.grupo.position;
    soltarParticula('♥', '#f0a8b8', p.x, p.y + npc.altura * 1.02, p.z,
      { escala: 0.26, duracao: 1.6, vy: 0.5, balanco: 0.25 });
    return true;
  }

  /* empurrão suave: o jogador não atravessa o NPC, mas nunca trava */
  function empurrar(pos, raioJogador) {
    for (var i = 0; i < lista.length; i++) {
      var npc = lista[i];
      if (!npc.raioColisao) continue;
      if (Math.abs((pos.y || 0) - npc.grupo.position.y) > 1.6) continue;
      var dx = pos.x - npc.grupo.position.x;
      var dz = pos.z - npc.grupo.position.z;
      var minimo = npc.raioColisao + (raioJogador || 0.35);
      var d2 = dx * dx + dz * dz;
      if (d2 < minimo * minimo && d2 > 0.0001) {
        var d = Math.sqrt(d2);
        pos.x = npc.grupo.position.x + (dx / d) * minimo;
        pos.z = npc.grupo.position.z + (dz / d) * minimo;
      }
    }
  }

  function posicoes() {
    return lista.map(function (npc) {
      return { x: npc.grupo.position.x, z: npc.grupo.position.z };
    });
  }

  window.NPCS = {
    entrar: entrar,
    atualizar: atualizar,
    textoProximo: textoProximo,
    interagir: interagir,
    empurrar: empurrar,
    posicoes: posicoes,
    quantidade: function () { return lista.length; }
  };
})();
