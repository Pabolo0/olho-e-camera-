/* criacao.js — telas da Mesa de RPG 3D: menu, criar/entrar na mesa,
   criador de personagem D&D 5e (com prévia 3D), HUD, ficha e dados.
   Contratos: window.DND (js/dnd-dados.js), window.criarPersonagem (js/personagem.js)
   e window.MESA (js/app.js). Expõe window.CRIACAO. */
(function () {
  'use strict';

  var CHAVE_PERSONAGEM = 'mesa-rpg-3d:personagem';
  var CHAVE_SALA = 'mesa-rpg-3d:sala';
  var CENARIOS = ['taberna', 'floresta', 'ilha', 'navio', 'caverna', 'cidade'];
  var ARRAY_PADRAO = [15, 14, 13, 12, 10, 8];
  /* Cores NÃO são globais: cada raça/sub-raça tem a própria paleta restrita
     em DND.APARENCIA (js/dnd-dados.js) — elfo não fica verde, meio-orc não
     fica rosa, drow é só pele escura + cabelo branco/prateado etc. */
  var NOMES_ETAPAS = ['Nome e raça', 'Classe', 'Atributos', 'Antecedente', 'Resumo'];

  /* ---------------- utilidades ---------------- */
  function $(id) { return document.getElementById(id); }
  function DND() { return window.DND || null; }

  function escaparHtml(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function formatarMod(mod) {
    mod = Number(mod) || 0;
    return (mod >= 0 ? '+' : '−') + Math.abs(mod);
  }
  function formatarNumero(n, casas) {
    return Number(n).toFixed(casas == null ? 0 : casas).replace('.', ',');
  }
  function formatarDeslocamento(valor) {
    if (valor == null || valor === '') return '—';
    if (typeof valor === 'number') return formatarNumero(valor, valor % 1 ? 1 : 0) + ' m';
    return String(valor);
  }
  function corCss(cor, padrao) {
    if (cor == null || cor === '') return padrao || '#f0c297';
    if (typeof cor === 'number') {
      var hex = cor.toString(16);
      while (hex.length < 6) hex = '0' + hex;
      return '#' + hex;
    }
    return String(cor);
  }
  function guardar(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem storage: segue sem salvar */ }
  }
  function lerGuardado(chave) {
    try {
      var bruto = localStorage.getItem(chave);
      return bruto ? JSON.parse(bruto) : null;
    } catch (e) { return null; }
  }

  /* Normaliza coleções do DND que podem vir como objeto {chave: dados}
     ou como lista [{chave, ...}] — devolve sempre [{chave, dados}]. */
  function listaDe(colecao) {
    if (!colecao) return [];
    if (Array.isArray(colecao)) {
      return colecao.map(function (item, i) {
        if (item && typeof item === 'object') {
          return { chave: item.chave || item.id || item.nome || String(i), dados: item };
        }
        return { chave: String(item), dados: { nome: String(item) } };
      });
    }
    return Object.keys(colecao).map(function (chave) {
      var dados = colecao[chave];
      if (!dados || typeof dados !== 'object') dados = { nome: String(dados) };
      return { chave: chave, dados: dados };
    });
  }
  function buscarNaLista(lista, chave) {
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].chave === chave) return lista[i];
    }
    return null;
  }
  function nomeDe(dados, chave) {
    return (dados && dados.nome) || chave || '—';
  }
  function atributos() {
    var d = DND();
    return (d && d.ATRIBUTOS && d.ATRIBUTOS.length)
      ? d.ATRIBUTOS : ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
  }
  function nomeAtributo(sigla) {
    var d = DND();
    return (d && d.NOMES_ATRIBUTO && d.NOMES_ATRIBUTO[sigla]) || sigla;
  }
  function formatarBonus(bonus) {
    if (!bonus || typeof bonus !== 'object') return '';
    return Object.keys(bonus)
      .filter(function (a) { return bonus[a]; })
      .map(function (a) { return formatarMod(bonus[a]) + ' ' + a; })
      .join(' · ');
  }

  /* ---------------- estado ---------------- */
  var rascunho = null;      // personagem em construção (formato salvo)
  var salaAtual = null;     // {codigo, nome, sistema, cenario}
  var etapaAtual = 1;
  var etapaMaxima = 1;
  var metodoAtributos = 'array';
  var pool = [];            // [{id, valor, dono}] dono = sigla do atributo ou null
  var proximoIdPool = 1;
  var fichaSelecionadaPool = null;
  var rolandoAtributos = false;
  var estadoMundo = null;   // {personagem, ficha, sala} depois de entrar

  function racaAtual() {
    var d = DND();
    return (d && rascunho && d.RACAS && d.RACAS[rascunho.raca]) || null;
  }
  function classeAtual() {
    var d = DND();
    return (d && rascunho && d.CLASSES && d.CLASSES[rascunho.classe]) || null;
  }
  function subracaAtual() {
    var raca = racaAtual();
    if (!raca || !rascunho.subraca) return null;
    var achada = buscarNaLista(listaDe(raca.subracas), rascunho.subraca);
    return achada ? achada.dados : null;
  }
  function ancestralAtual() {
    var raca = racaAtual();
    if (!raca || !rascunho.ancestral) return null;
    var achado = buscarNaLista(listaDe(raca.ancestrais), rascunho.ancestral);
    return achado ? achado.dados : null;
  }
  function ehMeioElfo() {
    if (!rascunho) return false;
    var chave = String(rascunho.raca || '').toLowerCase().replace(/[^a-z]/g, '');
    var raca = racaAtual();
    var nome = String((raca && raca.nome) || '').toLowerCase().replace(/[^a-z]/g, '');
    return chave === 'meioelfo' || nome === 'meioelfo';
  }
  /* Config do "+1 em dois atributos" (meio-elfo) ou equivalente da raça. */
  function configBonusEscolha() {
    var raca = racaAtual();
    var cfg = raca && raca.bonusEscolha;
    if (cfg && typeof cfg === 'object') {
      return {
        quantidade: cfg.quantidade || 2,
        valor: cfg.valor || 1,
        exceto: cfg.exceto || cfg.excluir || (ehMeioElfo() ? ['CAR'] : [])
      };
    }
    if (typeof cfg === 'number' && cfg > 0) {
      return { quantidade: cfg, valor: 1, exceto: ehMeioElfo() ? ['CAR'] : [] };
    }
    if (ehMeioElfo()) return { quantidade: 2, valor: 1, exceto: ['CAR'] };
    return null;
  }
  function qtdPericiasExtras() {
    var raca = racaAtual();
    var bruto = raca && (raca.periciasExtras != null ? raca.periciasExtras : raca.periciasEscolha);
    if (typeof bruto === 'number') return bruto;
    if (bruto && typeof bruto === 'object') return bruto.quantidade || 0;
    return ehMeioElfo() ? 2 : 0;
  }
  function bonusRacialAtributo(sigla) {
    var total = 0;
    var raca = racaAtual();
    var sub = subracaAtual();
    if (raca && raca.bonus && raca.bonus[sigla]) total += raca.bonus[sigla];
    if (sub && sub.bonus && sub.bonus[sigla]) total += sub.bonus[sigla];
    if (rascunho && rascunho.bonusEscolha && rascunho.bonusEscolha[sigla]) {
      total += rascunho.bonusEscolha[sigla];
    }
    return total;
  }
  function alinhamentosLista() {
    var d = DND();
    var bruto = (d && d.ALINHAMENTOS) || [
      ['Leal e Bom', 'Neutro e Bom', 'Caótico e Bom'],
      ['Leal e Neutro', 'Neutro', 'Caótico e Neutro'],
      ['Leal e Mau', 'Neutro e Mau', 'Caótico e Mau']
    ];
    var lista = [];
    (Array.isArray(bruto) ? bruto : []).forEach(function (linha) {
      if (Array.isArray(linha)) {
        linha.forEach(function (item) {
          lista.push(item && typeof item === 'object' ? (item.nome || item.chave) : String(item));
        });
      } else if (linha && typeof linha === 'object') {
        lista.push(linha.nome || linha.chave);
      } else {
        lista.push(String(linha));
      }
    });
    return lista.slice(0, 9);
  }

  function novoRascunho(nomeManter) {
    var d = DND();
    var racas = d ? listaDe(d.RACAS) : [];
    var classes = d ? listaDe(d.CLASSES) : [];
    var antecedentes = d ? listaDe(d.ANTECEDENTES) : [];
    function preferida(lista, chaves) {
      for (var i = 0; i < chaves.length; i++) {
        if (buscarNaLista(lista, chaves[i])) return chaves[i];
      }
      return lista.length ? lista[0].chave : null;
    }
    rascunho = {
      nome: nomeManter || '',
      raca: preferida(racas, ['humano']),
      subraca: null,
      ancestral: null,
      classe: preferida(classes, ['guerreiro']),
      antecedente: preferida(antecedentes, ['soldado', 'acolito', 'acólito']),
      alinhamento: 'Neutro',
      nivel: 1,
      xp: 0,
      subclasse: null,
      altura: 1.75,
      peso: 75,
      corPele: '#f0c297',
      corCabelo: '#3a2417',
      corOlhos: '#4a2c14',
      estiloCabelo: 'curto',
      barba: false,
      atributosBase: {},
      bonusEscolha: {},
      periciasClasse: [],
      periciasExtras: [],
      incrementos: [],
      magiasConhecidas: [],
      magiasPreparadas: []
    };
    atributos().forEach(function (a) { rascunho.atributosBase[a] = null; });
    aplicarPadroesDaRaca(true);
    metodoAtributos = 'array';
    reiniciarPool(ARRAY_PADRAO);
    etapaAtual = 1;
    etapaMaxima = 1;
  }

  /* Paletas restritas da raça/sub-raça/ancestral atuais (dnd-dados.js). */
  function paletasAtuais() {
    var d = DND();
    if (!d || typeof d.paletasDe !== 'function' || !rascunho) return null;
    return d.paletasDe(rascunho.raca, rascunho.subraca, rascunho.ancestral);
  }

  /* Força pele/cabelo/olhos/estilo/barba do rascunho para dentro da paleta
     da raça: cor fora da paleta vira a válida mais próxima (distância RGB).
     É o que roda ao trocar raça/sub-raça/ancestral e na migração de save. */
  function corrigirCoresRascunho() {
    var d = DND();
    if (!d || typeof d.corrigirAparencia !== 'function' || !rascunho) return;
    var corrigido = d.corrigirAparencia(rascunho);
    rascunho.corPele = corrigido.corPele;
    rascunho.corCabelo = corrigido.corCabelo;
    rascunho.corOlhos = corrigido.corOlhos;
    rascunho.estiloCabelo = corrigido.estiloCabelo;
    rascunho.barba = corrigido.barba;
  }

  /* Migração de personagem salvo: cor inválida para a raça (save antigo,
     da época das paletas globais) abre corrigida para a mais próxima
     válida, ganha corOlhos/estiloCabelo/barba se não tinha, e o save é
     regravado já corrigido — sem apagar nenhum outro campo. */
  function migrarPersonagem(personagem) {
    if (personagem) {
      /* save antigo sem nível/XP/subclasse abre como nível 1 */
      personagem.nivel = Math.max(1, Math.min(20,
        Math.round(Number(personagem.nivel) || 1)));
      var d0 = DND();
      if (personagem.xp == null) {
        personagem.xp = (d0 && d0.XP_NIVEIS)
          ? d0.XP_NIVEIS[personagem.nivel - 1] : 0;
      }
      if (personagem.subclasse === undefined) personagem.subclasse = null;
      if (!Array.isArray(personagem.incrementos)) personagem.incrementos = [];
      if (!Array.isArray(personagem.magiasConhecidas)) personagem.magiasConhecidas = [];
      if (!Array.isArray(personagem.magiasPreparadas)) personagem.magiasPreparadas = [];
    }
    var d = DND();
    if (!personagem || !d || typeof d.corrigirAparencia !== 'function') {
      return personagem;
    }
    var corrigido = d.corrigirAparencia(personagem);
    if (corrigido !== personagem &&
        JSON.stringify(corrigido) !== JSON.stringify(personagem)) {
      guardar(CHAVE_PERSONAGEM, corrigido);
    }
    return corrigido;
  }

  /* Altura/peso padrão da raça + primeira sub-raça/ancestral; as cores são
     CORRIGIDAS para a paleta da nova raça (não resetadas à força). */
  function aplicarPadroesDaRaca(manterEscolhas) {
    var raca = racaAtual();
    if (!raca) return;
    var subs = listaDe(raca.subracas);
    if (!manterEscolhas || !buscarNaLista(subs, rascunho.subraca)) {
      rascunho.subraca = subs.length ? subs[0].chave : null;
    }
    var ancestrais = listaDe(raca.ancestrais);
    if (!manterEscolhas || !buscarNaLista(ancestrais, rascunho.ancestral)) {
      rascunho.ancestral = ancestrais.length ? ancestrais[0].chave : null;
    }
    rascunho.altura = raca.alturaPadrao != null ? raca.alturaPadrao : 1.75;
    rascunho.peso = raca.pesoPadrao != null ? raca.pesoPadrao : 75;
    if (!manterEscolhas) {
      /* troca de raça: barba volta ao padrão dela (anão/gnomo nascem de
         barba; elfo/draconato nunca têm) */
      var paletas = paletasAtuais();
      if (paletas) rascunho.barba = paletas.barbaPadrao;
    }
    corrigirCoresRascunho();
  }

  /* ---------------- navegação entre telas ---------------- */
  var TELAS = ['tela-menu', 'tela-criar', 'tela-entrar', 'tela-criacao'];

  function mostrarTela(id) {
    TELAS.forEach(function (t) { $(t).classList.toggle('escondido', t !== id); });
    if (id === 'tela-menu') atualizarMenuContinuar();
    if (id === 'tela-criacao') iniciarPrevia();
    else pararPrevia();
  }
  function fecharTelas() {
    TELAS.forEach(function (t) { $(t).classList.add('escondido'); });
    pararPrevia();
    fecharFicha();
    fecharDados();
  }
  function algumaTelaAberta() {
    return TELAS.some(function (t) { return !$(t).classList.contains('escondido'); });
  }
  function estaAberto() {
    return algumaTelaAberta() || !$('painel-ficha').classList.contains('escondido');
  }

  /* ---------------- menu inicial ---------------- */
  function personagemSalvo() {
    var p = lerGuardado(CHAVE_PERSONAGEM);
    if (!p || !p.nome || !p.raca || !p.classe) return null;
    return migrarPersonagem(p);
  }
  function nomeRacaDe(personagem) {
    var d = DND();
    var raca = d && d.RACAS && d.RACAS[personagem.raca];
    return nomeDe(raca, personagem.raca);
  }
  function nomeClasseDe(personagem) {
    var d = DND();
    var classe = d && d.CLASSES && d.CLASSES[personagem.classe];
    return nomeDe(classe, personagem.classe);
  }
  function atualizarMenuContinuar() {
    var salvo = personagemSalvo();
    var card = $('menu-continuar');
    if (!salvo) { card.classList.add('escondido'); return; }
    card.classList.remove('escondido');
    $('menu-continuar-texto').textContent =
      'Continuar como ' + salvo.nome + ' — ' + nomeRacaDe(salvo) + ' ' +
      nomeClasseDe(salvo) + ' · Nível ' + (salvo.nivel || 1);
  }

  /* ---------------- sala ---------------- */
  function gerarCodigoSala() {
    var letras = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sem I, L, O, 0, 1
    var codigo = '';
    for (var i = 0; i < 6; i++) {
      codigo += letras.charAt(Math.floor(Math.random() * letras.length));
    }
    return codigo;
  }
  function salaPadrao() {
    return { codigo: gerarCodigoSala(), nome: 'Mesa solo', sistema: 'dnd5e', cenario: 'taberna', papel: 'mestre' };
  }
  function garantirSala() {
    if (!salaAtual) salaAtual = lerGuardado(CHAVE_SALA) || salaPadrao();
    if (CENARIOS.indexOf(salaAtual.cenario) < 0) salaAtual.cenario = 'taberna';
    if (!salaAtual.sistema) salaAtual.sistema = 'dnd5e';
    if (salaAtual.papel !== 'jogador') salaAtual.papel = 'mestre';
    guardar(CHAVE_SALA, salaAtual);
    return salaAtual;
  }

  /* ---------------- entrar no mundo ---------------- */
  function obterFicha(personagem) {
    var d = DND();
    var ficha = null;
    if (d && typeof d.calcularFicha === 'function') {
      try { ficha = d.calcularFicha(personagem); } catch (e) { ficha = null; }
    }
    if (!ficha || typeof ficha !== 'object') ficha = {};
    // completa o que faltar para a HUD/ficha nunca quebrarem
    ficha.atributosFinais = ficha.atributosFinais || {};
    ficha.mods = ficha.mods || {};
    atributos().forEach(function (a) {
      if (ficha.atributosFinais[a] == null) {
        ficha.atributosFinais[a] = (personagem.atributosBase && personagem.atributosBase[a]) || 10;
      }
      if (ficha.mods[a] == null) {
        ficha.mods[a] = d && d.modificador
          ? d.modificador(ficha.atributosFinais[a])
          : Math.floor((ficha.atributosFinais[a] - 10) / 2);
      }
    });
    if (ficha.proficiencia == null) {
      ficha.proficiencia = d && d.bonusProficiencia ? d.bonusProficiencia(personagem.nivel || 1) : 2;
    }
    if (ficha.pvMax == null) ficha.pvMax = 10 + (ficha.mods.CON || 0);
    if (ficha.ca == null) ficha.ca = 10 + (ficha.mods.DES || 0);
    if (ficha.iniciativa == null) ficha.iniciativa = ficha.mods.DES || 0;
    if (ficha.deslocamento == null) {
      var raca = d && d.RACAS && d.RACAS[personagem.raca];
      ficha.deslocamento = raca ? raca.deslocamento : 9;
    }
    if (ficha.percepcaoPassiva == null) ficha.percepcaoPassiva = 10 + (ficha.mods.SAB || 0);
    ficha.periciasProficientes = ficha.periciasProficientes || [];
    ficha.bonusPericia = ficha.bonusPericia || {};
    ficha.resistencias = ficha.resistencias || {};
    ficha.nomeRaca = ficha.nomeRaca || nomeRacaDe(personagem);
    ficha.nomeClasse = ficha.nomeClasse || nomeClasseDe(personagem);
    return ficha;
  }

  function chamarEntrarNoMundo(personagem, ficha, sala, tentativa) {
    tentativa = tentativa || 0;
    if (window.MESA && typeof window.MESA.entrarNoMundo === 'function') {
      try { window.MESA.entrarNoMundo(personagem, ficha, sala); } catch (e) { /* mundo já está atrás */ }
      return;
    }
    if (tentativa < 20) {
      setTimeout(function () {
        chamarEntrarNoMundo(personagem, ficha, sala, tentativa + 1);
      }, 300);
    }
  }

  function entrarNoMundo(personagem) {
    personagem = migrarPersonagem(personagem);
    var sala = garantirSala();
    guardar(CHAVE_PERSONAGEM, personagem);
    guardar(CHAVE_SALA, sala);
    var ficha = obterFicha(personagem);
    fecharTelas();
    mostrarHUD(personagem, ficha, sala);
    chamarEntrarNoMundo(personagem, ficha, sala, 0);
  }

  /* ---------------- criar mesa ---------------- */
  function ligarCriarMesa() {
    var chips = Array.prototype.slice.call(document.querySelectorAll('#criar-cenarios .chip-cenario'));
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) { c.classList.toggle('selecionado', c === chip); });
      });
    });

    $('botao-criar-sala').addEventListener('click', function () {
      var nome = $('criar-nome-sala').value.trim();
      var chipAtivo = document.querySelector('#criar-cenarios .chip-cenario.selecionado');
      var codigo = gerarCodigoSala();
      salaAtual = {
        codigo: codigo,
        nome: nome || ('Mesa ' + codigo),
        sistema: 'dnd5e',
        papel: 'mestre',
        cenario: chipAtivo ? chipAtivo.getAttribute('data-cenario') : 'taberna'
      };
      guardar(CHAVE_SALA, salaAtual);
      $('criar-codigo').textContent = codigo;
      $('criar-codigo-painel').classList.remove('escondido');
      $('botao-copiar-codigo').textContent = '📋 Copiar código';
      $('criar-codigo-painel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    $('botao-copiar-codigo').addEventListener('click', function () {
      var codigo = salaAtual ? salaAtual.codigo : $('criar-codigo').textContent.trim();
      var botao = this;
      function sucesso() {
        botao.textContent = '✓ Copiado!';
        setTimeout(function () { botao.textContent = '📋 Copiar código'; }, 2200);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(codigo).then(sucesso, function () { copiarManual(codigo, sucesso); });
      } else {
        copiarManual(codigo, sucesso);
      }
    });

    $('botao-criar-seguir').addEventListener('click', function () {
      var salvo = personagemSalvo();
      novoRascunho(salvo ? salvo.nome : '');
      abrirCriacao();
    });
  }
  function copiarManual(texto, sucesso) {
    var area = document.createElement('textarea');
    area.value = texto;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { if (document.execCommand('copy')) sucesso(); } catch (e) { /* código está visível na tela */ }
    document.body.removeChild(area);
  }

  /* ---------------- entrar na mesa ---------------- */
  function ligarEntrarMesa() {
    var campo = $('entrar-codigo');
    campo.addEventListener('input', function () {
      campo.value = campo.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      $('entrar-aviso').classList.add('escondido');
    });
    campo.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') $('botao-entrar-sala').click();
    });

    $('botao-entrar-sala').addEventListener('click', function () {
      var codigo = campo.value.trim().toUpperCase();
      var aviso = $('entrar-aviso');
      if (codigo.length < 6) {
        aviso.textContent = 'Digite o código completo da sala: são 6 letras/números, tipo ABC123.';
        aviso.classList.remove('escondido');
        campo.focus();
        return;
      }
      aviso.classList.add('escondido');
      var salaAnterior = lerGuardado(CHAVE_SALA);
      salaAtual = {
        codigo: codigo,
        nome: 'Sala ' + codigo,
        sistema: 'dnd5e',
        papel: 'jogador',
        cenario: (salaAnterior && CENARIOS.indexOf(salaAnterior.cenario) >= 0)
          ? salaAnterior.cenario : 'taberna'
      };

      var acoes = $('entrar-acoes');
      acoes.innerHTML = '';
      var salvo = personagemSalvo();
      if (salvo) {
        var botaoEntrar = document.createElement('button');
        botaoEntrar.type = 'button';
        botaoEntrar.className = 'botao-principal';
        botaoEntrar.textContent = '▶ Entrar como ' + salvo.nome;
        botaoEntrar.addEventListener('click', function () { entrarNoMundo(salvo); });
        acoes.appendChild(botaoEntrar);

        var botaoRefazer = document.createElement('button');
        botaoRefazer.type = 'button';
        botaoRefazer.className = 'botao-fantasma';
        botaoRefazer.textContent = 'Refazer personagem';
        botaoRefazer.addEventListener('click', function () {
          novoRascunho(salvo.nome);
          abrirCriacao();
        });
        acoes.appendChild(botaoRefazer);
      } else {
        var botaoMontar = document.createElement('button');
        botaoMontar.type = 'button';
        botaoMontar.className = 'botao-principal';
        botaoMontar.textContent = 'Montar meu personagem →';
        botaoMontar.addEventListener('click', function () {
          novoRascunho('');
          abrirCriacao();
        });
        acoes.appendChild(botaoMontar);
      }
      $('entrar-confirmacao').classList.remove('escondido');
      $('entrar-confirmacao').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  /* ================= criador de personagem ================= */
  function abrirCriacao() {
    renderizarTudoCriacao();
    mostrarEtapa(1);
    mostrarTela('tela-criacao');
    aplicarPrevia();
  }

  function renderizarTudoCriacao() {
    $('criacao-nome').value = rascunho.nome || '';
    renderizarRacas();
    renderizarDetalhesRaca();
    renderizarClasses();
    renderizarNivelSubclasse();
    renderizarPericias();
    renderizarMetodo();
    renderizarPool();
    renderizarBonusEscolha();
    renderizarAtributos();
    renderizarAntecedentes();
    renderizarAlinhamento();
    atualizarLegendaPrevia();
  }

  function avisoCriacao(texto) {
    var aviso = $('criacao-aviso');
    if (!texto) { aviso.classList.add('escondido'); aviso.textContent = ''; return; }
    aviso.textContent = texto;
    aviso.classList.remove('escondido');
    aviso.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ----- etapa 1: nome e raça ----- */
  function renderizarRacas() {
    var grade = $('grade-racas');
    grade.innerHTML = '';
    var d = DND();
    if (!d || !d.RACAS) {
      grade.innerHTML = '<p class="texto-apoio">Os dados de D&amp;D ainda não carregaram…</p>';
      return;
    }
    listaDe(d.RACAS).forEach(function (item) {
      var raca = item.dados;
      var bonus = formatarBonus(raca.bonus);
      var extras = [];
      if (raca.bonusEscolha || String(item.chave).toLowerCase().replace(/[^a-z]/g, '') === 'meioelfo') {
        extras.push('+1 em dois atributos');
      }
      if (listaDe(raca.subracas).length) extras.push('tem sub-raças');
      var detalhe = '<b>' + escaparHtml(formatarDeslocamento(raca.deslocamento)) + '</b> de deslocamento' +
        (bonus ? '<br>' + escaparHtml(bonus) : '') +
        (extras.length ? '<br>' + escaparHtml(extras.join(' · ')) : '');
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card-opcao' + (rascunho.raca === item.chave ? ' selecionado' : '');
      card.innerHTML =
        '<span class="card-opcao-icone">' + escaparHtml(raca.icone || '🧝') + '</span>' +
        '<span class="card-opcao-nome">' + escaparHtml(nomeDe(raca, item.chave)) + '</span>' +
        '<span class="card-opcao-detalhe">' + detalhe + '</span>';
      card.addEventListener('click', function () {
        if (rascunho.raca === item.chave) return;
        rascunho.raca = item.chave;
        rascunho.bonusEscolha = {};
        rascunho.periciasExtras = [];
        aplicarPadroesDaRaca(false);
        renderizarRacas();
        renderizarDetalhesRaca();
        renderizarPericias();
        renderizarBonusEscolha();
        renderizarAtributos();
        aplicarPrevia();
        avisoCriacao('');
      });
      grade.appendChild(card);
    });
  }

  function renderizarDetalhesRaca() {
    var raca = racaAtual();
    if (!raca) return;
    var partes = [];
    if (raca.descricao) partes.push(raca.descricao);
    if (raca.tamanho) partes.push('Tamanho ' + String(raca.tamanho).toLowerCase() + '.');
    if (raca.idiomas && raca.idiomas.length) partes.push('Idiomas: ' + raca.idiomas.join(', ') + '.');
    $('raca-descricao').textContent = partes.join(' ');

    // sub-raças
    var subs = listaDe(raca.subracas);
    $('subraca-area').classList.toggle('escondido', !subs.length);
    var chipsSub = $('subraca-chips');
    chipsSub.innerHTML = '';
    subs.forEach(function (item) {
      var bonus = formatarBonus(item.dados.bonus);
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-opcao' + (rascunho.subraca === item.chave ? ' selecionado' : '');
      chip.textContent = nomeDe(item.dados, item.chave) + (bonus ? ' (' + bonus + ')' : '');
      chip.addEventListener('click', function () {
        rascunho.subraca = item.chave;
        /* paleta muda com a sub-raça: cor que não existe nela (ex.: pele
           clara e cabelo preto no drow) vira a válida mais próxima */
        corrigirCoresRascunho();
        renderizarDetalhesRaca();
        renderizarAtributos();
        aplicarPrevia();
      });
      chipsSub.appendChild(chip);
    });

    // ancestral dracônico
    var ancestrais = listaDe(raca.ancestrais);
    $('ancestral-area').classList.toggle('escondido', !ancestrais.length);
    var chipsAnc = $('ancestral-chips');
    chipsAnc.innerHTML = '';
    ancestrais.forEach(function (item) {
      var cor = corCss(item.dados.cor || item.dados.corEscama || item.dados.hex, '#888888');
      var rotulo = nomeDe(item.dados, item.chave);
      if (item.dados.dano) rotulo += ' · ' + item.dados.dano;
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-opcao' + (rascunho.ancestral === item.chave ? ' selecionado' : '');
      chip.innerHTML = '<span class="bolinha-cor" style="background:' + escaparHtml(cor) + '"></span>' +
        escaparHtml(rotulo);
      chip.addEventListener('click', function () {
        rascunho.ancestral = item.chave;
        corrigirCoresRascunho(); // escama e olhos seguem o ancestral
        renderizarDetalhesRaca();
        aplicarPrevia();
      });
      chipsAnc.appendChild(chip);
    });

    // sliders dentro da faixa da raça
    var sliderAltura = $('slider-altura');
    sliderAltura.min = raca.alturaMin != null ? raca.alturaMin : 0.9;
    sliderAltura.max = raca.alturaMax != null ? raca.alturaMax : 2.2;
    sliderAltura.value = rascunho.altura;
    var sliderPeso = $('slider-peso');
    sliderPeso.min = raca.pesoMin != null ? raca.pesoMin : 30;
    sliderPeso.max = raca.pesoMax != null ? raca.pesoMax : 140;
    sliderPeso.value = rascunho.peso;
    atualizarRotulosSliders();

    renderizarAparencia();
  }

  /* Etapa de aparência: só as cores/estilos que a raça pode ter. */
  function renderizarAparencia() {
    var paletas = paletasAtuais();
    if (!paletas) return;
    corrigirCoresRascunho();

    $('rotulo-cor-pele').textContent = paletas.semCabelo
      ? 'Cor das escamas (ancestral)' : 'Cor da pele';
    renderizarPaleta($('paleta-pele'), paletas.pele, paletas.corPelePadrao, 'corPele');

    /* draconato não tem cabelo: some a paleta e o estilo */
    $('cor-cabelo-area').classList.toggle('escondido', paletas.semCabelo);
    $('estilo-cabelo-area').classList.toggle('escondido', paletas.semCabelo);
    if (!paletas.semCabelo) {
      renderizarPaleta($('paleta-cabelo'), paletas.cabelo,
        paletas.corCabeloPadrao, 'corCabelo');
      renderizarEstilosCabelo(paletas);
    }
    renderizarPaleta($('paleta-olhos'), paletas.olhos,
      paletas.corOlhosPadrao, 'corOlhos');

    $('aparencia-nota').textContent = paletas.semCabelo
      ? '🐉 Draconato não tem cabelo nem barba: a escama é travada na cor do ancestral e os olhos seguem a mesma cor.'
      : '★ = cor padrão da raça. As opções são só as cores que essa raça tem — nada de elfo verde ou meio-orc rosa.';

    /* barba só onde faz sentido (humano, anão, gnomo, meio-orc, meio-elfo) */
    $('barba-area').classList.toggle('escondido', !paletas.podeBarba);
    var botaoBarba = $('botao-barba');
    botaoBarba.classList.toggle('selecionado', !!rascunho.barba);
    botaoBarba.setAttribute('aria-pressed', rascunho.barba ? 'true' : 'false');
    botaoBarba.textContent = rascunho.barba ? '🧔 Com barba' : '🪒 Sem barba';
  }

  function renderizarEstilosCabelo(paletas) {
    var d = DND();
    var rotulos = (d && d.ESTILOS_CABELO) || {};
    var chips = $('estilo-cabelo-chips');
    chips.innerHTML = '';
    paletas.estilosCabelo.forEach(function (estilo) {
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-opcao' +
        (rascunho.estiloCabelo === estilo ? ' selecionado' : '');
      chip.textContent = rotulos[estilo] || estilo;
      chip.addEventListener('click', function () {
        rascunho.estiloCabelo = estilo;
        renderizarAparencia();
        aplicarPrevia();
      });
      chips.appendChild(chip);
    });
  }

  function atualizarRotulosSliders() {
    $('valor-altura').textContent = formatarNumero(rascunho.altura, 2) + ' m';
    $('valor-peso').textContent = Math.round(rascunho.peso) + ' kg';
  }

  function renderizarPaleta(container, cores, corPadrao, campo) {
    container.innerHTML = '';
    var lista = cores.map(function (cor) {
      return { cor: cor, padrao: cor.toLowerCase() === String(corPadrao).toLowerCase() };
    });
    lista.forEach(function (item) {
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'amostra-cor' + (item.padrao ? ' padrao' : '') +
        (String(rascunho[campo]).toLowerCase() === item.cor.toLowerCase() ? ' selecionado' : '');
      botao.style.background = item.cor;
      botao.title = item.padrao ? 'Cor padrão da raça' : item.cor;
      botao.setAttribute('aria-label', botao.title);
      botao.addEventListener('click', function () {
        rascunho[campo] = item.cor;
        renderizarDetalhesRaca();
        aplicarPrevia();
      });
      container.appendChild(botao);
    });
  }

  /* ----- etapa 2: classe e perícias ----- */
  function renderizarClasses() {
    var grade = $('grade-classes');
    grade.innerHTML = '';
    var d = DND();
    if (!d || !d.CLASSES) {
      grade.innerHTML = '<p class="texto-apoio">Os dados de D&amp;D ainda não carregaram…</p>';
      return;
    }
    listaDe(d.CLASSES).forEach(function (item) {
      var classe = item.dados;
      var dado = classe.dadoVida == null ? '—'
        : (String(classe.dadoVida).charAt(0) === 'd' ? classe.dadoVida : 'd' + classe.dadoVida);
      var principal = Array.isArray(classe.atributoPrincipal)
        ? classe.atributoPrincipal.join(' / ') : (classe.atributoPrincipal || '—');
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card-opcao' + (rascunho.classe === item.chave ? ' selecionado' : '');
      card.innerHTML =
        '<span class="card-opcao-icone">' + escaparHtml(classe.icone || '⚔️') + '</span>' +
        '<span class="card-opcao-nome">' + escaparHtml(nomeDe(classe, item.chave)) + '</span>' +
        '<span class="card-opcao-detalhe">Dado de vida <b>' + escaparHtml(dado) + '</b>' +
        '<br>Atributo principal <b>' + escaparHtml(principal) + '</b>' +
        (classe.conjurador
          ? '<br>✨ Conjurador' +
            (classe.conjurador.desde > 1 ? ' (nível ' + classe.conjurador.desde + '+)' : '')
          : '') + '</span>';
      card.addEventListener('click', function () {
        if (rascunho.classe === item.chave) return;
        rascunho.classe = item.chave;
        rascunho.periciasClasse = [];
        rascunho.subclasse = null;
        renderizarClasses();
        renderizarNivelSubclasse();
        renderizarPericias();
        aplicarPrevia();
        avisoCriacao('');
      });
      grade.appendChild(card);
    });
    var atual = classeAtual();
    $('classe-descricao').textContent = atual && atual.descricao ? atual.descricao : '';
  }

  /* ----- nível e subclasse (etapa 2) ----- */
  function infoSubclasse(classeChave) {
    var d = DND();
    return (d && d.SUBCLASSES && d.SUBCLASSES[classeChave]) || null;
  }
  function renderizarNivelSubclasse() {
    if (!rascunho) return;
    rascunho.nivel = Math.max(1, Math.min(20, Math.round(rascunho.nivel || 1)));
    var d = DND();
    $('nivel-valor').textContent = 'Nível ' + rascunho.nivel;
    var rotulo = $('criacao-rotulo-nivel');
    if (rotulo) {
      rotulo.textContent = '🐉 dungeons & dragons 5e · nível ' + rascunho.nivel;
    }
    var info = [];
    if (d && d.bonusProficiencia) {
      info.push('proficiência ' + formatarMod(d.bonusProficiencia(rascunho.nivel)));
    }
    if (d && d.XP_NIVEIS) {
      info.push(rascunho.nivel < 20
        ? 'próximo nível com ' + d.XP_NIVEIS[rascunho.nivel].toLocaleString('pt-BR') + ' XP'
        : 'nível máximo');
    }
    $('nivel-info').textContent = info.join(' · ');

    var area = $('subclasse-area');
    area.innerHTML = '';
    var sub = infoSubclasse(rascunho.classe);
    if (!sub) { rascunho.subclasse = null; }
    if (sub) {
    var titulo = document.createElement('div');
    titulo.className = 'campo-rotulo';
    titulo.textContent = sub.rotulo || 'Subclasse';
    area.appendChild(titulo);
    if (rascunho.nivel < sub.nivel) {
      rascunho.subclasse = null;
      var nota = document.createElement('p');
      nota.className = 'texto-apoio';
      nota.textContent = 'Você escolhe no nível ' + sub.nivel +
        ' — sobe o nível aqui em cima se quiser já escolher.';
      area.appendChild(nota);
    } else {
      var valida = (sub.opcoes || []).some(function (o) {
        return o.chave === rascunho.subclasse;
      });
      if (!valida) {
        rascunho.subclasse = sub.opcoes && sub.opcoes.length
          ? sub.opcoes[0].chave : null;
      }
      var linha = document.createElement('div');
      linha.className = 'linha-chips';
      (sub.opcoes || []).forEach(function (opcao) {
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip-opcao' +
          (rascunho.subclasse === opcao.chave ? ' selecionado' : '');
        chip.textContent = opcao.nome + (opcao.fonte === 'Xanathar' ? ' ✦' : '');
        chip.addEventListener('click', function () {
          rascunho.subclasse = opcao.chave;
          renderizarNivelSubclasse();
          avisoCriacao('');
        });
        linha.appendChild(chip);
      });
      area.appendChild(linha);
    }
    }
    var areaInc = $('incremento-area');
    if (areaInc) {
      areaInc.innerHTML = editorIncrementosHtml(rascunho);
      ligarEditorIncrementos(areaInc, rascunho, renderizarNivelSubclasse);
    }
    var areaMag = $('magias-area');
    if (areaMag) {
      areaMag.innerHTML = editorMagiasHtml(rascunho);
      ligarEditorMagias(areaMag, rascunho, renderizarNivelSubclasse);
    }
    atualizarLegendaPrevia();
  }


  /* ----- incrementos de atributo / talentos e magias (Xanathar) ----- */
  function editorIncrementosHtml(personagem) {
    var d = DND();
    if (!d || !d.niveisIncremento) return '';
    var marcos = d.niveisIncremento(personagem.classe)
      .filter(function (m) { return m <= (personagem.nivel || 1); });
    if (!marcos.length) return '';
    var talentos = d.talentosPara(personagem.raca, personagem.subraca);
    var html = '<div class="campo-rotulo">Incrementos de atributo / talentos</div>' +
      '<p class="texto-apoio">Em cada marco: +2 num atributo, +1 em dois, ' +
      'ou um talento (✦ = Xanathar). Teto 20.</p>';
    marcos.forEach(function (marco) {
      var atual = (personagem.incrementos || []).filter(function (i) {
        return i.nivel === marco;
      })[0] || null;
      var valorAtual = '';
      if (atual && atual.tipo === 'talento') valorAtual = 'talento:' + atual.talento;
      else if (atual && atual.bonus) {
        var partes = atributos().filter(function (a) { return atual.bonus[a]; })
          .map(function (a) { return a + '+' + atual.bonus[a]; });
        valorAtual = 'atr:' + partes.join(',');
      }
      html += '<div class="linha-incremento"><span class="rotulo-controle">Nv ' +
        marco + '</span><select class="seletor-incremento" data-marco="' + marco +
        '" aria-label="Incremento do nível ' + marco + '">';
      html += '<option value="">— escolher depois —</option>';
      atributos().forEach(function (a) {
        var v = 'atr:' + a + '+2';
        html += '<option value="' + v + '"' +
          (valorAtual === v ? ' selected' : '') + '>+2 em ' + nomeAtributo(a) + '</option>';
      });
      for (var i = 0; i < atributos().length; i++) {
        for (var j = i + 1; j < atributos().length; j++) {
          var v2 = 'atr:' + atributos()[i] + '+1,' + atributos()[j] + '+1';
          html += '<option value="' + v2 + '"' +
            (valorAtual === v2 ? ' selected' : '') + '>+1 ' + atributos()[i] +
            ' e +1 ' + atributos()[j] + '</option>';
        }
      }
      talentos.forEach(function (t) {
        var v3 = 'talento:' + t.chave;
        html += '<option value="' + escaparHtml(v3) + '"' +
          (valorAtual === v3 ? ' selected' : '') + '>Talento: ' +
          escaparHtml(t.nome) + (t.fonte === 'Xanathar' ? ' ✦' : '') +
          (t.bonus && t.bonus.length ? ' (+1 ' + t.bonus.join('/') + ')' : '') +
          '</option>';
      });
      html += '</select>';
      if (atual && atual.tipo === 'talento') {
        var talento = d.talentoDe(atual.talento);
        if (talento && talento.bonus && talento.bonus.length) {
          html += '<select class="seletor-bonus-talento" data-marco="' + marco +
            '" aria-label="Atributo do talento do nível ' + marco + '">' +
            talento.bonus.map(function (a) {
              return '<option value="' + a + '"' +
                (atual.bonusAtributo === a ? ' selected' : '') +
                '>+1 ' + a + '</option>';
            }).join('') + '</select>';
        }
        if (talento && talento.beneficio) {
          html += '<span class="texto-apoio">' + escaparHtml(talento.beneficio) + '</span>';
        }
      }
      html += '</div>';
    });
    return html;
  }
  function aplicarEscolhaIncremento(personagem, marco, valor, bonusAtributo) {
    personagem.incrementos = (personagem.incrementos || [])
      .filter(function (i) { return i.nivel !== marco; });
    if (!valor) return;
    if (valor.indexOf('talento:') === 0) {
      var d = DND();
      var chave = valor.slice(8);
      var talento = d && d.talentoDe(chave);
      personagem.incrementos.push({ nivel: marco, tipo: 'talento', talento: chave,
        bonusAtributo: bonusAtributo ||
          (talento && talento.bonus && talento.bonus[0]) || null });
    } else if (valor.indexOf('atr:') === 0) {
      var bonus = {};
      valor.slice(4).split(',').forEach(function (parte) {
        var m = parte.match(/^([A-Z]+)\+(\d)$/);
        if (m) bonus[m[1]] = Number(m[2]);
      });
      personagem.incrementos.push({ nivel: marco, tipo: 'atributo', bonus: bonus });
    }
    personagem.incrementos.sort(function (a, b) { return a.nivel - b.nivel; });
  }
  function ligarEditorIncrementos(raiz, personagem, aoMudar) {
    Array.prototype.forEach.call(raiz.querySelectorAll('.seletor-incremento'),
      function (seletor) {
        seletor.addEventListener('change', function () {
          aplicarEscolhaIncremento(personagem,
            Number(seletor.getAttribute('data-marco')), seletor.value, null);
          aoMudar();
        });
      });
    Array.prototype.forEach.call(raiz.querySelectorAll('.seletor-bonus-talento'),
      function (seletor) {
        seletor.addEventListener('change', function () {
          var marco = Number(seletor.getAttribute('data-marco'));
          (personagem.incrementos || []).forEach(function (i) {
            if (i.nivel === marco && i.tipo === 'talento') {
              i.bonusAtributo = seletor.value;
            }
          });
          aoMudar();
        });
      });
  }
  function editorMagiasHtml(personagem) {
    var d = DND();
    var lista = d && d.MAGIAS_XANATHAR && d.MAGIAS_XANATHAR[personagem.classe];
    if (!lista) return '';
    var nivel = personagem.nivel || 1;
    var circuloMax = d.circuloMaximo ? d.circuloMaximo(personagem.classe, nivel) : 9;
    var limiteTruques = d.TRUQUES_CONHECIDOS && d.TRUQUES_CONHECIDOS[personagem.classe]
      ? d.TRUQUES_CONHECIDOS[personagem.classe][nivel - 1] : null;
    var conhecidas = personagem.magiasConhecidas || [];
    var preparadas = personagem.magiasPreparadas || [];
    var truquesEscolhidos = (lista[0] || []).filter(function (nome) {
      return conhecidas.indexOf(nome) >= 0;
    }).length;
    var html = '<div class="campo-rotulo">Magias do Xanathar</div>' +
      '<p class="texto-apoio">Clique: conhecida → preparada → tirar. ' +
      'Espaços de magia ficam na ficha.' +
      (limiteTruques ? ' Truques: ' + truquesEscolhidos + ' de ' +
        limiteTruques + ' no nível ' + nivel + '.' : '') + '</p>';
    Object.keys(lista).sort(function (a, b) { return a - b; }).forEach(function (circulo) {
      var c = Number(circulo);
      var liberado = c === 0 ? !!limiteTruques : c <= circuloMax;
      var nivelLibera = liberado ? null
        : (d.nivelParaCirculo ? d.nivelParaCirculo(personagem.classe, c) : null);
      html += '<div class="linha-magias' + (liberado ? '' : ' bloqueada') +
        '"><span class="rotulo-controle">' +
        (c === 0 ? 'Truques' : circulo + 'º círculo') +
        (liberado ? '' : ' 🔒' + (nivelLibera
          ? ' · libera no nível ' + nivelLibera : '')) + '</span>' +
        lista[circulo].map(function (nome) {
          var estado = preparadas.indexOf(nome) >= 0 ? ' preparada'
            : (conhecidas.indexOf(nome) >= 0 ? ' conhecida' : '');
          var marca = preparadas.indexOf(nome) >= 0 ? '★ '
            : (conhecidas.indexOf(nome) >= 0 ? '✦ ' : '');
          return '<button type="button" class="chip-opcao chip-magia' + estado +
            '" data-magia="' + escaparHtml(nome) + '" data-circulo="' + c + '"' +
            (liberado ? '' : ' disabled aria-disabled="true"') + '>' + marca +
            escaparHtml(nome) + '</button>';
        }).join('') + '</div>';
    });
    return html;
  }
  function ligarEditorMagias(raiz, personagem, aoMudar) {
    Array.prototype.forEach.call(raiz.querySelectorAll('[data-magia]'),
      function (chip) {
        chip.addEventListener('click', function () {
          var nome = chip.getAttribute('data-magia');
          personagem.magiasConhecidas = personagem.magiasConhecidas || [];
          personagem.magiasPreparadas = personagem.magiasPreparadas || [];
          var ci = personagem.magiasConhecidas.indexOf(nome);
          var pi = personagem.magiasPreparadas.indexOf(nome);
          if (pi >= 0) {
            personagem.magiasPreparadas.splice(pi, 1);
            if (ci >= 0) personagem.magiasConhecidas.splice(ci, 1);
          } else if (ci >= 0) {
            personagem.magiasPreparadas.push(nome);
          } else {
            /* truque novo respeita o limite da classe no nível */
            if (Number(chip.getAttribute('data-circulo')) === 0) {
              var d = DND();
              var limite = d && d.TRUQUES_CONHECIDOS &&
                d.TRUQUES_CONHECIDOS[personagem.classe]
                ? d.TRUQUES_CONHECIDOS[personagem.classe]
                    [(personagem.nivel || 1) - 1] : null;
              var lista = d && d.MAGIAS_XANATHAR &&
                d.MAGIAS_XANATHAR[personagem.classe];
              var escolhidos = ((lista && lista[0]) || []).filter(
                function (n) {
                  return personagem.magiasConhecidas.indexOf(n) >= 0;
                }).length;
              if (limite && escolhidos >= limite) return;
            }
            personagem.magiasConhecidas.push(nome);
          }
          aoMudar();
        });
      });
  }

  function todasPericias() {
    var d = DND();
    return d && d.PERICIAS ? Object.keys(d.PERICIAS) : [];
  }
  function atributoDaPericia(nome) {
    var d = DND();
    return (d && d.PERICIAS && d.PERICIAS[nome]) || '';
  }

  function criarGrupoPericias(titulo, opcoes, selecionadas, quantidade, aoMudar) {
    var grupo = document.createElement('div');
    grupo.className = 'grupo-pericias';
    var cabecalho = document.createElement('div');
    cabecalho.className = 'grupo-pericias-titulo';
    var rotulo = document.createElement('div');
    rotulo.className = 'campo-rotulo';
    rotulo.style.margin = '0 0 10px';
    rotulo.textContent = titulo;
    var contador = document.createElement('span');
    contador.className = 'contador-escolha' + (selecionadas.length >= quantidade ? ' completo' : '');
    contador.textContent = selecionadas.length + ' de ' + quantidade + ' escolhidas';
    cabecalho.appendChild(rotulo);
    cabecalho.appendChild(contador);
    grupo.appendChild(cabecalho);

    var grade = document.createElement('div');
    grade.className = 'grade-pericias';
    opcoes.forEach(function (nome) {
      var escolhida = selecionadas.indexOf(nome) >= 0;
      var bloqueada = !escolhida && selecionadas.length >= quantidade;
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-pericia' + (escolhida ? ' selecionado' : '') + (bloqueada ? ' bloqueado' : '');
      chip.innerHTML = '<span class="caixinha">✓</span>' + escaparHtml(nome) +
        ' <small>' + escaparHtml(atributoDaPericia(nome)) + '</small>';
      chip.addEventListener('click', function () {
        var indice = selecionadas.indexOf(nome);
        if (indice >= 0) selecionadas.splice(indice, 1);
        else if (selecionadas.length < quantidade) selecionadas.push(nome);
        else return;
        aoMudar();
      });
      grade.appendChild(chip);
    });
    grupo.appendChild(grade);
    return grupo;
  }

  function renderizarPericias() {
    var areaClasse = $('pericias-classe-area');
    var areaExtras = $('pericias-extras-area');
    areaClasse.innerHTML = '';
    areaExtras.innerHTML = '';
    var classe = classeAtual();
    if (classe && classe.pericias) {
      var opcoes = classe.pericias.opcoes === 'qualquer'
        ? todasPericias() : (classe.pericias.opcoes || []);
      areaClasse.appendChild(criarGrupoPericias(
        'Perícias da classe — escolha ' + classe.pericias.quantidade,
        opcoes, rascunho.periciasClasse, classe.pericias.quantidade,
        function () { renderizarPericias(); avisoCriacao(''); }
      ));
    }
    var qtdExtras = qtdPericiasExtras();
    if (qtdExtras > 0) {
      var raca = racaAtual();
      areaExtras.appendChild(criarGrupoPericias(
        'Perícias extras de ' + nomeDe(raca, rascunho.raca) + ' — escolha ' + qtdExtras + ' quaisquer',
        todasPericias(), rascunho.periciasExtras, qtdExtras,
        function () { renderizarPericias(); avisoCriacao(''); }
      ));
    }
  }

  /* ----- etapa 3: atributos ----- */
  function reiniciarPool(valores) {
    pool = valores.map(function (valor) {
      return { id: proximoIdPool++, valor: valor, dono: null };
    });
    fichaSelecionadaPool = null;
    sincronizarAtributosBase();
  }
  function sincronizarAtributosBase() {
    atributos().forEach(function (a) { rascunho.atributosBase[a] = null; });
    pool.forEach(function (ficha) {
      if (ficha.dono) rascunho.atributosBase[ficha.dono] = ficha.valor;
    });
  }
  function fichaDoAtributo(sigla) {
    for (var i = 0; i < pool.length; i++) {
      if (pool[i].dono === sigla) return pool[i];
    }
    return null;
  }

  function renderizarMetodo() {
    var chips = document.querySelectorAll('#metodo-atributos .chip-metodo');
    Array.prototype.forEach.call(chips, function (chip) {
      chip.classList.toggle('selecionado', chip.getAttribute('data-metodo') === metodoAtributos);
    });
    $('botao-rolar-atributos').classList.toggle('escondido', metodoAtributos !== 'rolagem');
  }

  function renderizarPool() {
    var container = $('pool-valores');
    container.innerHTML = '';
    if (!pool.length) {
      var vazio = document.createElement('span');
      vazio.className = 'pool-vazio';
      vazio.textContent = metodoAtributos === 'rolagem'
        ? 'Clique em “Rolar 4d6” para gerar seus seis valores 🎲'
        : 'Sem valores para distribuir.';
      container.appendChild(vazio);
      return;
    }
    pool.forEach(function (ficha) {
      var botao = document.createElement('button');
      botao.type = 'button';
      botao.className = 'ficha-valor' +
        (ficha.dono ? ' usado' : '') +
        (fichaSelecionadaPool === ficha.id ? ' selecionado' : '');
      if (ficha.dono) botao.setAttribute('data-dono', ficha.dono);
      botao.textContent = ficha.valor;
      botao.title = ficha.dono
        ? 'Valor ' + ficha.valor + ' em ' + nomeAtributo(ficha.dono) + ' — clique para mover'
        : 'Valor ' + ficha.valor + ' — clique e depois escolha o atributo';
      botao.addEventListener('click', function () {
        fichaSelecionadaPool = fichaSelecionadaPool === ficha.id ? null : ficha.id;
        renderizarPool();
        renderizarAtributos();
      });
      container.appendChild(botao);
    });
  }

  function renderizarBonusEscolha() {
    var area = $('bonus-escolha-area');
    area.innerHTML = '';
    var cfg = configBonusEscolha();
    if (!cfg) return;
    var escolhidos = Object.keys(rascunho.bonusEscolha || {});
    var grupo = document.createElement('div');
    grupo.className = 'grupo-pericias';
    var cabecalho = document.createElement('div');
    cabecalho.className = 'grupo-pericias-titulo';
    var rotulo = document.createElement('div');
    rotulo.className = 'campo-rotulo';
    rotulo.style.margin = '0 0 10px';
    rotulo.textContent = 'Bônus de ' + nomeDe(racaAtual(), rascunho.raca) +
      ': +' + cfg.valor + ' em ' + cfg.quantidade + ' atributos à escolha';
    var contador = document.createElement('span');
    contador.className = 'contador-escolha' + (escolhidos.length >= cfg.quantidade ? ' completo' : '');
    contador.textContent = escolhidos.length + ' de ' + cfg.quantidade + ' escolhidos';
    cabecalho.appendChild(rotulo);
    cabecalho.appendChild(contador);
    grupo.appendChild(cabecalho);

    var grade = document.createElement('div');
    grade.className = 'grade-pericias';
    atributos().forEach(function (sigla) {
      if (cfg.exceto.indexOf(sigla) >= 0) return;
      var escolhido = !!rascunho.bonusEscolha[sigla];
      var bloqueado = !escolhido && escolhidos.length >= cfg.quantidade;
      var chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip-pericia' + (escolhido ? ' selecionado' : '') + (bloqueado ? ' bloqueado' : '');
      chip.innerHTML = '<span class="caixinha">✓</span>+' + cfg.valor + ' ' + escaparHtml(sigla) +
        ' <small>' + escaparHtml(nomeAtributo(sigla)) + '</small>';
      chip.addEventListener('click', function () {
        if (rascunho.bonusEscolha[sigla]) delete rascunho.bonusEscolha[sigla];
        else if (Object.keys(rascunho.bonusEscolha).length < cfg.quantidade) {
          rascunho.bonusEscolha[sigla] = cfg.valor;
        } else return;
        renderizarBonusEscolha();
        renderizarAtributos();
        avisoCriacao('');
      });
      grade.appendChild(chip);
    });
    grupo.appendChild(grade);
    area.appendChild(grupo);
  }

  function renderizarAtributos() {
    var grade = $('grade-atributos');
    grade.innerHTML = '';
    var d = DND();
    atributos().forEach(function (sigla) {
      var base = rascunho.atributosBase[sigla];
      var bonus = bonusRacialAtributo(sigla);
      var final = base == null ? null : base + bonus;
      var mod = final == null ? null
        : (d && d.modificador ? d.modificador(final) : Math.floor((final - 10) / 2));
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card-atributo' + (fichaSelecionadaPool != null ? ' aguardando' : '');
      card.innerHTML =
        '<div class="atributo-sigla">' + escaparHtml(sigla) + '</div>' +
        '<div class="atributo-nome">' + escaparHtml(nomeAtributo(sigla)) + '</div>' +
        '<div class="atributo-final' + (final == null ? ' vazio' : '') + '">' +
          (final == null ? '—' : final) + '</div>' +
        '<div class="atributo-conta">' +
          (base == null
            ? 'bônus de raça <b>' + formatarMod(bonus) + '</b>'
            : base + ' base <b>' + formatarMod(bonus) + '</b> raça = ' + final) +
        '</div>' +
        (mod == null ? '' : '<span class="atributo-mod">mod ' + formatarMod(mod) + '</span>');
      card.addEventListener('click', function () { clicarAtributo(sigla); });
      grade.appendChild(card);
    });
  }

  function clicarAtributo(sigla) {
    if (rolandoAtributos) return;
    var atual = fichaDoAtributo(sigla);
    if (fichaSelecionadaPool != null) {
      var escolhida = null;
      pool.forEach(function (f) { if (f.id === fichaSelecionadaPool) escolhida = f; });
      if (!escolhida) { fichaSelecionadaPool = null; return; }
      if (atual && atual !== escolhida) atual.dono = null; // o antigo volta pro pool (troca)
      escolhida.dono = escolhida.dono === sigla ? null : sigla;
      fichaSelecionadaPool = null;
    } else if (atual) {
      atual.dono = null; // devolve o valor ao pool
    } else {
      return;
    }
    sincronizarAtributosBase();
    renderizarPool();
    renderizarAtributos();
    avisoCriacao('');
  }

  function rolarAtributos() {
    if (rolandoAtributos) return;
    rolandoAtributos = true;
    reiniciarPool([10, 10, 10, 10, 10, 10]);
    renderizarPool();
    renderizarAtributos();
    var botoes = $('pool-valores').querySelectorAll('.ficha-valor');
    Array.prototype.forEach.call(botoes, function (b) { b.classList.add('rolando'); });
    var giros = 0;
    var intervalo = setInterval(function () {
      giros++;
      Array.prototype.forEach.call(botoes, function (b) {
        b.textContent = 3 + Math.floor(Math.random() * 16);
      });
      if (giros >= 9) {
        clearInterval(intervalo);
        var valores = [];
        for (var i = 0; i < 6; i++) {
          var dados = [0, 0, 0, 0].map(function () { return 1 + Math.floor(Math.random() * 6); });
          dados.sort(function (a, b) { return b - a; });
          valores.push(dados[0] + dados[1] + dados[2]); // 4d6 descarta o menor
        }
        valores.sort(function (a, b) { return b - a; });
        reiniciarPool(valores);
        rolandoAtributos = false;
        renderizarPool();
        renderizarAtributos();
        avisoCriacao('');
      }
    }, 75);
  }

  /* ----- etapa 4: antecedente e alinhamento ----- */
  function renderizarAntecedentes() {
    var grade = $('grade-antecedentes');
    grade.innerHTML = '';
    var d = DND();
    if (!d || !d.ANTECEDENTES) {
      grade.innerHTML = '<p class="texto-apoio">Os dados de D&amp;D ainda não carregaram…</p>';
      return;
    }
    listaDe(d.ANTECEDENTES).forEach(function (item) {
      var ant = item.dados;
      var detalhes = [];
      if (ant.pericias && ant.pericias.length) {
        detalhes.push('Perícias: <b>' + escaparHtml(ant.pericias.join(' e ')) + '</b>');
      }
      if (ant.ferramentas) {
        detalhes.push(escaparHtml(Array.isArray(ant.ferramentas)
          ? ant.ferramentas.join(', ') : String(ant.ferramentas)));
      }
      if (ant.idiomasExtras) {
        detalhes.push('+' + ant.idiomasExtras + (ant.idiomasExtras > 1 ? ' idiomas' : ' idioma'));
      }
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'card-opcao' + (rascunho.antecedente === item.chave ? ' selecionado' : '');
      card.innerHTML =
        '<span class="card-opcao-icone">' + escaparHtml(ant.icone || '📜') + '</span>' +
        '<span class="card-opcao-nome">' + escaparHtml(nomeDe(ant, item.chave)) + '</span>' +
        '<span class="card-opcao-detalhe">' + detalhes.join('<br>') + '</span>';
      card.addEventListener('click', function () {
        rascunho.antecedente = item.chave;
        renderizarAntecedentes();
        avisoCriacao('');
      });
      grade.appendChild(card);
    });
  }

  function renderizarAlinhamento() {
    var grade = $('grade-alinhamento');
    grade.innerHTML = '';
    alinhamentosLista().forEach(function (nome) {
      var celula = document.createElement('button');
      celula.type = 'button';
      celula.className = 'celula-alinhamento' + (rascunho.alinhamento === nome ? ' selecionado' : '');
      celula.textContent = nome;
      celula.addEventListener('click', function () {
        rascunho.alinhamento = nome;
        renderizarAlinhamento();
        avisoCriacao('');
      });
      grade.appendChild(celula);
    });
  }

  /* ----- validação e navegação das etapas ----- */
  function validarEtapa(etapa) {
    if (etapa === 1) {
      rascunho.nome = $('criacao-nome').value.trim();
      if (rascunho.nome.length < 2) return 'Dá um nome pro seu aventureiro antes de seguir ✍️';
      if (!rascunho.raca) return 'Escolha uma raça para o personagem.';
      var raca = racaAtual();
      if (raca && listaDe(raca.subracas).length && !rascunho.subraca) {
        return 'Escolha a sub-raça de ' + nomeDe(raca, rascunho.raca) + '.';
      }
      if (raca && listaDe(raca.ancestrais).length && !rascunho.ancestral) {
        return 'Escolha o ancestral dracônico (a cor das escamas e o dano do sopro).';
      }
    }
    if (etapa === 2) {
      if (!rascunho.classe) return 'Escolha uma classe.';
      var classe = classeAtual();
      if (classe && classe.pericias &&
          rascunho.periciasClasse.length < classe.pericias.quantidade) {
        return 'Escolha ' + classe.pericias.quantidade + ' perícias da classe ' +
          nomeDe(classe, rascunho.classe) + ' (faltam ' +
          (classe.pericias.quantidade - rascunho.periciasClasse.length) + ').';
      }
      var extras = qtdPericiasExtras();
      if (rascunho.periciasExtras.length < extras) {
        return 'Escolha as ' + extras + ' perícias extras da sua raça (faltam ' +
          (extras - rascunho.periciasExtras.length) + ').';
      }
    }
    if (etapa === 3) {
      var faltando = atributos().filter(function (a) {
        return rascunho.atributosBase[a] == null;
      });
      if (faltando.length) {
        return metodoAtributos === 'rolagem' && !pool.length
          ? 'Role os dados primeiro e distribua os seis valores.'
          : 'Distribua todos os valores: falta preencher ' + faltando.join(', ') + '.';
      }
      var cfg = configBonusEscolha();
      if (cfg && Object.keys(rascunho.bonusEscolha).length < cfg.quantidade) {
        return 'Escolha ' + cfg.quantidade + ' atributos para receber o bônus de +' +
          cfg.valor + ' da sua raça.';
      }
    }
    if (etapa === 4) {
      if (!rascunho.antecedente) return 'Escolha um antecedente — é a história do personagem antes da aventura.';
      if (!rascunho.alinhamento) return 'Escolha um alinhamento na grade 3×3.';
    }
    return null;
  }

  function mostrarEtapa(etapa) {
    etapaAtual = etapa;
    if (etapa > etapaMaxima) etapaMaxima = etapa;
    var paineis = document.querySelectorAll('.etapa-painel');
    Array.prototype.forEach.call(paineis, function (painel) {
      painel.classList.toggle('escondido',
        Number(painel.getAttribute('data-painel-etapa')) !== etapa);
    });
    var itens = document.querySelectorAll('#criacao-etapas li');
    Array.prototype.forEach.call(itens, function (item) {
      var n = Number(item.getAttribute('data-etapa'));
      item.classList.toggle('ativa', n === etapa);
      item.classList.toggle('concluida', n < etapa);
      item.classList.toggle('clicavel', n !== etapa && n <= etapaMaxima);
      item.querySelector('.etapa-numero').textContent = n < etapa ? '✓' : n;
    });
    $('criacao-progresso').textContent =
      'Etapa ' + etapa + ' de 5 — ' + NOMES_ETAPAS[etapa - 1];
    $('botao-etapa-voltar').textContent = etapa === 1 ? '← Menu' : '← Voltar';
    $('botao-etapa-continuar').classList.toggle('escondido', etapa === 5);
    avisoCriacao('');
    $('criacao-coluna-etapas').scrollTop = 0;
    if (etapa === 5) renderizarResumo();
  }

  function personagemDoRascunho() {
    corrigirCoresRascunho();
    return {
      nome: ($('criacao-nome').value || rascunho.nome || '').trim(),
      raca: rascunho.raca,
      subraca: rascunho.subraca || null,
      ancestral: rascunho.ancestral || null,
      classe: rascunho.classe,
      antecedente: rascunho.antecedente,
      alinhamento: rascunho.alinhamento,
      nivel: rascunho.nivel || 1,
      xp: (function () {
        var d = DND();
        return (d && d.XP_NIVEIS)
          ? d.XP_NIVEIS[(rascunho.nivel || 1) - 1] : 0;
      })(),
      subclasse: rascunho.subclasse || null,
      altura: Math.round(rascunho.altura * 100) / 100,
      peso: Math.round(rascunho.peso),
      corPele: rascunho.corPele,
      corCabelo: rascunho.corCabelo,
      corOlhos: rascunho.corOlhos,
      estiloCabelo: rascunho.estiloCabelo,
      barba: !!rascunho.barba,
      atributosBase: JSON.parse(JSON.stringify(rascunho.atributosBase)),
      bonusEscolha: JSON.parse(JSON.stringify(rascunho.bonusEscolha || {})),
      periciasClasse: rascunho.periciasClasse.slice(),
      periciasExtras: rascunho.periciasExtras.slice(),
      incrementos: JSON.parse(JSON.stringify(rascunho.incrementos || [])),
      magiasConhecidas: (rascunho.magiasConhecidas || []).slice(),
      magiasPreparadas: (rascunho.magiasPreparadas || []).slice()
    };
  }

  function finalizarCriacao() {
    for (var etapa = 1; etapa <= 4; etapa++) {
      var erro = validarEtapa(etapa);
      if (erro) {
        mostrarEtapa(etapa);
        avisoCriacao(erro);
        return;
      }
    }
    entrarNoMundo(personagemDoRascunho());
  }

  /* ================= ficha (resumo + modal) ================= */
  function nomeSubracaDe(personagem) {
    var d = DND();
    var raca = d && d.RACAS && d.RACAS[personagem.raca];
    if (!raca || !personagem.subraca) return '';
    var achada = buscarNaLista(listaDe(raca.subracas), personagem.subraca);
    return achada ? nomeDe(achada.dados, personagem.subraca) : '';
  }
  function nomeAntecedenteDe(personagem) {
    var d = DND();
    var ant = d && d.ANTECEDENTES && d.ANTECEDENTES[personagem.antecedente];
    return ant ? nomeDe(ant, personagem.antecedente) : (personagem.antecedente || '—');
  }
  function textoItem(item) {
    if (item == null) return '';
    if (typeof item === 'string') return item;
    if (typeof item === 'object') {
      var nome = item.nome || item.chave || '';
      return item.descricao ? nome + ' — ' + item.descricao : nome;
    }
    return String(item);
  }
  /* ficha.resistencias traz o bônus dos 6 atributos; as proficientes são as da classe.
     No resumo mostramos só as proficientes; na ficha completa, todas com ✦ nas proficientes. */
  function resistenciasTexto(ficha, personagem, completa) {
    var d = DND();
    var classe = d && d.CLASSES && personagem && d.CLASSES[personagem.classe];
    var proficientes = (classe && classe.resistencias) || [];
    var res = ficha.resistencias || {};
    return Object.keys(res)
      .filter(function (a) {
        if (res[a] === false || res[a] == null) return false;
        return completa || !proficientes.length || proficientes.indexOf(a) >= 0;
      })
      .map(function (a) {
        var prof = proficientes.indexOf(a) >= 0;
        return (completa && prof ? '✦ ' : '') + nomeAtributo(a) +
          (typeof res[a] === 'number' ? ' ' + formatarMod(res[a]) : '');
      });
  }

  function construirFichaHtml(personagem, ficha, completa) {
    var d = DND();
    var subraca = nomeSubracaDe(personagem);
    var nomeRacaCompleto = ficha.nomeRaca +
      (subraca && ficha.nomeRaca.indexOf(subraca) < 0 ? ' (' + subraca + ')' : '');
    var subtitulo = nomeRacaCompleto +
      ' · ' + ficha.nomeClasse +
      (ficha.nomeSubclasse ? ' (' + ficha.nomeSubclasse + ')' : '') +
      ' · Nível ' + (personagem.nivel || 1) +
      ' · ' + nomeAntecedenteDe(personagem);

    var stats = [
      ['❤️ ' + ficha.pvMax, 'Pontos de vida'],
      ['🛡️ ' + ficha.ca, 'Classe de armadura'],
      [formatarMod(ficha.iniciativa), 'Iniciativa'],
      [formatarDeslocamento(ficha.deslocamento), 'Deslocamento']
    ];
    if (completa) {
      stats.push([formatarMod(ficha.proficiencia), 'Proficiência']);
      stats.push([String(ficha.percepcaoPassiva), 'Percepção passiva']);
    }
    if (ficha.cdMagia != null) stats.push([String(ficha.cdMagia), 'CD de magia']);
    if (ficha.ataqueMagia != null) stats.push([formatarMod(ficha.ataqueMagia), 'Ataque de magia']);

    var html = '<div class="ficha-cabecalho">' +
      '<div class="ficha-nome">' + escaparHtml(personagem.nome) + '</div>' +
      '<div class="ficha-subtitulo">' + escaparHtml(subtitulo) + '</div></div>';

    html += '<div class="grade-stats">' + stats.map(function (s) {
      return '<div class="stat-caixa"><div class="stat-valor">' + escaparHtml(s[0]) +
        '</div><div class="stat-rotulo">' + escaparHtml(s[1]) + '</div></div>';
    }).join('') + '</div>';

    html += '<div class="grade-atributos-ficha">' + atributos().map(function (a) {
      return '<div class="atributo-ficha">' +
        '<div class="atributo-sigla">' + escaparHtml(a) + '</div>' +
        '<div class="atributo-final">' + escaparHtml(ficha.atributosFinais[a]) + '</div>' +
        '<span class="atributo-mod">' + formatarMod(ficha.mods[a]) + '</span></div>';
    }).join('') + '</div>';

    var proficientes = ficha.periciasProficientes || [];
    if (completa) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Perícias</div>' +
        '<div class="lista-pericias-ficha">' + todasPericias().map(function (nome) {
          var prof = proficientes.indexOf(nome) >= 0;
          var bonus = ficha.bonusPericia[nome];
          if (bonus == null) {
            bonus = (ficha.mods[atributoDaPericia(nome)] || 0) +
              (prof ? ficha.proficiencia : 0);
          }
          return '<div class="linha-pericia' + (prof ? ' proficiente' : '') + '">' +
            '<span class="marcador-proficiencia"></span>' + escaparHtml(nome) +
            ' <span class="pericia-atributo">' + escaparHtml(atributoDaPericia(nome)) + '</span>' +
            '<span class="pericia-bonus">' + formatarMod(bonus) + '</span></div>';
        }).join('') + '</div></div>';
    } else if (proficientes.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Perícias proficientes</div>' +
        '<div class="linha-detalhes-ficha">' +
        proficientes.map(function (nome) {
          var bonus = ficha.bonusPericia[nome];
          return '<span>✦ ' + escaparHtml(nome) +
            (bonus == null ? '' : ' <b>' + formatarMod(bonus) + '</b>') + '</span>';
        }).join('') + '</div></div>';
    }

    var resistencias = resistenciasTexto(ficha, personagem, completa);
    if (resistencias.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Testes de resistência</div>' +
        '<div class="linha-detalhes-ficha">' +
        resistencias.map(function (r) { return '<span>🛡️ ' + escaparHtml(r) + '</span>'; }).join('') +
        '</div></div>';
    }

    /* nível, XP e magia (resumo e ficha completa) */
    if (ficha.xp != null) {
      var xpTexto = '⭐ Nível ' + (ficha.nivel || personagem.nivel || 1) +
        ' · ' + Number(ficha.xp).toLocaleString('pt-BR') + ' XP' +
        (ficha.xpProximoNivel != null
          ? ' · faltam ' + Number(ficha.faltaXp || 0).toLocaleString('pt-BR') +
            ' XP pro nível ' + ((ficha.nivel || 1) + 1) +
            ' (' + Number(ficha.xpProximoNivel).toLocaleString('pt-BR') + ' XP)'
          : ' · nível máximo');
      var fracaoXp = 1;
      if (ficha.xpProximoNivel != null &&
          ficha.xpProximoNivel > (ficha.xpNivelAtual || 0)) {
        fracaoXp = Math.max(0, Math.min(1,
          (ficha.xp - (ficha.xpNivelAtual || 0)) /
          (ficha.xpProximoNivel - (ficha.xpNivelAtual || 0))));
      }
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Nível e experiência</div>' +
        '<div class="linha-detalhes-ficha"><span>' + escaparHtml(xpTexto) + '</span></div>' +
        '<div class="barra-xp"><div style="width:' +
        Math.round(fracaoXp * 100) + '%"></div></div></div>';
    }
    if (ficha.espacosMagia) {
      var em = ficha.espacosMagia;
      var partesMagia = [];
      if (em.tipo === 'pacto') {
        var qtdPacto = (em.espacos || []).reduce(function (a, b) { return a + b; }, 0);
        partesMagia.push('Espaços de pacto: <b>' + qtdPacto + ' de ' +
          em.nivelEspaco + 'º círculo</b> (recuperam em descanso curto)');
      } else if (em.espacos && em.espacos.length) {
        partesMagia.push('Espaços de magia: ' + em.espacos.map(function (qtd, i) {
          return '<b>' + qtd + '</b> de ' + (i + 1) + 'º';
        }).join(' · '));
      }
      if (em.truques != null) {
        partesMagia.push('Truques conhecidos: <b>' + em.truques + '</b>');
      }
      if (partesMagia.length) {
        html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Magia</div>' +
          '<div class="linha-detalhes-ficha">' +
          partesMagia.map(function (t) { return '<span>✨ ' + t + '</span>'; }).join('') +
          '</div></div>';
      }
    }
    if (completa && ficha.caracteristicasSubclasse &&
        ficha.caracteristicasSubclasse.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
        'Características de ' + escaparHtml(ficha.nomeSubclasse || 'subclasse') +
        ' ✦</div><ul class="lista-simples lista-caracteristicas">' +
        ficha.caracteristicasSubclasse.map(function (c) {
          return '<li><span class="nivel-caracteristica">Nv ' + c.nivel +
            '</span> <b>' + escaparHtml(c.nome) + '</b> — ' +
            escaparHtml(c.beneficio || '') + '</li>';
        }).join('') + '</ul></div>';
    }
    if (completa && ficha.talentos && ficha.talentos.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Talentos</div>' +
        '<ul class="lista-simples">' + ficha.talentos.map(function (t) {
          return '<li><span class="nivel-caracteristica">Nv ' + t.nivel +
            '</span> <b>' + escaparHtml(t.nome) + '</b>' +
            (t.bonusAtributo ? ' (+1 ' + escaparHtml(t.bonusAtributo) + ')' : '') +
            (t.beneficio ? ' — ' + escaparHtml(t.beneficio) : '') + '</li>';
        }).join('') + '</ul></div>';
    }
    if (completa && ficha.marcosPendentes && ficha.marcosPendentes.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
        'Incremento pendente</div><div class="linha-detalhes-ficha"><span>⭐ ' +
        'Escolha em Ajustar na mesa: nível ' +
        ficha.marcosPendentes.join(', ') + '</span></div></div>';
    }
    if (ficha.magiasConhecidas && ficha.magiasConhecidas.length) {
      var preparadasNomes = (ficha.magiasPreparadas || []).map(function (m) {
        return m.nome;
      });
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
        'Magias conhecidas ✦ (★ = preparada)</div>' +
        '<div class="linha-detalhes-ficha">' +
        ficha.magiasConhecidas.map(function (m) {
          return '<span>' + (preparadasNomes.indexOf(m.nome) >= 0 ? '★ ' : '✦ ') +
            escaparHtml(m.nome) + ' <b>' +
            (m.circulo === 0 ? 'truque' : m.circulo + 'º') + '</b></span>';
        }).join('') + '</div></div>';
    }
    if (completa && d && d.REGRAS_XANATHAR) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
        'Regras da mesa (Xanathar)</div><ul class="lista-simples">' +
        d.REGRAS_XANATHAR.map(function (r) {
          return '<li>' + escaparHtml(r) + '</li>';
        }).join('') + '</ul></div>';
    }
    if (completa && ficha.caracteristicas && ficha.caracteristicas.length) {
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
        'Características de ' + escaparHtml(ficha.nomeClasse) +
        ' até o nível ' + (ficha.nivel || personagem.nivel || 1) + '</div>' +
        '<ul class="lista-simples lista-caracteristicas">' +
        ficha.caracteristicas.map(function (c) {
          return '<li><span class="nivel-caracteristica">Nv ' + c.nivel +
            '</span> ' + escaparHtml(c.nome) + '</li>';
        }).join('') + '</ul></div>';
    }

    if (completa) {
      var raca = d && d.RACAS && d.RACAS[personagem.raca];
      var classe = d && d.CLASSES && d.CLASSES[personagem.classe];
      if (raca && raca.tracos && raca.tracos.length) {
        html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Traços de ' +
          escaparHtml(ficha.nomeRaca) + '</div><ul class="lista-simples">' +
          raca.tracos.map(function (t) {
            return '<li>' + escaparHtml(textoItem(t)) + '</li>';
          }).join('') + '</ul></div>';
      }
      if (classe && classe.equipamento && classe.equipamento.length) {
        html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Equipamento inicial</div>' +
          '<ul class="lista-simples">' +
          classe.equipamento.map(function (item) {
            return '<li>' + escaparHtml(textoItem(item)) + '</li>';
          }).join('') + '</ul></div>';
      }
      var detalhes = [
        '<span><b>Antecedente:</b> ' + escaparHtml(nomeAntecedenteDe(personagem)) + '</span>',
        '<span><b>Alinhamento:</b> ' + escaparHtml(personagem.alinhamento || '—') + '</span>',
        '<span><b>Altura:</b> ' + formatarNumero(personagem.altura || 0, 2) + ' m</span>',
        '<span><b>Peso:</b> ' + Math.round(personagem.peso || 0) + ' kg</span>'
      ];
      if (raca && raca.idiomas && raca.idiomas.length) {
        detalhes.push('<span><b>Idiomas:</b> ' + escaparHtml(raca.idiomas.join(', ')) + '</span>');
      }
      var rotulosEstilo = (d && d.ESTILOS_CABELO) || {};
      if (personagem.estiloCabelo) {
        detalhes.push('<span><b>Cabelo:</b> ' +
          escaparHtml(rotulosEstilo[personagem.estiloCabelo] || personagem.estiloCabelo) +
          (personagem.barba ? ', com barba' : '') + '</span>');
      }
      html += '<div class="secao-ficha"><div class="secao-ficha-titulo">Detalhes</div>' +
        '<div class="linha-detalhes-ficha">' + detalhes.join('') + '</div></div>';
    }
    return html;
  }

  function renderizarResumo() {
    var personagem = personagemDoRascunho();
    $('resumo-ficha').innerHTML =
      construirFichaHtml(personagem, obterFicha(personagem), false);
  }

  /* ================= prévia 3D ================= */
  var previa = {
    renderer: null, cena: null, camera: null, personagem: null,
    rotY: 0.55, arrastando: false, ultimoArrasto: 0,
    ativo: false, raf: null, ultimoTempo: 0, tempo: 0,
    particulas: null // poeira mágica dourada (canvas 2D sobre o 3D)
  };

  /* Poeira mágica: ~55 pontinhos dourados subindo e cintilando, desenhados
     no mesmo quadro da prévia (sem loop próprio). Desliga com
     prefers-reduced-motion. */
  function desenharParticulas(dt) {
    var canvas = $('previa-particulas');
    if (!canvas || !canvas.getContext) return;
    if (window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var largura = canvas.clientWidth, alturaPx = canvas.clientHeight;
    if (!largura || !alturaPx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(largura * dpr) ||
        canvas.height !== Math.round(alturaPx * dpr)) {
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(alturaPx * dpr);
    }
    if (!previa.particulas) {
      previa.particulas = [];
      for (var i = 0; i < 55; i++) {
        previa.particulas.push({
          x: Math.random(), y: Math.random(),
          raio: 0.7 + Math.random() * 1.9,
          velocidade: 0.012 + Math.random() * 0.03,
          balanco: Math.random() * Math.PI * 2,
          fase: Math.random() * Math.PI * 2
        });
      }
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, largura, alturaPx);
    previa.particulas.forEach(function (p) {
      p.y -= p.velocidade * dt;
      p.balanco += dt * 0.7;
      if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      var x = (p.x + Math.sin(p.balanco) * 0.012) * largura;
      var y = p.y * alturaPx;
      var brilho = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(previa.tempo * 1.6 + p.fase));
      ctx.beginPath();
      ctx.arc(x, y, p.raio, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(232, 201, 143, ' + brilho.toFixed(3) + ')';
      ctx.shadowColor = 'rgba(224, 52, 47, 0.8)';
      ctx.shadowBlur = 6;
      ctx.fill();
    });
    ctx.shadowBlur = 0;
  }

  function atualizarLegendaPrevia() {
    if (!rascunho) return;
    var nome = ($('criacao-nome').value || '').trim() || rascunho.nome || 'Aventureiro';
    $('previa-nome').textContent = nome;
    $('previa-detalhe').textContent =
      nomeDe(racaAtual(), rascunho.raca) + ' · ' + nomeDe(classeAtual(), rascunho.classe) +
      ' · Nível ' + (rascunho.nivel || 1);
  }

  var previaRacaClasse = '';
  function aplicarPrevia() {
    atualizarLegendaPrevia();
    if (!previa.personagem || typeof previa.personagem.aplicarAparencia !== 'function') return;
    var ancestral = ancestralAtual();
    try {
      previa.personagem.aplicarAparencia({
        raca: rascunho.raca,
        subraca: rascunho.subraca || null,
        ancestral: rascunho.ancestral || null,
        classe: rascunho.classe,
        altura: rascunho.altura,
        peso: rascunho.peso,
        corPele: rascunho.corPele,
        corCabelo: rascunho.corCabelo,
        corOlhos: rascunho.corOlhos,
        estiloCabelo: rascunho.estiloCabelo,
        barba: !!rascunho.barba,
        corEscama: ancestral
          ? corCss(ancestral.cor || ancestral.corEscama || ancestral.hex, rascunho.corPele)
          : rascunho.corPele
      });
      var chaveRacaClasse = rascunho.raca + '|' + rascunho.classe;
      if (chaveRacaClasse !== previaRacaClasse) {
        previaRacaClasse = chaveRacaClasse;
        if (previa.personagem.definirExpressao) {
          previa.personagem.definirExpressao('feliz', 1.8);
        }
      }
    } catch (e) { /* prévia é enfeite: nunca quebra a criação */ }
  }

  function montarPrevia() {
    if (previa.renderer || !window.THREE || typeof window.criarPersonagem !== 'function') return;
    var canvas = $('previa-canvas');
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    var cena = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 1.55, 4.1);

    cena.add(new THREE.HemisphereLight(0xffe8d0, 0x2a1418, 0.85));
    var luzQuente = new THREE.DirectionalLight(0xffe2b8, 2.1);
    luzQuente.position.set(2.4, 4.2, 3);
    luzQuente.castShadow = true;
    luzQuente.shadow.mapSize.set(1024, 1024);
    luzQuente.shadow.camera.left = -2; luzQuente.shadow.camera.right = 2;
    luzQuente.shadow.camera.top = 3; luzQuente.shadow.camera.bottom = -1;
    luzQuente.shadow.bias = -0.0005;
    cena.add(luzQuente);
    var luzVinho = new THREE.PointLight(0xe0342f, 9, 12, 1.8);
    luzVinho.position.set(-2.6, 1.8, -2.2);
    cena.add(luzVinho);
    var luzDourada = new THREE.PointLight(0xe8c98f, 5, 10, 1.8);
    luzDourada.position.set(2.4, 1.1, -1.6);
    cena.add(luzDourada);
    /* contorno (rim) frio atrás, para descolar o boneco do fundo escuro */
    var luzContorno = new THREE.DirectionalLight(0xbfd4ff, 1.5);
    luzContorno.position.set(-2.2, 3.2, -3.4);
    cena.add(luzContorno);
    /* preenchimento frontal bem suave, sem achatar as sombras */
    var luzFrontal = new THREE.PointLight(0xfff0d8, 2.2, 9, 1.9);
    luzFrontal.position.set(0, 1.7, 3.6);
    cena.add(luzFrontal);

    // chão circular com anel vinho, tipo base de miniatura
    var chao = new THREE.Mesh(
      new THREE.CircleGeometry(1.18, 48),
      new THREE.MeshStandardMaterial({ color: 0x1d0f12, roughness: 0.9, metalness: 0.05 })
    );
    chao.rotation.x = -Math.PI / 2;
    chao.receiveShadow = true;
    cena.add(chao);
    var anel = new THREE.Mesh(
      new THREE.RingGeometry(1.04, 1.18, 64),
      new THREE.MeshStandardMaterial({
        color: 0x981415, emissive: 0x981415, emissiveIntensity: 0.65,
        roughness: 0.45, side: THREE.DoubleSide
      })
    );
    anel.rotation.x = -Math.PI / 2;
    anel.position.y = 0.005;
    cena.add(anel);
    var anelDourado = new THREE.Mesh(
      new THREE.RingGeometry(0.56, 0.585, 64),
      new THREE.MeshStandardMaterial({
        color: 0xc9a24b, emissive: 0xc9a24b, emissiveIntensity: 0.35,
        roughness: 0.4, metalness: 0.6, side: THREE.DoubleSide
      })
    );
    anelDourado.rotation.x = -Math.PI / 2;
    anelDourado.position.y = 0.006;
    cena.add(anelDourado);

    var personagem = window.criarPersonagem(THREE, window.util);
    cena.add(personagem.grupo);

    previa.renderer = renderer;
    previa.cena = cena;
    previa.camera = camera;
    previa.personagem = personagem;

    var ultimoX = 0;
    canvas.addEventListener('pointerdown', function (e) {
      previa.arrastando = true;
      ultimoX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!previa.arrastando) return;
      previa.rotY += (e.clientX - ultimoX) * 0.011;
      ultimoX = e.clientX;
      previa.ultimoArrasto = performance.now();
    });
    function soltar() {
      previa.arrastando = false;
      previa.ultimoArrasto = performance.now();
    }
    canvas.addEventListener('pointerup', soltar);
    canvas.addEventListener('pointercancel', soltar);

    aplicarPrevia();
  }

  function quadroPrevia(agora) {
    if (!previa.ativo) { previa.raf = null; return; }
    previa.raf = requestAnimationFrame(quadroPrevia);
    var dt = Math.min((agora - previa.ultimoTempo) / 1000 || 0.016, 0.05);
    previa.ultimoTempo = agora;
    previa.tempo += dt;

    var canvas = $('previa-canvas');
    var largura = canvas.clientWidth, alturaPx = canvas.clientHeight;
    if (largura > 0 && alturaPx > 0 &&
        (canvas.width !== Math.round(largura * previa.renderer.getPixelRatio()) ||
         canvas.height !== Math.round(alturaPx * previa.renderer.getPixelRatio()))) {
      previa.renderer.setSize(largura, alturaPx, false);
      previa.camera.aspect = largura / alturaPx;
      previa.camera.updateProjectionMatrix();
    }

    if (!previa.arrastando && agora - previa.ultimoArrasto > 2600) {
      previa.rotY += dt * 0.55; // gira devagar sozinho
    }
    previa.personagem.grupo.rotation.y = previa.rotY;
    if (typeof previa.personagem.animar === 'function') {
      previa.personagem.animar(0, previa.tempo, false);
    }
    var alturaPersonagem = rascunho ? rascunho.altura : 1.75;
    var distancia = 3.05 + alturaPersonagem * 0.58;
    var alvoY = alturaPersonagem * 0.74 + 0.32;
    previa.camera.position.x += (0 - previa.camera.position.x) * 0.08;
    previa.camera.position.y += (alvoY - previa.camera.position.y) * 0.08;
    previa.camera.position.z += (distancia - previa.camera.position.z) * 0.08;
    previa.camera.lookAt(0, alturaPersonagem * 0.52, 0);
    previa.renderer.render(previa.cena, previa.camera);
    desenharParticulas(dt);
  }

  function iniciarPrevia() {
    montarPrevia();
    if (!previa.renderer) return;
    aplicarPrevia();
    if (previa.ativo) return;
    previa.ativo = true;
    previa.ultimoTempo = performance.now();
    previa.raf = requestAnimationFrame(quadroPrevia);
  }
  function pararPrevia() {
    previa.ativo = false;
    if (previa.raf != null) cancelAnimationFrame(previa.raf);
    previa.raf = null;
  }

  /* ================= HUD do personagem ================= */
  function pvAtualDe(personagem, ficha) {
    var atual = personagem && personagem.pvAtual != null
      ? Number(personagem.pvAtual) : ficha.pvMax;
    if (!isFinite(atual)) atual = ficha.pvMax;
    return Math.max(0, Math.min(ficha.pvMax, Math.round(atual)));
  }
  function mostrarHUD(personagem, ficha, sala) {
    ficha = ficha || obterFicha(personagem);
    var pvAtual = pvAtualDe(personagem, ficha);
    personagem.pvAtual = pvAtual;
    estadoMundo = {
      personagem: personagem, ficha: ficha,
      sala: sala || salaAtual, pvAtual: pvAtual
    };
    $('hud-personagem-nome').textContent = personagem.nome;
    var detalhe = ficha.nomeRaca + ' ' + ficha.nomeClasse +
      (ficha.nomeSubclasse ? ' (' + ficha.nomeSubclasse + ')' : '') +
      ' · Nível ' + (personagem.nivel || 1);
    if (estadoMundo.sala && estadoMundo.sala.nome) {
      detalhe += ' · ' + estadoMundo.sala.nome;
    }
    $('hud-personagem-detalhe').textContent = detalhe;
    $('hud-pv-barra').style.width =
      (ficha.pvMax > 0 ? Math.round(pvAtual / ficha.pvMax * 100) : 0) + '%';
    $('hud-pv-texto').textContent = pvAtual + ' / ' + ficha.pvMax;
    $('painel-personagem').classList.remove('escondido');
  }

  /* Recalcula a ficha depois de mexer nível/XP/subclasse/PV na ficha:
     salva, atualiza HUD e avisa a sala online. */
  function atualizarPersonagemNoMundo() {
    if (!estadoMundo) return;
    var personagem = estadoMundo.personagem;
    var pvMaxAntigo = estadoMundo.ficha.pvMax;
    var ficha = obterFicha(personagem);
    var pvAtual = estadoMundo.pvAtual;
    if (ficha.pvMax > pvMaxAntigo) pvAtual += ficha.pvMax - pvMaxAntigo;
    pvAtual = Math.max(0, Math.min(ficha.pvMax, pvAtual));
    personagem.pvAtual = pvAtual;
    guardar(CHAVE_PERSONAGEM, personagem);
    mostrarHUD(personagem, ficha, estadoMundo.sala);
    if (window.MULTI) {
      window.MULTI.enviarPersonagem(personagem);
      window.MULTI.enviarPv(pvAtual, ficha.pvMax);
    }
    if (!$('painel-ficha').classList.contains('escondido')) abrirFicha();
  }

  function controlesFichaHtml(personagem, ficha) {
    var d = DND();
    var sub = d && d.SUBCLASSES && d.SUBCLASSES[personagem.classe];
    var html = '<div class="secao-ficha"><div class="secao-ficha-titulo">' +
      'Ajustar na mesa</div>';
    html += '<div class="controles-nivel-ficha">' +
      '<span class="rotulo-controle">Nível</span>' +
      '<button type="button" class="botao-nivel-ficha" data-acao="nivel-menos" aria-label="Descer nível">−</button>' +
      '<b>' + (personagem.nivel || 1) + '</b>' +
      '<button type="button" class="botao-nivel-ficha" data-acao="nivel-mais" aria-label="Subir nível">+</button>' +
      '<span class="rotulo-controle">XP</span>' +
      '<input id="campo-xp-ficha" type="number" min="0" step="50" value="' +
      Math.round(personagem.xp || 0) + '" aria-label="XP atual">' +
      '<button type="button" class="botao-aplicar-xp" data-acao="aplicar-xp">Aplicar XP</button>' +
      '</div>';
    html += '<div class="controles-nivel-ficha">' +
      '<span class="rotulo-controle">PV atual</span>' +
      '<button type="button" class="botao-pv-ficha" data-acao="pv-menos" aria-label="Perder 1 PV">−</button>' +
      '<b>' + estadoMundo.pvAtual + ' / ' + ficha.pvMax + '</b>' +
      '<button type="button" class="botao-pv-ficha" data-acao="pv-mais" aria-label="Recuperar 1 PV">+</button>' +
      '<button type="button" class="botao-aplicar-xp" data-acao="pv-cheio">Descanso (PV cheio)</button>' +
      '</div>';
    if (sub && (personagem.nivel || 1) >= sub.nivel) {
      html += '<div class="controles-nivel-ficha">' +
        '<span class="rotulo-controle">' + escaparHtml(sub.rotulo || 'Subclasse') +
        '</span>' + (sub.opcoes || []).map(function (opcao) {
          return '<button type="button" class="botao-subclasse-ficha' +
            (personagem.subclasse === opcao.chave ? ' selecionado' : '') +
            '" data-acao="subclasse" data-subclasse="' +
            escaparHtml(opcao.chave) + '">' + escaparHtml(opcao.nome) +
            (opcao.fonte === 'Xanathar' ? ' ✦' : '') + '</button>';
        }).join('') + '</div>';
    }
    html += editorIncrementosHtml(personagem);
    html += editorMagiasHtml(personagem);
    html += '</div>';
    return html;
  }
  function abrirFicha() {
    if (!estadoMundo) return;
    $('ficha-conteudo').innerHTML = construirFichaHtml(
      estadoMundo.personagem, estadoMundo.ficha, true) +
      controlesFichaHtml(estadoMundo.personagem, estadoMundo.ficha);
    $('painel-ficha').classList.remove('escondido');
    Array.prototype.forEach.call(
      $('ficha-conteudo').querySelectorAll('[data-acao]'),
      function (botao) {
        botao.addEventListener('click', function () {
          var personagem = estadoMundo.personagem;
          var acao = botao.getAttribute('data-acao');
          var d = DND();
          if (acao === 'nivel-mais' || acao === 'nivel-menos') {
            personagem.nivel = Math.max(1, Math.min(20,
              (personagem.nivel || 1) + (acao === 'nivel-mais' ? 1 : -1)));
            if (d && d.XP_NIVEIS) {
              var limiar = d.XP_NIVEIS[personagem.nivel - 1];
              if ((personagem.xp || 0) < limiar) personagem.xp = limiar;
            }
          } else if (acao === 'aplicar-xp') {
            var campo = $('campo-xp-ficha');
            var xp = Math.max(0, Math.round(Number(campo && campo.value) || 0));
            personagem.xp = xp;
            if (d && d.nivelPorXp) personagem.nivel = d.nivelPorXp(xp);
          } else if (acao === 'pv-mais') {
            estadoMundo.pvAtual = Math.min(
              estadoMundo.ficha.pvMax, estadoMundo.pvAtual + 1);
          } else if (acao === 'pv-menos') {
            estadoMundo.pvAtual = Math.max(0, estadoMundo.pvAtual - 1);
          } else if (acao === 'pv-cheio') {
            estadoMundo.pvAtual = estadoMundo.ficha.pvMax;
          } else if (acao === 'subclasse') {
            personagem.subclasse = botao.getAttribute('data-subclasse');
          }
          atualizarPersonagemNoMundo();
        });
      }
    );
    ligarEditorIncrementos($('ficha-conteudo'), estadoMundo.personagem,
      atualizarPersonagemNoMundo);
    ligarEditorMagias($('ficha-conteudo'), estadoMundo.personagem,
      atualizarPersonagemNoMundo);
  }
  function fecharFicha() {
    $('painel-ficha').classList.add('escondido');
  }
  function alternarFicha() {
    if ($('painel-ficha').classList.contains('escondido')) abrirFicha();
    else fecharFicha();
  }

  /* ================= rolador de dados ================= */
  var dadoAtual = 20;
  var historicoDados = [];
  var girandoDado = false;

  function fecharDados() {
    $('rolador-dados').classList.add('escondido');
    $('botao-abrir-dados').classList.remove('ativo');
  }
  function alternarDados() {
    var painel = $('rolador-dados');
    var abrir = painel.classList.contains('escondido');
    painel.classList.toggle('escondido', !abrir);
    $('botao-abrir-dados').classList.toggle('ativo', abrir);
  }

  function registrarHistoricoDado(texto) {
    historicoDados.unshift(texto);
    historicoDados = historicoDados.slice(0, 8);
    var lista = $('dados-historico');
    if (!lista) return;
    lista.innerHTML = '';
    historicoDados.forEach(function (registro) {
      var item = document.createElement('li');
      item.textContent = registro;
      lista.appendChild(item);
    });
  }
  /* rolagem que veio da sala online (js/multiplayer.js) */
  function registrarRolagem(msg) {
    if (!msg) return;
    if (window.MULTI && msg.id && msg.id === window.MULTI.estado().id) return;
    registrarHistoricoDado('🎲 ' + msg.nome + ': ' + msg.formula + ' = ' +
      msg.resultado + (msg.detalhe ? ' (' + msg.detalhe + ')' : ''));
  }

  function rolarDado() {
    if (girandoDado) return;
    girandoDado = true;
    var modificador = parseInt($('dados-modificador').value, 10);
    if (isNaN(modificador)) modificador = 0;
    modificador = Math.max(-20, Math.min(20, modificador));
    $('dados-modificador').value = modificador;

    var resultado = $('dados-resultado');
    var detalhe = $('dados-resultado-detalhe');
    resultado.className = 'girando';
    detalhe.textContent = 'rolando d' + dadoAtual + '…';

    var giros = 0;
    var intervalo = setInterval(function () {
      giros++;
      resultado.textContent = 1 + Math.floor(Math.random() * dadoAtual);
      if (giros < 10) return;
      clearInterval(intervalo);
      girandoDado = false;

      var natural = 1 + Math.floor(Math.random() * dadoAtual);
      var total = natural + modificador;
      var critico = dadoAtual === 20 && natural === 20;
      var falha = dadoAtual === 20 && natural === 1;
      resultado.textContent = total;
      resultado.className = critico ? 'critico' : (falha ? 'falha-critica' : '');

      var formula = '1d' + dadoAtual +
        (modificador > 0 ? '+' + modificador : modificador < 0 ? '-' + Math.abs(modificador) : '');
      var conta = modificador === 0
        ? String(natural)
        : natural + (modificador > 0 ? '+' : '−') + Math.abs(modificador);
      detalhe.innerHTML = escaparHtml(formula + ' → ' + conta) +
        (critico ? ' · <span class="selo-critico">★ CRÍTICO NATURAL!</span>' : '') +
        (falha ? ' · <span class="selo-falha">💀 falha crítica…</span>' : '');

      registrarHistoricoDado(formula + ' = ' + total + ' (' + conta + ')');
      /* a mesa online vê a rolagem (o broadcast volta pra cá também,
         mas registrarRolagem ignora a própria pra não duplicar) */
      if (window.MULTI) window.MULTI.enviarDado(formula, total, conta);
    }, 52);
  }

  /* ================= ligações de eventos ================= */
  function digitandoEmCampo() {
    var el = document.activeElement;
    if (!el) return false;
    return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ||
      el.tagName === 'SELECT' || el.isContentEditable;
  }

  function ligarEventos() {
    // menu
    $('botao-menu-criar').addEventListener('click', function () {
      $('criar-codigo-painel').classList.add('escondido');
      mostrarTela('tela-criar');
    });
    $('botao-menu-entrar').addEventListener('click', function () {
      $('entrar-confirmacao').classList.add('escondido');
      $('entrar-aviso').classList.add('escondido');
      mostrarTela('tela-entrar');
      setTimeout(function () { $('entrar-codigo').focus(); }, 60);
    });
    $('botao-continuar').addEventListener('click', function () {
      var salvo = personagemSalvo();
      if (!salvo) return;
      salaAtual = lerGuardado(CHAVE_SALA);
      entrarNoMundo(salvo);
    });
    $('botao-refazer').addEventListener('click', function () {
      var salvo = personagemSalvo();
      salaAtual = lerGuardado(CHAVE_SALA);
      novoRascunho(salvo ? salvo.nome : '');
      abrirCriacao();
    });
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-voltar-menu]'),
      function (botao) {
        botao.addEventListener('click', function () { mostrarTela('tela-menu'); });
      }
    );

    ligarCriarMesa();
    ligarEntrarMesa();

    // criação: nome e sliders
    $('criacao-nome').addEventListener('input', function () {
      rascunho.nome = this.value;
      atualizarLegendaPrevia();
      if (this.value.trim().length >= 2) avisoCriacao('');
    });
    $('slider-altura').addEventListener('input', function () {
      rascunho.altura = parseFloat(this.value);
      atualizarRotulosSliders();
      aplicarPrevia();
    });
    $('slider-peso').addEventListener('input', function () {
      rascunho.peso = parseFloat(this.value);
      atualizarRotulosSliders();
      aplicarPrevia();
    });
    $('botao-nivel-menos').addEventListener('click', function () {
      rascunho.nivel = Math.max(1, (rascunho.nivel || 1) - 1);
      renderizarNivelSubclasse();
      avisoCriacao('');
      this.blur();
    });
    $('botao-nivel-mais').addEventListener('click', function () {
      rascunho.nivel = Math.min(20, (rascunho.nivel || 1) + 1);
      renderizarNivelSubclasse();
      avisoCriacao('');
      this.blur();
    });
    $('botao-barba').addEventListener('click', function () {
      rascunho.barba = !rascunho.barba;
      renderizarAparencia();
      aplicarPrevia();
    });

    // criação: método de atributos
    Array.prototype.forEach.call(
      document.querySelectorAll('#metodo-atributos .chip-metodo'),
      function (chip) {
        chip.addEventListener('click', function () {
          var metodo = chip.getAttribute('data-metodo');
          if (metodo === metodoAtributos) return;
          metodoAtributos = metodo;
          reiniciarPool(metodo === 'array' ? ARRAY_PADRAO : []);
          renderizarMetodo();
          renderizarPool();
          renderizarAtributos();
          avisoCriacao('');
        });
      }
    );
    $('botao-rolar-atributos').addEventListener('click', rolarAtributos);

    // criação: navegação
    $('botao-etapa-voltar').addEventListener('click', function () {
      if (etapaAtual === 1) mostrarTela('tela-menu');
      else mostrarEtapa(etapaAtual - 1);
    });
    $('botao-etapa-continuar').addEventListener('click', function () {
      var erro = validarEtapa(etapaAtual);
      if (erro) { avisoCriacao(erro); return; }
      mostrarEtapa(Math.min(5, etapaAtual + 1));
    });
    Array.prototype.forEach.call(
      document.querySelectorAll('#criacao-etapas li'),
      function (item) {
        item.addEventListener('click', function () {
          var destino = Number(item.getAttribute('data-etapa'));
          if (destino !== etapaAtual && destino <= etapaMaxima) mostrarEtapa(destino);
        });
      }
    );
    $('botao-entrar-mundo').addEventListener('click', function () {
      this.blur();
      finalizarCriacao();
    });

    // HUD
    $('botao-abrir-ficha').addEventListener('click', function () {
      alternarFicha();
      this.blur();
    });
    $('botao-abrir-dados').addEventListener('click', function () {
      alternarDados();
      this.blur();
    });
    $('botao-voltar-menu').addEventListener('click', function () {
      this.blur();
      fecharFicha();
      fecharDados();
      if (window.MESA && typeof window.MESA.voltarAoMenu === 'function') {
        try { window.MESA.voltarAoMenu(); } catch (e) { /* menu abre de qualquer jeito */ }
      }
      mostrarTela('tela-menu');
    });

    // ficha
    $('botao-fechar-ficha').addEventListener('click', fecharFicha);
    $('painel-ficha').addEventListener('click', function (e) {
      if (e.target === this) fecharFicha();
    });

    // dados
    Array.prototype.forEach.call(
      document.querySelectorAll('#dados-botoes button'),
      function (botao) {
        botao.addEventListener('click', function () {
          dadoAtual = Number(botao.getAttribute('data-dado'));
          Array.prototype.forEach.call(
            document.querySelectorAll('#dados-botoes button'),
            function (b) { b.classList.toggle('ativo', b === botao); }
          );
          botao.blur();
        });
      }
    );
    $('botao-rolar').addEventListener('click', function () {
      rolarDado();
      this.blur(); // espaço continua sendo o pulo, não um novo clique
    });
    $('botao-fechar-dados').addEventListener('click', fecharDados);
    $('dados-modificador').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') rolarDado();
    });

    // teclado: F abre a ficha, Esc fecha modal/painel
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('painel-ficha').classList.contains('escondido')) fecharFicha();
        else if (!$('rolador-dados').classList.contains('escondido')) fecharDados();
        return;
      }
      if ((e.key === 'f' || e.key === 'F') && !digitandoEmCampo() &&
          !algumaTelaAberta() && estadoMundo) {
        alternarFicha();
      }
    });
  }

  /* ================= início ================= */
  novoRascunho('');
  renderizarTudoCriacao();
  ligarEventos();
  mostrarTela('tela-menu');

  /* Ação do mestre aplicada na MINHA ficha (dano/cura/curar-tudo/xp):
     mexe PV/XP/nível, salva, atualiza HUD e sincroniza com a sala
     (atualizarPersonagemNoMundo manda personagem + PV). A conta pura
     mora no js/mestre.js (aplicarAcaoFicha, testável isolada). */
  function aplicarAcaoMestre(acao, valor) {
    if (!estadoMundo) return null;
    var personagem = estadoMundo.personagem;
    var d = DND();
    var resultado;
    if (window.MESTRE && window.MESTRE.aplicarAcaoFicha) {
      resultado = window.MESTRE.aplicarAcaoFicha({
        pvAtual: estadoMundo.pvAtual, pvMax: estadoMundo.ficha.pvMax,
        xp: personagem.xp || 0, nivel: personagem.nivel || 1
      }, acao, valor, d && d.nivelPorXp);
    } else {
      return null;
    }
    estadoMundo.pvAtual = resultado.pvAtual;
    personagem.xp = resultado.xp;
    personagem.nivel = resultado.nivel;
    atualizarPersonagemNoMundo();
    resultado.nome = personagem.nome || 'Aventureiro';
    return resultado;
  }
  function estadoAtual() {
    if (!estadoMundo) return null;
    return {
      personagem: estadoMundo.personagem, ficha: estadoMundo.ficha,
      pvAtual: estadoMundo.pvAtual, sala: estadoMundo.sala
    };
  }

  window.CRIACAO = {
    mostrarHUD: mostrarHUD,
    registrarRolagem: registrarRolagem,
    estaAberto: estaAberto,
    aplicarAcaoMestre: aplicarAcaoMestre,
    estadoAtual: estadoAtual,
    abrirMenu: function () { mostrarTela('tela-menu'); },
    fecharFicha: fecharFicha
  };
})();
