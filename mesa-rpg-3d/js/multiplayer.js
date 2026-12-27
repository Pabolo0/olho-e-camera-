/* multiplayer.js — sala online da Mesa de RPG 3D (WebSocket + Durable Object).
   Contrato: window.MULTI = { iniciar(ganchos), conectar(sala, personagem, ficha),
   desconectar(), atualizar(dt, tempo), definirCenarioLocal(chave),
   pedirCenario(chave), enviarDado(formula, resultado, detalhe),
   enviarExpressao(nome), enviarPv(atual, max), enviarPersonagem(personagem),
   conectado(), ehMestre(), estado(),
   definirEspectador(bool), colocarProp(prop), apagarProp(id),
   limparProps(), acaoJogador(alvo, acao, valor, pos), jogadores(),
   registrarSistema(texto) }.
   Ganchos (js/app.js): { cena, posicaoLocal(), aoCenarioRemoto(chave),
   aoAviso(texto), aoDado(msg), aoExpressaoLocal(nome), aoPapel(papel),
   aoProps(lista), aoPropColocado(prop), aoPropApagado(id),
   aoPropsLimpos(), aoAcao(msg), aoPresenca(), aoConectarSala(),
   ehEspectadorLocal() }.
   Modo Mestre Deus: as mensagens novas usam {tipo:...} (o resto do
   protocolo antigo usa {type:...}); na leitura aceitamos os dois.
   Presença traz espectador: boneco de quem está espectador some. 
   NPCs continuam locais: aqui só entram os bonecos dos outros jogadores.
   Sem servidor (arquivo local, offline, sala cheia): aviso honesto e o
   jogo segue solo, sem travar. */
(function () {
  'use strict';

  var SERVIDOR_PRODUCAO = 'mesa-rpg-3d.pablomoraesdossantoss.workers.dev';
  var CENARIOS = ['taberna', 'floresta', 'ilha', 'navio', 'caverna', 'cidade'];
  var EXPRESSOES = ['neutro', 'feliz', 'surpresa', 'bravo', 'piscar'];

  var ganchos = null;
  var ws = null;
  var estadoConexao = 'solo'; // solo | conectando | online | reconectando
  var meuId = null;
  var meuPapel = null;        // 'mestre' | 'jogador' (confirmado pelo servidor)
  var salaAtual = null;       // { codigo, nome, cenario, papel }
  var personagemLocal = null;
  var pvLocal = { atual: 1, max: 1 };
  var cenarioLocal = 'taberna';
  var cenarioSala = null;
  var remotos = {};           // id -> registro do boneco remoto
  var tentativas = 0;
  var timerReconexao = null;
  var timerPing = null;
  var querConectar = false;
  var avisouSolo = false;
  var naoLidas = 0;

  function $(id) { return document.getElementById(id); }
  function avisar(texto) {
    if (ganchos && ganchos.aoAviso) ganchos.aoAviso(texto);
  }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function numeroSeguro(v, padrao) {
    var n = Number(v);
    return isFinite(n) ? n : padrao;
  }
  function diferencaAngular(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /* ---------------- endereço do servidor ----------------
     No domínio publicado conecta no próprio host; em localhost (Live
     Server do VS Code) conecta no servidor de produção, pra testar
     junto com o pessoal; arquivo local (file://) fica solo. */
  function urlSala(codigo) {
    var host = window.location.hostname || '';
    if (window.location.protocol === 'file:') return null;
    var destino;
    if (!host || host === 'localhost' || host === '127.0.0.1' ||
        /\.local$/.test(host) || host.indexOf('.') === -1) {
      destino = SERVIDOR_PRODUCAO;
    } else {
      destino = window.location.host;
    }
    return 'wss://' + destino + '/api/sala/' + codigo + '/ws';
  }

  /* ---------------- envio ---------------- */
  function enviar(obj) {
    if (!ws || ws.readyState !== 1) return false;
    try { ws.send(JSON.stringify(obj)); return true; } catch (e) { return false; }
  }

  function posicaoLocal() {
    var p = (ganchos && ganchos.posicaoLocal) ? ganchos.posicaoLocal() : null;
    return {
      x: numeroSeguro(p && p.x, 0), y: numeroSeguro(p && p.y, 0),
      z: numeroSeguro(p && p.z, 0), rot: numeroSeguro(p && p.rot, 0),
      cenario: (p && p.cenario) || cenarioLocal,
      estado: (p && p.estado) || 'parado',
      armaGuardada: !!(p && p.armaGuardada)
    };
  }

  /* cfg que viaja pra sala: só o que o boneco/ficha dos outros precisam */
  function cfgPublica(personagem) {
    if (!personagem) return {};
    return {
      nome: personagem.nome, raca: personagem.raca,
      subraca: personagem.subraca || null,
      ancestral: personagem.ancestral || null,
      classe: personagem.classe, subclasse: personagem.subclasse || null,
      antecedente: personagem.antecedente || null,
      alinhamento: personagem.alinhamento || null,
      nivel: personagem.nivel || 1, xp: personagem.xp || 0,
      altura: personagem.altura, peso: personagem.peso,
      corPele: personagem.corPele, corCabelo: personagem.corCabelo,
      corOlhos: personagem.corOlhos, estiloCabelo: personagem.estiloCabelo,
      barba: !!personagem.barba,
      atributosBase: personagem.atributosBase || {},
      bonusEscolha: personagem.bonusEscolha || {},
      periciasClasse: personagem.periciasClasse || [],
      periciasExtras: personagem.periciasExtras || []
    };
  }

  /* ---------------- plaquinha sobre a cabeça ---------------- */
  function desenharPlaquinha(registro) {
    var canvas = registro.plaquinhaCanvas;
    var ctx = canvas.getContext('2d');
    var p = registro.personagem || {};
    var d = window.DND;
    var nomeClasse = (d && d.CLASSES && d.CLASSES[p.classe])
      ? d.CLASSES[p.classe].nome : (p.classe || '');
    var linha1 = (registro.papel === 'mestre' ? '👑 ' : '') + registro.nome;
    var linha2 = 'Nv ' + (p.nivel || 1) + (nomeClasse ? ' · ' + nomeClasse : '');
    var pv = registro.pv || { atual: 1, max: 1 };
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(12,6,7,0.66)';
    var raio = 26;
    ctx.beginPath();
    ctx.moveTo(6 + raio, 6);
    ctx.arcTo(canvas.width - 6, 6, canvas.width - 6, canvas.height - 6, raio);
    ctx.arcTo(canvas.width - 6, canvas.height - 6, 6, canvas.height - 6, raio);
    ctx.arcTo(6, canvas.height - 6, 6, 6, raio);
    ctx.arcTo(6, 6, canvas.width - 6, 6, raio);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = registro.papel === 'mestre'
      ? 'rgba(232,201,143,0.85)' : 'rgba(224,52,47,0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d9';
    ctx.font = '700 44px Inter, system-ui, sans-serif';
    ctx.fillText(linha1, canvas.width / 2, 58, canvas.width - 36);
    ctx.fillStyle = 'rgba(245,230,200,0.82)';
    ctx.font = '600 34px Inter, system-ui, sans-serif';
    ctx.fillText(linha2, canvas.width / 2, 102, canvas.width - 36);
    /* barrinha de PV */
    var larguraBarra = canvas.width - 90;
    var fracao = pv.max > 0 ? limitar(pv.atual / pv.max, 0, 1) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(45, 118, larguraBarra, 13);
    ctx.fillStyle = fracao > 0.35 ? '#7ac74f' : '#e0342f';
    ctx.fillRect(45, 118, larguraBarra * fracao, 13);
    registro.plaquinhaTextura.needsUpdate = true;
  }

  function aplicarAparenciaRemoto(registro) {
    var p = registro.personagem || {};
    var corEscama = null;
    if (p.ancestral && window.DND && window.DND.RACAS.draconato &&
        window.DND.RACAS.draconato.ancestrais[p.ancestral]) {
      corEscama = window.DND.RACAS.draconato.ancestrais[p.ancestral].cor;
    }
    try {
      registro.boneco.aplicarAparencia({
        raca: p.raca, subraca: p.subraca, ancestral: p.ancestral,
        classe: p.classe, altura: p.altura, peso: p.peso,
        corPele: p.corPele, corCabelo: p.corCabelo, corOlhos: p.corOlhos,
        estiloCabelo: p.estiloCabelo, barba: p.barba, corEscama: corEscama
      });
    } catch (e) { /* cfg estranha de outro cliente não derruba a cena */ }
    var altura = limitar(numeroSeguro(p.altura, 1.7), 0.7, 2.4);
    registro.plaquinha.position.y = altura + 0.52;
  }

  function criarRemoto(jogador) {
    if (!ganchos || !ganchos.cena || !window.criarPersonagem) return null;
    var boneco = window.criarPersonagem(window.THREE, window.util);
    var canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 144;
    var textura = new window.THREE.CanvasTexture(canvas);
    var plaquinha = new window.THREE.Sprite(new window.THREE.SpriteMaterial({
      map: textura, transparent: true, depthWrite: false
    }));
    plaquinha.scale.set(1.85, 0.52, 1);
    boneco.grupo.add(plaquinha);
    var pos = jogador.pos || {};
    var registro = {
      id: jogador.id,
      nome: jogador.nome || 'Aventureiro',
      papel: jogador.papel || 'jogador',
      espectador: !!jogador.espectador,
      personagem: jogador.personagem || {},
      pv: jogador.pv || { atual: 1, max: 1 },
      boneco: boneco,
      plaquinha: plaquinha,
      plaquinhaCanvas: canvas,
      plaquinhaTextura: textura,
      pos: {
        x: numeroSeguro(pos.x, 0), y: numeroSeguro(pos.y, 0),
        z: numeroSeguro(pos.z, 0), rot: numeroSeguro(pos.rot, 0)
      },
      alvo: null,
      cenario: pos.cenario || cenarioSala || cenarioLocal,
      estadoAnim: pos.estado || 'parado',
      armaGuardada: !!pos.armaGuardada
    };
    registro.alvo = {
      x: registro.pos.x, y: registro.pos.y,
      z: registro.pos.z, rot: registro.pos.rot
    };
    boneco.grupo.position.set(registro.pos.x, registro.pos.y, registro.pos.z);
    boneco.grupo.rotation.y = registro.pos.rot;
    aplicarAparenciaRemoto(registro);
    if (boneco.definirArmaGuardada) {
      boneco.definirArmaGuardada(registro.armaGuardada);
    }
    desenharPlaquinha(registro);
    atualizarVisibilidade(registro);
    ganchos.cena.add(boneco.grupo);
    remotos[registro.id] = registro;
    return registro;
  }

  function removerRemoto(id) {
    var registro = remotos[id];
    if (!registro) return;
    delete remotos[id];
    if (ganchos && ganchos.cena) ganchos.cena.remove(registro.boneco.grupo);
    registro.boneco.grupo.traverse(function (obj) {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        var materiais = Array.isArray(obj.material) ? obj.material : [obj.material];
        materiais.forEach(function (m) {
          if (m.userData && m.userData.descartavel) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        });
      }
    });
    if (registro.plaquinhaTextura) registro.plaquinhaTextura.dispose();
    if (registro.plaquinha.material) registro.plaquinha.material.dispose();
  }

  function limparRemotos() {
    Object.keys(remotos).forEach(removerRemoto);
  }

  function atualizarVisibilidade(registro) {
    /* espectador (mestre deus) não tem boneco no mundo */
    registro.boneco.grupo.visible = !registro.espectador &&
      registro.cenario === cenarioLocal;
  }
  function atualizarVisibilidades() {
    Object.keys(remotos).forEach(function (id) { atualizarVisibilidade(remotos[id]); });
  }

  /* ---------------- chat + presença (DOM, sem innerHTML de usuário) ------- */
  function linhaChat(classe, nome, texto) {
    var caixa = $('chat-mensagens');
    if (!caixa) return;
    var linha = document.createElement('div');
    linha.className = 'chat-linha ' + (classe || '');
    if (nome) {
      var forte = document.createElement('strong');
      forte.textContent = nome + ': ';
      linha.appendChild(forte);
    }
    linha.appendChild(document.createTextNode(texto));
    caixa.appendChild(linha);
    while (caixa.children.length > 80) caixa.removeChild(caixa.firstChild);
    caixa.scrollTop = caixa.scrollHeight;
    var painel = $('chat-mesa');
    if (painel && painel.classList.contains('escondido')) {
      naoLidas++;
      atualizarBadgeChat();
    }
  }
  function atualizarBadgeChat() {
    var badge = $('chat-badge');
    if (!badge) return;
    badge.textContent = naoLidas > 9 ? '9+' : String(naoLidas);
    badge.classList.toggle('escondido', naoLidas === 0);
  }

  function atualizarPresenca() {
    var painel = $('painel-sala');
    var lista = $('sala-jogadores');
    var titulo = $('sala-titulo');
    var status = $('sala-status');
    if (!painel || !lista) return;
    if (estadoConexao === 'solo' || !salaAtual) {
      painel.classList.add('escondido');
      return;
    }
    painel.classList.remove('escondido');
    if (titulo) {
      titulo.textContent = '🗝️ Sala ' + salaAtual.codigo +
        (salaAtual.nome ? ' · ' + salaAtual.nome : '');
    }
    if (status) {
      status.textContent =
        estadoConexao === 'online'
          ? (meuPapel === 'mestre' ? '👑 você é o mestre' : 'conectado')
          : estadoConexao === 'reconectando' ? 'reconectando…'
          : 'conectando…';
    }
    lista.innerHTML = '';
    function item(nome, papel, personagem, pv, eu, espectador) {
      var li = document.createElement('li');
      var d = window.DND;
      var classe = personagem && d && d.CLASSES && d.CLASSES[personagem.classe]
        ? d.CLASSES[personagem.classe].nome : '';
      li.textContent = (papel === 'mestre' ? '👑 ' : '⚔ ') + nome +
        (eu ? ' (você)' : '') +
        ' · Nv ' + ((personagem && personagem.nivel) || 1) +
        (classe ? ' ' + classe : '') +
        (pv ? ' · ❤️ ' + pv.atual + '/' + pv.max : '') +
        (espectador ? ' · 👁' : '');
      lista.appendChild(li);
    }
    if (estadoConexao === 'online' || meuId) {
      item((personagemLocal && personagemLocal.nome) || 'Você',
        meuPapel, personagemLocal, pvLocal, true,
        !!(ganchos && ganchos.ehEspectadorLocal && ganchos.ehEspectadorLocal()));
    }
    Object.keys(remotos).forEach(function (id) {
      var r = remotos[id];
      item(r.nome, r.papel, r.personagem, r.pv, false, r.espectador);
    });
    if (ganchos && ganchos.aoPresenca) ganchos.aoPresenca();
  }

  /* ---------------- mensagens do servidor ---------------- */
  function tratarMensagem(msg) {
    if (!msg) return;
    var tipo = msg.tipo || msg.type;
    if (typeof tipo !== 'string') return;
    var registro;
    switch (tipo) {
      case 'bemvindo':
        meuId = msg.id;
        meuPapel = msg.papel;
        cenarioSala = msg.cenario || cenarioSala;
        estadoConexao = 'online';
        tentativas = 0;
        limparRemotos();
        (msg.jogadores || []).forEach(function (j) {
          if (j.id !== meuId) criarRemoto(j);
        });
        linhaChat('sistema', null, 'Conectado à sala ' + salaAtual.codigo +
          (meuPapel === 'mestre' ? ' como mestre 👑' : '') + '.');
        if (ganchos && ganchos.aoPapel) ganchos.aoPapel(meuPapel);
        if (Array.isArray(msg.props) && ganchos && ganchos.aoProps) {
          ganchos.aoProps(msg.props);
        }
        /* reconectou já espectador: a sala precisa saber de novo */
        if (ganchos && ganchos.ehEspectadorLocal &&
            ganchos.ehEspectadorLocal()) {
          enviar({ tipo: 'modo', espectador: true });
        }
        /* mestre impõe o cenário inicial que escolheu; jogador acompanha
           o cenário atual da sala */
        if (meuPapel === 'mestre') {
          if (cenarioSala && cenarioLocal !== cenarioSala) {
            enviar({ type: 'cenario', cenario: cenarioLocal });
          }
        } else if (cenarioSala && cenarioSala !== cenarioLocal &&
                   ganchos && ganchos.aoCenarioRemoto) {
          ganchos.aoCenarioRemoto(cenarioSala);
        }
        atualizarPresenca();
        break;
      case 'entrou':
        if (msg.jogador && msg.jogador.id !== meuId) {
          criarRemoto(msg.jogador);
          linhaChat('sistema', null, '⚔ ' + msg.jogador.nome + ' entrou na mesa.');
          avisar('⚔ ' + msg.jogador.nome + ' entrou na mesa!');
        }
        atualizarPresenca();
        break;
      case 'saiu':
        registro = remotos[msg.id];
        removerRemoto(msg.id);
        linhaChat('sistema', null, (msg.nome || (registro && registro.nome) || 'Alguém') +
          ' saiu da mesa.');
        atualizarPresenca();
        break;
      case 'moveu':
        registro = remotos[msg.id];
        if (registro) {
          registro.alvo = {
            x: numeroSeguro(msg.x, registro.alvo.x),
            y: numeroSeguro(msg.y, registro.alvo.y),
            z: numeroSeguro(msg.z, registro.alvo.z),
            rot: numeroSeguro(msg.rot, registro.alvo.rot)
          };
          if (msg.cenario && msg.cenario !== registro.cenario) {
            registro.cenario = msg.cenario;
            /* trocou de cenário: nasce no spawn dele, sem deslizar pelo mapa */
            registro.pos = {
              x: registro.alvo.x, y: registro.alvo.y,
              z: registro.alvo.z, rot: registro.alvo.rot
            };
            atualizarVisibilidade(registro);
          }
          registro.estadoAnim = msg.estado || 'parado';
          if (!!msg.armaGuardada !== registro.armaGuardada) {
            registro.armaGuardada = !!msg.armaGuardada;
            if (registro.boneco.definirArmaGuardada) {
              registro.boneco.definirArmaGuardada(registro.armaGuardada);
            }
          }
        }
        break;
      case 'chat':
        linhaChat(msg.id === meuId ? 'eu' : '', msg.nome, String(msg.texto || ''));
        break;
      case 'dado':
        linhaChat('dado', null, '🎲 ' + msg.nome + ' rolou ' + msg.formula +
          ' = ' + msg.resultado +
          (msg.detalhe ? ' (' + msg.detalhe + ')' : ''));
        if (ganchos && ganchos.aoDado) ganchos.aoDado(msg);
        break;
      case 'cenario':
        cenarioSala = msg.cenario;
        if (msg.cenario && msg.cenario !== cenarioLocal &&
            ganchos && ganchos.aoCenarioRemoto) {
          linhaChat('sistema', null, '🗺️ ' + (msg.por || 'O mestre') +
            ' levou o grupo para outro cenário.');
          ganchos.aoCenarioRemoto(msg.cenario);
        }
        break;
      case 'expressao':
        registro = remotos[msg.id];
        if (registro && registro.boneco.definirExpressao &&
            EXPRESSOES.indexOf(msg.expressao) >= 0) {
          registro.boneco.definirExpressao(msg.expressao, 2.4);
        }
        break;
      case 'pv':
        registro = remotos[msg.id];
        if (registro) {
          registro.pv = {
            atual: numeroSeguro(msg.atual, registro.pv.atual),
            max: numeroSeguro(msg.max, registro.pv.max)
          };
          desenharPlaquinha(registro);
          atualizarPresenca();
        }
        break;
      case 'personagem':
        registro = remotos[msg.id];
        if (registro) {
          if (msg.nome) registro.nome = msg.nome;
          if (msg.personagem) registro.personagem = msg.personagem;
          aplicarAparenciaRemoto(registro);
          desenharPlaquinha(registro);
          atualizarPresenca();
        }
        break;
      case 'mestre':
        Object.keys(remotos).forEach(function (id) {
          remotos[id].papel = id === msg.id ? 'mestre' : 'jogador';
          desenharPlaquinha(remotos[id]);
        });
        if (msg.id === meuId) {
          meuPapel = 'mestre';
          avisar('👑 O mestre saiu — você virou o mestre da mesa!');
        } else {
          meuPapel = 'jogador';
          linhaChat('sistema', null, '👑 ' + (msg.nome || 'Alguém') +
            ' virou o mestre da mesa.');
        }
        if (ganchos && ganchos.aoPapel) ganchos.aoPapel(meuPapel);
        if (Array.isArray(msg.props) && ganchos && ganchos.aoProps) {
          ganchos.aoProps(msg.props);
        }
        atualizarPresenca();
        break;
      case 'erro':
        if (msg.mensagem) {
          linhaChat('sistema', null, '⚠ ' + msg.mensagem);
          avisar('⚠ ' + msg.mensagem);
        }
        if (msg.fatal) {
          querConectar = false;
          estadoConexao = 'solo';
          limparRemotos();
          atualizarPresenca();
        }
        break;
      case 'modo':
        /* alguém virou espectador/personagem (presença) */
        registro = remotos[msg.id];
        if (registro) {
          registro.espectador = !!msg.espectador;
          atualizarVisibilidade(registro);
          linhaChat('sistema', null, registro.espectador
            ? '👁 ' + registro.nome + ' virou espectador.'
            : '⚔ ' + registro.nome + ' voltou ao personagem.');
        }
        atualizarPresenca();
        break;
      case 'presenca':
        (msg.jogadores || []).forEach(function (j) {
          var r = remotos[j.id];
          if (r) {
            r.espectador = !!j.espectador;
            if (j.pv) r.pv = j.pv;
            atualizarVisibilidade(r);
            desenharPlaquinha(r);
          }
        });
        atualizarPresenca();
        break;
      case 'props':
        if (ganchos && ganchos.aoProps) ganchos.aoProps(msg.props || []);
        break;
      case 'prop-colocado':
        if (ganchos && ganchos.aoPropColocado) ganchos.aoPropColocado(msg.prop);
        break;
      case 'prop-apagado':
        if (ganchos && ganchos.aoPropApagado) ganchos.aoPropApagado(msg.id);
        break;
      case 'props-limpos':
        if (ganchos && ganchos.aoPropsLimpos) ganchos.aoPropsLimpos();
        break;
      case 'acao':
        /* ação do mestre em mim: aplicar na ficha/posição e sincronizar
           é trabalho do núcleo/painel (gancho aoAcao) */
        if (msg.alvo && meuId && msg.alvo !== meuId) break;
        if (ganchos && ganchos.aoAcao) ganchos.aoAcao(msg);
        break;
      case 'pong':
        break;
    }
  }

  /* ---------------- conexão ---------------- */
  function agendarReconexao() {
    if (!querConectar || timerReconexao) return;
    tentativas++;
    var espera = Math.min(15000, 1000 * Math.pow(2, Math.min(tentativas, 4)));
    estadoConexao = 'reconectando';
    atualizarPresenca();
    timerReconexao = setTimeout(function () {
      timerReconexao = null;
      abrirSocket();
    }, espera);
  }

  function abrirSocket() {
    if (!salaAtual) return;
    var url = urlSala(salaAtual.codigo);
    if (!url) {
      estadoConexao = 'solo';
      if (!avisouSolo) {
        avisouSolo = true;
        avisar('🌐 Aberto como arquivo local: você entra solo. ' +
          'Pelo link publicado a sala conecta com o grupo.');
      }
      atualizarPresenca();
      return;
    }
    estadoConexao = tentativas > 0 ? 'reconectando' : 'conectando';
    atualizarPresenca();
    var socket;
    try {
      socket = new WebSocket(url);
    } catch (e) {
      agendarReconexao();
      return;
    }
    ws = socket;
    var abriu = false;
    var recebeuBemVindo = false;
    var timerLimite = setTimeout(function () {
      if (!recebeuBemVindo && ws === socket) {
        try { socket.close(); } catch (e) { /* já fechou */ }
      }
    }, 8000);

    socket.onopen = function () {
      if (ws !== socket) return;
      abriu = true;
      enviar({
        type: 'entrar',
        papel: meuPapel === 'mestre' || (salaAtual && salaAtual.papel === 'mestre')
          ? 'mestre' : 'jogador',
        nome: (personagemLocal && personagemLocal.nome) || 'Aventureiro',
        personagem: cfgPublica(personagemLocal),
        pos: posicaoLocal(),
        pv: pvLocal
      });
      clearInterval(timerPing);
      timerPing = setInterval(function () { enviar({ type: 'ping' }); }, 25000);
    };
    socket.onmessage = function (evento) {
      if (ws !== socket) return;
      var msg;
      try { msg = JSON.parse(evento.data); } catch (e) { return; }
      if (msg && msg.type === 'bemvindo') {
        recebeuBemVindo = true;
        clearTimeout(timerLimite);
      }
      tratarMensagem(msg);
    };
    socket.onerror = function () { /* onclose cuida */ };
    socket.onclose = function () {
      clearTimeout(timerLimite);
      clearInterval(timerPing);
      if (ws !== socket) return;
      ws = null;
      meuId = null;
      limparRemotos();
      if (!querConectar) {
        estadoConexao = 'solo';
        atualizarPresenca();
        return;
      }
      if (!recebeuBemVindo && tentativas === 0 && !abriu) {
        /* primeira tentativa nem abriu: servidor fora/sem rede — solo
           honesto, mas continua tentando em segundo plano */
        if (!avisouSolo) {
          avisouSolo = true;
          avisar('🌐 Não consegui conectar na sala agora — você entra solo ' +
            'e eu sigo tentando reconectar.');
        }
      } else if (recebeuBemVindo) {
        linhaChat('sistema', null, 'Conexão caiu — tentando reconectar…');
      }
      agendarReconexao();
    };
  }

  /* ---------------- API pública ---------------- */
  window.MULTI = {
    iniciar: function (g) {
      ganchos = g || {};
      ligarChatUI();
    },
    conectar: function (sala, personagem, ficha) {
      if (!sala || !sala.codigo) return;
      var mesmaSala = salaAtual && salaAtual.codigo === sala.codigo &&
        estadoConexao === 'online';
      salaAtual = sala;
      personagemLocal = personagem;
      if (ficha && ficha.pvMax) {
        var atual = personagem && personagem.pvAtual != null
          ? personagem.pvAtual : ficha.pvMax;
        pvLocal = { atual: limitar(atual, 0, ficha.pvMax), max: ficha.pvMax };
      }
      querConectar = true;
      avisouSolo = false;
      if (mesmaSala) {
        enviar({
          type: 'personagem',
          nome: personagem && personagem.nome,
          personagem: cfgPublica(personagem)
        });
        enviar({ type: 'pv', atual: pvLocal.atual, max: pvLocal.max });
        atualizarPresenca();
        return;
      }
      meuPapel = null;
      tentativas = 0;
      if (ws) {
        var antigo = ws;
        ws = null;
        try { antigo.close(); } catch (e) { /* segue */ }
      }
      limparRemotos();
      if (ganchos && ganchos.aoConectarSala) ganchos.aoConectarSala();
      abrirSocket();
      atualizarPresenca();
    },
    desconectar: function () {
      querConectar = false;
      clearTimeout(timerReconexao);
      timerReconexao = null;
      clearInterval(timerPing);
      if (ws) {
        var socket = ws;
        ws = null;
        try { socket.close(); } catch (e) { /* segue */ }
      }
      meuId = null;
      meuPapel = null;
      estadoConexao = 'solo';
      limparRemotos();
      atualizarPresenca();
      var painelChat = $('chat-mesa');
      if (painelChat) painelChat.classList.add('escondido');
    },
    atualizar: function (dt, tempo) {
      Object.keys(remotos).forEach(function (id) {
        var r = remotos[id];
        var dx = r.alvo.x - r.pos.x;
        var dz = r.alvo.z - r.pos.z;
        var distancia = Math.hypot(dx, dz);
        if (distancia > 7) {
          r.pos.x = r.alvo.x; r.pos.y = r.alvo.y;
          r.pos.z = r.alvo.z; r.pos.rot = r.alvo.rot;
        } else {
          var k = 1 - Math.exp(-11 * dt);
          r.pos.x += dx * k;
          r.pos.z += dz * k;
          r.pos.y += (r.alvo.y - r.pos.y) * (1 - Math.exp(-14 * dt));
          r.pos.rot += diferencaAngular(r.alvo.rot, r.pos.rot) *
            (1 - Math.exp(-12 * dt));
        }
        r.boneco.grupo.position.set(r.pos.x, r.pos.y, r.pos.z);
        r.boneco.grupo.rotation.y = r.pos.rot;
        var velocidade = r.estadoAnim === 'correr' ? 7.5
          : r.estadoAnim === 'andar' ? 4.2 : 0;
        if (distancia < 0.04 && r.estadoAnim !== 'pular') velocidade = 0;
        r.boneco.animar(velocidade, tempo, r.estadoAnim === 'pular');
      });
    },
    definirCenarioLocal: function (chave) {
      cenarioLocal = chave;
      atualizarVisibilidades();
    },
    pedirCenario: function (chave) {
      if (CENARIOS.indexOf(chave) < 0) return false;
      return enviar({ type: 'cenario', cenario: chave });
    },
    enviarMovimento: function () {
      if (estadoConexao !== 'online') return;
      if (ganchos && ganchos.ehEspectadorLocal &&
          ganchos.ehEspectadorLocal()) return;
      var p = posicaoLocal();
      enviar({
        type: 'mover', x: p.x, y: p.y, z: p.z, rot: p.rot,
        cenario: p.cenario, estado: p.estado,
        armaGuardada: p.armaGuardada
      });
    },
    enviarChat: function (texto) {
      texto = String(texto || '').trim().slice(0, 300);
      if (!texto) return false;
      if (estadoConexao !== 'online') {
        linhaChat('eu', (personagemLocal && personagemLocal.nome) || 'Você', texto);
        linhaChat('sistema', null, '(solo — ninguém ouviu)');
        return false;
      }
      return enviar({ type: 'chat', texto: texto });
    },
    enviarDado: function (formula, resultado, detalhe) {
      return enviar({
        type: 'dado', formula: formula, resultado: resultado,
        detalhe: detalhe || ''
      });
    },
    enviarExpressao: function (nome) {
      if (EXPRESSOES.indexOf(nome) < 0) return;
      if (ganchos && ganchos.aoExpressaoLocal) ganchos.aoExpressaoLocal(nome);
      enviar({ type: 'expressao', expressao: nome });
    },
    enviarPv: function (atual, max) {
      pvLocal = { atual: atual, max: max };
      enviar({ type: 'pv', atual: atual, max: max });
      atualizarPresenca();
    },
    enviarPersonagem: function (personagem) {
      personagemLocal = personagem;
      enviar({
        type: 'personagem',
        nome: personagem && personagem.nome,
        personagem: cfgPublica(personagem)
      });
      atualizarPresenca();
    },
    /* ----- Modo Mestre Deus (protocolo {tipo:...}) ----- */
    definirEspectador: function (espectador) {
      atualizarPresenca();
      return enviar({ tipo: 'modo', espectador: !!espectador });
    },
    colocarProp: function (prop) {
      return enviar({ tipo: 'prop-colocar', prop: prop });
    },
    apagarProp: function (id) {
      return enviar({ tipo: 'prop-apagar', id: id });
    },
    limparProps: function () {
      return enviar({ tipo: 'props-limpar' });
    },
    acaoJogador: function (alvo, acao, valor, pos) {
      var msg = { tipo: 'acao-jogador', alvo: alvo, acao: acao };
      if (valor != null) msg.valor = valor;
      if (pos) msg.pos = pos;
      return enviar(msg);
    },
    registrarSistema: function (texto) {
      linhaChat('sistema', null, texto);
    },
    jogadores: function () {
      if (estadoConexao === 'solo' || !salaAtual) return [];
      var lista = [{
        id: meuId,
        nome: (personagemLocal && personagemLocal.nome) || 'Você',
        papel: meuPapel, eu: true,
        espectador: !!(ganchos && ganchos.ehEspectadorLocal &&
          ganchos.ehEspectadorLocal()),
        personagem: personagemLocal || {}, pv: pvLocal
      }];
      Object.keys(remotos).forEach(function (id) {
        var r = remotos[id];
        lista.push({
          id: r.id, nome: r.nome, papel: r.papel, eu: false,
          espectador: !!r.espectador,
          personagem: r.personagem || {}, pv: r.pv
        });
      });
      return lista;
    },
    /* posições já sincronizadas dos remotos (sem tráfego novo):
       cabeça dos monstros vira pro jogador mais próximo em cada cliente */
    posicoes: function () {
      return Object.keys(remotos).map(function (id) {
        var r = remotos[id];
        return { x: r.pos.x, y: r.pos.y, z: r.pos.z,
          cenario: r.cenario, espectador: !!r.espectador };
      });
    },
    conectado: function () { return estadoConexao === 'online'; },
    ehMestre: function () { return estadoConexao === 'online' && meuPapel === 'mestre'; },
    estado: function () {
      return {
        conexao: estadoConexao, papel: meuPapel, id: meuId,
        codigo: salaAtual && salaAtual.codigo,
        jogadores: Object.keys(remotos).length + (meuId ? 1 : 0)
      };
    }
  };

  /* ---------------- UI do chat ---------------- */
  var chatLigado = false;
  function ligarChatUI() {
    if (chatLigado) return;
    chatLigado = true;
    var botao = $('botao-chat');
    var painel = $('chat-mesa');
    var form = $('form-chat');
    var campo = $('campo-chat');
    if (botao && painel) {
      botao.addEventListener('click', function () {
        var abrir = painel.classList.contains('escondido');
        painel.classList.toggle('escondido', !abrir);
        if (abrir) {
          naoLidas = 0;
          atualizarBadgeChat();
          if (campo && window.matchMedia &&
              !window.matchMedia('(pointer: coarse)').matches) campo.focus();
        }
        botao.blur();
      });
    }
    var fechar = $('botao-fechar-chat');
    if (fechar && painel) {
      fechar.addEventListener('click', function () {
        painel.classList.add('escondido');
      });
    }
    if (form && campo) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        window.MULTI.enviarChat(campo.value);
        campo.value = '';
        campo.blur();
      });
    }
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-expressao]'),
      function (b) {
        b.addEventListener('click', function () {
          window.MULTI.enviarExpressao(b.getAttribute('data-expressao'));
          b.blur();
        });
      }
    );
  }
})();
