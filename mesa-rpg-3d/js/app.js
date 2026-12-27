/* app.js — núcleo da Mesa de RPG 3D (solo + sala online via js/multiplayer.js).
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
  var estadoAnimLocal = 'parado'; // parado|andar|correr|pular (multiplayer)
  var tempoEnvioMovimento = 0;

  /* Modo Mestre Deus: espectador = câmera livre sem boneco (só mestre
     da sala; solo também, pra testar). O painel/props moram no
     js/mestre.js; aqui fica a câmera e o pouso ao voltar. */
  var modoEspectador = false;
  var cameraLivre = {
    pos: new THREE.Vector3(0, 6, 9),
    yaw: 0, pitch: -0.4, velocidade: 9 // m/s; rodinha/pinça ajusta
  };
  var posAntesEspectador = null; // onde o boneco estava ao virar deus
  var papelSalaEsperado = null;  // papel da sala ao entrar (antes de conectar)
  var teleportePendente = null;  // teleporte p/ outro cenário (aplica ao construir)
  var subirToque = false, descerToque = false; // botões do celular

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
  renderer.setPixelRatio(1); // o bloco de qualidade logo abaixo define o valor real
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0608);

  var camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 220);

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

  /* ================= qualidade adaptativa + celular =================
     Mede o FPS de verdade (intervalo entre quadros) e desce/sobe degraus
     de resolução + sombra com histerese: desce se ficar abaixo de ~45 FPS
     de forma sustentada, só sobe com folga longa perto dos 60. O seletor
     Automático/Alto/Médio/Baixo fica salvo; no automático o último degrau
     também fica salvo, para o aparelho já nascer no ponto certo. */
  var ehToque = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  var ladoMenorTela = Math.min(window.screen.width || 9999, window.screen.height || 9999);
  var ehCelular = ehToque && ladoMenorTela <= 600;
  if (ehToque) document.body.classList.add('toque');
  if (ehCelular) document.body.classList.add('celular');

  /* QUALIDADE-LOGICA-INICIO — funções puras, sem DOM (testáveis isoladas) */
  function perfisQualidade(celular, dpr) {
    var teto = Math.min(dpr || 1, celular ? 1.25 : 1.5);
    function pr(v) { return Math.max(0.75, Math.min(teto, v)); }
    return [
      // 0 alto: teto de resolução; sombra 2048 só no desktop, 1024 no celular
      { nome: 'alto', pixelRatio: teto, sombras: true, sombraMapa: celular ? 1024 : 2048, sombraSuave: true, sombraRaio: celular ? 15 : 18 },
      // 1 alto-: quase o teto (nunca abaixo de 1x, para não borrar em
      // monitor comum), sombra 1024 suave numa câmera apertada (~30 m)
      { nome: 'alto-', pixelRatio: pr(Math.max(1, teto * 0.87)), sombras: true, sombraMapa: 1024, sombraSuave: true, sombraRaio: 15 },
      // 2 médio: resolução ~1x, sombra 1024 no PCF comum (mais barato que o suave)
      { nome: 'medio', pixelRatio: pr(celular ? 0.95 : 1.1), sombras: true, sombraMapa: 1024, sombraSuave: false, sombraRaio: 14 },
      // 3 baixo: 0.85x, sombra 512 apertada — ainda tem sombra, só mais macia
      { nome: 'baixo', pixelRatio: pr(0.85), sombras: true, sombraMapa: 512, sombraSuave: false, sombraRaio: 11 },
      // 4 mínimo (só o automático chega aqui): piso 0.75x e sem sombra do sol
      { nome: 'minimo', pixelRatio: 0.75, sombras: false, sombraMapa: 0, sombraSuave: false, sombraRaio: 0 }
    ];
  }

  function degrauDoModo(modo) {
    if (modo === 'alto') return 0;
    if (modo === 'medio') return 2;
    if (modo === 'baixo') return 3;
    return null; // automático: quem manda é o controlador de FPS
  }

  function criarControladorFPS(opcoes) {
    opcoes = opcoes || {};
    var limiarBaixo = opcoes.limiarBaixo || 45;   // abaixo disso, sustentado, desce
    var limiarAlto = opcoes.limiarAlto || 57;     // acima disso, com folga longa, sobe
    var janelaMs = opcoes.janelaMs || 1200;       // janela de avaliação
    var degrauMaximo = opcoes.degrauMaximo;
    var degrau = opcoes.degrauInicial || 0;
    var emaMs = null;          // média móvel do tempo de quadro
    var ultimo = null;
    var inicioJanela = null;
    var amostras = 0;
    var ruinsSeguidas = 0;
    var boasSeguidas = 0;
    var ultimaTroca = -100000;
    var ignorarAte = 0;

    return {
      degrau: function () { return degrau; },
      fps: function () { return emaMs ? 1000 / emaMs : 0; },
      ignorarPor: function (ms, agora) {
        ignorarAte = Math.max(ignorarAte, (agora || 0) + ms);
        emaMs = null; amostras = 0; inicioJanela = null;
        ruinsSeguidas = 0; boasSeguidas = 0;
      },
      definirDegrau: function (novo, agora) {
        degrau = Math.max(0, Math.min(degrauMaximo, novo));
        ultimaTroca = agora || 0;
        ruinsSeguidas = 0; boasSeguidas = 0;
        emaMs = null; amostras = 0; inicioJanela = null;
      },
      // devolve { degrau, direcao: 'descer'|'subir' } quando troca, senão null
      registrar: function (agora) {
        if (ultimo === null) { ultimo = agora; return null; }
        var dt = agora - ultimo;
        ultimo = agora;
        if (agora < ignorarAte) { emaMs = null; amostras = 0; inicioJanela = agora; return null; }
        if (dt <= 0 || dt > 1000) return null; // aba parada / relógio pulou: não conta
        var dtContado = Math.min(dt, 120);     // quadro péssimo conta, sem envenenar a média
        var alfa = 1 - Math.exp(-dtContado / 450);
        emaMs = emaMs === null ? dtContado : emaMs + (dtContado - emaMs) * alfa;
        amostras++;
        if (inicioJanela === null) inicioJanela = agora;
        if (agora - inicioJanela < janelaMs || amostras < 20) return null;
        inicioJanela = agora; amostras = 0;

        var fps = 1000 / emaMs;
        if (fps < limiarBaixo) { ruinsSeguidas++; boasSeguidas = 0; }
        else if (fps > limiarAlto) { boasSeguidas++; ruinsSeguidas = 0; }
        else { ruinsSeguidas = 0; boasSeguidas = 0; }

        // desce: 2 janelas ruins seguidas (~2,4 s), ou uma janela horrível
        // (<18 fps) já; um tranco curto sozinho não derruba a qualidade.
        // Espera 2 s entre descidas para o aparelho assentar no degrau novo
        if (degrau < degrauMaximo && agora - ultimaTroca >= 2000 &&
            (ruinsSeguidas >= 2 || fps < 18)) {
          degrau = Math.min(degrauMaximo, degrau + (fps < 20 ? 2 : 1));
          ultimaTroca = agora; ruinsSeguidas = 0; boasSeguidas = 0;
          return { degrau: degrau, direcao: 'descer', fps: fps };
        }
        // sobe: só com ~5 s de folga e 7 s desde a última troca (histerese,
        // para nunca ficar oscilando entre dois degraus)
        if (degrau > 0 && boasSeguidas >= 4 && agora - ultimaTroca >= 7000) {
          degrau--;
          ultimaTroca = agora; boasSeguidas = 0; ruinsSeguidas = 0;
          return { degrau: degrau, direcao: 'subir', fps: fps };
        }
        return null;
      }
    };
  }
  /* QUALIDADE-LOGICA-FIM */

  var CHAVE_QUALIDADE_MODO = 'mesa-rpg-3d:qualidade-modo';
  var CHAVE_QUALIDADE_DEGRAU = 'mesa-rpg-3d:qualidade-degrau';
  var NOMES_MODO_QUALIDADE = {
    automatico: 'Automático', alto: 'Alto', medio: 'Médio', baixo: 'Baixo'
  };
  var perfis = perfisQualidade(ehCelular, window.devicePixelRatio || 1);
  // nascimento: celular já em 1.25x com sombra média (degrau 0 dele);
  // desktop um degrau abaixo do teto (sombra 1024) e sobe sozinho se sobrar
  var degrauInicialAuto = ehCelular ? 0 : 1;

  function lerGuardadoQualidade(chave) {
    try { return window.localStorage.getItem(chave); } catch (e) { return null; }
  }
  function guardarQualidade(chave, valor) {
    try { window.localStorage.setItem(chave, String(valor)); } catch (e) { /* sem storage: segue */ }
  }

  var modoQualidade = lerGuardadoQualidade(CHAVE_QUALIDADE_MODO);
  if (!NOMES_MODO_QUALIDADE[modoQualidade]) modoQualidade = 'automatico';
  var degrauSalvo = parseInt(lerGuardadoQualidade(CHAVE_QUALIDADE_DEGRAU), 10);
  var degrauAtual = degrauDoModo(modoQualidade);
  if (degrauAtual === null) {
    degrauAtual = (degrauSalvo >= 0 && degrauSalvo < perfis.length)
      ? degrauSalvo : degrauInicialAuto;
  }

  var controladorFPS = criarControladorFPS({
    degrauInicial: degrauAtual,
    degrauMaximo: perfis.length - 1
  });

  var avisoQualidadeEl = document.getElementById('aviso-qualidade');
  var avisoQualidadeTimeout = null;
  function mostrarAvisoQualidade(texto) {
    if (!avisoQualidadeEl) return;
    avisoQualidadeEl.textContent = texto;
    avisoQualidadeEl.classList.remove('oculto');
    clearTimeout(avisoQualidadeTimeout);
    avisoQualidadeTimeout = setTimeout(function () {
      avisoQualidadeEl.classList.add('oculto');
    }, 3600);
  }

  var chipsQualidade = Array.prototype.slice.call(
    document.querySelectorAll('#seletor-qualidade .chip-qualidade[data-qualidade]'));
  var botaoQualidadeHud = document.getElementById('botao-qualidade-hud');
  var infoQualidadeMenu = document.getElementById('menu-qualidade-info');

  function atualizarRotulosQualidade() {
    chipsQualidade.forEach(function (chip) {
      chip.classList.toggle('selecionado',
        chip.getAttribute('data-qualidade') === modoQualidade);
    });
    if (botaoQualidadeHud) {
      botaoQualidadeHud.textContent =
        '⚙ Qualidade: ' + NOMES_MODO_QUALIDADE[modoQualidade];
    }
  }

  /* Alguns cenários têm o próprio sol com sombra 2048 (floresta, ilha,
     cidade, navio) além do sol do núcleo: são dois mapas de sombra por
     quadro. O perfil manda nos dois — tamanho do mapa e liga/desliga —
     sem mexer na câmera de sombra que cada cenário desenhou. */
  var luzesSombraCenario = [];
  function aplicarSombrasDoPerfil() {
    var perfil = perfis[degrauAtual];
    sol.castShadow = perfil.sombras;
    if (perfil.sombras) {
      if (sol.shadow.mapSize.x !== perfil.sombraMapa) {
        sol.shadow.mapSize.set(perfil.sombraMapa, perfil.sombraMapa);
        if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; }
      }
      var r = perfil.sombraRaio;
      sol.shadow.camera.left = -r; sol.shadow.camera.right = r;
      sol.shadow.camera.top = r; sol.shadow.camera.bottom = -r;
      sol.shadow.camera.near = 1;
      sol.shadow.camera.far = 60;
      sol.shadow.camera.updateProjectionMatrix();
      sol.shadow.radius = 1.5; // só o PCF comum usa; amacia sem custo do suave
    }
    luzesSombraCenario.forEach(function (luz) {
      luz.castShadow = perfil.sombras;
      if (perfil.sombras && luz.shadow.mapSize.x !== perfil.sombraMapa) {
        luz.shadow.mapSize.set(perfil.sombraMapa, perfil.sombraMapa);
        if (luz.shadow.map) { luz.shadow.map.dispose(); luz.shadow.map = null; }
      }
    });
  }
  function registrarLuzesSombra(grupo) {
    luzesSombraCenario = [];
    grupo.traverse(function (obj) {
      if (obj.isDirectionalLight && obj.castShadow) luzesSombraCenario.push(obj);
    });
    aplicarSombrasDoPerfil();
  }

  function aplicarQualidade(origem) {
    var perfil = perfis[degrauAtual];
    renderer.setPixelRatio(perfil.pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);

    var tipoSombra = perfil.sombraSuave ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    if (renderer.shadowMap.type !== tipoSombra) {
      renderer.shadowMap.type = tipoSombra;
      // trocar o tipo de sombra exige recompilar os materiais uma vez
      scene.traverse(function (obj) {
        if (!obj.material) return;
        (Array.isArray(obj.material) ? obj.material : [obj.material])
          .forEach(function (m) { m.needsUpdate = true; });
      });
    }
    aplicarSombrasDoPerfil();

    document.body.classList.toggle('qualidade-alta', degrauAtual <= 1);
    document.body.classList.toggle('qualidade-media', degrauAtual === 2);
    document.body.classList.toggle('qualidade-baixa', degrauAtual >= 3);

    if (modoQualidade === 'automatico') {
      guardarQualidade(CHAVE_QUALIDADE_DEGRAU, degrauAtual);
    }
    atualizarRotulosQualidade();
    controladorFPS.ignorarPor(500, performance.now());
    if (origem === 'auto-descer') {
      mostrarAvisoQualidade('⚡ qualidade ajustada pra rodar liso');
    }
  }

  function definirModoQualidade(modo) {
    if (!NOMES_MODO_QUALIDADE[modo]) return;
    modoQualidade = modo;
    guardarQualidade(CHAVE_QUALIDADE_MODO, modo);
    var degrau = degrauDoModo(modo);
    if (degrau === null) {
      var salvo = parseInt(lerGuardadoQualidade(CHAVE_QUALIDADE_DEGRAU), 10);
      degrau = (salvo >= 0 && salvo < perfis.length) ? salvo : degrauInicialAuto;
    }
    degrauAtual = degrau;
    controladorFPS.definirDegrau(degrau, performance.now());
    aplicarQualidade('manual');
  }

  chipsQualidade.forEach(function (chip) {
    chip.addEventListener('click', function () {
      definirModoQualidade(chip.getAttribute('data-qualidade'));
      chip.blur();
    });
  });
  if (botaoQualidadeHud) {
    botaoQualidadeHud.addEventListener('click', function () {
      var ordem = ['automatico', 'alto', 'medio', 'baixo'];
      var proximo = ordem[(ordem.indexOf(modoQualidade) + 1) % ordem.length];
      definirModoQualidade(proximo);
      mostrarAvisoQualidade('⚙ qualidade: ' + NOMES_MODO_QUALIDADE[proximo].toLowerCase());
      botaoQualidadeHud.blur();
    });
  }

  /* tela cheia + deitar o celular (com try/catch: iOS Safari não deixa
     travar a orientação e nem todo navegador aceita fullscreen de página) */
  function pedirTelaCheiaPaisagem() {
    var el = document.documentElement;
    function travarPaisagem() {
      if (window.screen && screen.orientation && screen.orientation.lock) {
        var p = screen.orientation.lock('landscape');
        if (p && p.catch) p.catch(function () { /* recusado: o overlay orienta */ });
      }
    }
    if (document.fullscreenElement) { travarPaisagem(); return; }
    var pedido = null;
    try {
      if (el.requestFullscreen) pedido = el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) pedido = el.webkitRequestFullscreen();
    } catch (e) {
      try { pedido = el.requestFullscreen(); } catch (e2) { pedido = null; }
    }
    if (pedido && pedido.then) {
      pedido.then(travarPaisagem).catch(function () {
        // alguns navegadores recusam as opções: tenta do jeito simples
        try {
          var simples = el.requestFullscreen();
          if (simples && simples.then) simples.then(travarPaisagem).catch(function () {});
        } catch (e) { /* segue sem tela cheia */ }
      });
    } else if (el.requestFullscreen || el.webkitRequestFullscreen) {
      setTimeout(travarPaisagem, 350);
    } else if (ehToque) {
      mostrarAviso('📱 Neste navegador não dá para travar a tela cheia — vira o celular na mão; se quiser, adiciona a página à Tela de Início.');
    }
  }
  ['botao-tela-cheia-menu', 'botao-tela-cheia-hud', 'botao-vire-tela-cheia']
    .forEach(function (id) {
      var botao = document.getElementById(id);
      if (botao) botao.addEventListener('click', pedirTelaCheiaPaisagem);
    });

  /* tela "vire o celular": só aparelho touch pequeno em retrato.
     Desktop (mouse) nunca vê, mesmo com a janela estreita. */
  var telaVireCelular = document.getElementById('tela-vire-celular');
  var pedindoPaisagem = false;
  function atualizarOrientacao() {
    var retrato = window.innerHeight > window.innerWidth;
    document.body.classList.toggle('retrato', retrato);
    document.body.classList.toggle('paisagem', !retrato);
    pedindoPaisagem = ehToque && retrato && ladoMenorTela <= 600;
    if (telaVireCelular) {
      telaVireCelular.classList.toggle('visivel', pedindoPaisagem);
    }
    if (pedindoPaisagem) controladorFPS.ignorarPor(500, performance.now());
  }
  atualizarOrientacao();
  aplicarQualidade('inicial');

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

  /* ---- cenario sob demanda: o JS de cada cenario so baixa na 1a vez
     que ele e pedido (antes os 6 carregavam sempre). Um cenario por vez
     na cena; o anterior e descartado na troca (descartarGrupo). Separar
     em paginas quebraria sala/multiplayer/sessao: o lazy no mesmo app
     resolve a memoria sem quebrar o online. ---- */
  var cenariosCarregando = {};
  function garantirCenario(chave, pronto) {
    if ((window.CENARIOS || {})[chave]) { pronto(true); return; }
    if (cenariosCarregando[chave]) {
      cenariosCarregando[chave].push(pronto); return;
    }
    cenariosCarregando[chave] = [pronto];
    var script = document.createElement('script');
    script.src = 'js/cenarios/' + chave + '.js';
    script.onload = script.onerror = function () {
      var fila = cenariosCarregando[chave] || [];
      delete cenariosCarregando[chave];
      var ok = !!((window.CENARIOS || {})[chave]);
      fila.forEach(function (cb) { cb(ok); });
    };
    document.head.appendChild(script);
  }

  /* ---- culling por distancia: grupos do cenario longe da camera nao
     renderizam (o frustum do THREE ja corta fora da vista; isto corta o
     que esta atras/longe alem do raio do degrau de qualidade). Centro e
     raio de cada filho direto sao medidos uma vez ao construir. ---- */
  var RAIOS_CULLING = [85, 75, 62, 50, 40]; // por degrau de qualidade
  var tempoCulling = 0;
  function prepararCulling(grupo) {
    grupo.updateMatrixWorld(true);
    var caixa = new THREE.Box3();
    grupo.children.forEach(function (filho) {
      if (filho.userData && filho.userData.animado) {
        filho.userData.culling = null; return; /* move: centro ficaria velho */
      }
      caixa.setFromObject(filho);
      if (caixa.isEmpty()) { filho.userData.culling = null; return; }
      var centro = caixa.getCenter(new THREE.Vector3());
      var tamanho = caixa.getSize(new THREE.Vector3());
      filho.userData.culling = {
        x: centro.x, y: centro.y, z: centro.z,
        raio: Math.max(tamanho.x, tamanho.y, tamanho.z) / 2
      };
    });
  }
  function aplicarCulling(foco) {
    if (!atual) return;
    var limite = RAIOS_CULLING[degrauAtual] || 62;
    atual.dados.grupo.children.forEach(function (filho) {
      var c = filho.userData.culling;
      if (!c) return;
      var d = Math.hypot(foco.x - c.x, foco.z - c.z) - c.raio;
      filho.visible = d <= limite;
    });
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
    prepararCulling(dados.grupo);
    registrarLuzesSombra(dados.grupo); // o sol do cenário obedece ao perfil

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

    /* teleporte do mestre para este cenário: pousa no ponto pedido,
       não no spawn (se o ponto for andável) */
    if (teleportePendente && teleportePendente.cenario === chave) {
      var tp = teleportePendente;
      teleportePendente = null;
      if (!dados.contem || dados.contem(tp.x, tp.z, tp.y)) {
        jogador.soloY = (typeof dados.alturaEm === 'function')
          ? dados.alturaEm(tp.x, tp.z, tp.y) : tp.y;
        jogador.pos.set(tp.x, jogador.soloY, tp.z);
        personagem.grupo.position.copy(jogador.pos);
      }
    }
    personagem.grupo.visible = !modoEspectador;

    atual = { chave: chave, nome: definicao.nome || chave, dados: dados };
    if (window.MULTI) {
      window.MULTI.definirCenarioLocal(chave);
      /* mestre já online (ex.: cenário inicial escolhido na criação):
         sincroniza o cenário da sala com onde ele realmente está */
      if (window.MULTI.conectado() && window.MULTI.ehMestre()) {
        window.MULTI.pedirCenario(chave);
      }
    }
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
    if (modoEspectador) {
      /* mestre deus trocou o cenário: câmera livre renasce acima do
         spawn olhando pra ele, e o "voltar" pousa no spawn */
      posAntesEspectador = {
        x: jogador.pos.x, y: jogador.pos.y, z: jogador.pos.z,
        soloY: jogador.soloY, rotY: jogador.rotY, cenario: chave
      };
      cameraLivre.pos.set(
        jogador.pos.x - Math.sin(jogador.rotY) * 9,
        jogador.pos.y + 6.5,
        jogador.pos.z - Math.cos(jogador.rotY) * 9);
      cameraLivre.yaw = jogador.rotY + Math.PI;
      cameraLivre.pitch = -0.55;
      aplicarCameraLivre();
    } else {
      posicionarCamera(1); // sem suavização: encaixa direto
    }
    if (window.MESTRE) window.MESTRE.aoTrocarCenario(chave);
    desenharMinimapa();
    // construir cenário compila shader e trava um instante: esse tranco
    // não é o desempenho real, então o medidor de FPS ignora o começo
    controladorFPS.ignorarPor(900, performance.now());
    return true;
  }

  /* origem: 'local' (botão/comando/voz) ou 'remoto' (ordem do mestre via
     sala). Online, só o mestre troca o cenário — e a troca dele passa pelo
     servidor, que avisa todo mundo (inclusive ele) de uma vez. */
  function trocarCenario(chave, origem) {
    if (trocando) return;
    if (atual && atual.chave === chave) {
      if (origem !== 'remoto') mostrarAviso('Já estamos em: ' + atual.nome + '.');
      return;
    }
    if (origem !== 'remoto' && estado === 'mundo' &&
        window.MULTI && window.MULTI.conectado()) {
      if (!window.MULTI.ehMestre()) {
        mostrarAviso('👑 Só o mestre troca o cenário da mesa. Pede pra ele no chat!');
        return;
      }
      window.MULTI.pedirCenario(chave); // broadcast volta e troca aqui
      return;
    }
    trocando = true;
    fadeEl.classList.add('visivel');
    garantirCenario(chave, function (ok) {
      setTimeout(function () {
        if (atual) {
          scene.remove(atual.dados.grupo);
          descartarGrupo(atual.dados.grupo);
          atual = null;
        }
        if (ok) construirCenario(chave);
        else mostrarAviso('Não consegui carregar o cenário “' + chave + '”.');
        fadeEl.classList.remove('visivel');
        trocando = false;
      }, 370);
    });
  }

  /* ---------------- câmera orbital ---------------- */
  var cameraOrbita = { yaw: Math.PI, pitch: 0.40, distancia: 8.5 };
  var alvoCamera = new THREE.Vector3(0, 1.4, 0);

  var destinoCamera = new THREE.Vector3(); // reaproveitados: nada de alocar por quadro
  var alvoDestinoCamera = new THREE.Vector3();
  function posicionarCamera(suavidade) {
    var cp = Math.cos(cameraOrbita.pitch);
    destinoCamera.set(
      jogador.pos.x + Math.sin(cameraOrbita.yaw) * cp * cameraOrbita.distancia,
      jogador.pos.y + Math.sin(cameraOrbita.pitch) * cameraOrbita.distancia + 0.6,
      jogador.pos.z + Math.cos(cameraOrbita.yaw) * cp * cameraOrbita.distancia
    );
    var pisoCamera = jogador.soloY + 0.45;
    if (destinoCamera.y < pisoCamera) destinoCamera.y = pisoCamera; // nunca abaixo do chão
    if (suavidade >= 1) {
      camera.position.copy(destinoCamera);
    } else {
      camera.position.lerp(destinoCamera, suavidade);
    }
    alvoDestinoCamera.set(jogador.pos.x, jogador.pos.y + alturaOlho, jogador.pos.z);
    if (suavidade >= 1) alvoCamera.copy(alvoDestinoCamera);
    else alvoCamera.lerp(alvoDestinoCamera, Math.min(1, suavidade * 1.6));
    camera.lookAt(alvoCamera);
  }

  /* joystick virtual flutuante: nasce onde o polegar esquerdo encosta
     (metade esquerda, parte de baixo), com zona morta; a metade direita
     arrasta a câmera. No mouse nada muda: arrastar gira a câmera. */
  var joystick = { x: 0, y: 0, ativo: false, id: null, baseX: 0, baseY: 0 };
  var correrToque = false; // botão correr (liga/desliga) do celular
  var botaoCorrerEl = null;
  var joystickBase = document.getElementById('joystick');
  var joystickBolinha = document.getElementById('joystick-bolinha');

  function iniciarJoystick(e) {
    var raio = (joystickBase.offsetWidth || 124) / 2;
    joystick.id = e.pointerId;
    joystick.ativo = true;
    joystick.baseX = limitar(e.clientX, raio + 4, window.innerWidth * 0.52);
    joystick.baseY = limitar(e.clientY, raio + 4, window.innerHeight - raio - 4);
    joystickBase.classList.add('flutuante');
    joystickBase.style.left = (joystick.baseX - raio) + 'px';
    joystickBase.style.top = (joystick.baseY - raio) + 'px';
    joystickBase.style.bottom = 'auto';
    moverJoystick(e);
  }
  function moverJoystick(e) {
    var max = (joystickBase.offsetWidth || 124) / 2 - 14;
    var dx = e.clientX - joystick.baseX;
    var dy = e.clientY - joystick.baseY;
    var d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; d = max; }
    var magnitude = max > 0 ? d / max : 0;
    var zonaMorta = 0.14;
    if (magnitude < zonaMorta || d === 0) {
      joystick.x = 0; joystick.y = 0;
    } else {
      // reescala depois da zona morta: encostar de leve anda devagar,
      // empurrar até a borda chega em 1 (e aí corre, como antes)
      var escala = ((magnitude - zonaMorta) / (1 - zonaMorta)) / magnitude;
      joystick.x = (dx / max) * escala;
      joystick.y = (dy / max) * escala;
    }
    joystickBolinha.style.transform =
      'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
  }
  function soltarJoystick() {
    joystick.id = null;
    joystick.x = 0; joystick.y = 0; joystick.ativo = false;
    joystickBase.classList.remove('flutuante');
    joystickBase.style.left = '';
    joystickBase.style.top = '';
    joystickBase.style.bottom = '';
    joystickBolinha.style.transform = 'translate(-50%, -50%)';
  }

  var ponteiros = {};       // ponteiros da câmera no canvas (arrastar / pinça)
  var ultimoPinch = 0;

  canvas.addEventListener('pointerdown', function (e) {
    if (document.activeElement === campoComando) campoComando.blur();
    if (e.pointerType === 'touch' && estado === 'mundo' && joystick.id === null &&
        e.clientX < window.innerWidth * 0.42 &&
        e.clientY > window.innerHeight * 0.30) {
      iniciarJoystick(e);
      try { canvas.setPointerCapture(e.pointerId); } catch (erro) { /* segue */ }
      return;
    }
    ponteiros[e.pointerId] = { x: e.clientX, y: e.clientY, tipo: e.pointerType };
    try { canvas.setPointerCapture(e.pointerId); } catch (erro) { /* segue */ }
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerId === joystick.id) { moverJoystick(e); return; }
    var p = ponteiros[e.pointerId];
    if (!p) return;
    var ids = Object.keys(ponteiros);
    if (ids.length === 2) {
      // pinça: zoom
      p.x = e.clientX; p.y = e.clientY;
      var a = ponteiros[ids[0]], b = ponteiros[ids[1]];
      var d = Math.hypot(a.x - b.x, a.y - b.y);
      if (ultimoPinch > 0 && d > 0) {
        if (modoEspectador) {
          definirVelocidadeLivre(cameraLivre.velocidade * (d / ultimoPinch));
        } else {
          cameraOrbita.distancia = limitar(cameraOrbita.distancia * (ultimoPinch / d), 4, 16);
        }
      }
      ultimoPinch = d;
      return;
    }
    var dx = e.clientX - p.x;
    var dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    var sensibilidade = p.tipo === 'touch' ? 0.0062 : 0.0052;
    if (modoEspectador) {
      cameraLivre.yaw -= dx * sensibilidade;
      cameraLivre.pitch = limitar(cameraLivre.pitch - dy * sensibilidade, -1.45, 1.45);
    } else {
      cameraOrbita.yaw -= dx * sensibilidade;
      cameraOrbita.pitch = limitar(cameraOrbita.pitch + dy * sensibilidade * 0.82, 0.06, 1.32);
    }
  });
  function soltarPonteiro(e) {
    if (e.pointerId === joystick.id) soltarJoystick();
    delete ponteiros[e.pointerId];
    if (Object.keys(ponteiros).length < 2) ultimoPinch = 0;
  }
  canvas.addEventListener('pointerup', soltarPonteiro);
  canvas.addEventListener('pointercancel', soltarPonteiro);
  canvas.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (modoEspectador) {
      /* no espectador a rodinha ajusta a velocidade de voo */
      definirVelocidadeLivre(
        cameraLivre.velocidade * Math.exp(-e.deltaY * 0.0011));
    } else {
      cameraOrbita.distancia = limitar(
        cameraOrbita.distancia * Math.exp(e.deltaY * 0.0011), 4, 16
      );
    }
  }, { passive: false });
  canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ---------------- teclado / botões de toque ----------------
     Anti-WASD-preso: o keyup pode se perder quando o foco muda no meio
     do aperto (clicar num botão, abrir chat/ficha/painel, Alt+Tab...),
     e aí o boneco/câmera continuava andando sozinho. Defesa em camadas:
     1) limparTeclas() em blur da janela, aba escondida, foco em campo
        de texto, clique em qualquer botão/campo da UI e nas transições
        (abrir/fechar painel, ficha, menu, espectador...);
     2) as teclas que estavam seguradas na limpeza ficam "ignoradas até
        soltar": o auto-repeat do sistema (e.repeat) não reacende o
        movimento depois que o chat fecha — só um aperto novo, depois do
        keyup, volta a mover;
     3) keydown com alvo digitável (input/textarea/select/contentEditable)
        nunca registra movimento, e o keyup é ouvido em captura, sempre. */
  var teclas = {};
  var teclasIgnoradas = {}; // seguradas na limpeza: repeat não vale
  var puloPedido = false;

  var CODIGOS_MOVIMENTO = [
    'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'Space',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
    'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'
  ];
  function ehCodigoMovimento(codigo) {
    return CODIGOS_MOVIMENTO.indexOf(codigo) >= 0;
  }
  function elementoDigitavel(el) {
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' || el.isContentEditable));
  }

  function digitando(e) {
    if (e && elementoDigitavel(e.target)) return true;
    var ativo = document.activeElement;
    if (ativo === campoComando) return true;
    if (elementoDigitavel(ativo)) return true;
    // menu/criador/ficha abertos: WASD não move o boneco
    return !!(window.CRIACAO && window.CRIACAO.estaAberto && window.CRIACAO.estaAberto());
  }

  /* Esquece toda tecla segurada. incluirToque também solta os botões
     subir/descer do celular (blur/aba escondida/menu) — nos cliques de
     UI eles ficam, senão tocar em "conversar" derrubaria o "subir"
     segurado com o outro dedo. */
  function limparTeclas(incluirToque) {
    Object.keys(teclas).forEach(function (codigo) {
      if (teclas[codigo]) teclasIgnoradas[codigo] = true;
    });
    teclas = {};
    puloPedido = false;
    if (incluirToque) { subirToque = false; descerToque = false; }
  }

  window.addEventListener('keydown', function (e) {
    if (digitando(e)) {
      /* digitando (chat/comando/ficha/menu): nada de movimento; a tecla
         de movimento apertada aqui fica ignorada até soltar, pra não
         disparar o boneco ao fechar o campo ainda segurando ela */
      if (ehCodigoMovimento(e.code)) teclasIgnoradas[e.code] = true;
      limparTeclas();
      if (e.code === 'Escape' && document.activeElement &&
          document.activeElement.blur) document.activeElement.blur();
      return;
    }
    /* botão focado + Espaço/Enter é clique no botão, não pulo/movimento */
    var ativo = document.activeElement;
    if (ativo && ativo.tagName === 'BUTTON' &&
        IDS_TOQUE_JOGO.indexOf(ativo.id) < 0 &&
        (e.code === 'Space' || e.code === 'Enter' ||
         e.code === 'NumpadEnter')) {
      limparTeclas();
      return; // o clique do botão acontece normalmente
    }
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.code) >= 0) {
      e.preventDefault();
    }
    if (e.code === 'Escape' || e.code === 'Enter' ||
        e.code === 'NumpadEnter') {
      /* Esc fecha painel/ficha/ferramenta (outros módulos) e Enter
         confirma: nenhum dos dois pode deixar WASD grudado */
      limparTeclas();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat && estado === 'mundo') {
      limparTeclas(); // alternarEspectador também limpa; cinto e suspensório
      alternarEspectador();
      return;
    }
    if (e.code === 'KeyX' && !e.repeat && estado === 'mundo' &&
        !modoEspectador) {
      alternarArma();
      return;
    }
    if (e.code === 'KeyF' && !e.repeat && estado === 'mundo') {
      /* F abre/fecha a ficha (js/criacao.js): para o boneco agora; o
         repeat do WASD segurado fica ignorado até soltar */
      limparTeclas();
      return;
    }
    if (e.code === 'KeyE' && !e.repeat && !modoEspectador &&
        estado === 'mundo' && window.NPCS) {
      if (window.NPCS.interagir(jogador.pos)) {
        pontoAtual = null; // força o balão a mostrar a fala nova
      }
    }
    if (!ehCodigoMovimento(e.code)) return; // R, atalhos etc.: não grudam
    if (teclasIgnoradas[e.code]) {
      if (e.repeat) return; // ainda é o aperto velho: ignora
      delete teclasIgnoradas[e.code]; // aperto novo depois de soltar
    }
    if (e.code === 'Space' && !e.repeat && !modoEspectador) puloPedido = true;
    teclas[e.code] = true;
  });
  /* keyup em captura na janela: registrado sempre, mesmo com o foco
     num campo (é ele que libera a tecla ignorada) */
  window.addEventListener('keyup', function (e) {
    delete teclas[e.code];
    delete teclasIgnoradas[e.code];
  }, true);
  window.addEventListener('blur', function () {
    limparTeclas(true);
    soltarJoystick();
  });
  window.addEventListener('pagehide', function () { limparTeclas(true); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      limparTeclas(true);
      soltarJoystick();
    }
  });
  /* focar qualquer campo de texto (chat, comando, placa, valores do
     mestre, XP da ficha...) para o boneco na hora */
  document.addEventListener('focusin', function (e) {
    if (elementoDigitavel(e.target)) limparTeclas();
  }, true);
  /* clicar/tocar em botão ou campo da UI (Chat, Ficha, Dados, Menu,
     Mestre, Espectador, Qualidade, abas, paleta...) também para: é o
     "apertei outro botão andando" do relato. Canvas e joystick ficam
     de fora — arrastar a câmera andando continua valendo — e os botões
     de toque do jogo (pular/correr/conversar/subir/descer) também,
     pra não derrubar o joystick segurado com o outro polegar. */
  var IDS_TOQUE_JOGO = ['botao-pular', 'botao-correr', 'botao-conversar',
    'botao-subir', 'botao-descer', 'joystick', 'joystick-bolinha'];
  document.addEventListener('pointerdown', function (e) {
    var alvo = e.target;
    if (!alvo || alvo === canvas) return;
    var interativo = alvo.closest
      ? alvo.closest('button, input, textarea, select, a, [role="button"]')
      : null;
    if (!interativo) return;
    if (IDS_TOQUE_JOGO.indexOf(interativo.id) >= 0) return;
    limparTeclas();
  }, true);

  (function ligarControlesToque() {
    // encostar na base fixa também começa o joystick (ele flutua até o dedo)
    joystickBase.addEventListener('pointerdown', function (e) {
      if (joystick.id !== null || estado !== 'mundo') return;
      e.preventDefault();
      iniciarJoystick(e);
      try { joystickBase.setPointerCapture(e.pointerId); } catch (erro) { /* segue */ }
    });
    joystickBase.addEventListener('pointermove', function (e) {
      if (e.pointerId === joystick.id) moverJoystick(e);
    });
    joystickBase.addEventListener('pointerup', function (e) {
      if (e.pointerId === joystick.id) soltarJoystick();
    });
    joystickBase.addEventListener('pointercancel', function (e) {
      if (e.pointerId === joystick.id) soltarJoystick();
    });

    var botaoPular = document.getElementById('botao-pular');
    botaoPular.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      puloPedido = true;
    });

    botaoCorrerEl = document.getElementById('botao-correr');
    var botaoCorrer = botaoCorrerEl;
    botaoCorrer.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      correrToque = !correrToque;
      botaoCorrer.classList.toggle('ativo', correrToque);
      botaoCorrer.setAttribute('aria-pressed', correrToque ? 'true' : 'false');
    });

    [['botao-subir', 'subir'], ['botao-descer', 'descer']].forEach(function (par) {
      var botao = document.getElementById(par[0]);
      if (!botao) return;
      function ligar(e) {
        e.preventDefault();
        if (par[1] === 'subir') subirToque = true; else descerToque = true;
      }
      function desligar() {
        if (par[1] === 'subir') subirToque = false; else descerToque = false;
      }
      botao.addEventListener('pointerdown', ligar);
      botao.addEventListener('pointerup', desligar);
      botao.addEventListener('pointercancel', desligar);
      botao.addEventListener('pointerleave', desligar);
    });

    var botaoConversar = document.getElementById('botao-conversar');
    botaoConversar.addEventListener('pointerdown', function (e) {
      e.preventDefault();
      if (estado === 'mundo' && window.NPCS && window.NPCS.interagir(jogador.pos)) {
        pontoAtual = null; // força o balão a mostrar a fala nova
      }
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
    var bloqueado = digitando();
    if (!bloqueado) {
      if (teclas.KeyW || teclas.ArrowUp) frente += 1;
      if (teclas.KeyS || teclas.ArrowDown) frente -= 1;
      if (teclas.KeyD || teclas.ArrowRight) lado += 1;
      if (teclas.KeyA || teclas.ArrowLeft) lado -= 1;
    }
    if (joystick.ativo && !bloqueado && estado === 'mundo') {
      frente += -joystick.y;
      lado += joystick.x;
    }

    var intensidade = Math.min(1, Math.hypot(frente, lado));
    var correndo = (!bloqueado &&
        !!(teclas.ShiftLeft || teclas.ShiftRight)) || correrToque ||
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

    // colisores circulares empurram o jogador para fora (cenário +
    // props sólidos do mestre: baú/barril/caixa/mesa/pedra/árvore)
    var todosColisores = window.MESTRE
      ? dados.colisores.concat(window.MESTRE.colisores())
      : dados.colisores;
    for (var rodada = 0; rodada < 2; rodada++) {
      todosColisores.forEach(function (c) {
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

  /* ================= Modo Mestre Deus: espectador =================
     Mestre (ou solo, pra testar) vira câmera livre: o boneco some daqui
     e da sala ({tipo:'modo'}), WASD voa no plano da câmera, Espaço sobe
     e Q desce (E/Ctrl também), Shift acelera, arrastar gira, rodinha
     ajusta a velocidade. Sem colisão: atravessa parede, teto e chão.
     Ao voltar, o boneco pousa no chão sob a câmera se aquele ponto for
     andável (contem/alturaEm do cenário); se não for (câmera fora da
     área, sobre o mar, dentro da parede), volta pra onde estava antes
     de virar espectador. */
  function podeMestre() {
    if (estado !== 'mundo') return false;
    if (window.MULTI && window.MULTI.conectado()) {
      return window.MULTI.ehMestre();
    }
    /* ainda conectando: quem entrou por código como jogador não é
       mestre; solo/criador da sala pode (pra testar) */
    return papelSalaEsperado !== 'jogador';
  }
  function atualizarBotoesMestre() {
    var pode = podeMestre();
    var botoes = document.getElementById('hud-mestre-botoes');
    if (botoes) botoes.classList.toggle('escondido', !pode);
    var dica = document.getElementById('dica-modo-mestre');
    if (dica) dica.classList.toggle('escondido', !pode);
    var botao = document.getElementById('botao-espectador');
    if (botao) {
      botao.textContent = modoEspectador ? '⚔ Personagem' : '👁 Espectador';
      botao.classList.toggle('ativo', modoEspectador);
      botao.setAttribute('aria-pressed', modoEspectador ? 'true' : 'false');
    }
    var ajuda = document.getElementById('dica-espectador');
    if (ajuda) {
      ajuda.classList.toggle('escondido',
        !(modoEspectador && estado === 'mundo'));
    }
    document.body.classList.toggle('espectador', modoEspectador);
  }
  function definirVelocidadeLivre(v) {
    cameraLivre.velocidade = limitar(v, 1.5, 40);
    var rotulo = document.getElementById('dica-espectador-vel');
    if (rotulo) {
      rotulo.textContent = String(Math.round(cameraLivre.velocidade));
    }
  }
  function direcaoCameraLivre() {
    var cp = Math.cos(cameraLivre.pitch);
    return {
      x: -Math.sin(cameraLivre.yaw) * cp,
      y: Math.sin(cameraLivre.pitch),
      z: -Math.cos(cameraLivre.yaw) * cp
    };
  }
  function aplicarCameraLivre() {
    var dir = direcaoCameraLivre();
    camera.position.copy(cameraLivre.pos);
    alvoCamera.set(cameraLivre.pos.x + dir.x,
      cameraLivre.pos.y + dir.y, cameraLivre.pos.z + dir.z);
    camera.lookAt(alvoCamera);
  }
  function atualizarCameraLivre(dt) {
    var frente = 0, lado = 0, vertical = 0;
    var bloqueado = digitando();
    if (!bloqueado) {
      if (teclas.KeyW || teclas.ArrowUp) frente += 1;
      if (teclas.KeyS || teclas.ArrowDown) frente -= 1;
      if (teclas.KeyD || teclas.ArrowRight) lado += 1;
      if (teclas.KeyA || teclas.ArrowLeft) lado -= 1;
      if (teclas.Space || teclas.KeyE) vertical += 1;
      if (teclas.ControlLeft || teclas.ControlRight || teclas.KeyQ) {
        vertical -= 1;
      }
    }
    var intensidade = 1;
    if (joystick.ativo && !bloqueado) {
      frente += -joystick.y;
      lado += joystick.x;
      intensidade = Math.min(1, Math.hypot(joystick.x, joystick.y) + 0.25);
    }
    if (!bloqueado && subirToque) vertical += 1;
    if (!bloqueado && descerToque) vertical -= 1;
    var rapido = (!bloqueado &&
      !!(teclas.ShiftLeft || teclas.ShiftRight)) || correrToque;
    var velocidade = cameraLivre.velocidade * (rapido ? 2.6 : 1) *
      intensidade;
    var dir = direcaoCameraLivre();
    var rx = Math.cos(cameraLivre.yaw), rz = -Math.sin(cameraLivre.yaw);
    var mx = dir.x * frente + rx * lado;
    var my = dir.y * frente + vertical;
    var mz = dir.z * frente + rz * lado;
    var norma = Math.hypot(mx, my, mz);
    if (norma > 0.001) {
      var passo = velocidade * dt / Math.max(1, norma);
      cameraLivre.pos.x += mx * passo;
      cameraLivre.pos.y += my * passo;
      cameraLivre.pos.z += mz * passo;
    }
    /* sem colisão, mas com cerca longe pra câmera não se perder no vazio */
    cameraLivre.pos.x = limitar(cameraLivre.pos.x, -170, 170);
    cameraLivre.pos.z = limitar(cameraLivre.pos.z, -170, 170);
    cameraLivre.pos.y = limitar(cameraLivre.pos.y, -3, 90);
    aplicarCameraLivre();
  }
  /* chão andável sob (x,z) visto de yCamera, ou null se não der pra
     pousar ali (fora da área andável ou chão acima da câmera) */
  function pontoPouso(x, z, yCamera) {
    if (!atual) return null;
    var dados = atual.dados;
    var referencias = [yCamera, jogador.soloY, 0];
    for (var i = 0; i < referencias.length; i++) {
      var ref = referencias[i];
      var solo = alturaSolo(x, z, ref);
      if (solo > yCamera + 0.6) continue; // chão acima da câmera: não pousa
      if (typeof dados.contem === 'function' &&
          !dados.contem(x, z, solo) && !dados.contem(x, z, ref)) {
        continue;
      }
      return { x: x, y: solo, z: z };
    }
    return null;
  }
  function entrarEspectador() {
    if (modoEspectador) return;
    limparTeclas(true); // WASD do boneco não vira voo sozinho
    posAntesEspectador = {
      x: jogador.pos.x, y: jogador.pos.y, z: jogador.pos.z,
      soloY: jogador.soloY, rotY: jogador.rotY,
      cenario: atual ? atual.chave : null
    };
    cameraLivre.pos.copy(camera.position);
    var dx = alvoCamera.x - camera.position.x;
    var dy = alvoCamera.y - camera.position.y;
    var dz = alvoCamera.z - camera.position.z;
    var norma = Math.hypot(dx, dy, dz) || 1;
    cameraLivre.pitch = Math.asin(limitar(dy / norma, -1, 1));
    cameraLivre.yaw = Math.atan2(-dx, -dz);
    modoEspectador = true;
    puloPedido = false;
    personagem.grupo.visible = false;
    balaoEl.classList.add('oculto');
    if (window.MULTI) window.MULTI.definirEspectador(true);
    atualizarBotoesMestre();
    if (window.MESTRE) window.MESTRE.atualizarPermissao();
    mostrarAviso('👁 Espectador: WASD voa, Espaço sobe, Q desce, ' +
      'Shift rápido, rodinha = velocidade. M volta ao personagem.');
  }
  function sairEspectador(enviarParaSala) {
    if (!modoEspectador) return;
    limparTeclas(true); // voo não vira andar sozinho ao pousar
    /* voltar a personagem cancela a ferramenta de prop/apagar e a
       prévia, mesmo com o painel do mestre aberto na aba Props */
    if (window.MESTRE && window.MESTRE.desarmarColocacao) {
      window.MESTRE.desarmarColocacao();
    }
    var pouso = pontoPouso(cameraLivre.pos.x, cameraLivre.pos.z,
      cameraLivre.pos.y);
    if (pouso && cameraLivre.pos.y - pouso.y < 45) {
      jogador.pos.set(pouso.x, pouso.y, pouso.z);
      jogador.soloY = pouso.y;
    } else if (posAntesEspectador && atual &&
        posAntesEspectador.cenario === atual.chave) {
      jogador.pos.set(posAntesEspectador.x, posAntesEspectador.y,
        posAntesEspectador.z);
      jogador.soloY = posAntesEspectador.soloY;
    }
    /* sem pouso e sem posição anterior neste cenário: fica onde está
       (spawn do cenário atual, posto ao construir) */
    jogador.velX = 0; jogador.velZ = 0; jogador.velY = 0;
    jogador.noAr = false;
    jogador.prevX = jogador.pos.x; jogador.prevZ = jogador.pos.z;
    jogador.rotY = jogador.rotAlvo = cameraLivre.yaw + Math.PI;
    cameraOrbita.yaw = cameraLivre.yaw;
    cameraOrbita.pitch = 0.42;
    modoEspectador = false;
    subirToque = false; descerToque = false;
    personagem.grupo.visible = true;
    personagem.grupo.position.copy(jogador.pos);
    personagem.grupo.rotation.y = jogador.rotY;
    posicionarCamera(1);
    if (enviarParaSala !== false && window.MULTI) {
      window.MULTI.definirEspectador(false);
      window.MULTI.enviarMovimento();
    }
    atualizarBotoesMestre();
    if (window.MESTRE) window.MESTRE.atualizarPermissao();
  }
  function alternarEspectador() {
    if (modoEspectador) { sairEspectador(true); return; }
    if (!podeMestre()) {
      mostrarAviso('👑 Só o mestre da mesa vira espectador.');
      return;
    }
    entrarEspectador();
  }
  /* ponto andável perto da câmera p/ teleportar jogador(es): tenta o
     chão sob a câmera e um anel de pontos em volta; último recurso é
     onde o boneco do mestre está/estava */
  function pontoPertoCamera() {
    var base = modoEspectador ? cameraLivre.pos : camera.position;
    var deslocamentos = [[0, 0], [1.4, 0], [-1.4, 0], [0, 1.4],
      [0, -1.4], [2.2, 1.2], [-2.2, -1.2], [3, 0], [-3, 0], [0, 3], [0, -3]];
    for (var i = 0; i < deslocamentos.length; i++) {
      var pouso = pontoPouso(base.x + deslocamentos[i][0],
        base.z + deslocamentos[i][1], base.y);
      if (pouso) {
        pouso.cenario = atual ? atual.chave : 'taberna';
        return pouso;
      }
    }
    if (atual) {
      return { x: jogador.pos.x, y: jogador.pos.y, z: jogador.pos.z,
        cenario: atual.chave };
    }
    return null;
  }
  /* teleporte recebido do mestre (ou aplicado em mim pelo painel) */
  function aplicarTeleporte(pos, espalhar) {
    if (!pos) return;
    if (pos.cenario && atual && pos.cenario !== atual.chave) {
      teleportePendente = pos;
      trocarCenario(pos.cenario, 'remoto');
      return;
    }
    var x = pos.x, z = pos.z;
    if (espalhar) {
      /* grupo inteiro no mesmo ponto: espalha um pouquinho pra não
         nascer todo mundo dentro um do outro */
      var jx = x + (Math.random() - 0.5) * 1.8;
      var jz = z + (Math.random() - 0.5) * 1.8;
      if (!atual || !atual.dados.contem ||
          atual.dados.contem(jx, jz, pos.y)) {
        x = jx; z = jz;
      }
    }
    if (atual && atual.dados.contem &&
        !atual.dados.contem(x, z, pos.y)) {
      return; /* ponto fora da área andável: não teleporta pra parede */
    }
    jogador.soloY = alturaSolo(x, z, pos.y);
    jogador.pos.set(x, jogador.soloY, z);
    jogador.velX = 0; jogador.velZ = 0; jogador.velY = 0;
    jogador.noAr = false;
    jogador.prevX = x; jogador.prevZ = z;
    personagem.grupo.position.copy(jogador.pos);
    if (!modoEspectador) posicionarCamera(1);
    if (window.MULTI) window.MULTI.enviarMovimento();
  }

  /* ---------------- pontos de interesse ---------------- */
  var botaoConversarEl = document.getElementById('botao-conversar');
  function atualizarPontosInteresse() {
    if (!atual) return;
    if (estado === 'mundo' && window.NPCS) {
      var textoNPC = window.NPCS.textoProximo(jogador.pos);
      // botão conversar acende quando tem alguém para conversar por perto
      if (botaoConversarEl) {
        botaoConversarEl.classList.toggle('destaque', !!textoNPC);
      }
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

    // jogador: setinha na direção em que está virado (no espectador,
    // a setinha é a câmera livre)
    var posMapa = modoEspectador ? cameraLivre.pos : jogador.pos;
    var jx = px(posMapa.x), jz = pz(posMapa.z);
    var dx = modoEspectador ? -Math.sin(cameraLivre.yaw) : Math.sin(jogador.rotY);
    var dz = modoEspectador ? -Math.cos(cameraLivre.yaw) : Math.cos(jogador.rotY);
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
    definirQualidade: definirModoQualidade,
    pedirTelaCheiaPaisagem: pedirTelaCheiaPaisagem,
    qualidade: function () {
      return {
        modo: modoQualidade,
        degrau: degrauAtual,
        perfil: perfis[degrauAtual],
        fps: controladorFPS.fps(),
        celular: ehCelular,
        toque: ehToque
      };
    },
    entrarNoMundo: function (personagemSalvo, ficha, sala) {
      estado = 'mundo';
      limparTeclas(true);
      jogador.velX = 0; jogador.velZ = 0; // sem deslize herdado do menu
      papelSalaEsperado = sala ? (sala.papel || null) : null;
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
          (sala && sala.codigo
            ? ' Sala ' + sala.codigo + ' — manda o código pro grupo entrar junto.'
            : ''));
      }
      if (window.MULTI && sala && sala.codigo) {
        window.MULTI.conectar(sala, personagemSalvo, ficha);
      }
      atualizarBotoesMestre();
      if (window.MESTRE) window.MESTRE.aoEntrarMundo();
    },
    voltarAoMenu: function () {
      estado = 'menu';
      papelSalaEsperado = null;
      if (modoEspectador) sairEspectador(false);
      if (window.MESTRE) window.MESTRE.aoVoltarMenu();
      if (window.MULTI) window.MULTI.desconectar();
      atualizarBotoesMestre();
      limparTeclas(true);
      jogador.velX = 0; jogador.velZ = 0;
      correrToque = false;
      if (botaoCorrerEl) {
        botaoCorrerEl.classList.remove('ativo');
        botaoCorrerEl.setAttribute('aria-pressed', 'false');
      }
      soltarJoystick();
    }
  };

  /* ---------------- loop principal ---------------- */
  var relogio = new THREE.Clock();
  var tempo = 0;
  var tempoMapa = 0;
  var rodando = true;
  var idQuadro = null;
  var contadorQuadros = 0;
  var criacaoEstavaAberta = false;
  var ultimoInfoQualidade = 0;
  var telaCriacaoEl = document.getElementById('tela-criacao');

  function quadro(agora) {
    if (!rodando) return;
    idQuadro = requestAnimationFrame(quadro);
    var dt = Math.min(relogio.getDelta(), 0.05);
    tempo += dt;
    contadorQuadros++;

    /* com o criador aberto, a prévia 3D dele já usa a GPU: o mundo atrás
       renderiza em meia taxa (a vitrine continua viva) e o medidor de FPS
       pausa, para a prévia não derrubar a qualidade do mundo */
    var criacaoAberta = telaCriacaoEl &&
      !telaCriacaoEl.classList.contains('escondido');
    if (criacaoAberta !== criacaoEstavaAberta) {
      criacaoEstavaAberta = criacaoAberta;
      controladorFPS.ignorarPor(600, performance.now());
    }
    var pularRender = criacaoAberta && contadorQuadros % 2 === 0;

    if (typeof agora === 'number' && !criacaoAberta && !pedindoPaisagem) {
      var troca = controladorFPS.registrar(agora);
      if (troca && modoQualidade === 'automatico') {
        degrauAtual = troca.degrau;
        aplicarQualidade(troca.direcao === 'descer' ? 'auto-descer' : 'auto-subir');
      }
    }
    if (typeof agora === 'number' && agora - ultimoInfoQualidade > 1000) {
      ultimoInfoQualidade = agora;
      if (infoQualidadeMenu && estado === 'menu') {
        var fpsAtual = Math.round(controladorFPS.fps());
        infoQualidadeMenu.textContent = fpsAtual > 0
          ? fpsAtual + ' fps · resolução ' +
            perfis[degrauAtual].pixelRatio.toFixed(2).replace('.', ',') + '× · ' +
            (perfis[degrauAtual].sombras
              ? 'sombra ' + perfis[degrauAtual].sombraMapa
              : 'sem sombra do sol') +
            (modoQualidade === 'automatico' ? ' · ajustando sozinho' : '')
          : 'o automático mede o desempenho e ajusta sozinho para rodar liso';
      }
    }

    var velocidade = 0;
    if (estado === 'mundo' && modoEspectador) {
      atualizarCameraLivre(dt);
    } else if (estado === 'mundo') {
      velocidade = atualizarJogador(dt);
    } else {
      cameraOrbita.yaw += dt * 0.07; // vitrine lenta atrás do menu
    }
    if (!modoEspectador) {
      personagem.animar(velocidade, tempo, jogador.noAr);
    }
    estadoAnimLocal = jogador.noAr ? 'pular'
      : velocidade > 5.2 ? 'correr'
      : velocidade > 0.35 ? 'andar' : 'parado';
    if (window.MULTI) {
      window.MULTI.atualizar(dt, tempo);
      tempoEnvioMovimento += dt;
      if (estado === 'mundo' && tempoEnvioMovimento >= 0.1) {
        tempoEnvioMovimento = 0;
        window.MULTI.enviarMovimento(); // ~10 Hz
      }
    }

    var focoMundo = modoEspectador ? cameraLivre.pos : jogador.pos;
    if (atual && typeof atual.dados.atualizar === 'function') {
      atual.dados.atualizar(tempo, dt, focoMundo);
    }
    if (window.NPCS) window.NPCS.atualizar(tempo, dt, focoMundo);
    tempoCulling += dt;
    if (tempoCulling > 0.25) { tempoCulling = 0; aplicarCulling(focoMundo); }
    if (window.MESTRE) window.MESTRE.atualizar(dt, tempo);
    if (!modoEspectador) atualizarPontosInteresse();

    // sol acompanha o jogador para a sombra não acabar; a posição é
    // encaixada numa grade fina para a sombra não "nadar" ao andar
    var gradeSombra = 0.06;
    var solX = Math.round(focoMundo.x / gradeSombra) * gradeSombra;
    var solZ = Math.round(focoMundo.z / gradeSombra) * gradeSombra;
    var solY = modoEspectador
      ? alturaSolo(focoMundo.x, focoMundo.z, focoMundo.y) : jogador.pos.y;
    sol.position.set(solX + 14, solY + 22, solZ + 9);
    sol.target.position.set(solX, solY, solZ);
    sol.target.updateMatrixWorld();

    if (!modoEspectador) posicionarCamera(1 - Math.exp(-7.5 * dt));

    tempoMapa += dt;
    var intervaloMapa = ehCelular || degrauAtual >= 3 ? 0.25 : 0.12;
    if (tempoMapa > intervaloMapa && !criacaoAberta) {
      tempoMapa = 0;
      desenharMinimapa();
    }

    if (!pularRender) renderer.render(scene, camera);
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      rodando = false;
      if (idQuadro !== null) cancelAnimationFrame(idQuadro);
      idQuadro = null;
    } else if (!rodando) {
      rodando = true;
      relogio.getDelta(); // descarta o tempo parado
      controladorFPS.ignorarPor(700, performance.now());
      quadro();
    }
  });

  function ajustarTela() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    // mantém o pixelRatio do degrau atual (nada de voltar para 2x ao girar)
    renderer.setPixelRatio(perfis[degrauAtual].pixelRatio);
    renderer.setSize(window.innerWidth, window.innerHeight);
    atualizarOrientacao();
    controladorFPS.ignorarPor(700, performance.now());
  }
  window.addEventListener('resize', ajustarTela);
  window.addEventListener('orientationchange', function () {
    setTimeout(ajustarTela, 60); // alguns navegadores avisam antes de girar
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', ajustarTela);
  }

  /* ---------------- multiplayer: ganchos do núcleo ---------------- */
  if (window.MULTI) {
    window.MULTI.iniciar({
      cena: scene,
      posicaoLocal: function () {
        return {
          x: jogador.pos.x, y: jogador.pos.y, z: jogador.pos.z,
          rot: jogador.rotY,
          cenario: atual ? atual.chave : 'taberna',
          estado: estadoAnimLocal,
          armaGuardada: personagem.armaGuardada()
        };
      },
      aoCenarioRemoto: function (chave) { trocarCenario(chave, 'remoto'); },
      aoAviso: mostrarAviso,
      aoDado: function (msg) {
        if (window.CRIACAO && window.CRIACAO.registrarRolagem) {
          window.CRIACAO.registrarRolagem(msg);
        }
      },
      aoExpressaoLocal: function (nome) {
        if (personagem.definirExpressao) personagem.definirExpressao(nome, 2.4);
      },
      aoPapel: function (papel) {
        var sub = document.getElementById('sub-cenario');
        if (sub) {
          sub.textContent = papel === 'mestre'
            ? '👑 você comanda o cenário da mesa'
            : 'o mestre comanda o cenário — conversa no chat 💬';
        }
        papelSalaEsperado = papel;
        /* perdeu o cargo de mestre: sai do espectador e fecha o painel */
        if (papel !== 'mestre' && modoEspectador) sairEspectador(true);
        atualizarBotoesMestre();
        if (window.MESTRE) window.MESTRE.atualizarPermissao();
      },
      /* Modo Mestre Deus: props/ações/presença vindos da sala */
      aoProps: function (lista) {
        if (window.MESTRE) window.MESTRE.receberProps(lista);
      },
      aoPropColocado: function (prop) {
        if (window.MESTRE) window.MESTRE.propColocado(prop);
      },
      aoPropApagado: function (id) {
        if (window.MESTRE) window.MESTRE.propApagado(id);
      },
      aoPropsLimpos: function () {
        if (window.MESTRE) window.MESTRE.propsLimpos();
      },
      aoAcao: function (msg) {
        if (window.MESTRE) window.MESTRE.receberAcao(msg);
      },
      aoPresenca: function () {
        if (window.MESTRE) window.MESTRE.aoPresenca();
      },
      aoConectarSala: function () {
        /* sala nova: props da sala anterior/solo não vazam pra ela;
           a lista oficial chega em {tipo:'props'} */
        if (window.MESTRE) window.MESTRE.limparPropsLocal();
      },
      ehEspectadorLocal: function () { return modoEspectador; }
    });
  }

  /* ---------------- painel/props do mestre: ganchos do núcleo -------- */
  if (window.MESTRE) {
    window.MESTRE.iniciar({
      cena: scene,
      camera: camera,
      canvas: canvas,
      avisar: mostrarAviso,
      cenarioAtual: function () { return atual ? atual.chave : 'taberna'; },
      grupoCenario: function () { return atual ? atual.dados.grupo : null; },
      alturaSolo: alturaSolo,
      contem: function (x, z, yRef) {
        if (!atual || typeof atual.dados.contem !== 'function') return null;
        return !!atual.dados.contem(x, z, yRef);
      },
      trocarCenario: function (chave) { trocarCenario(chave); },
      podeMestre: podeMestre,
      noMundo: function () { return estado === 'mundo'; },
      alternarEspectador: alternarEspectador,
      ehEspectador: function () { return modoEspectador; },
      pontoPertoCamera: pontoPertoCamera,
      aplicarTeleporte: aplicarTeleporte,
      posicaoCamera: function () {
        return {
          x: camera.position.x, y: camera.position.y, z: camera.position.z,
          /* yaw do olhar: frente = (-sin yaw, -cos yaw) */
          yaw: modoEspectador ? cameraLivre.yaw : cameraOrbita.yaw
        };
      },
      /* jogadores no cenário atual (local + remotos sincronizados),
         pro monstro virar a cabeça pro mais próximo; espectador
         (mestre deus) não tem boneco no mundo, então não atrai olhar */
      posicoesJogadores: function () {
        var chave = atual ? atual.chave : 'taberna';
        var lista = [];
        if (!modoEspectador) {
          lista.push({ x: jogador.pos.x, y: jogador.pos.y,
            z: jogador.pos.z });
        }
        if (window.MULTI && window.MULTI.posicoes) {
          window.MULTI.posicoes().forEach(function (p) {
            if (!p.espectador && p.cenario === chave) lista.push(p);
          });
        }
        return lista;
      }
    });
  }
  /* guardar/sacar a arma (tecla X ou botao): estado local + sync sala */
  var botaoArma = document.getElementById('botao-arma');
  function atualizarBotaoArma() {
    if (!botaoArma) return;
    var guardada = personagem.armaGuardada();
    botaoArma.textContent = guardada ? '🗡️ Sacar arma' : '🗡️ Guardar arma';
    botaoArma.setAttribute('aria-pressed', guardada ? 'true' : 'false');
  }
  function alternarArma() {
    if (!personagem.temArmaMao()) {
      mostrarAviso('Seu personagem não carrega arma na mão.');
      return;
    }
    personagem.definirArmaGuardada(!personagem.armaGuardada());
    atualizarBotaoArma();
    if (window.MULTI) window.MULTI.enviarMovimento();
  }
  if (botaoArma) {
    botaoArma.addEventListener('click', function () {
      alternarArma();
      botaoArma.blur();
    });
  }
  var botaoEspectador = document.getElementById('botao-espectador');
  if (botaoEspectador) {
    botaoEspectador.addEventListener('click', function () {
      alternarEspectador();
      botaoEspectador.blur();
    });
  }
  atualizarBotoesMestre();

  /* ---------------- início: taberna (sob demanda) ---------------- */
  garantirCenario('taberna', function () { construirCenario('taberna'); });
  quadro();
  /* diagnostico de renderizacao no console: __mesaInfo() */
  window.__mesaInfo = function () {
    return {
      cenario: atual ? atual.chave : null,
      drawCalls: renderer.info.render.calls,
      triangulos: renderer.info.render.triangles,
      geometrias: renderer.info.memory.geometries,
      texturas: renderer.info.memory.textures,
      programas: renderer.info.programs ? renderer.info.programs.length : null
    };
  };
})();
