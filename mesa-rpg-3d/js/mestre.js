/* mestre.js — MODO MESTRE DEUS da Mesa de RPG 3D.
   Painel do mestre (cenários, props, jogadores, calculadora de encontro,
   dado secreto) + props 3D colocados no cenário + ações nos jogadores.
   A câmera livre/espectador mora no núcleo (js/app.js); aqui ficam o
   painel, os props e as regras puras (calculadora + aplicar ação na
   ficha), testáveis isoladas no Node (module.exports no fim da parte
   pura, sem DOM).
   Contrato: window.MESTRE = { iniciar(ganchos), atualizar(dt, tempo),
   colisores(), aoTrocarCenario(chave), atualizarPermissao(),
   aoEntrarMundo(), aoVoltarMenu(), receberProps(lista),
   propColocado(prop), propApagado(id), propsLimpos(),
   receberAcao(msg), fecharPainel(), painelAberto(),
   desarmarColocacao(), ferramentaProp(), limparPropsLocal(), TIPOS_PROP,
   calcularEncontro, aplicarAcaoFicha }.
   Ganchos (js/app.js): { cena, camera, canvas, avisar(texto),
   cenarioAtual(), grupoCenario(), alturaSolo(x,z,yRef),
   contem(x,z,yRef), trocarCenario(chave), podeMestre(), noMundo(),
   alternarEspectador(), ehEspectador(), pontoPertoCamera(indice),
   aplicarTeleporte(pos), posicaoCamera(),
   posicoesJogadores() -> [{x,y,z}] no cenário atual (cabeça dos
   monstros vira pro mais próximo, local, sem tráfego novo) }.
   Protocolo com o servidor (via js/multiplayer.js): mensagens novas
   usam {tipo:...} — 'modo', 'prop-colocar', 'prop-apagar',
   'props-limpar', 'acao-jogador'; chegam 'props', 'prop-colocado',
   'prop-apagado', 'props-limpos', 'acao' e presença com espectador.
   Solo: tudo funciona local, sem servidor. */
(function () {
  'use strict';

  /* ================= parte pura (sem DOM) ================= */

  /* Limiares de XP por personagem (fácil/médio/difícil/mortal) por nível
     1..20 — tabela factual padrão de construção de encontros do D&D 5e
     (Guia do Mestre). docs/analise-guia-mestre.md ainda não existia
     quando isto foi escrito; conferido pelo exemplo: 4 jogadores de
     nível 5 => 1000/2000/3000/4400. */
  var LIMIARES_XP = [
    [25, 50, 75, 100], [50, 100, 150, 200], [75, 150, 225, 400],
    [125, 250, 375, 500], [250, 500, 750, 1100], [300, 600, 900, 1400],
    [350, 750, 1100, 1700], [450, 900, 1400, 2100],
    [550, 1100, 1600, 2400], [600, 1200, 1900, 2800],
    [800, 1600, 2400, 3600], [1000, 2000, 3000, 4500],
    [1100, 2200, 3400, 5100], [1250, 2500, 3800, 5700],
    [1400, 2800, 4300, 6400], [1600, 3200, 4800, 7200],
    [2000, 3900, 5900, 8800], [2100, 4200, 6300, 9500],
    [2400, 4900, 7300, 10900], [2800, 5700, 8500, 12700]
  ];

  /* XP por Nível de Desafio (ND) — tabela factual padrão do D&D 5e. */
  var XP_POR_ND = [
    { nd: '0', xp: 10 }, { nd: '1/8', xp: 25 }, { nd: '1/4', xp: 50 },
    { nd: '1/2', xp: 100 }, { nd: '1', xp: 200 }, { nd: '2', xp: 450 },
    { nd: '3', xp: 700 }, { nd: '4', xp: 1100 }, { nd: '5', xp: 1800 },
    { nd: '6', xp: 2300 }, { nd: '7', xp: 2900 }, { nd: '8', xp: 3900 },
    { nd: '9', xp: 5000 }, { nd: '10', xp: 5900 }, { nd: '11', xp: 7200 },
    { nd: '12', xp: 8400 }, { nd: '13', xp: 10000 }, { nd: '14', xp: 11500 },
    { nd: '15', xp: 13000 }, { nd: '16', xp: 15000 }, { nd: '17', xp: 18000 },
    { nd: '18', xp: 20000 }, { nd: '19', xp: 22000 }, { nd: '20', xp: 25000 },
    { nd: '21', xp: 33000 }, { nd: '22', xp: 41000 }, { nd: '23', xp: 50000 },
    { nd: '24', xp: 62000 }, { nd: '25', xp: 75000 }, { nd: '26', xp: 90000 },
    { nd: '27', xp: 105000 }, { nd: '28', xp: 120000 },
    { nd: '29', xp: 135000 }, { nd: '30', xp: 155000 }
  ];

  function xpDoNd(nd) {
    var rotulo = String(nd == null ? '' : nd).trim();
    for (var i = 0; i < XP_POR_ND.length; i++) {
      if (XP_POR_ND[i].nd === rotulo) return XP_POR_ND[i].xp;
    }
    return 0;
  }

  /* Multiplicador do XP ajustado pelo nº de monstros (Guia do Mestre):
     1=×1, 2=×1,5, 3–6=×2, 7–10=×2,5, 11–14=×3, 15+=×4. Ajuste por
     tamanho do grupo: menos de 3 jogadores sobe um degrau (×5 no teto),
     6 ou mais desce um degrau. */
  var DEGRAUS_MULT = [1, 1.5, 2, 2.5, 3, 4, 5];
  function multiplicadorEncontro(totalMonstros, qtdJogadores) {
    var n = Math.max(0, Math.floor(Number(totalMonstros) || 0));
    var degrau;
    if (n <= 1) degrau = 0;
    else if (n === 2) degrau = 1;
    else if (n <= 6) degrau = 2;
    else if (n <= 10) degrau = 3;
    else if (n <= 14) degrau = 4;
    else degrau = 5;
    var grupo = Math.floor(Number(qtdJogadores) || 0);
    if (grupo > 0 && grupo < 3) degrau = Math.min(6, degrau + 1);
    else if (grupo >= 6) degrau = Math.max(0, degrau - 1);
    return DEGRAUS_MULT[degrau];
  }

  /* niveis: [5,5,5,5]; monstros: [{nd:'2', quantidade:3}] (aceita
     qtd no lugar de quantidade e xp direto no lugar de nd). */
  function calcularEncontro(niveis, monstros) {
    var limiares = { facil: 0, medio: 0, dificil: 0, mortal: 0 };
    var listaNiveis = (niveis || []).map(function (n) {
      return Math.max(1, Math.min(20, Math.round(Number(n) || 1)));
    });
    listaNiveis.forEach(function (nivel) {
      var linha = LIMIARES_XP[nivel - 1];
      limiares.facil += linha[0];
      limiares.medio += linha[1];
      limiares.dificil += linha[2];
      limiares.mortal += linha[3];
    });
    var xpTotal = 0;
    var totalMonstros = 0;
    (monstros || []).forEach(function (m) {
      if (!m) return;
      var qtd = Math.max(0, Math.floor(
        Number(m.quantidade != null ? m.quantidade : m.qtd) || 0));
      var xp = m.xp != null ? Math.max(0, Number(m.xp) || 0) : xpDoNd(m.nd);
      xpTotal += xp * qtd;
      totalMonstros += qtd;
    });
    var multiplicador = multiplicadorEncontro(totalMonstros, listaNiveis.length);
    var xpAjustado = Math.round(xpTotal * multiplicador);
    var dificuldade;
    if (totalMonstros === 0 || xpAjustado < limiares.facil) dificuldade = 'trivial';
    else if (xpAjustado < limiares.medio) dificuldade = 'facil';
    else if (xpAjustado < limiares.dificil) dificuldade = 'medio';
    else if (xpAjustado < limiares.mortal) dificuldade = 'dificil';
    else dificuldade = 'mortal';
    var qtdJogadores = listaNiveis.length;
    return {
      limiares: limiares,
      xpTotal: xpTotal,
      totalMonstros: totalMonstros,
      multiplicador: multiplicador,
      xpAjustado: xpAjustado,
      dificuldade: dificuldade,
      xpPorJogador: qtdJogadores > 0 ? Math.floor(xpTotal / qtdJogadores) : 0,
      qtdJogadores: qtdJogadores
    };
  }

  /* Aplica uma ação do mestre na própria ficha (puro, sem DOM):
     estado = { pvAtual, pvMax, xp, nivel }; nivelPorXp(xp) vem do
     js/dnd-dados.js. Devolve o estado novo + o que aconteceu. O PV é
     limitado pelo pvMax ATUAL: quem chama recalcula a ficha depois e,
     se o nível subiu e o pvMax cresceu, soma a diferença (é o que
     atualizarPersonagemNoMundo já faz no js/criacao.js). */
  function aplicarAcaoFicha(estado, acao, valor, nivelPorXp) {
    var pvMax = Math.max(1, Math.round(Number(estado && estado.pvMax) || 1));
    var pvAtual = Math.max(0, Math.min(pvMax,
      Math.round(Number(estado && estado.pvAtual) || 0)));
    var xp = Math.max(0, Math.round(Number(estado && estado.xp) || 0));
    var nivel = Math.max(1, Math.min(20,
      Math.round(Number(estado && estado.nivel) || 1)));
    var v = Math.max(0, Math.round(Math.abs(Number(valor) || 0)));
    var resultado = {
      pvAtual: pvAtual, pvMax: pvMax, xp: xp, nivel: nivel,
      nivelAntes: nivel, subiuNivel: false, texto: ''
    };
    if (acao === 'curar-tudo') {
      resultado.pvAtual = pvMax;
      resultado.texto = 'PV restaurado por completo (' + pvMax + '/' + pvMax + ')';
    } else if (acao === 'dano') {
      resultado.pvAtual = Math.max(0, pvAtual - v);
      resultado.texto = 'sofreu ' + v + ' de dano (PV ' +
        resultado.pvAtual + '/' + pvMax + ')';
    } else if (acao === 'cura') {
      resultado.pvAtual = Math.min(pvMax, pvAtual + v);
      resultado.texto = 'recuperou ' + v + ' PV (PV ' +
        resultado.pvAtual + '/' + pvMax + ')';
    } else if (acao === 'xp') {
      resultado.xp = xp + v;
      if (typeof nivelPorXp === 'function') {
        resultado.nivel = Math.max(nivel,
          Math.max(1, Math.min(20, nivelPorXp(resultado.xp))));
      }
      resultado.subiuNivel = resultado.nivel > nivel;
      resultado.texto = 'ganhou ' + v + ' XP' +
        (resultado.subiuNivel
          ? ' e subiu para o nível ' + resultado.nivel + '!'
          : ' (total ' + resultado.xp + ' XP)');
    }
    return resultado;
  }

  /* Cabeça do monstro vira pro jogador mais próximo (puro, testável):
     monstro {x,y,z,rot,escala,morto}, jogadores [{x,y,z}] já filtrados
     pelo cenário. Devolve yaw/pitch alvo relativos ao corpo, com
     limite natural de pescoço; sem ninguém no raio (ou morto), alvo
     zero = retorno suave à pose neutra. Frente do modelo é +z, então
     o rumo do corpo no mundo é (sin rot, cos rot). */
  function diferencaAngular(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  function alvoOlharCabeca(monstro, jogadores, opcoes) {
    opcoes = opcoes || {};
    var neutro = { yaw: 0, pitch: 0, alvo: false, distancia: Infinity };
    if (!monstro || monstro.morto || !jogadores || !jogadores.length) {
      return neutro;
    }
    var escala = monstro.escala > 0 ? monstro.escala : 1;
    var raio = opcoes.raio || Math.min(22, 11 * Math.max(1, escala * 0.85));
    var yawMax = opcoes.yawMax || 0.62;
    var pitchMax = opcoes.pitchMax || 0.34;
    var melhor = null, melhorDist = Infinity;
    for (var i = 0; i < jogadores.length; i++) {
      var j = jogadores[i];
      if (!j || !isFinite(j.x) || !isFinite(j.z)) continue;
      var d = Math.hypot(j.x - monstro.x, j.z - monstro.z);
      if (d < melhorDist) { melhorDist = d; melhor = j; }
    }
    if (!melhor || melhorDist > raio) return neutro;
    var rumo = Math.atan2(melhor.x - monstro.x, melhor.z - monstro.z);
    var yaw = diferencaAngular(rumo, monstro.rot || 0);
    yaw = Math.max(-yawMax, Math.min(yawMax, yaw));
    /* pitch: positivo = olhar pra baixo (rotation.x com frente +z).
       Cabeça ~1,95×escala acima da base; olho do jogador ~1,55. */
    var alturaCabeca = (monstro.y || 0) + 1.95 * escala;
    var dy = ((melhor.y || 0) + 1.55) - alturaCabeca;
    var pitch = Math.atan2(-dy, Math.max(0.6, melhorDist));
    pitch = Math.max(-pitchMax * 0.55, Math.min(pitchMax, pitch));
    return { yaw: yaw, pitch: pitch, alvo: true, distancia: melhorDist };
  }

  /* Os 14 tipos de prop do protocolo. solido = entra na colisão do
     jogador (círculo); raioColisao/alturaColisao alimentam o colisor. */
  var TIPOS_PROP = [
    { tipo: 'bau', nome: 'Baú', icone: '🧰', solido: true, raio: 0.55, altura: 0.85 },
    { tipo: 'barril', nome: 'Barril', icone: '🛢️', solido: true, raio: 0.42, altura: 0.9 },
    { tipo: 'caixa', nome: 'Caixa', icone: '📦', solido: true, raio: 0.52, altura: 0.75 },
    { tipo: 'tocha', nome: 'Tocha', icone: '🔥', solido: false, raio: 0.3, altura: 1.5 },
    { tipo: 'fogueira', nome: 'Fogueira', icone: '🏕️', solido: false, raio: 0.7, altura: 0.8 },
    { tipo: 'placa', nome: 'Placa', icone: '🪧', solido: false, raio: 0.4, altura: 1.6 },
    { tipo: 'pedra', nome: 'Pedra', icone: '🪨', solido: true, raio: 0.62, altura: 0.9 },
    { tipo: 'arvore', nome: 'Árvore', icone: '🌳', solido: true, raio: 0.45, altura: 3.2 },
    { tipo: 'tenda', nome: 'Tenda', icone: '⛺', solido: false, raio: 1.0, altura: 1.5 },
    { tipo: 'mesa', nome: 'Mesa', icone: '🪑', solido: true, raio: 0.75, altura: 0.85 },
    { tipo: 'cadeira', nome: 'Cadeira', icone: '💺', solido: false, raio: 0.35, altura: 0.95 },
    { tipo: 'portal', nome: 'Portal', icone: '🌀', solido: false, raio: 1.1, altura: 2.4 },
    { tipo: 'armadilha', nome: 'Armadilha', icone: '⚠️', solido: false, raio: 0.6, altura: 0.3 },
    { tipo: 'tesouro', nome: 'Tesouro', icone: '💰', solido: false, raio: 0.65, altura: 0.7 },
    /* monstro da biblioteca: colocado pela aba Monstros, não pela paleta;
       raio/altura reais vêm do tamanho (ver escalaMonstro) */
    { tipo: 'monstro', nome: 'Monstro', icone: '👹', solido: true, raio: 0.5, altura: 1.8, oculta: true }
  ];
  function definicaoProp(tipo) {
    for (var i = 0; i < TIPOS_PROP.length; i++) {
      if (TIPOS_PROP[i].tipo === tipo) return TIPOS_PROP[i];
    }
    return null;
  }

  /* Fora do navegador (harness no Node): exporta só a parte pura. */
  if (typeof window === 'undefined') {
    if (typeof module !== 'undefined' && module.exports) {
      module.exports = {
        LIMIARES_XP: LIMIARES_XP, XP_POR_ND: XP_POR_ND, xpDoNd: xpDoNd,
        multiplicadorEncontro: multiplicadorEncontro,
        calcularEncontro: calcularEncontro,
        aplicarAcaoFicha: aplicarAcaoFicha,
        alvoOlharCabeca: alvoOlharCabeca,
        TIPOS_PROP: TIPOS_PROP, definicaoProp: definicaoProp
      };
    }
    return;
  }

  /* ================= estado do cliente ================= */
  var ganchos = null;
  var props = {};            // id -> { dados, grupo, animados, luz }
  var grupoProps = null;     // THREE.Group com todos os props
  var marcador = null;       // anel de prévia da colocação
  var tipoSelecionado = null; // tipo armado p/ colocar, 'apagar' ou null
  var rotProximo = 0;        // rotação (rad) do próximo prop
  var colisoresCache = [];
  var luzesProps = 0;
  var MAX_LUZES_PROPS = 8;   // PointLight é caro: além disso, só emissivo
  var painelAbertoFlag = false;
  var abaAtual = 'props';
  var niveisManuais = false; // calculadora: mestre editou os níveis na mão
  var monstrosEncontro = [{ nd: '2', quantidade: 3 }];
  var dadoSecreto = null;    // { formula, total, detalhe, revelado }
  var historicoSecreto = [];
  var cliqueCanvas = null;   // { x, y, tempo, id } p/ separar clique de arrasto
  var ultimoMovimentoMarcador = 0;
  var monstroArmado = null;   // monstro da biblioteca pronto p/ colocar
  var monstroFicha = null;    // monstro aberto na ficha rápida
  var monstroTamanho = null;  // tamanho escolhido pelo mestre (padrão: o do livro)

  function $(id) { return document.getElementById(id); }
  function avisar(texto) {
    if (ganchos && ganchos.avisar) ganchos.avisar(texto);
  }
  function podeMestre() {
    return !!(ganchos && ganchos.podeMestre && ganchos.podeMestre());
  }
  function noMundo() {
    return !!(ganchos && ganchos.noMundo && ganchos.noMundo());
  }
  function cenarioAtual() {
    return (ganchos && ganchos.cenarioAtual) ? ganchos.cenarioAtual() : 'taberna';
  }
  function numeroSeguro(v, padrao) {
    var n = Number(v);
    return isFinite(n) ? n : padrao;
  }
  function formatarNumero(n) {
    return Number(n || 0).toLocaleString('pt-BR');
  }
  /* pseudo-aleatório determinístico pelo id: o mesmo prop nasce igual
     em todos os clientes (moedas do tesouro, pedras da fogueira...) */
  function sementeDe(texto) {
    var h = 2166136261;
    var s = String(texto || 'prop');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 15), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }

  /* ================= construção 3D dos props =================
     Primitivas no estilo do jogo (util.mat fosco + flat shading).
     Cada construtor devolve { grupo, animados: [{obj, tipo, fase}] };
     tipos de animação: 'chama' (flicker de escala), 'girar' (rotation.z),
     'girar-y', 'flutuar' (sobe/desce), 'brilho' (pulso de escala),
     'luz' (flicker de intensidade). */
  function mat(cor, opcoes) { return window.util.mat(cor, opcoes); }

  function peca(geometria, material, x, y, z) {
    var mesh = new THREE.Mesh(geometria, material);
    mesh.position.set(x || 0, y || 0, z || 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
  function caixa(largura, altura, profundidade, cor, x, y, z, opcoes) {
    return peca(new THREE.BoxGeometry(largura, altura, profundidade),
      mat(cor, opcoes), x, y, z);
  }
  function cilindro(rTopo, rBase, altura, cor, x, y, z, opcoes, segmentos) {
    return peca(new THREE.CylinderGeometry(rTopo, rBase, altura,
      segmentos || 12), mat(cor, opcoes), x, y, z);
  }
  function esfera(raio, cor, x, y, z, opcoes) {
    return peca(new THREE.SphereGeometry(raio, 12, 10),
      mat(cor, opcoes), x, y, z);
  }
  function cone(raio, altura, cor, x, y, z, opcoes, segmentos) {
    return peca(new THREE.ConeGeometry(raio, altura, segmentos || 10),
      mat(cor, opcoes), x, y, z);
  }
  var MAT_CHAMA_FORA = null;
  var MAT_CHAMA_DENTRO = null;
  function chama(raio, altura, x, y, z, animados, fase) {
    if (!MAT_CHAMA_FORA) {
      MAT_CHAMA_FORA = new THREE.MeshBasicMaterial({
        color: 0xff7a26, transparent: true, opacity: 0.82,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
      MAT_CHAMA_DENTRO = new THREE.MeshBasicMaterial({
        color: 0xffd23e, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
    }
    var grupo = new THREE.Group();
    grupo.position.set(x, y, z);
    var fora = new THREE.Mesh(new THREE.ConeGeometry(raio, altura, 9),
      MAT_CHAMA_FORA);
    fora.position.y = altura / 2;
    var dentro = new THREE.Mesh(
      new THREE.ConeGeometry(raio * 0.55, altura * 0.62, 8), MAT_CHAMA_DENTRO);
    dentro.position.y = altura * 0.31;
    grupo.add(fora);
    grupo.add(dentro);
    animados.push({ obj: grupo, tipo: 'chama', fase: fase || 0 });
    return grupo;
  }
  function luzProp(cor, intensidade, alcance, x, y, z, animados, fase) {
    if (luzesProps >= MAX_LUZES_PROPS) return null;
    luzesProps++;
    var luz = new THREE.PointLight(cor, intensidade, alcance, 1.6);
    luz.position.set(x, y, z);
    luz.userData.intensidadeBase = intensidade;
    animados.push({ obj: luz, tipo: 'luz', fase: fase || 0 });
    return luz;
  }

  var CONSTRUTORES = {
    bau: function (dados, animados) {
      var g = new THREE.Group();
      var madeira = 0x6b4423, madeiraEscura = 0x4a2c15;
      g.add(caixa(0.95, 0.5, 0.62, madeira, 0, 0.27, 0));
      var tampa = cilindro(0.32, 0.32, 0.95, madeiraEscura, 0, 0.52, 0, null, 14);
      tampa.rotation.z = Math.PI / 2;
      tampa.scale.set(1, 1, 0.97);
      g.add(tampa);
      [-0.32, 0.32].forEach(function (x) {
        g.add(caixa(0.09, 0.56, 0.66, 0x2e2a33, x, 0.28, 0,
          { metalness: 0.65, roughness: 0.45 }));
        var arco = peca(new THREE.TorusGeometry(0.33, 0.035, 8, 16, Math.PI),
          mat(0x2e2a33, { metalness: 0.65, roughness: 0.45 }), x, 0.52, 0);
        arco.rotation.y = Math.PI / 2;
        g.add(arco);
      });
      /* fechadura dourada na frente (+z) */
      g.add(caixa(0.17, 0.22, 0.05, 0xd9a441, 0, 0.46, 0.33,
        { metalness: 0.8, roughness: 0.3, emissive: 0x664d12, emissiveIntensity: 0.5 }));
      var buraco = cilindro(0.035, 0.035, 0.03, 0x1a1208, 0, 0.47, 0.36);
      buraco.rotation.x = Math.PI / 2;
      g.add(buraco);
      [-0.4, 0.4].forEach(function (x) {
        [-0.24, 0.24].forEach(function (z) {
          g.add(caixa(0.12, 0.08, 0.12, madeiraEscura, x, 0.04, z));
        });
      });
      return g;
    },
    barril: function (dados, animados) {
      var g = new THREE.Group();
      var corpo = cilindro(0.33, 0.33, 0.88, 0x7a5230, 0, 0.44, 0, null, 14);
      corpo.scale.set(1.12, 1, 1.12); /* barriga do barril (aproximação) */
      g.add(corpo);
      g.add(cilindro(0.31, 0.31, 0.05, 0x9a6b3f, 0, 0.9, 0, null, 14));
      [0.14, 0.44, 0.74].forEach(function (y, i) {
        var aro = peca(new THREE.TorusGeometry(i === 1 ? 0.385 : 0.365,
          0.028, 8, 22), mat(0x33303a, { metalness: 0.7, roughness: 0.4 }),
          0, y, 0);
        aro.rotation.x = Math.PI / 2;
        g.add(aro);
      });
      return g;
    },
    caixa: function (dados, animados) {
      var g = new THREE.Group();
      g.add(caixa(0.74, 0.74, 0.74, 0x8a6136, 0, 0.37, 0));
      var viga = 0x5f3f20;
      [-0.34, 0.34].forEach(function (x) {
        [-0.34, 0.34].forEach(function (z) {
          g.add(caixa(0.1, 0.78, 0.1, viga, x, 0.39, z));
        });
      });
      [0.06, 0.7].forEach(function (y) {
        g.add(caixa(0.78, 0.1, 0.78, viga, 0, y, 0));
      });
      var cruz = caixa(0.95, 0.11, 0.04, viga, 0, 0.38, 0.39);
      cruz.rotation.z = 0.72;
      g.add(cruz);
      var cruz2 = caixa(0.95, 0.11, 0.04, viga, 0, 0.38, 0.39);
      cruz2.rotation.z = -0.72;
      g.add(cruz2);
      return g;
    },
    tocha: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var base = cilindro(0.16, 0.2, 0.12, 0x4c4a52, 0, 0.06, 0, null, 10);
      g.add(base);
      var cabo = cilindro(0.035, 0.045, 1.25, 0x5a3a1e, 0.05, 0.68, 0);
      cabo.rotation.z = -0.09;
      g.add(cabo);
      var cabeca = cilindro(0.085, 0.06, 0.24, 0x3a2412, 0.11, 1.34, 0, null, 10);
      cabeca.rotation.z = -0.09;
      g.add(cabeca);
      g.add(chama(0.13, 0.42, 0.12, 1.44, 0, animados, aleatorio() * 6));
      var luz = luzProp(0xff8c3a, 14, 9, 0.12, 1.6, 0, animados, aleatorio() * 6);
      if (luz) g.add(luz);
      return g;
    },
    fogueira: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var i, angulo;
      for (i = 0; i < 9; i++) {
        angulo = (i / 9) * Math.PI * 2;
        var pedra = peca(new THREE.DodecahedronGeometry(0.15 + aleatorio() * 0.07),
          mat(0x6d6a72), Math.cos(angulo) * 0.58, 0.1, Math.sin(angulo) * 0.58);
        pedra.rotation.set(aleatorio() * 3, aleatorio() * 3, aleatorio() * 3);
        g.add(pedra);
      }
      for (i = 0; i < 5; i++) {
        angulo = (i / 5) * Math.PI * 2 + 0.4;
        var tronco = cilindro(0.055, 0.07, 0.85, 0x4a2e16,
          Math.cos(angulo) * 0.2, 0.13, Math.sin(angulo) * 0.2);
        tronco.rotation.z = Math.PI / 2 - 0.35;
        tronco.rotation.y = -angulo;
        g.add(tronco);
      }
      for (i = 0; i < 7; i++) {
        var brasa = esfera(0.045, 0xff5a1e,
          (aleatorio() - 0.5) * 0.5, 0.07, (aleatorio() - 0.5) * 0.5,
          { emissive: 0xff4400, emissiveIntensity: 1.6 });
        brasa.castShadow = false;
        g.add(brasa);
      }
      g.add(chama(0.34, 0.85, 0, 0.16, 0, animados, aleatorio() * 6));
      g.add(chama(0.2, 0.6, 0.16, 0.14, 0.1, animados, aleatorio() * 6));
      g.add(chama(0.18, 0.52, -0.15, 0.14, -0.08, animados, aleatorio() * 6));
      var luz = luzProp(0xff7a2e, 22, 12, 0, 0.8, 0, animados, aleatorio() * 6);
      if (luz) g.add(luz);
      return g;
    },
    placa: function (dados, animados) {
      var g = new THREE.Group();
      [-0.55, 0.55].forEach(function (x) {
        g.add(cilindro(0.045, 0.055, 1.35, 0x54371c, x, 0.67, 0));
      });
      var tabua = window.util.placa(
        String(dados.texto || '✦').slice(0, 60),
        { largura: 1.55, altura: 0.52 });
      tabua.position.set(0, 1.18, 0);
      g.add(tabua);
      var telhado = caixa(1.7, 0.06, 0.34, 0x6e1420, 0, 1.52, 0);
      telhado.rotation.z = 0.05;
      g.add(telhado);
      return g;
    },
    pedra: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var maior = peca(new THREE.DodecahedronGeometry(0.58), mat(0x77727c),
        0, 0.38, 0);
      maior.scale.set(1.15, 0.82, 1);
      maior.rotation.y = aleatorio() * 3;
      g.add(maior);
      var menor = peca(new THREE.DodecahedronGeometry(0.3), mat(0x655f6b),
        0.52, 0.18, 0.3);
      menor.rotation.set(1, aleatorio() * 3, 0.4);
      g.add(menor);
      var musgo = esfera(0.2, 0x4d7a3a, -0.25, 0.72, 0.18);
      musgo.scale.set(1.3, 0.35, 1);
      g.add(musgo);
      return g;
    },
    arvore: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var tronco = cilindro(0.16, 0.3, 1.7, 0x5a3d22, 0, 0.85, 0, null, 9);
      g.add(tronco);
      [0.7, 2.4, 4.2].forEach(function (angulo) {
        var galho = cilindro(0.05, 0.09, 0.9, 0x5a3d22,
          Math.cos(angulo) * 0.35, 1.75, Math.sin(angulo) * 0.35);
        galho.rotation.z = Math.cos(angulo) * 0.8;
        galho.rotation.x = -Math.sin(angulo) * 0.8;
        g.add(galho);
      });
      var verdes = [0x2f6b33, 0x3a7d3c, 0x27602c];
      [[0, 2.55, 0, 1.05], [0.62, 2.1, 0.25, 0.72], [-0.6, 2.2, -0.2, 0.78],
       [0.1, 2.15, -0.6, 0.66], [-0.15, 3.15, 0.1, 0.7]].forEach(function (p, i) {
        var copa = peca(new THREE.IcosahedronGeometry(p[3], 1),
          mat(verdes[i % verdes.length]), p[0], p[1], p[2]);
        g.add(copa);
      });
      for (var i = 0; i < 6; i++) {
        var a = aleatorio() * Math.PI * 2;
        var maca = esfera(0.06, 0xc22430,
          Math.cos(a) * (0.7 + aleatorio() * 0.4),
          1.9 + aleatorio() * 0.9, Math.sin(a) * (0.7 + aleatorio() * 0.4));
        maca.castShadow = false;
        g.add(maca);
      }
      return g;
    },
    tenda: function (dados, animados) {
      var g = new THREE.Group();
      /* prisma triangular: cilindro de 3 lados deitado (ápice pra cima) */
      var corpo = peca(new THREE.CylinderGeometry(0.98, 0.98, 1.9, 3),
        mat(0xb99a68), 0, 0.49, 0);
      corpo.rotation.x = -Math.PI / 2;
      g.add(corpo);
      var faixa = peca(new THREE.CylinderGeometry(1.0, 1.0, 0.22, 3),
        mat(0x981415), 0, 0.5, 0.72);
      faixa.rotation.x = -Math.PI / 2;
      g.add(faixa);
      /* porta triangular escura na frente (+z) */
      var forma = new THREE.Shape();
      forma.moveTo(-0.42, 0);
      forma.lineTo(0.42, 0);
      forma.lineTo(0, 0.95);
      forma.closePath();
      var porta = new THREE.Mesh(new THREE.ShapeGeometry(forma),
        mat(0x241610));
      porta.position.set(0, 0.02, 0.96);
      g.add(porta);
      var mastro = cilindro(0.03, 0.03, 0.75, 0x54371c, 0, 1.75, 0.6);
      g.add(mastro);
      var bandeira = caixa(0.42, 0.24, 0.02, 0xe0342f, 0.22, 1.98, 0.6);
      g.add(bandeira);
      animados.push({ obj: bandeira, tipo: 'brilho', fase: 1.3 });
      return g;
    },
    mesa: function (dados, animados) {
      var g = new THREE.Group();
      g.add(caixa(1.5, 0.09, 0.95, 0x7a5230, 0, 0.78, 0));
      g.add(caixa(1.34, 0.12, 0.8, 0x5f3f20, 0, 0.68, 0));
      [-0.64, 0.64].forEach(function (x) {
        [-0.36, 0.36].forEach(function (z) {
          g.add(caixa(0.1, 0.74, 0.1, 0x54371c, x, 0.37, z));
        });
      });
      var mapa = caixa(0.62, 0.015, 0.44, 0xe8d9b0, -0.22, 0.84, 0.05);
      mapa.rotation.y = 0.28;
      g.add(mapa);
      var caneca = cilindro(0.055, 0.045, 0.13, 0x9a9aa2, 0.48, 0.9, -0.2,
        { metalness: 0.6, roughness: 0.4 }, 10);
      g.add(caneca);
      var vela = cilindro(0.035, 0.04, 0.16, 0xf2e6c8, 0.55, 0.91, 0.28, null, 8);
      g.add(vela);
      g.add(chama(0.035, 0.12, 0.55, 1.0, 0.28, animados, 2.1));
      return g;
    },
    cadeira: function (dados, animados) {
      var g = new THREE.Group();
      g.add(caixa(0.48, 0.06, 0.46, 0x7a5230, 0, 0.47, 0));
      [-0.19, 0.19].forEach(function (x) {
        [-0.18, 0.18].forEach(function (z) {
          g.add(caixa(0.06, 0.47, 0.06, 0x54371c, x, 0.23, z));
        });
        g.add(caixa(0.06, 0.62, 0.06, 0x54371c, x, 0.8, -0.2));
      });
      [0.78, 0.98].forEach(function (y) {
        g.add(caixa(0.46, 0.11, 0.045, 0x6b4423, 0, y, -0.2));
      });
      return g;
    },
    portal: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var anel = peca(new THREE.TorusGeometry(1.05, 0.09, 10, 36),
        mat(0x7a3fd1, { emissive: 0x8a4dff, emissiveIntensity: 1.5,
          metalness: 0.3, roughness: 0.35 }), 0, 1.35, 0);
      g.add(anel);
      animados.push({ obj: anel, tipo: 'girar', fase: 0 });
      /* disco interno com espiral desenhada em canvas */
      var textura = window.util.texturaCanvas(256, 256, function (ctx, w, h) {
        ctx.clearRect(0, 0, w, h);
        var grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
        grad.addColorStop(0, 'rgba(230,210,255,0.95)');
        grad.addColorStop(0.45, 'rgba(150,90,255,0.65)');
        grad.addColorStop(1, 'rgba(80,30,180,0.12)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(128, 128, 126, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,240,255,0.75)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (var t = 0; t < Math.PI * 7; t += 0.12) {
          var r = 6 + t * 5.4;
          var x = 128 + Math.cos(t) * r;
          var y = 128 + Math.sin(t) * r;
          if (t === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      var materialDisco = new THREE.MeshBasicMaterial({
        map: textura, transparent: true, opacity: 0.88,
        blending: THREE.AdditiveBlending, depthWrite: false,
        side: THREE.DoubleSide
      });
      materialDisco.userData.descartavel = true;
      var disco = new THREE.Mesh(new THREE.CircleGeometry(0.98, 32),
        materialDisco);
      disco.position.set(0, 1.35, 0);
      g.add(disco);
      animados.push({ obj: disco, tipo: 'girar', fase: 0, velocidade: -0.9 });
      /* pedras rúnicas na base + faíscas orbitando */
      [-0.85, 0.85].forEach(function (x) {
        var pedra = peca(new THREE.DodecahedronGeometry(0.34), mat(0x4c4457),
          x, 0.24, 0);
        pedra.scale.y = 1.25;
        g.add(pedra);
        var runa = esfera(0.055, 0xb98aff, x, 0.42, 0.3,
          { emissive: 0x9a5cff, emissiveIntensity: 2 });
        runa.castShadow = false;
        g.add(runa);
      });
      var orbitas = new THREE.Group();
      orbitas.position.set(0, 1.35, 0);
      for (var i = 0; i < 7; i++) {
        var a = (i / 7) * Math.PI * 2;
        var faisca = esfera(0.045, 0xd8bcff,
          Math.cos(a) * 1.22, Math.sin(a) * 1.22, 0,
          { emissive: 0xa06bff, emissiveIntensity: 2.2 });
        faisca.castShadow = false;
        orbitas.add(faisca);
      }
      g.add(orbitas);
      animados.push({ obj: orbitas, tipo: 'girar', fase: 0, velocidade: 1.4 });
      var luz = luzProp(0x9a5cff, 18, 11, 0, 1.4, 0, animados, aleatorio() * 6);
      if (luz) g.add(luz);
      return g;
    },
    armadilha: function (dados, animados) {
      var g = new THREE.Group();
      var discoMat = new THREE.MeshBasicMaterial({
        color: 0xe0342f, transparent: true, opacity: 0.34,
        depthWrite: false, side: THREE.DoubleSide
      });
      discoMat.userData.descartavel = true;
      var disco = new THREE.Mesh(new THREE.CircleGeometry(0.58, 26), discoMat);
      disco.rotation.x = -Math.PI / 2;
      disco.position.y = 0.03;
      g.add(disco);
      var anel = peca(new THREE.TorusGeometry(0.58, 0.03, 8, 30),
        mat(0xe0342f, { emissive: 0xb01010, emissiveIntensity: 1.1 }), 0, 0.04, 0);
      anel.rotation.x = Math.PI / 2;
      anel.castShadow = false;
      g.add(anel);
      for (var i = 0; i < 7; i++) {
        var a = (i / 7) * Math.PI * 2;
        var espinho = cone(0.05, 0.3, 0xb9bcc4,
          Math.cos(a) * 0.34, 0.15, Math.sin(a) * 0.34,
          { metalness: 0.75, roughness: 0.35 }, 7);
        espinho.rotation.z = Math.cos(a) * 0.35;
        espinho.rotation.x = -Math.sin(a) * 0.35;
        g.add(espinho);
      }
      g.add(cone(0.06, 0.38, 0xd6d9e0, 0, 0.19, 0,
        { metalness: 0.75, roughness: 0.35 }, 7));
      /* "!" flutuante — só o mestre vê a armadilha inteira */
      var textura = window.util.texturaCanvas(128, 128, function (ctx) {
        ctx.clearRect(0, 0, 128, 128);
        ctx.beginPath();
        ctx.arc(64, 64, 54, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(120,8,10,0.92)';
        ctx.fill();
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#e8c98f';
        ctx.stroke();
        ctx.fillStyle = '#fff3d9';
        ctx.font = '800 76px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', 64, 68);
      });
      var spriteMat = new THREE.SpriteMaterial({
        map: textura, transparent: true, depthWrite: false
      });
      spriteMat.userData.descartavel = true;
      var aviso = new THREE.Sprite(spriteMat);
      aviso.scale.set(0.55, 0.55, 1);
      aviso.position.set(0, 1.05, 0);
      aviso.userData.yBase = 1.05;
      g.add(aviso);
      animados.push({ obj: aviso, tipo: 'flutuar', fase: 0 });
      return g;
    },
    tesouro: function (dados, animados, aleatorio) {
      var g = new THREE.Group();
      var monte = esfera(0.55, 0xc9972f, 0, 0.05, 0,
        { metalness: 0.55, roughness: 0.38,
          emissive: 0x6b4a08, emissiveIntensity: 0.45 });
      monte.scale.set(1.15, 0.5, 1.15);
      g.add(monte);
      var ouro = { metalness: 0.85, roughness: 0.25,
        emissive: 0x8a5f0a, emissiveIntensity: 0.55 };
      for (var i = 0; i < 16; i++) {
        var a = aleatorio() * Math.PI * 2;
        var r = aleatorio() * 0.5;
        var moeda = cilindro(0.07, 0.07, 0.018, 0xf0c040,
          Math.cos(a) * r, 0.3 - r * 0.32 + aleatorio() * 0.05,
          Math.sin(a) * r, ouro, 12);
        moeda.rotation.set(aleatorio() * 0.7 - 0.35, aleatorio() * 3,
          aleatorio() * 0.7 - 0.35);
        moeda.castShadow = false;
        g.add(moeda);
      }
      var gemas = [0xe0342f, 0x2fae5f, 0x3a7bd5, 0x9a5cff];
      for (var j = 0; j < 5; j++) {
        var ga = aleatorio() * Math.PI * 2;
        var gr = 0.15 + aleatorio() * 0.35;
        var gema = peca(new THREE.OctahedronGeometry(0.075),
          mat(gemas[j % gemas.length],
            { emissive: gemas[j % gemas.length], emissiveIntensity: 0.9,
              roughness: 0.2 }),
          Math.cos(ga) * gr, 0.34 - gr * 0.3, Math.sin(ga) * gr);
        gema.castShadow = false;
        g.add(gema);
      }
      /* cálice tombado */
      var calice = new THREE.Group();
      calice.position.set(0.45, 0.12, 0.35);
      calice.rotation.z = 1.9;
      calice.add(cilindro(0.11, 0.05, 0.17, 0xf0c040, 0, 0.14, 0, ouro, 12));
      calice.add(cilindro(0.025, 0.025, 0.1, 0xd9a441, 0, 0.0, 0, ouro, 8));
      calice.add(cilindro(0.08, 0.09, 0.03, 0xd9a441, 0, -0.06, 0, ouro, 12));
      g.add(calice);
      for (var k = 0; k < 4; k++) {
        var brilho = esfera(0.035, 0xffe9a8,
          (aleatorio() - 0.5) * 0.8, 0.55 + aleatorio() * 0.3,
          (aleatorio() - 0.5) * 0.8,
          { emissive: 0xffd23e, emissiveIntensity: 2.4 });
        brilho.castShadow = false;
        brilho.userData.yBase = brilho.position.y;
        g.add(brilho);
        animados.push({ obj: brilho, tipo: 'flutuar', fase: k * 1.7 });
      }
      var luz = luzProp(0xffc95e, 8, 6, 0, 0.7, 0, animados, aleatorio() * 6);
      if (luz) g.add(luz);
      return g;
    }
  };

  /* ================= monstro na cena (biblioteca) =================
     Boneco genérico por tipo/tamanho (sem arte copiada): silhueta e cor
     por categoria, escala pelo tamanho, placa com nome + barra de PV. */
  var ESCALA_TAMANHO = { 'Miúdo': 0.45, 'Pequeno': 0.75, 'Médio': 1,
    'Grande': 1.55, 'Enorme': 2.3, 'Imenso': 3.4 };
  var COR_TIPO = { 'Aberração': 0x7a4fd1, 'Besta': 0x8a6b4a,
    'Celestial': 0xf2e3b8, 'Constructo': 0x8d929e, 'Corruptor': 0xa8232a,
    'Dragão': 0xb03a2e, 'Elemental': 0x3a9ad5, 'Fada': 0x7fd18a,
    'Gigante': 0xc9a06b, 'Humanoide': 0x5f7a4a, 'Limo': 0x4fd18a,
    'Monstruosidade': 0x6b4a7a, 'Morto-vivo': 0xb8bfae, 'Planta': 0x3a7d3c };
  function escalaMonstro(dados) {
    return ESCALA_TAMANHO[dados.tamanho] || 1;
  }
  function placaMonstro(dados, alturaModelo) {
    var pv = Math.max(0, dados.pv || 0);
    var pvMax = Math.max(1, dados.pvMax || pv || 1);
    var frac = Math.max(0, Math.min(1, pv / pvMax));
    var textura = window.util.texturaCanvas(512, 160, function (ctx) {
      ctx.clearRect(0, 0, 512, 160);
      ctx.fillStyle = 'rgba(16,6,8,0.82)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(56, 8, 400, 104, 22);
      else ctx.rect(56, 8, 400, 104);
      ctx.fill();
      ctx.strokeStyle = 'rgba(232,201,143,0.85)';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#fff3d9';
      ctx.font = '800 40px Inter, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      var nome = String(dados.nome || 'Monstro');
      if (nome.length > 22) nome = nome.slice(0, 21) + '…';
      ctx.fillText(pv <= 0 ? '💀 ' + nome : nome, 256, 44);
      /* barra de PV */
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(96, 76, 320, 22);
      ctx.fillStyle = frac > 0.5 ? '#3fae5f' : frac > 0.25 ? '#e0a32f' : '#e0342f';
      ctx.fillRect(96, 76, 320 * frac, 22);
      ctx.fillStyle = '#fff3d9';
      ctx.font = '700 26px Inter, system-ui, sans-serif';
      ctx.fillText('PV ' + pv + '/' + pvMax, 256, 88);
    });
    var material = new THREE.SpriteMaterial({
      map: textura, transparent: true, depthWrite: false });
    material.userData.descartavel = true;
    var sprite = new THREE.Sprite(material);
    var e = escalaMonstro(dados);
    sprite.scale.set(2.1 * Math.min(1.6, e), 0.66 * Math.min(1.6, e), 1);
    sprite.position.y = (alturaModelo || 1.9) * e + 0.42;
    return sprite;
  }
  function construtorMonstro(dados, animados) {
    var g = new THREE.Group();
    var e = escalaMonstro(dados);
    var morto = (dados.pv || 0) <= 0;
    var corpo = new THREE.Group();
    /* modelo próprio da família (js/monstros-modelos.js): dragão,
       besouro, esqueleto, goblin... cada um com sua estrutura */
    var familia = { altura: 1.9 };
    if (window.MONSTROS_MODELOS) {
      familia = window.MONSTROS_MODELOS.construir(corpo, dados);
    }
    corpo.scale.set(e, e, e);
    if (morto) {
      corpo.rotation.x = -Math.PI / 2.15;
      corpo.position.y = 0.32 * e;
      corpo.traverse(function (obj) {
        if (obj.material && obj.material.color) {
          obj.material = obj.material.clone();
          obj.material.color.multiplyScalar(0.55);
          obj.material.userData.descartavel = true;
        }
      });
    }
    g.add(corpo);
    var anel = peca(new THREE.TorusGeometry(0.62 * e, 0.035, 8, 30),
      mat(0xe0342f, { emissive: 0xb01010, emissiveIntensity: 0.9 }), 0, 0.04, 0);
    anel.rotation.x = Math.PI / 2;
    anel.castShadow = false;
    g.add(anel);
    g.add(placaMonstro(dados, familia.altura));
    animados.push({ obj: corpo, tipo: 'monstro-respiro', fase: Math.random() * 6,
      yBase: corpo.position.y, morto: morto });
    /* cabeça/pescoço que vira pro jogador mais próximo (modelo expõe
       o pivô em userData.cabecaOlhar; hoje o dragão). Local em cada
       cliente, a partir das posições já sincronizadas — sem rede nova. */
    var olhar = corpo.userData && corpo.userData.cabecaOlhar;
    if (olhar && olhar.grupo) {
      animados.push({ obj: olhar.grupo, tipo: 'monstro-olhar',
        yawMax: olhar.yawMax, pitchMax: olhar.pitchMax,
        yawAtual: 0, pitchAtual: 0, morto: morto });
    }
    return g;
  }

  /* ================= props: guardar, mostrar, apagar ================= */
  function garantirGrupoProps() {
    if (!grupoProps && ganchos && ganchos.cena) {
      grupoProps = new THREE.Group();
      grupoProps.name = 'props-do-mestre';
      ganchos.cena.add(grupoProps);
    }
    return grupoProps;
  }

  function propVisivel(registro) {
    if (registro.dados.cenario && registro.dados.cenario !== cenarioAtual()) {
      return false;
    }
    /* armadilha é segredo do mestre: jogador nunca vê (o servidor nem
       manda; se mandar, aqui esconde do mesmo jeito) */
    if (registro.dados.tipo === 'armadilha' && !podeMestre()) return false;
    return true;
  }
  function atualizarVisibilidadeProps() {
    Object.keys(props).forEach(function (id) {
      props[id].grupo.visible = propVisivel(props[id]);
    });
    reconstruirColisores();
  }
  function reconstruirColisores() {
    colisoresCache = [];
    Object.keys(props).forEach(function (id) {
      var registro = props[id];
      var def = definicaoProp(registro.dados.tipo);
      if (!def || !def.solido) return;
      if (registro.dados.cenario &&
          registro.dados.cenario !== cenarioAtual()) return;
      var escala = registro.dados.tipo === 'monstro'
        ? escalaMonstro(registro.dados) : 1;
      colisoresCache.push({
        x: registro.dados.x, z: registro.dados.z,
        raio: def.raio * escala,
        yMin: registro.dados.y - 0.4,
        yMax: registro.dados.y + def.altura * escala
      });
    });
  }

  function descartarProp(registro) {
    if (grupoProps) grupoProps.remove(registro.grupo);
    registro.grupo.traverse(function (obj) {
      if (obj.isPointLight) luzesProps = Math.max(0, luzesProps - 1);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        (Array.isArray(obj.material) ? obj.material : [obj.material])
          .forEach(function (m) {
            /* materiais do util.mat são cacheados/compartilhados:
               só os marcados descartáveis (placa, portal, armadilha) */
            if (m.userData && m.userData.descartavel) {
              if (m.map) m.map.dispose();
              m.dispose();
            }
          });
      }
    });
  }

  function normalizarProp(bruto) {
    if (!bruto || !definicaoProp(bruto.tipo)) return null;
    var dados = {
      id: String(bruto.id || ('p' + Date.now().toString(36) +
        Math.floor(Math.random() * 1e6).toString(36))),
      tipo: bruto.tipo,
      x: numeroSeguro(bruto.x, 0),
      y: numeroSeguro(bruto.y, 0),
      z: numeroSeguro(bruto.z, 0),
      rot: numeroSeguro(bruto.rot, 0),
      texto: bruto.texto != null ? String(bruto.texto).slice(0, 60) : undefined,
      /* cenario é campo extra nosso (o protocolo não lista): se o
         servidor repassar, o prop só aparece no cenário dele; se
         tirar, assumimos o cenário atual ao receber */
      cenario: bruto.cenario || cenarioAtual()
    };
    if (bruto.tipo === 'monstro') {
      var pvMax = Math.max(1, Math.min(9999,
        Math.round(numeroSeguro(bruto.pvMax, 1))));
      dados.nome = String(bruto.nome || 'Monstro').slice(0, 60);
      dados.pvMax = pvMax;
      dados.pv = Math.max(0, Math.min(pvMax,
        Math.round(numeroSeguro(bruto.pv, pvMax))));
      dados.tamanho = ESCALA_TAMANHO[bruto.tamanho] ? bruto.tamanho : 'Médio';
      dados.tipoCriatura = COR_TIPO[bruto.tipoCriatura]
        ? bruto.tipoCriatura : 'Monstruosidade';
      dados.nd = String(bruto.nd || '').slice(0, 8);
    }
    return dados;
  }

  function adicionarProp(bruto) {
    var dados = normalizarProp(bruto);
    if (!dados || !garantirGrupoProps()) return null;
    var existente = props[dados.id];
    if (existente) {
      var d = existente.dados;
      if (d.tipo === dados.tipo && d.x === dados.x && d.y === dados.y &&
          d.z === dados.z && d.rot === dados.rot &&
          d.texto === dados.texto && d.cenario === dados.cenario &&
          d.nome === dados.nome && d.pv === dados.pv &&
          d.pvMax === dados.pvMax && d.tamanho === dados.tamanho &&
          d.tipoCriatura === dados.tipoCriatura && d.nd === dados.nd) {
        return existente; // eco do servidor do que eu mesmo coloquei
      }
      removerPropLocal(dados.id);
    }
    var animados = [];
    var grupo = dados.tipo === 'monstro'
      ? construtorMonstro(dados, animados)
      : CONSTRUTORES[dados.tipo](dados, animados, sementeDe(dados.id));
    grupo.position.set(dados.x, dados.y, dados.z);
    grupo.rotation.y = dados.rot;
    grupo.userData.propId = dados.id;
    grupo.traverse(function (obj) { obj.userData.propId = dados.id; });
    grupoProps.add(grupo);
    var registro = { dados: dados, grupo: grupo, animados: animados };
    props[dados.id] = registro;
    grupo.visible = propVisivel(registro);
    reconstruirColisores();
    return registro;
  }
  function removerPropLocal(id) {
    var registro = props[id];
    if (!registro) return;
    delete props[id];
    descartarProp(registro);
    reconstruirColisores();
  }
  function limparPropsLocal() {
    Object.keys(props).forEach(removerPropLocal);
    reconstruirColisores();
  }

  /* colocar/apagar/limpar: aplica local na hora (otimista) e avisa a
     sala; o eco do servidor com o mesmo id é deduplicado */
  function colocarProp(dados) {
    var registro = adicionarProp(dados);
    if (!registro) return;
    atualizarMonstrosNaCena();
    if (window.MULTI && window.MULTI.conectado()) {
      window.MULTI.colocarProp(registro.dados);
    }
  }
  function apagarProp(id) {
    if (!props[id]) return;
    removerPropLocal(id);
    atualizarMonstrosNaCena();
    if (window.MULTI && window.MULTI.conectado()) {
      window.MULTI.apagarProp(id);
    }
  }
  function limparTodosProps() {
    limparPropsLocal();
    if (window.MULTI && window.MULTI.conectado()) {
      window.MULTI.limparProps();
    }
  }

  /* posições dos jogadores p/ cabeça dos monstros: relê no máximo
     ~8×/s (barato mesmo com muitos monstros na cena) */
  var posicoesJogadoresCache = [];
  var proximaLeituraJogadores = 0;
  function posicoesJogadores(tempo) {
    if (tempo >= proximaLeituraJogadores) {
      proximaLeituraJogadores = tempo + 0.12;
      posicoesJogadoresCache = (ganchos && ganchos.posicoesJogadores)
        ? (ganchos.posicoesJogadores() || []) : [];
    }
    return posicoesJogadoresCache;
  }

  function animarProps(dt, tempo) {
    var jogadores = null; /* só lê se houver monstro que olha */
    Object.keys(props).forEach(function (id) {
      var registro = props[id];
      if (!registro.grupo.visible) return;
      registro.animados.forEach(function (item) {
        var obj = item.obj;
        if (item.tipo === 'chama') {
          var f = 1 + Math.sin(tempo * 11 + item.fase) * 0.13 +
            Math.sin(tempo * 23 + item.fase * 2) * 0.07;
          obj.scale.set(2 - f > 1.18 ? 1.18 : (2 - f < 0.85 ? 0.85 : 2 - f),
            f, 1);
          obj.rotation.y = Math.sin(tempo * 3.1 + item.fase) * 0.25;
        } else if (item.tipo === 'girar') {
          obj.rotation.z += dt * (item.velocidade || 0.55);
        } else if (item.tipo === 'flutuar') {
          var base = obj.userData.yBase != null ? obj.userData.yBase : 0;
          obj.position.y = base + Math.sin(tempo * 2.2 + item.fase) * 0.09;
        } else if (item.tipo === 'brilho') {
          var s = 1 + Math.sin(tempo * 4 + item.fase) * 0.08;
          obj.scale.set(s, 1, 1);
        } else if (item.tipo === 'monstro-respiro') {
          if (!item.morto) {
            obj.position.y = (item.yBase || 0) +
              Math.sin(tempo * 2.4 + item.fase) * 0.035;
          }
        } else if (item.tipo === 'monstro-olhar') {
          /* morto não olha: cabeça fica na pose neutra do corpo caído */
          var alvo = { yaw: 0, pitch: 0 };
          if (!item.morto) {
            if (!jogadores) jogadores = posicoesJogadores(tempo);
            var d = registro.dados;
            alvo = alvoOlharCabeca(
              { x: d.x, y: d.y, z: d.z, rot: d.rot,
                escala: escalaMonstro(d), morto: false },
              jogadores,
              { yawMax: item.yawMax, pitchMax: item.pitchMax });
          }
          var k = 1 - Math.exp(-4.5 * Math.min(dt, 0.05));
          item.yawAtual += (alvo.yaw - item.yawAtual) * k;
          item.pitchAtual += (alvo.pitch - item.pitchAtual) * k;
          obj.rotation.y = item.yawAtual;
          obj.rotation.x = item.pitchAtual;
        } else if (item.tipo === 'luz') {
          var baseLuz = obj.userData.intensidadeBase || 10;
          obj.intensity = baseLuz * (1 +
            Math.sin(tempo * 12 + item.fase) * 0.16 +
            Math.sin(tempo * 29 + item.fase) * 0.08);
        }
      });
    });
  }

  /* ================= colocação com clique/toque no chão ================= */
  function garantirMarcador() {
    if (marcador || !ganchos || !ganchos.cena) return marcador;
    marcador = new THREE.Group();
    var anelMat = new THREE.MeshBasicMaterial({
      color: 0xe8c98f, transparent: true, opacity: 0.9, depthWrite: false
    });
    var anel = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 8, 32),
      anelMat);
    anel.rotation.x = Math.PI / 2;
    marcador.add(anel);
    var seta = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 8), anelMat);
    seta.rotation.x = Math.PI / 2;
    seta.position.set(0, 0, 0.78);
    marcador.add(seta);
    marcador.visible = false;
    ganchos.cena.add(marcador);
    return marcador;
  }

  var raycaster = null;
  function raioDoPonteiro(e) {
    if (!ganchos || !ganchos.camera || !ganchos.canvas) return null;
    if (!raycaster) raycaster = new THREE.Raycaster();
    var rect = ganchos.canvas.getBoundingClientRect();
    var ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(ndc, ganchos.camera);
    return raycaster;
  }

  /* ponto do chão/cenário sob o ponteiro: raycast no grupo do cenário;
     sem acerto, plano matemático na altura do jogador/câmera */
  function pontoNoChao(e, rapido) {
    var raio = raioDoPonteiro(e);
    if (!raio) return null;
    if (rapido) {
      var alvoRapido = new THREE.Vector3();
      var planoRapido = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      if (!raio.ray.intersectPlane(planoRapido, alvoRapido)) return null;
      var soloRapido = ganchos.alturaSolo
        ? ganchos.alturaSolo(alvoRapido.x, alvoRapido.z,
            ganchos.camera.position.y) : 0;
      planoRapido.constant = -soloRapido;
      if (raio.ray.intersectPlane(planoRapido, alvoRapido)) {
        return { x: alvoRapido.x, y: soloRapido, z: alvoRapido.z };
      }
      return { x: alvoRapido.x, y: soloRapido, z: alvoRapido.z };
    }
    var grupo = ganchos.grupoCenario && ganchos.grupoCenario();
    if (grupo) {
      var acertos = raio.intersectObject(grupo, true);
      for (var i = 0; i < acertos.length; i++) {
        var p = acertos[i].point;
        /* ignora teto/parede alta: o prop nasce no solo daquele xz */
        var solo = ganchos.alturaSolo
          ? ganchos.alturaSolo(p.x, p.z, p.y) : p.y;
        if (Math.abs(solo - p.y) < 2.6) {
          return { x: p.x, y: solo, z: p.z };
        }
      }
      if (acertos.length) {
        var q = acertos[0].point;
        return { x: q.x, y: ganchos.alturaSolo
          ? ganchos.alturaSolo(q.x, q.z, q.y) : q.y, z: q.z };
      }
    }
    var plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    var alvo = new THREE.Vector3();
    if (raio.ray.intersectPlane(plano, alvo)) {
      return { x: alvo.x, y: ganchos.alturaSolo
        ? ganchos.alturaSolo(alvo.x, alvo.z, 0) : 0, z: alvo.z };
    }
    return null;
  }

  function propSobPonteiro(e) {
    var raio = raioDoPonteiro(e);
    if (!raio || !grupoProps) return null;
    var acertos = raio.intersectObject(grupoProps, true);
    for (var i = 0; i < acertos.length; i++) {
      var id = acertos[i].object.userData.propId;
      if (id && props[id] && props[id].grupo.visible) return id;
    }
    return null;
  }

  /* A ferramenta de prop/apagar só existe com o painel do mestre
     ABERTO na aba Props. Fechar o painel, trocar de aba, sair do
     espectador, trocar de cenário ou apertar Esc desarma (ver
     fecharPainel/mostrarAba/desarmarColocacao e o núcleo em
     js/app.js) — nada de anel de prévia ou clique colocando prop
     com o painel fechado. */
  function ferramentaAtiva() {
    return !!(tipoSelecionado && painelAbertoFlag &&
      (abaAtual === 'props' || abaAtual === 'monstros') &&
      podeMestre() && noMundo());
  }
  /* tira o anel de prévia da cena de verdade (não só esconde) */
  function descartarMarcador() {
    if (!marcador) return;
    if (marcador.parent) marcador.parent.remove(marcador);
    marcador.traverse(function (obj) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) obj.material.dispose();
    });
    marcador = null;
  }

  function atualizarMarcador(e) {
    if (!ferramentaAtiva() || tipoSelecionado === 'apagar') {
      descartarMarcador();
      return;
    }
    var m = garantirMarcador();
    if (!m) return;
    var ponto = pontoNoChao(e, true);
    if (!ponto) { m.visible = false; return; }
    var def = definicaoProp(tipoSelecionado);
    var escala = def ? Math.max(0.5, def.raio / 0.55) : 1;
    if (tipoSelecionado === 'monstro' && monstroArmado) {
      escala = Math.max(0.5, (ESCALA_TAMANHO[monstroTamanho || monstroArmado.tamanho] || 1) * 1.1);
    }
    m.scale.set(escala, 1, escala);
    m.position.set(ponto.x, ponto.y + 0.06, ponto.z);
    m.rotation.y = rotProximo;
    m.visible = true;
  }

  function selecionarTipo(tipo) {
    /* só arma com o painel aberto na aba Props; fora disso, desarma */
    if (!painelAbertoFlag ||
        (abaAtual !== 'props' && abaAtual !== 'monstros') ||
        !podeMestre() || !noMundo()) {
      desarmarColocacao();
      return;
    }
    tipoSelecionado = tipoSelecionado === tipo ? null : tipo;
    if (tipoSelecionado && tipoSelecionado !== 'apagar' &&
        ganchos && ganchos.posicaoCamera) {
      /* frente do prop (+z: fechadura, placa, porta) virada para o
         mestre; R/botão gira a partir daí */
      rotProximo = ganchos.posicaoCamera().yaw;
    }
    atualizarPaleta();
    if (!tipoSelecionado || tipoSelecionado === 'apagar') {
      descartarMarcador(); // sem prévia no modo apagar/desarmado
    }
    if (tipoSelecionado === 'apagar') {
      avisar('🗑️ Modo apagar: clica num prop para remover. Esc sai.');
    } else if (tipoSelecionado === 'monstro' && monstroArmado) {
      avisar('👹 ' + monstroArmado.nome +
        ': clica/toca no chão para colocar · R gira · Esc sai.');
    } else if (tipoSelecionado) {
      var def = definicaoProp(tipoSelecionado);
      avisar(def.icone + ' ' + def.nome +
        ': clica/toca no chão para colocar · R gira · Esc sai.');
    }
  }
  function desarmarColocacao() {
    var estavaArmado = !!tipoSelecionado;
    tipoSelecionado = null;
    cliqueCanvas = null;
    descartarMarcador();
    atualizarPaleta();
    return estavaArmado;
  }
  function girarProximoProp() {
    if (!ferramentaAtiva() || tipoSelecionado === 'apagar') return;
    rotProximo += Math.PI / 4;
    atualizarRotuloGirar();
    if (marcador && marcador.visible) marcador.rotation.y = rotProximo;
  }

  function ligarColocacao() {
    var canvas = ganchos.canvas;
    canvas.addEventListener('pointerdown', function (e) {
      cliqueCanvas = { x: e.clientX, y: e.clientY,
        tempo: performance.now(), id: e.pointerId };
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!tipoSelecionado || e.pointerType === 'touch') return;
      if (!ferramentaAtiva()) { desarmarColocacao(); return; }
      var agora = performance.now();
      if (agora - ultimoMovimentoMarcador < 40) return;
      ultimoMovimentoMarcador = agora;
      atualizarMarcador(e);
    });
    canvas.addEventListener('pointerup', function (e) {
      var clique = cliqueCanvas;
      cliqueCanvas = null;
      if (!clique || clique.id !== e.pointerId) return;
      /* garantia final: sem painel aberto na aba Props, clique no
         chão nunca coloca nem apaga prop — e desarma o resíduo */
      if (!ferramentaAtiva()) {
        if (tipoSelecionado) desarmarColocacao();
        return;
      }
      /* arrasto gira a câmera; só clique/toque curto coloca/apaga */
      var dist = Math.hypot(e.clientX - clique.x, e.clientY - clique.y);
      if (dist > 7 || performance.now() - clique.tempo > 600) return;
      if (tipoSelecionado === 'apagar') {
        var id = propSobPonteiro(e);
        if (id) {
          var defApagado = definicaoProp(props[id].dados.tipo);
          apagarProp(id);
          avisar('🗑️ ' + (defApagado ? defApagado.nome : 'Prop') + ' removido.');
        }
        return;
      }
      var ponto = pontoNoChao(e);
      if (!ponto) return;
      var dados = {
        id: 'p' + Date.now().toString(36) +
          Math.floor(Math.random() * 1e6).toString(36),
        tipo: tipoSelecionado,
        x: Math.round(ponto.x * 100) / 100,
        y: Math.round(ponto.y * 100) / 100,
        z: Math.round(ponto.z * 100) / 100,
        rot: Math.round(rotProximo * 1000) / 1000,
        cenario: cenarioAtual()
      };
      if (tipoSelecionado === 'monstro') {
        if (!monstroArmado) return;
        dados.nome = monstroArmado.nome;
        dados.pv = monstroArmado.pv;
        dados.pvMax = monstroArmado.pv;
        dados.tamanho = monstroTamanho || monstroArmado.tamanho;
        dados.tipoCriatura = monstroArmado.tipo;
        dados.nd = monstroArmado.nd;
      }
      if (tipoSelecionado === 'placa') {
        var campo = $('mestre-placa-texto');
        dados.texto = (campo && campo.value.trim()) || 'Cuidado!';
      }
      colocarProp(dados);
    });
    window.addEventListener('keydown', function (e) {
      if (!noMundo() || !podeMestre()) return;
      /* Esc cancela a ferramenta sempre — inclusive digitando no texto
         da placa (o núcleo tira o foco do campo no mesmo Esc) */
      if (e.code === 'Escape' && tipoSelecionado) {
        desarmarColocacao();
        return;
      }
      var ativo = document.activeElement;
      if (ativo && (ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA' ||
          ativo.tagName === 'SELECT' || ativo.isContentEditable)) return;
      var ficha = $('painel-ficha');
      if (ficha && !ficha.classList.contains('escondido')) return;
      if (e.code === 'KeyR' && ferramentaAtiva() &&
          tipoSelecionado !== 'apagar' && !e.repeat) {
        girarProximoProp();
      } else if (e.code === 'Escape' && painelAbertoFlag) {
        fecharPainel();
      }
    });
  }

  /* ================= painel do mestre ================= */
  function abrirPainel() {
    if (!podeMestre() || !noMundo()) return;
    /* reabrir nunca rearma prop sozinho: se a aba não é Props (ou sobrou
       resíduo de antes), a ferramenta nasce desarmada */
    if (abaAtual !== 'props' && abaAtual !== 'monstros') desarmarColocacao();
    painelAbertoFlag = true;
    var painel = $('painel-mestre');
    if (painel) painel.classList.remove('escondido');
    var botao = $('botao-painel-mestre');
    if (botao) botao.classList.add('ativo');
    if (!niveisManuais) preencherNiveisDaSala();
    atualizarListaJogadores();
    atualizarCalculadora();
  }
  function fecharPainel() {
    desarmarColocacao(); // fechar o painel cancela prop/apagar + prévia
    painelAbertoFlag = false;
    var painel = $('painel-mestre');
    if (painel) painel.classList.add('escondido');
    var botao = $('botao-painel-mestre');
    if (botao) botao.classList.remove('ativo');
  }
  function alternarPainel() {
    if (painelAbertoFlag) fecharPainel(); else abrirPainel();
  }
  function mostrarAba(aba) {
    if (aba !== 'props' && aba !== 'monstros') desarmarColocacao();
    abaAtual = aba;
    Array.prototype.forEach.call(
      document.querySelectorAll('#mestre-abas button'), function (b) {
        b.classList.toggle('ativo', b.getAttribute('data-aba') === aba);
      });
    Array.prototype.forEach.call(
      document.querySelectorAll('#painel-mestre .mestre-secao'), function (s) {
        s.classList.toggle('escondido',
          s.getAttribute('data-secao') !== aba);
      });
    if (aba === 'jogadores') atualizarListaJogadores();
    if (aba === 'monstros') {
      montarFiltrosMonstro();
      atualizarListaMonstros();
      atualizarFichaMonstro();
      atualizarMonstrosNaCena();
    }
    if (aba === 'encontro') {
      if (!niveisManuais) preencherNiveisDaSala();
      atualizarCalculadora();
    }
  }

  function atualizarPaleta() {
    Array.prototype.forEach.call(
      document.querySelectorAll('#mestre-paleta button'), function (b) {
        b.classList.toggle('selecionado',
          b.getAttribute('data-prop') === tipoSelecionado);
      });
    var apagar = $('mestre-botao-apagar');
    if (apagar) apagar.classList.toggle('selecionado',
      tipoSelecionado === 'apagar');
    var linhaPlaca = $('mestre-placa-linha');
    if (linhaPlaca) linhaPlaca.classList.toggle('escondido',
      tipoSelecionado !== 'placa');
    atualizarRotuloGirar();
  }
  function atualizarRotuloGirar() {
    var rotulo = $('mestre-girar-rotulo');
    if (rotulo) {
      var graus = Math.round(((rotProximo * 180 / Math.PI) % 360 + 360) % 360);
      rotulo.textContent = graus + '°';
    }
  }
  function montarPaleta() {
    var paleta = $('mestre-paleta');
    if (!paleta || paleta.children.length) return;
    TIPOS_PROP.forEach(function (def) {
      if (def.oculta) return;
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.setAttribute('data-prop', def.tipo);
      botao.title = def.nome + (def.tipo === 'armadilha'
        ? ' (só você vê)' : '');
      var icone = document.createElement('span');
      icone.className = 'mestre-prop-icone';
      icone.textContent = def.icone;
      var nome = document.createElement('span');
      nome.className = 'mestre-prop-nome';
      nome.textContent = def.nome;
      botao.appendChild(icone);
      botao.appendChild(nome);
      botao.addEventListener('click', function () {
        selecionarTipo(def.tipo);
        botao.blur();
      });
      paleta.appendChild(botao);
    });
  }

  /* ---------- jogadores da sala + ações ---------- */
  function jogadoresDaSala() {
    if (window.MULTI && window.MULTI.jogadores) {
      var lista = window.MULTI.jogadores();
      if (lista && lista.length) return lista;
    }
    /* solo: só eu, com os dados da ficha local */
    var eu = { id: null, nome: 'Você', papel: 'mestre', eu: true,
      espectador: !!(ganchos && ganchos.ehEspectador && ganchos.ehEspectador()),
      personagem: {}, pv: null };
    if (window.CRIACAO && window.CRIACAO.estadoAtual) {
      var estado = window.CRIACAO.estadoAtual();
      if (estado) {
        eu.nome = estado.personagem.nome || 'Você';
        eu.personagem = estado.personagem;
        eu.pv = { atual: estado.pvAtual, max: estado.ficha.pvMax };
      }
    }
    return [eu];
  }
  function nomeClasseDe(personagem) {
    var d = window.DND;
    if (personagem && d && d.CLASSES && d.CLASSES[personagem.classe]) {
      return d.CLASSES[personagem.classe].nome;
    }
    return '';
  }
  function valorAcao() {
    var campo = $('mestre-valor-acao');
    var v = Math.round(Math.abs(Number(campo && campo.value) || 0));
    return Math.max(0, Math.min(99999, v));
  }

  /* Aplica a ação em mim mesmo (solo, alvo sou eu, ou chegou da sala) */
  function aplicarAcaoEmMim(acao, valor, pos, de) {
    if (acao === 'teleportar' || acao === 'teleportar-todos') {
      if (pos && ganchos && ganchos.aplicarTeleporte) {
        ganchos.aplicarTeleporte(pos, acao === 'teleportar-todos');
        avisar(de === 'Você'
          ? '🌀 Teleportado pra perto da câmera!'
          : '🌀 O mestre te teleportou!');
        if (window.MULTI && window.MULTI.registrarSistema) {
          window.MULTI.registrarSistema('🌀 ' + (de || 'O mestre') +
            ' teleportou o grupo.');
        }
      }
      return;
    }
    if (window.CRIACAO && window.CRIACAO.aplicarAcaoMestre) {
      var resultado = window.CRIACAO.aplicarAcaoMestre(acao, valor);
      if (resultado) {
        avisar('👑 ' + resultado.texto + '.');
        if (window.MULTI && window.MULTI.registrarSistema) {
          window.MULTI.registrarSistema('👑 ' + resultado.nome + ' ' +
            resultado.texto + '.');
        }
        if (resultado.subiuNivel && window.MULTI &&
            window.MULTI.conectado()) {
          window.MULTI.enviarChat('⭐ Subi para o nível ' +
            resultado.nivel + '!');
        }
      }
    }
    atualizarListaJogadores();
  }

  /* Mestre manda uma ação: em mim aplica local; em outro jogador vai
     pelo protocolo e ele aplica na ficha dele e sincroniza PV/nível */
  function mandarAcao(jogador, acao) {
    var valor = valorAcao();
    if ((acao === 'dano' || acao === 'cura' || acao === 'xp') && valor <= 0) {
      avisar('👑 Põe um valor no campinho antes (dano/cura/XP).');
      return;
    }
    if (acao === 'teleportar') {
      var pos = ganchos && ganchos.pontoPertoCamera
        ? ganchos.pontoPertoCamera(0) : null;
      if (!pos) { avisar('👑 Não achei chão andável perto da câmera.'); return; }
      if (jogador.eu) { aplicarAcaoEmMim('teleportar', null, pos, 'Você'); return; }
      enviarAcao(jogador, acao, null, pos);
      avisar('🌀 Teleportando ' + jogador.nome + ' para perto da câmera…');
      return;
    }
    if (jogador.eu || !window.MULTI || !window.MULTI.conectado()) {
      aplicarAcaoEmMim(acao, valor, null, 'Você');
      return;
    }
    enviarAcao(jogador, acao, valor, null);
    var rotulos = { 'curar-tudo': 'curando tudo de', dano: 'dano em',
      cura: 'curando', xp: 'XP para' };
    avisar('👑 ' + (rotulos[acao] || acao) + ' ' + jogador.nome +
      (acao === 'curar-tudo' ? '' : ' (' + valor + ')') + '…');
  }
  function enviarAcao(jogador, acao, valor, pos) {
    if (window.MULTI && window.MULTI.acaoJogador) {
      window.MULTI.acaoJogador(jogador ? jogador.id : null, acao, valor, pos);
    }
  }
  function teleportarTodos() {
    var jogadores = jogadoresDaSala().filter(function (j) { return !j.eu; });
    if (!jogadores.length) {
      /* solo: teleporta meu próprio boneco para perto da câmera */
      mandarAcao({ eu: true, nome: 'Você' }, 'teleportar');
      return;
    }
    var pos = ganchos && ganchos.pontoPertoCamera
      ? ganchos.pontoPertoCamera(0) : null;
    if (!pos) { avisar('👑 Não achei chão andável perto da câmera.'); return; }
    enviarAcao(null, 'teleportar-todos', null, pos);
    avisar('🌀 Teleportando todo o grupo para perto da câmera…');
  }

  function atualizarListaJogadores() {
    var lista = $('mestre-jogadores');
    if (!lista) return;
    lista.innerHTML = '';
    jogadoresDaSala().forEach(function (jogador) {
      var item = document.createElement('li');
      item.className = 'mestre-jogador';
      var cabeca = document.createElement('div');
      cabeca.className = 'mestre-jogador-cabeca';
      var p = jogador.personagem || {};
      var classe = nomeClasseDe(p);
      cabeca.textContent =
        (jogador.papel === 'mestre' ? '👑 ' : '⚔ ') + jogador.nome +
        (jogador.eu ? ' (você)' : '') +
        ' · Nv ' + (p.nivel || 1) + (classe ? ' ' + classe : '') +
        (jogador.pv ? ' · ❤️ ' + jogador.pv.atual + '/' + jogador.pv.max : '') +
        (jogador.espectador ? ' · 👁 espectador' : '');
      item.appendChild(cabeca);
      var botoes = document.createElement('div');
      botoes.className = 'mestre-jogador-botoes';
      [['curar-tudo', '💚 Curar tudo'], ['dano', '💥 Dano'],
       ['cura', '✨ Cura'], ['xp', '⭐ XP'],
       ['teleportar', '🌀 Trazer']].forEach(function (par) {
        var botao = document.createElement('button');
        botao.type = 'button';
        botao.textContent = par[1];
        botao.addEventListener('click', function () {
          mandarAcao(jogador, par[0]);
          botao.blur();
        });
        botoes.appendChild(botao);
      });
      item.appendChild(botoes);
      lista.appendChild(item);
    });
  }


  /* ---------- biblioteca de monstros ---------- */
  function modAttr(v) {
    var m = Math.floor(((Number(v) || 10) - 10) / 2);
    return (m >= 0 ? '+' : '') + m;
  }
  function montarFiltrosMonstro() {
    var selNd = $('mestre-monstro-nd');
    var selTipo = $('mestre-monstro-tipo');
    if (!selNd || selNd.children.length > 1 || !window.MONSTROS) return;
    XP_POR_ND.forEach(function (item) {
      var o = document.createElement('option');
      o.value = item.nd;
      o.textContent = 'ND ' + item.nd;
      selNd.appendChild(o);
    });
    var tipos = {};
    window.MONSTROS.lista.forEach(function (m) { tipos[m.tipo] = true; });
    Object.keys(tipos).sort().forEach(function (t) {
      var o = document.createElement('option');
      o.value = t;
      o.textContent = t;
      selTipo.appendChild(o);
    });
  }
  function atualizarListaMonstros() {
    var lista = $('mestre-monstro-lista');
    if (!lista || !window.MONSTROS) return;
    var busca = $('mestre-monstro-busca');
    var selNd = $('mestre-monstro-nd');
    var selTipo = $('mestre-monstro-tipo');
    var achados = window.MONSTROS.buscar(
      busca ? busca.value : '', selNd ? selNd.value : '',
      selTipo ? selTipo.value : '');
    lista.innerHTML = '';
    var cabeca = document.createElement('li');
    cabeca.className = 'mestre-monstro-conta';
    cabeca.textContent = achados.length + ' monstro(s)' +
      (achados.length > 60 ? ' — mostrando 60, refina a busca' : '');
    lista.appendChild(cabeca);
    achados.slice(0, 60).forEach(function (m) {
      var item = document.createElement('li');
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'mestre-monstro-item' +
        (monstroFicha && monstroFicha.nome === m.nome ? ' selecionado' : '');
      botao.textContent = m.nome + ' · ND ' + m.nd + ' · ' + m.tipo +
        ' ' + m.tamanho + ' · PV ' + m.pv;
      botao.addEventListener('click', function () {
        monstroFicha = m;
        monstroTamanho = m.tamanho;
        /* se a ferramenta de colocar já está armada, trocar de monstro
           na lista troca o armado junto — senão o clique no chão
           colocava o monstro anterior (bug do "tudo vira Abutre") */
        if (tipoSelecionado === 'monstro') {
          monstroArmado = m;
          avisar('👹 ' + m.nome +
            ': clica/toca no chão para colocar · R gira · Esc sai.');
        }
        atualizarListaMonstros();
        atualizarFichaMonstro();
        botao.blur();
      });
      item.appendChild(botao);
      lista.appendChild(item);
    });
  }
  function atualizarFichaMonstro() {
    var caixa = $('mestre-monstro-ficha');
    if (!caixa) return;
    caixa.innerHTML = '';
    var m = monstroFicha;
    if (!m) {
      caixa.textContent = 'Escolhe um monstro na lista pra ver a ficha.';
      caixa.className = 'mestre-nota';
      return;
    }
    caixa.className = 'mestre-ficha-monstro';
    function linha(texto, classe) {
      var div = document.createElement('div');
      if (classe) div.className = classe;
      div.textContent = texto;
      caixa.appendChild(div);
    }
    linha(m.nome + ' — ND ' + m.nd + ' (' + formatarNumero(xpDoNd(m.nd)) +
      ' XP)', 'mestre-ficha-titulo');
    linha(m.tipo + ' ' + m.tamanho + ' · CA ' + m.ca + ' · PV ' + m.pv +
      ' · ' + (m.deslocamento || ''));
    linha(['FOR','DES','CON','INT','SAB','CAR'].map(function (a) {
      return a + ' ' + m.attrs[a] + ' (' + modAttr(m.attrs[a]) + ')';
    }).join(' · '));
    if (m.defesas) linha(m.defesas);
    if (m.sentidos) linha('Sentidos: ' + m.sentidos);
    if (m.idiomas) linha('Idiomas: ' + m.idiomas);
    m.acoes.forEach(function (a) {
      linha('⚔ ' + a.nome + ' ' + a.bonus + ' · ' + a.danoMedio + ' (' +
        a.dados + ') ' + a.tipoDano);
    });
    var linhaTamanho = document.createElement('div');
    linhaTamanho.className = 'mestre-linha-botoes';
    var rotuloTamanho = document.createElement('label');
    rotuloTamanho.textContent = '📏 Tamanho na cena:';
    rotuloTamanho.setAttribute('for', 'mestre-monstro-tamanho');
    linhaTamanho.appendChild(rotuloTamanho);
    var seletorTamanho = document.createElement('select');
    seletorTamanho.id = 'mestre-monstro-tamanho';
    seletorTamanho.setAttribute('aria-label', 'Tamanho do monstro na cena');
    Object.keys(ESCALA_TAMANHO).forEach(function (tam) {
      var opcao = document.createElement('option');
      opcao.value = tam;
      opcao.textContent = tam + (tam === m.tamanho ? ' (do livro)' : '');
      seletorTamanho.appendChild(opcao);
    });
    seletorTamanho.value = monstroTamanho || m.tamanho;
    seletorTamanho.addEventListener('change', function () {
      monstroTamanho = seletorTamanho.value;
    });
    linhaTamanho.appendChild(seletorTamanho);
    caixa.appendChild(linhaTamanho);
    var botoes = document.createElement('div');
    botoes.className = 'mestre-linha-botoes';
    var colocar = document.createElement('button');
    colocar.type = 'button';
    colocar.textContent = '👹 Colocar na cena';
    colocar.addEventListener('click', function () {
      monstroArmado = m;
      tipoSelecionado = null; // selecionarTipo alterna: força armar
      selecionarTipo('monstro');
      colocar.blur();
    });
    botoes.appendChild(colocar);
    var encontro = document.createElement('button');
    encontro.type = 'button';
    encontro.textContent = '🐉 + Encontro';
    encontro.addEventListener('click', function () {
      monstrosEncontro.push({ nd: m.nd, quantidade: 1, nome: m.nome });
      montarLinhasMonstros();
      atualizarCalculadora();
      avisar('🐉 ' + m.nome + ' (ND ' + m.nd + ') entrou na calculadora.');
      encontro.blur();
    });
    botoes.appendChild(encontro);
    caixa.appendChild(botoes);
  }
  function monstrosNaCena() {
    return Object.keys(props).map(function (id) { return props[id]; })
      .filter(function (r) { return r.dados.tipo === 'monstro'; });
  }
  function atualizarMonstrosNaCena() {
    var lista = $('mestre-monstro-cena');
    if (!lista) return;
    lista.innerHTML = '';
    var naCena = monstrosNaCena();
    if (!naCena.length) {
      var vazio = document.createElement('li');
      vazio.className = 'mestre-nota';
      vazio.textContent = 'Nenhum monstro na cena.';
      lista.appendChild(vazio);
      return;
    }
    naCena.forEach(function (registro) {
      var d = registro.dados;
      var item = document.createElement('li');
      item.className = 'mestre-jogador';
      var cabeca = document.createElement('div');
      cabeca.className = 'mestre-jogador-cabeca';
      cabeca.textContent = (d.pv <= 0 ? '💀 ' : '👹 ') + d.nome +
        ' · ND ' + (d.nd || '?') + ' · ❤️ ' + d.pv + '/' + d.pvMax +
        (d.cenario && d.cenario !== cenarioAtual()
          ? ' · (' + d.cenario + ')' : '');
      item.appendChild(cabeca);
      var botoes = document.createElement('div');
      botoes.className = 'mestre-jogador-botoes';
      [['dano', '💥 Dano'], ['cura', '✨ Cura'],
       ['cheio', '💚 PV cheio'], ['remover', '🗑️ Remover']]
        .forEach(function (par) {
          var botao = document.createElement('button');
          botao.type = 'button';
          botao.textContent = par[1];
          botao.addEventListener('click', function () {
            if (par[0] === 'remover') {
              apagarProp(d.id);
            } else {
              var campo = $('mestre-monstro-valor');
              var valor = Math.max(0, Math.min(9999,
                Math.round(Math.abs(Number(campo && campo.value) || 0))));
              var novo = Object.assign({}, d);
              if (par[0] === 'dano') novo.pv = Math.max(0, d.pv - valor);
              if (par[0] === 'cura') novo.pv = Math.min(d.pvMax, d.pv + valor);
              if (par[0] === 'cheio') novo.pv = d.pvMax;
              colocarProp(novo); // mesmo id substitui e sincroniza
              avisar('👹 ' + d.nome + ': PV ' + novo.pv + '/' + d.pvMax +
                (novo.pv <= 0 ? ' — caiu! 💀' : ''));
            }
            atualizarMonstrosNaCena();
            botao.blur();
          });
          botoes.appendChild(botao);
        });
      item.appendChild(botoes);
      var linhaTam = document.createElement('div');
      linhaTam.className = 'mestre-jogador-botoes';
      var rotTam = document.createElement('span');
      rotTam.textContent = '📏 Tamanho:';
      linhaTam.appendChild(rotTam);
      var selTam = document.createElement('select');
      selTam.setAttribute('aria-label', 'Tamanho de ' + d.nome + ' na cena');
      Object.keys(ESCALA_TAMANHO).forEach(function (tam) {
        var opcao = document.createElement('option');
        opcao.value = tam;
        opcao.textContent = tam;
        selTam.appendChild(opcao);
      });
      selTam.value = d.tamanho || 'Médio';
      selTam.addEventListener('change', function () {
        var novo = Object.assign({}, d);
        novo.tamanho = selTam.value;
        colocarProp(novo); // mesmo id substitui e sincroniza
        avisar('📏 ' + d.nome + ' agora é ' + selTam.value + ' na cena.');
        atualizarMonstrosNaCena();
      });
      linhaTam.appendChild(selTam);
      item.appendChild(linhaTam);
      lista.appendChild(item);
    });
  }

  /* ---------- calculadora de encontro ---------- */
  function niveisDaSala() {
    var jogadores = jogadoresDaSala().filter(function (j) {
      return !j.espectador;
    });
    if (!jogadores.length) jogadores = jogadoresDaSala();
    return jogadores.map(function (j) {
      return (j.personagem && j.personagem.nivel) || 1;
    });
  }
  function preencherNiveisDaSala() {
    var campo = $('mestre-niveis');
    if (campo) campo.value = niveisDaSala().join(', ');
  }
  function lerNiveis() {
    var campo = $('mestre-niveis');
    var texto = campo ? campo.value : '';
    var niveis = texto.split(/[^0-9]+/).filter(function (s) {
      return s !== '';
    }).map(function (s) {
      return Math.max(1, Math.min(20, parseInt(s, 10) || 1));
    });
    return niveis.length ? niveis : [1];
  }
  function montarLinhasMonstros() {
    var caixa = $('mestre-monstros');
    if (!caixa) return;
    caixa.innerHTML = '';
    monstrosEncontro.forEach(function (monstro, indice) {
      var linha = document.createElement('div');
      linha.className = 'mestre-monstro-linha';
      var rotulo = document.createElement('span');
      rotulo.textContent = monstro.nome ? monstro.nome + ' · ND' : 'ND';
      linha.appendChild(rotulo);
      var seletor = document.createElement('select');
      seletor.setAttribute('aria-label', 'Nível de desafio do monstro');
      XP_POR_ND.forEach(function (item) {
        var opcao = document.createElement('option');
        opcao.value = item.nd;
        opcao.textContent = item.nd + ' (' + formatarNumero(item.xp) + ' XP)';
        if (item.nd === monstro.nd) opcao.selected = true;
        seletor.appendChild(opcao);
      });
      seletor.addEventListener('change', function () {
        monstro.nd = seletor.value;
        atualizarCalculadora();
      });
      linha.appendChild(seletor);
      var vezes = document.createElement('span');
      vezes.textContent = '×';
      linha.appendChild(vezes);
      var qtd = document.createElement('input');
      qtd.type = 'number';
      qtd.min = '0';
      qtd.max = '99';
      qtd.value = monstro.quantidade;
      qtd.setAttribute('aria-label', 'Quantidade de monstros');
      qtd.addEventListener('input', function () {
        monstro.quantidade = Math.max(0,
          Math.min(99, parseInt(qtd.value, 10) || 0));
        atualizarCalculadora();
      });
      linha.appendChild(qtd);
      var remover = document.createElement('button');
      remover.type = 'button';
      remover.textContent = '✕';
      remover.title = 'Remover esta linha';
      remover.addEventListener('click', function () {
        monstrosEncontro.splice(indice, 1);
        montarLinhasMonstros();
        atualizarCalculadora();
      });
      linha.appendChild(remover);
      caixa.appendChild(linha);
    });
  }
  var NOMES_DIFICULDADE = {
    trivial: 'Trivial', facil: 'Fácil', medio: 'Médio',
    dificil: 'Difícil', mortal: 'MORTAL'
  };
  function atualizarCalculadora() {
    var caixa = $('mestre-encontro-resultado');
    if (!caixa) return;
    var r = calcularEncontro(lerNiveis(), monstrosEncontro);
    caixa.innerHTML = '';
    function linha(texto, classe) {
      var div = document.createElement('div');
      div.className = 'mestre-encontro-linha ' + (classe || '');
      div.textContent = texto;
      caixa.appendChild(div);
      return div;
    }
    linha('Limiares do grupo (' + r.qtdJogadores + ' jog.): fácil ' +
      formatarNumero(r.limiares.facil) + ' · médio ' +
      formatarNumero(r.limiares.medio) + ' · difícil ' +
      formatarNumero(r.limiares.dificil) + ' · mortal ' +
      formatarNumero(r.limiares.mortal));
    linha('Monstros: ' + r.totalMonstros + ' · XP total ' +
      formatarNumero(r.xpTotal) + ' · ajustado ×' +
      String(r.multiplicador).replace('.', ',') + ' = ' +
      formatarNumero(r.xpAjustado));
    var selo = linha('Dificuldade: ' + NOMES_DIFICULDADE[r.dificuldade],
      'mestre-dificuldade dif-' + r.dificuldade);
    selo.setAttribute('role', 'status');
    linha('Se vencerem: ' + formatarNumero(r.xpPorJogador) +
      ' XP para cada jogador.');
    var botaoDar = $('mestre-dar-xp-encontro');
    if (botaoDar) {
      botaoDar.disabled = r.xpPorJogador <= 0;
      botaoDar.textContent = '⭐ Dar ' + formatarNumero(r.xpPorJogador) +
        ' XP a cada jogador';
    }
  }
  function darXpDoEncontro() {
    var r = calcularEncontro(lerNiveis(), monstrosEncontro);
    if (r.xpPorJogador <= 0) return;
    var campo = $('mestre-valor-acao');
    if (campo) campo.value = r.xpPorJogador;
    jogadoresDaSala().forEach(function (jogador) {
      if (jogador.espectador && !jogador.eu) return;
      if (jogador.eu && jogador.espectador &&
          window.MULTI && window.MULTI.conectado()) return; /* mestre deus não upa */
      mandarAcao(jogador, 'xp');
    });
  }

  /* ---------- dado secreto ---------- */
  function rolarDadoSecreto(lados) {
    var campo = $('mestre-dado-mod');
    var mod = Math.max(-20, Math.min(20,
      parseInt(campo && campo.value, 10) || 0));
    var natural = 1 + Math.floor(Math.random() * lados);
    var total = natural + mod;
    var formula = '1d' + lados +
      (mod > 0 ? '+' + mod : mod < 0 ? '-' + Math.abs(mod) : '');
    var detalhe = mod === 0 ? String(natural)
      : natural + (mod > 0 ? '+' : '−') + Math.abs(mod);
    dadoSecreto = { formula: formula, total: total, detalhe: detalhe,
      revelado: false };
    historicoSecreto.unshift(formula + ' = ' + total + ' (' + detalhe + ')');
    historicoSecreto = historicoSecreto.slice(0, 6);
    var resultado = $('mestre-dado-resultado');
    if (resultado) {
      resultado.textContent = '🤫 ' + formula + ' = ' + total +
        (lados === 20 && natural === 20 ? ' ★ CRÍTICO!'
          : lados === 20 && natural === 1 ? ' 💀 falha crítica' : '');
    }
    var historico = $('mestre-dado-historico');
    if (historico) {
      historico.innerHTML = '';
      historicoSecreto.forEach(function (registro) {
        var item = document.createElement('li');
        item.textContent = registro;
        historico.appendChild(item);
      });
    }
    var revelar = $('mestre-dado-revelar');
    if (revelar) revelar.disabled = false;
  }
  function revelarDadoSecreto() {
    if (!dadoSecreto || dadoSecreto.revelado) return;
    dadoSecreto.revelado = true;
    var revelar = $('mestre-dado-revelar');
    if (revelar) revelar.disabled = true;
    if (window.MULTI && window.MULTI.conectado()) {
      window.MULTI.enviarDado(dadoSecreto.formula, dadoSecreto.total,
        dadoSecreto.detalhe + ' · dado secreto do mestre 🤫');
      avisar('🎲 Dado secreto revelado no chat da mesa.');
    } else {
      avisar('🎲 Solo: ninguém pra revelar — foi ' + dadoSecreto.formula +
        ' = ' + dadoSecreto.total + '.');
    }
  }

  function ligarPainel() {
    montarPaleta();
    montarLinhasMonstros();
    var botaoPainel = $('botao-painel-mestre');
    if (botaoPainel) {
      botaoPainel.addEventListener('click', function () {
        alternarPainel();
        botaoPainel.blur();
      });
    }
    var fechar = $('botao-fechar-mestre');
    if (fechar) fechar.addEventListener('click', fecharPainel);
    Array.prototype.forEach.call(
      document.querySelectorAll('#mestre-abas button'), function (b) {
        b.addEventListener('click', function () {
          mostrarAba(b.getAttribute('data-aba'));
          b.blur();
        });
      });
    Array.prototype.forEach.call(
      document.querySelectorAll('#mestre-cenarios button'), function (b) {
        b.addEventListener('click', function () {
          if (ganchos && ganchos.trocarCenario) {
            ganchos.trocarCenario(b.getAttribute('data-cenario'));
          }
          b.blur();
        });
      });
    var apagar = $('mestre-botao-apagar');
    if (apagar) {
      apagar.addEventListener('click', function () {
        selecionarTipo('apagar');
        apagar.blur();
      });
    }
    var girar = $('mestre-botao-girar');
    if (girar) {
      girar.addEventListener('click', function () {
        girarProximoProp();
        if (marcador && marcador.visible) marcador.rotation.y = rotProximo;
        girar.blur();
      });
    }
    var limpar = $('mestre-botao-limpar');
    if (limpar) {
      limpar.addEventListener('click', function () {
        if (!Object.keys(props).length) {
          avisar('🧹 Não tem prop nenhum no cenário.');
          return;
        }
        if (window.confirm('Remover TODOS os props da mesa?')) {
          limparTodosProps();
          avisar('🧹 Props removidos.');
        }
        limpar.blur();
      });
    }
    var todos = $('mestre-teleportar-todos');
    if (todos) {
      todos.addEventListener('click', function () {
        teleportarTodos();
        todos.blur();
      });
    }
    var niveis = $('mestre-niveis');
    if (niveis) {
      niveis.addEventListener('input', function () {
        niveisManuais = true;
        atualizarCalculadora();
      });
    }
    var daSala = $('mestre-niveis-sala');
    if (daSala) {
      daSala.addEventListener('click', function () {
        niveisManuais = false;
        preencherNiveisDaSala();
        atualizarCalculadora();
        daSala.blur();
      });
    }
    var adicionar = $('mestre-adicionar-monstro');
    if (adicionar) {
      adicionar.addEventListener('click', function () {
        monstrosEncontro.push({ nd: '1', quantidade: 1 });
        montarLinhasMonstros();
        atualizarCalculadora();
        adicionar.blur();
      });
    }
    var darXp = $('mestre-dar-xp-encontro');
    if (darXp) {
      darXp.addEventListener('click', function () {
        darXpDoEncontro();
        darXp.blur();
      });
    }
    Array.prototype.forEach.call(
      document.querySelectorAll('#mestre-dado-botoes button'), function (b) {
        b.addEventListener('click', function () {
          rolarDadoSecreto(parseInt(b.getAttribute('data-dado'), 10) || 20);
          b.blur();
        });
      });
    var revelar = $('mestre-dado-revelar');
    if (revelar) {
      revelar.addEventListener('click', function () {
        revelarDadoSecreto();
        revelar.blur();
      });
    }
    var buscaMonstro = $('mestre-monstro-busca');
    if (buscaMonstro) {
      buscaMonstro.addEventListener('input', atualizarListaMonstros);
    }
    ['mestre-monstro-nd', 'mestre-monstro-tipo'].forEach(function (id) {
      var sel = $(id);
      if (sel) sel.addEventListener('change', atualizarListaMonstros);
    });
    mostrarAba(abaAtual);
  }

  /* ================= API pública ================= */
  window.MESTRE = {
    iniciar: function (g) {
      ganchos = g || {};
      garantirGrupoProps();
      ligarColocacao();
      ligarPainel();
    },
    atualizar: animarProps,
    colisores: function () { return colisoresCache; },
    aoTrocarCenario: function () {
      desarmarColocacao(); // cenário novo não herda ferramenta pendente
      atualizarVisibilidadeProps();
      if (painelAbertoFlag) atualizarListaJogadores();
    },
    /* papel mudou (promovido/rebaixado, entrou/saiu da sala): armadilha
       aparece/some, painel fecha se perdeu o poder */
    atualizarPermissao: function () {
      atualizarVisibilidadeProps();
      /* ferramenta só vive com painel aberto na aba Props (entrar no
         espectador com painel fechado, perder o cargo etc. desarma;
         sair do espectador desarma no núcleo, js/app.js) */
      if (!painelAbertoFlag || (abaAtual !== 'props' && abaAtual !== 'monstros')) desarmarColocacao();
      if (!podeMestre()) {
        fecharPainel();
        desarmarColocacao();
      } else if (painelAbertoFlag) {
        atualizarListaJogadores();
        if (!niveisManuais) preencherNiveisDaSala();
        atualizarCalculadora();
      }
    },
    aoEntrarMundo: function () {
      if (!painelAbertoFlag || (abaAtual !== 'props' && abaAtual !== 'monstros')) desarmarColocacao();
      if (painelAbertoFlag) atualizarListaJogadores();
    },
    aoVoltarMenu: function () {
      fecharPainel();
      desarmarColocacao();
    },
    /* mensagens vindas do servidor (js/multiplayer.js repassa) */
    receberProps: function (lista) {
      limparPropsLocal();
      (lista || []).forEach(adicionarProp);
      atualizarVisibilidadeProps();
      atualizarMonstrosNaCena();
    },
    propColocado: function (prop) {
      adicionarProp(prop);
      atualizarMonstrosNaCena();
    },
    propApagado: function (id) {
      removerPropLocal(id);
      atualizarMonstrosNaCena();
    },
    propsLimpos: function () {
      limparPropsLocal();
      atualizarMonstrosNaCena();
    },
    receberAcao: function (msg) {
      if (!msg) return;
      /* teleportar-todos é pros jogadores: o mestre (a câmera) fica */
      if (msg.acao === 'teleportar-todos' && podeMestre() &&
          window.MULTI && window.MULTI.conectado()) return;
      aplicarAcaoEmMim(msg.acao, msg.valor, msg.pos, msg.de);
    },
    aoPresenca: function () {
      if (!painelAbertoFlag) return;
      atualizarListaJogadores();
      if (!niveisManuais) {
        preencherNiveisDaSala();
        atualizarCalculadora();
      }
    },
    fecharPainel: fecharPainel,
    painelAberto: function () { return painelAbertoFlag; },
    desarmarColocacao: desarmarColocacao,
    /* tipo armado E válido agora (painel aberto na aba Props), ou null */
    ferramentaProp: function () {
      return ferramentaAtiva() ? tipoSelecionado : null;
    },
    limparPropsLocal: limparPropsLocal,
    TIPOS_PROP: TIPOS_PROP,
    calcularEncontro: calcularEncontro,
    aplicarAcaoFicha: aplicarAcaoFicha,
    alvoOlharCabeca: alvoOlharCabeca
  };
})();
