/* app.js — núcleo da Mesa de RPG 3D (single player local).
   Cenários vêm de js/cenarios/*.js via window.CENARIOS[chave].construir(THREE, util),
   que devolve { grupo, spawn, limites, colisores, pontosInteresse?, atualizar?, ceu, neblina?,
                 alturaEm?, contem? }.
   alturaEm(x, z, yRef): altura do solo em (x,z); yRef é a altura do último
     chão pisado (decide o andar em mezanino/porão, onde dois pisos dividem o xz).
   contem(x, z, yRef): true se (x,z) é área andável naquele andar. A borda do
     contem tem que coincidir com barreira visível (parede, cerca, rocha, mar
     fundo) já recuada pelo raio do jogador — nada de parede invisível.
   colisores: { x, z, raio, yMin?, yMax? } — yMin/yMax limitam o colisor ao
     andar (ex.: móvel do mezanino yMin=2, móvel sob o mezanino yMax=1.6).
   limites: caixa envolvente (minimapa + trava de segurança longe da borda). */
(function () {
  'use strict';

  var velAndar = 4.2;    // ajustado pelo deslocamento da raça (ficha)
  var velCorrer = 7.5;
  var RAIO_JOGADOR = 0.35;
  var GRAVIDADE = 19;
  var forcaPulo = 7.4;   // ajustado pelo modificador de FOR
  var alturaOlho = 1.4;  // alvo da câmera, proporcional à altura do personagem
  var estado = 'menu';   // 'menu' (mundo ao fundo) | 'mundo' (jogando)

  /* ---------------- DOM ---------------- */
  var canvas = document.getElementById('cena');
  var nomeCenarioEl = document.getElementById('nome-cenario');
  var balaoEl = document.getElementById('balao');
  var avisoEl = document.getElementById('aviso');
  var fadeEl = document.getElementById('fade');
  var formComando = document.getElementById('form-comando');
  var campoComando = document.getElementById('campo-comando');
  var botaoMicrofone = document.getElementById('botao-microfone');
  var botoesCenarios = Array.prototype.slice.call(document.querySelectorAll('#botoes-cenarios button'));
  var minimapa = document.getElementById('minimapa');
  var ctxMapa = minimapa.getContext('2d');

  /* ---------------- renderer / cena / câmera ---------------- */
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0608);

  var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 400);

  /* luz base — cada cenário adiciona as luzes próprias no grupo dele */
  var luzAmbiente = new THREE.HemisphereLight(0xffe8d0, 0x2a1418, 0.75);
  scene.add(luzAmbiente);

  var sol = new THREE.DirectionalLight(0xfff1dd, 1.9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = -20;
  sol.shadow.camera.right = 20;
  sol.shadow.camera.top = 20;
  sol.shadow.camera.bottom = -20;
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 70;
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.025;
  scene.add(sol);
  scene.add(sol.target);

  /* ---------------- jogador ---------------- */
  var personagem = window.criarPersonagem(THREE, window.util);
  scene.add(personagem.grupo);

  var jogador = {
    pos: new THREE.Vector3(0, 0, 0),
    velX: 0, velZ: 0,       // velocidade horizontal suavizada
    velY: 0,                // velocidade vertical (pulo/queda)
    soloY: 0,               // altura do último chão pisado (andar atual)
    rotY: 0,                // para onde o personagem está virado
    rotAlvo: 0,
    noAr: false
  };

  /* ---------------- estado do cenário atual ---------------- */
  var atual = null; // { chave, nome, dados }
  var trocando = false;
  var pontoAtual = null;

  function descartarGrupo(grupo) {
    grupo.traverse(function (obj) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        var materiais = Array.isArray(obj.material) ? obj.material : [obj.material];
        materiais.forEach(function (m) {
          // materiais do util.mat são cacheados e compartilhados: não descartar.
          // só os marcados como descartáveis (ex.: face das placas) são liberados.
          if (m.userData && m.userData.descartavel) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        });
      }
    });
  }

  function alturaSolo(x, z, yRef) {
    if (atual && typeof atual.dados.alturaEm === 'function') {
      var h = atual.dados.alturaEm(x, z, yRef || 0);
      if (typeof h === 'number' && isFinite(h)) return h;
    }
    return 0;
  }

  function construirCenario(chave) {
    var definicao = (window.CENARIOS || {})[chave];
    if (!definicao || typeof definicao.construir !== 'function') {
      mostrarAviso('O cenário “' + chave + '” ainda não foi construído.');
      return false;
    }
    var dados = definicao.construir(THREE, window.util);
    dados.colisores = dados.colisores || [];
    dados.pontosInteresse = dados.pontosInteresse || [];
    scene.add(dados.grupo);

    scene.background = new THREE.Color(
      dados.ceu !== undefined ? dados.ceu : 0x0b0608
    );
    if (dados.neblina) {
      scene.fog = new THREE.Fog(dados.neblina.cor, dados.neblina.perto, dados.neblina.longe);
    } else {
      scene.fog = null;
    }

    var spawn = dados.spawn || { x: 0, z: 0, rotY: 0 };
    jogador.soloY = (typeof dados.alturaEm === 'function')
      ? dados.alturaEm(spawn.x || 0, spawn.z || 0, spawn.y || 0)
      : (spawn.y || 0);
    jogador.pos.set(spawn.x || 0, jogador.soloY, spawn.z || 0);
    jogador.velX = 0; jogador.velZ = 0; jogador.velY = 0;
    jogador.noAr = false;
    jogador.rotY = jogador.rotAlvo = spawn.rotY || 0;
    personagem.grupo.position.copy(jogador.pos);
    personagem.grupo.rotation.y = jogador.rotY;

    atual = { chave: chave, nome: definicao.nome || chave, dados: dados };
    if (window.NPCS) window.NPCS.entrar(chave, dados);
    nomeCenarioEl.textContent = atual.nome;
    botoesCenarios.forEach(function (b) {
      b.classList.toggle('ativo', b.getAttribute('data-cenario') === chave);
    });
    pontoAtual = null;
    balaoEl.classList.add('oculto');

    // câmera nasce atrás do personagem, olhando para onde ele olha
    cameraOrbita.yaw = jogador.rotY + Math.PI;
    cameraOrbita.pitch = 0.40;
    posicionarCamera(1); // sem suavização: encaixa direto
    desenharMinimapa();
    return true;
  }

  function trocarCenario(chave) {
    if (trocando) return;
    if (atual && atual.chave === chave) {
      mostrarAviso('Já estamos em: ' + atual.nome + '.');
      return;
    }
    trocando = true;
    fadeEl.classList.add('visivel');
    setTimeout(function () {
      if (atual) {
        scene.remove(atual.dados.grupo);
        descartarGrupo(atual.dados.grupo);
        atual = null;
      }
      construirCenario(chave);
      fadeEl.classList.remove('visivel');
      trocando = false;
    }, 370);
  }

  /* ---------------- câmera orbital ---------------- */
  var cameraOrbita = { yaw: Math.PI, pitch: 0.40, distancia: 8.5 };
  var alvoCamera = new THREE.Vector3(0, 1.4, 0);

  function posicionarCamera(suavidade) {
    var cp = Math.cos(cameraOrbita.pitch);
    var destino = new THREE.Vector3(
      jogador.pos.x + Math.sin(cameraOrbita.yaw) * cp * cameraOrbita.distancia,
      jogador.pos.y + Math.sin(cameraOrbita.pitch) * cameraOrbita.distancia + 0.6,
      jogador.pos.z + Math.cos(cameraOrbita.yaw) * cp * cameraOrbita.distancia
    );
    var pisoCamera = jogador.soloY + 0.45;
    if (destino.y < pisoCamera) destino.y = pisoCamera; // nunca abaixo do chão
    if (suavidade >= 1) {
      camera.position.copy(destino);
    } else {
      camera.position.lerp(destino, suavidade);
    }
    var alvoDestino = new THREE.Vector3(jogador.pos.x, jogador.pos.y + alturaOlho, jogador.pos.z);
    if (suavidade >= 1) alvoCamera.copy(alvoDestino);
    else alvoCamera.lerp(alvoDestino, Math.min(1, suavidade * 1.6));
    camera.lookAt(alvoCamera);
  }

  var ponteiros = {};       // ponteiros ativos no canvas (arrastar / pinça)
  var ultimoPinch = 0;

  canvas.addEventListener('pointerdown', function (e) {
    ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (document.activeElement === campoComando) campoComando.blur();
  });
  canvas.addEventListener('pointermove', function (e) {
    var p = ponteiros[e.pointerId];
    if (!p) return;
    var ids = Object.keys(ponteiros);
    if (ids.length === 2) {
      // pinça: zoom
      p.x = e.clientX; p.y = e.clientY;
      var a = ponteiros[ids[0]], b = ponteiros[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (ultimoPinch > 0 && d > 0) {
        cameraOrbita.distancia = limitar(cameraOrbita.distancia * (ultimoPinch / d), 4, 16);
      }
      ultimoPinch = d;
      return;
    }
    var dx = e.clientX - p.x;
    var dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    cameraOrbita.yaw -= dx * 0.0052;
    cameraOrbita.pitch = limitar(cameraOrbita.pitch + dy * 0.0042, 0.06, 1.32);
  });
  function soltarPonteiro(e) {
    delete ponteiros[e.pointerId];
    if (Object.keys(ponteiros).length < 2) ultimoPinch = 0;
  }
  canvas.addEventListener('pointerup', soltarPonteiro);
  canvas.addEventListener('pointercancel', soltarPonteiro);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    cameraOrbita.distancia = limitar(
      cameraOrbita.distancia * Math.exp(e.deltaY * 0.0011), 4, 16
    );
  }, { passive: false });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- teclado / joystick ---------------- */
  var teclas = {};
  var puloPedido = false;
  var joystick = { x: 0, y: 0, ativo: false };

  function digitando() {
    if (document.activeElement === campoComando) return true;
    // menu/criador/ficha abertos: WASD não move o boneco
    return !!(window.CRIACAO && window.CRIACAO.estaAberto && window.CRIACAO.estaAberto());
  }

  window.addEventListener('keydown', function (e) {
    if (digitando()) {
      if (e.code === 'Escape') campoComando.blur();
      return; // enquanto digita, WASD não move o personagem
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    if (e.code === 'Space' && !e.repeat) puloPedido = true;
    if (e.code === 'KeyE' && !e.repeat && estado === 'mundo' && window.NPCS) {
      if (window.NPCS.interagir(jogador.pos)) {
        pontoAtual = null; // força o balão a mostrar a fala nova
      }
    }
    teclas[e.code] = true;
  });
  window.addEventListener('keyup', function (e) { teclas[e.code] = false; });
  window.addEventListener('blur', function () { teclas = {}; });

  (function ligarJoystick() {
    var base = document.getElementById('joystick');
    var bolinha = document.getElementById('joystick-bolinha');
    var idAtivo = null;
    function atualizar(e) {
      var r = base.getBoundingClientRect();
      var dx = e.clientX - (r.left + r.width / 2);
      var dy = e.clientY - (r.top + r.height / 2);
      var max = r.width / 2 - 8;
      var d = Math.hypot(dx, dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      joystick.x = dx / max;
      joystick.y = dy / max;
      bolinha.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    }
    function soltar() {
      idAtivo = null;
      joystick.x = 0; joystick.y = 0; joystick.ativo = false;
      bolinha.style.transform = 'translate(-50%, -50%)';
    }
    base.addEventListener('pointerdown', function (e) {
      idAtivo = e.pointerId; joystick.ativo = true;
      base.setPointerCapture(e.pointerId);
      atualizar(e);
    });
    base.addEventListener('pointermove', function (e) { if (e.pointerId === idAtivo) atualizar(e); });
    base.addEventListener('pointerup', soltar);
    base.addEventListener('pointercancel', soltar);

    var botaoPular = document.getElementById('botao-pular');
    botaoPular.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      puloPedido = true;
    });
  })();

  /* ---------------- movimento / colisão ---------------- */
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function diferencaAngular(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function atualizarJogador(dt) {
    var frente = 0, lado = 0;
    if (!digitando()) {
      if (teclas.KeyW || teclas.ArrowUp) frente += 1;
      if (teclas.KeyS || teclas.ArrowDown) frente -= 1;
      if (teclas.KeyD || teclas.ArrowRight) lado += 1;
      if (teclas.KeyA || teclas.ArrowLeft) lado -= 1;
    }
    if (joystick.ativo && !digitando() && estado === 'mundo') {
      frente += -joystick.y;
      lado += joystick.x;
    }

    var intensidade = Math.min(1, Math.hypot(frente, lado));
    var correndo = !!(teclas.ShiftLeft || teclas.ShiftRight) ||
      (joystick.ativo && intensidade > 0.92);
    var velocidadeMax = (correndo ? velCorrer : velAndar) * intensidade;

    // direção relativa ao yaw da câmera
    var fx = -Math.sin(cameraOrbita.yaw), fz = -Math.cos(cameraOrbita.yaw);
    var rx = Math.cos(cameraOrbita.yaw), rz = -Math.sin(cameraOrbita.yaw);
    var dirX = 0, dirZ = 0;
    if (intensidade > 0.01) {
      var inv = 1 / Math.max(1, Math.hypot(frente, lado));
      dirX = (fx * frente + rx * lado) * inv;
      dirZ = (fz * frente + rz * lado) * inv;
    }

    var k = 1 - Math.exp(-11 * dt);
    jogador.velX += (dirX * velocidadeMax - jogador.velX) * k;
    jogador.velZ += (dirZ * velocidadeMax - jogador.velZ) * k;
    var prevX = jogador.pos.x, prevZ = jogador.pos.z;
    jogador.prevX = prevX; jogador.prevZ = prevZ;
    jogador.pos.x += jogador.velX * dt;
    jogador.pos.z += jogador.velZ * dt;

    // área andável: desliza pela borda (parede/cerca/rocha visível)
    if (atual && typeof atual.dados.contem === 'function' &&
        !atual.dados.contem(jogador.pos.x, jogador.pos.z, jogador.soloY)) {
      if (atual.dados.contem(jogador.pos.x, prevZ, jogador.soloY)) {
        jogador.pos.z = prevZ; jogador.velZ = 0;
      } else if (atual.dados.contem(prevX, jogador.pos.z, jogador.soloY)) {
        jogador.pos.x = prevX; jogador.velX = 0;
      } else {
        jogador.pos.x = prevX; jogador.pos.z = prevZ;
        jogador.velX = 0; jogador.velZ = 0;
      }
    }

    // degrau alto demais (penhasco, borda de mezanino): é parede natural
    var solo = alturaSolo(jogador.pos.x, jogador.pos.z, jogador.soloY);
    if (!jogador.noAr && solo - jogador.pos.y > 0.72) {
      jogador.pos.x = prevX; jogador.pos.z = prevZ;
      solo = alturaSolo(jogador.pos.x, jogador.pos.z, jogador.soloY);
    }

    // pulo, queda e acompanhamento do solo (rampa, escada, morro)
    if (puloPedido && !jogador.noAr) {
      jogador.velY = forcaPulo;
      jogador.noAr = true;
    }
    puloPedido = false;
    if (jogador.noAr) {
      jogador.velY -= GRAVIDADE * dt;
      jogador.pos.y += jogador.velY * dt;
      solo = alturaSolo(jogador.pos.x, jogador.pos.z, jogador.soloY);
      if (jogador.velY <= 0 && jogador.pos.y <= solo) {
        jogador.pos.y = solo;
        jogador.soloY = solo;
        jogador.velY = 0;
        jogador.noAr = false;
      }
    } else if (solo < jogador.pos.y - 0.55) {
      jogador.noAr = true; // saiu da borda: cai
      jogador.velY = 0;
    } else {
      jogador.pos.y = solo;
      jogador.soloY = solo;
    }

    resolverColisoes();

    var velocidade = Math.hypot(jogador.velX, jogador.velZ);
    if (velocidade > 0.35) {
      jogador.rotAlvo = Math.atan2(jogador.velX, jogador.velZ);
    }
    jogador.rotY += diferencaAngular(jogador.rotAlvo, jogador.rotY) *
      (1 - Math.exp(-12 * dt));

    personagem.grupo.position.copy(jogador.pos);
    personagem.grupo.rotation.y = jogador.rotY;
    return velocidade;
  }

  function resolverColisoes() {
    if (!atual) return;
    var dados = atual.dados;

    // colisores circulares empurram o jogador para fora
    for (var rodada = 0; rodada < 2; rodada++) {
      dados.colisores.forEach(function (c) {
        if (c.yMin !== undefined && jogador.soloY < c.yMin) return;
        if (c.yMax !== undefined && jogador.soloY > c.yMax) return;
        var dx = jogador.pos.x - c.x;
        var dz = jogador.pos.z - c.z;
        var minimo = c.raio + RAIO_JOGADOR;
        var d2 = dx * dx + dz * dz;
        if (d2 < minimo * minimo) {
          var d = Math.sqrt(d2);
          if (d < 0.0001) { dx = 1; dz = 0; d = 1; }
          jogador.pos.x = c.x + (dx / d) * minimo;
          jogador.pos.z = c.z + (dz / d) * minimo;
        }
      });
    }

    if (window.NPCS) window.NPCS.empurrar(jogador.pos, RAIO_JOGADOR);

    // colisor encostado na parede não pode empurrar o jogador para
    // fora da área andável (atravessar a parede): volta deslizando
    if (typeof dados.contem === 'function' &&
        !dados.contem(jogador.pos.x, jogador.pos.z, jogador.soloY) &&
        dados.contem(jogador.prevX, jogador.prevZ, jogador.soloY)) {
      if (dados.contem(jogador.pos.x, jogador.prevZ, jogador.soloY)) {
        jogador.pos.z = jogador.prevZ;
      } else if (dados.contem(jogador.prevX, jogador.pos.z, jogador.soloY)) {
        jogador.pos.x = jogador.prevX;
      } else {
        jogador.pos.x = jogador.prevX;
        jogador.pos.z = jogador.prevZ;
      }
    }

    // limites: caixa (clamp) ou raio a partir da origem
    var lim = dados.limites;
    if (!lim) return;
    if (typeof lim.raio === 'number') {
      var maximo = Math.max(0.5, lim.raio - RAIO_JOGADOR);
      var dist = Math.hypot(jogador.pos.x, jogador.pos.z);
      if (dist > maximo) {
        jogador.pos.x *= maximo / dist;
        jogador.pos.z *= maximo / dist;
      }
    } else {
      jogador.pos.x = limitar(jogador.pos.x, lim.minX + RAIO_JOGADOR, lim.maxX - RAIO_JOGADOR);
      jogador.pos.z = limitar(jogador.pos.z, lim.minZ + RAIO_JOGADOR, lim.maxZ - RAIO_JOGADOR);
    }
  }

  /* ---------------- pontos de interesse ---------------- */
  function atualizarPontosInteresse() {
    if (!atual) return;
    if (estado === 'mundo' && window.NPCS) {
      var textoNPC = window.NPCS.textoProximo(jogador.pos);
      if (textoNPC) {
        if (balaoEl.textContent !== textoNPC) balaoEl.textContent = textoNPC;
        balaoEl.classList.remove('oculto');
        pontoAtual = null;
        return;
      }
    }
    var encontrado = null;
    atual.dados.pontosInteresse.forEach(function (p) {
      if (encontrado) return;
      if (p.y !== undefined && Math.abs(jogador.soloY - p.y) > 2.2) return;
      var d = Math.hypot(jogador.pos.x - p.x, jogador.pos.z - p.z);
      if (d <= (p.raio || 2)) encontrado = p;
    });
    if (encontrado !== pontoAtual) {
      pontoAtual = encontrado;
      if (encontrado) {
        balaoEl.textContent = encontrado.texto;
        balaoEl.classList.remove('oculto');
      } else {
        balaoEl.classList.add('oculto');
      }
    }
  }

  /* ---------------- minimapa ---------------- */
  function limitesMapa() {
    var lim = atual && atual.dados.limites;
    if (lim && typeof lim.raio === 'number') {
      return { minX: -lim.raio, maxX: lim.raio, minZ: -lim.raio, maxZ: lim.raio };
    }
    if (lim) return lim;
    return { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
  }

  function desenharMinimapa() {
    var w = minimapa.width, h = minimapa.height;
    var lim = limitesMapa();
    var margem = 8;
    var escala = Math.min(
      (w - margem * 2) / Math.max(1, lim.maxX - lim.minX),
      (h - margem * 2) / Math.max(1, lim.maxZ - lim.minZ)
    );
    var centroX = (lim.minX + lim.maxX) / 2;
    var centroZ = (lim.minZ + lim.maxZ) / 2;
    function px(x) { return w / 2 + (x - centroX) * escala; }
    function pz(z) { return h / 2 + (z - centroZ) * escala; }

    var grad = ctxMapa.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(74,10,11,0.85)');
    grad.addColorStop(1, 'rgba(10,5,6,0.92)');
    ctxMapa.fillStyle = grad;
    ctxMapa.fillRect(0, 0, w, h);

    ctxMapa.strokeStyle = 'rgba(224,52,47,0.45)';
    ctxMapa.lineWidth = 1.5;
    if (atual && atual.dados.limites && typeof atual.dados.limites.raio === 'number') {
      ctxMapa.beginPath();
      ctxMapa.arc(px(0), pz(0), atual.dados.limites.raio * escala, 0, Math.PI * 2);
      ctxMapa.stroke();
    } else {
      ctxMapa.strokeRect(px(lim.minX), pz(lim.minZ),
        (lim.maxX - lim.minX) * escala, (lim.maxZ - lim.minZ) * escala);
    }

    if (atual && typeof atual.dados.contem === 'function') {
      // área andável amostrada: o mapa mostra a forma real do lugar
      ctxMapa.fillStyle = 'rgba(245,230,200,0.10)';
      var passo = Math.max(1.2, (lim.maxX - lim.minX) / 56);
      var tam = Math.max(2, passo * escala);
      for (var gx = lim.minX; gx <= lim.maxX; gx += passo) {
        for (var gz = lim.minZ; gz <= lim.maxZ; gz += passo) {
          if (atual.dados.contem(gx, gz, jogador.soloY)) {
            ctxMapa.fillRect(px(gx) - tam / 2, pz(gz) - tam / 2, tam, tam);
          }
        }
      }
    }

    if (atual) {
      ctxMapa.fillStyle = 'rgba(245,230,200,0.16)';
      atual.dados.colisores.forEach(function (c) {
        ctxMapa.beginPath();
        ctxMapa.arc(px(c.x), pz(c.z), Math.max(1.5, c.raio * escala), 0, Math.PI * 2);
        ctxMapa.fill();
      });
      atual.dados.pontosInteresse.forEach(function (p) {
        ctxMapa.fillStyle = '#e8c98f';
        ctxMapa.beginPath();
        ctxMapa.arc(px(p.x), pz(p.z), 3.2, 0, Math.PI * 2);
        ctxMapa.fill();
        ctxMapa.strokeStyle = 'rgba(232,201,143,0.5)';
        ctxMapa.beginPath();
        ctxMapa.arc(px(p.x), pz(p.z), Math.max(4, (p.raio || 2) * escala), 0, Math.PI * 2);
        ctxMapa.stroke();
      });
    }

    if (window.NPCS) {
      ctxMapa.fillStyle = 'rgba(240,168,184,0.9)';
      window.NPCS.posicoes().forEach(function (p) {
        ctxMapa.beginPath();
        ctxMapa.arc(px(p.x), pz(p.z), 2.4, 0, Math.PI * 2);
        ctxMapa.fill();
      });
    }

    // jogador: setinha na direção em que está virado
    var jx = px(jogador.pos.x), jz = pz(jogador.pos.z);
    var dx = Math.sin(jogador.rotY), dz = Math.cos(jogador.rotY);
    ctxMapa.fillStyle = '#e0342f';
    ctxMapa.strokeStyle = '#fff3d9';
    ctxMapa.lineWidth = 1.2;
    ctxMapa.beginPath();
    ctxMapa.moveTo(jx + dx * 8, jz + dz * 8);
    ctxMapa.lineTo(jx - dz * 4.5 - dx * 4, jz + dx * 4.5 - dz * 4);
    ctxMapa.lineTo(jx + dz * 4.5 - dx * 4, jz - dx * 4.5 - dz * 4);
    ctxMapa.closePath();
    ctxMapa.fill();
    ctxMapa.stroke();
  }

  /* ---------------- comando escrito / falado ---------------- */
  var SINONIMOS = [
    ['caverna', ['caverna escura', 'caverna', 'gruta', 'dungeon']],
    ['taberna', ['taberna', 'taverna', 'bar']],
    ['floresta', ['floresta', 'mata', 'bosque']],
    ['navio', ['navio', 'pirata', 'barco', 'mar']],
    ['ilha', ['ilha', 'praia']],
    ['cidade', ['cidade', 'vila', 'mercado']]
  ];

  function normalizar(texto) {
    return ' ' + String(texto || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim() + ' ';
  }

  function interpretarComando(texto) {
    var t = normalizar(texto);
    var melhor = null; // { chave, posicao }
    SINONIMOS.forEach(function (par) {
      par[1].forEach(function (termo) {
        var pos = t.indexOf(' ' + termo + ' ');
        if (pos >= 0 && (!melhor || pos < melhor.posicao)) {
          melhor = { chave: par[0], posicao: pos };
        }
      });
    });
    return melhor ? melhor.chave : null;
  }

  var avisoTimeout = null;
  function mostrarAviso(texto) {
    avisoEl.textContent = texto;
    avisoEl.classList.remove('oculto');
    clearTimeout(avisoTimeout);
    avisoTimeout = setTimeout(function () {
      avisoEl.classList.add('oculto');
    }, 4600);
  }

  function executarComando(texto) {
    if (!String(texto || '').trim()) return;
    var chave = interpretarComando(texto);
    if (chave) {
      trocarCenario(chave);
    } else {
      mostrarAviso('Não conheço esse lugar… Posso te levar para: ' +
        '🍺 Taberna, 🌲 Floresta, 🏝 Ilha, 🏴‍☠️ Navio Pirata, 🕳 Caverna ou 🏰 Cidade.');
    }
  }

  formComando.addEventListener('submit', function (e) {
    e.preventDefault();
    executarComando(campoComando.value);
    campoComando.value = '';
    campoComando.blur(); // devolve o WASD para o personagem
  });

  botoesCenarios.forEach(function (b) {
    b.addEventListener('click', function () {
      trocarCenario(b.getAttribute('data-cenario'));
      b.blur();
    });
  });

  /* microfone — Web Speech API (pt-BR) */
  (function ligarMicrofone() {
    var Reconhecimento = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Reconhecimento) {
      botaoMicrofone.addEventListener('click', function () {
        mostrarAviso('🎤 O reconhecimento de voz não funciona neste navegador. Escreve o cenário aqui embaixo que eu te levo!');
      });
      return;
    }
    var reconhecimento = new Reconhecimento();
    reconhecimento.lang = 'pt-BR';
    reconhecimento.interimResults = true;
    reconhecimento.maxAlternatives = 1;
    var ouvindo = false;

    reconhecimento.onresult = function (e) {
      var texto = '';
      var final = false;
      for (var i = e.resultIndex; i < e.results.length; i++) {
        texto += e.results[i][0].transcript;
        if (e.results[i].isFinal) final = true;
      }
      campoComando.value = texto;
      if (final) executarComando(texto);
    };
    reconhecimento.onerror = function (e) {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        mostrarAviso('🎤 Preciso da permissão do microfone para ouvir o comando.');
      } else if (e.error === 'no-speech') {
        mostrarAviso('🎤 Não ouvi nada… tenta falar de novo, tipo “vamos para a floresta”.');
      }
    };
    reconhecimento.onend = function () {
      ouvindo = false;
      botaoMicrofone.classList.remove('ouvindo');
      botaoMicrofone.textContent = '🎤';
    };

    botaoMicrofone.addEventListener('click', function () {
      if (ouvindo) { reconhecimento.stop(); return; }
      try {
        reconhecimento.start();
        ouvindo = true;
        botaoMicrofone.classList.add('ouvindo');
        botaoMicrofone.textContent = '🔴';
        campoComando.placeholder = 'Ouvindo… fala o cenário 🎤';
        setTimeout(function () {
          campoComando.placeholder = 'Para onde vamos? Ex.: “quero ir para a floresta”…';
        }, 6000);
      } catch (erro) {
        mostrarAviso('🎤 Não consegui ligar o microfone agora.');
      }
    });
  })();

  /* ---------------- ponte com menu/criador (js/criacao.js) ---------------- */
  window.MESA = {
    trocarCenario: trocarCenario,
    mostrarAviso: mostrarAviso,
    entrarNoMundo: function (personagemSalvo, ficha, sala) {
      estado = 'mundo';
      teclas = {};
      if (personagemSalvo && personagem.aplicarAparencia) {
        /* migração: save antigo com cor fora da paleta da raça entra no
           mundo já corrigido para a cor válida mais próxima */
        if (window.DND && typeof window.DND.corrigirAparencia === 'function') {
          personagemSalvo = window.DND.corrigirAparencia(personagemSalvo);
        }
        var ancestral = null;
        if (personagemSalvo.ancestral && window.DND &&
            window.DND.RACAS.draconato.ancestrais[personagemSalvo.ancestral]) {
          ancestral = window.DND.RACAS.draconato.ancestrais[personagemSalvo.ancestral].cor;
        }
        personagem.aplicarAparencia({
          raca: personagemSalvo.raca,
          subraca: personagemSalvo.subraca,
          ancestral: personagemSalvo.ancestral,
          classe: personagemSalvo.classe,
          altura: personagemSalvo.altura,
          peso: personagemSalvo.peso,
          corPele: personagemSalvo.corPele,
          corCabelo: personagemSalvo.corCabelo,
          corOlhos: personagemSalvo.corOlhos,
          estiloCabelo: personagemSalvo.estiloCabelo,
          barba: personagemSalvo.barba,
          corEscama: ancestral
        });
        alturaOlho = 1.4 * limitar((personagemSalvo.altura || 1.7) / 1.7, 0.55, 1.3);
      }
      if (ficha) {
        // a ficha manda no corpo: deslocamento vira velocidade, FOR vira pulo
        var fator = (ficha.deslocamento || 9) / 9;
        velAndar = 4.2 * fator;
        velCorrer = 7.5 * fator;
        var modFor = (ficha.mods && ficha.mods.FOR) || 0;
        forcaPulo = 7.4 + limitar(modFor, -1, 4) * 0.35;
      }
      if (sala && sala.cenario && (!atual || atual.chave !== sala.cenario)) {
        trocarCenario(sala.cenario);
      }
      if (window.CRIACAO && window.CRIACAO.mostrarHUD) {
        window.CRIACAO.mostrarHUD(personagemSalvo, ficha, sala);
      }
      if (personagemSalvo && personagemSalvo.nome) {
        mostrarAviso('⚔ Bem-vindo à mesa, ' + personagemSalvo.nome + '!' +
          (sala && sala.codigo ? ' Sala ' + sala.codigo + ' — chama o grupo (multiplayer em breve).' : ''));
      }
    },
    voltarAoMenu: function () {
      estado = 'menu';
      teclas = {};
    }
  };

  /* ---------------- loop principal ---------------- */
  var relogio = new THREE.Clock();
  var tempo = 0;
  var tempoMapa = 0;
  var rodando = true;
  var idQuadro = null;

  function quadro() {
    if (!rodando) return;
    idQuadro = requestAnimationFrame(quadro);
    var dt = Math.min(relogio.getDelta(), 0.05);
    tempo += dt;

    var velocidade = 0;
    if (estado === 'mundo') {
      velocidade = atualizarJogador(dt);
    } else {
      cameraOrbita.yaw += dt * 0.07; // vitrine lenta atrás do menu
    }
    personagem.animar(velocidade, tempo, jogador.noAr);

    if (atual && typeof atual.dados.atualizar === 'function') {
      atual.dados.atualizar(tempo, dt, jogador.pos);
    }
    if (window.NPCS) window.NPCS.atualizar(tempo, dt, jogador.pos);
    atualizarPontosInteresse();

    // sol acompanha o jogador para a sombra não acabar
    sol.position.set(jogador.pos.x + 14, jogador.pos.y + 22, jogador.pos.z + 9);
    sol.target.position.set(jogador.pos.x, jogador.pos.y, jogador.pos.z);
    sol.target.updateMatrixWorld();

    posicionarCamera(1 - Math.exp(-7.5 * dt));

    tempoMapa += dt;
    if (tempoMapa > 0.12) {
      tempoMapa = 0;
      desenharMinimapa();
    }

    renderer.render(scene, camera);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      rodando = false;
      if (idQuadro !== null) cancelAnimationFrame(idQuadro);
      idQuadro = null;
    } else if (!rodando) {
      rodando = true;
      relogio.getDelta(); // descarta o tempo parado
      quadro();
    }
  });

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  });

  /* ---------------- início: taberna ---------------- */
  construirCenario('taberna');
  quadro();
})();
