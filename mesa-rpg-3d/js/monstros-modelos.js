/* monstros-modelos.js — modelos 3D próprios dos monstros da biblioteca.
   Cada monstro do catálogo cai numa família visual pelo tipo + palavras
   do nome (dragão vermelho ≠ besouro ≠ esqueleto), com cor/detalhe por
   nome quando dá. Mesma linguagem low-poly dos personagens (util.mat
   fosco + flat shading, cabeça moldada, olhos 3D), sem arte copiada.
   Contrato: window.MONSTROS_MODELOS = {
     familiaDe(nome, tipo) -> { familia, variante, cor, cor2, altura },
     construir(grupo, dados) -> altura (unidades, antes da escala)
   }
   familiaDe é puro (sem THREE) e exportado p/ teste no Node. */
(function () {
  'use strict';

  function norm(s) {
    return String(s || '').toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ');
  }
  function tem(n, palavras) {
    for (var i = 0; i < palavras.length; i++) {
      if (n.indexOf(palavras[i]) >= 0) return true;
    }
    return false;
  }

  /* cor do dragão pelo nome (inclui fragmentos do OCR do catálogo:
     "Cde Fobre" = de Cobre, "Bde Fronze" = de Bronze, "Pde Frata" =
     de Prata, "Ode Furo" = de Ouro) */
  function corDragao(n) {
    if (tem(n, ['sombr', 'jombras'])) return [0x23232e, 0x8a5ac9];
    if (tem(n, ['vermelh'])) return [0xb03024, 0xe8a33d];
    if (tem(n, ['negr'])) return [0x2c2c34, 0x6b4a8a];
    if (tem(n, ['azul'])) return [0x2456a8, 0x9fd4e8];
    if (tem(n, ['verde'])) return [0x2e7d3c, 0xc9d46b];
    if (tem(n, ['branc'])) return [0xe8ecf2, 0x9fd4e8];
    if (tem(n, ['latao'])) return [0xc9a24a, 0xe8d9a8];
    if (tem(n, ['cobre', 'fobre', 'aobre'])) return [0xb56a3c, 0x7fd1b8];
    if (tem(n, ['bronze', 'fronze', 'aronze'])) return [0x8a6b3c, 0x5fa8a0];
    if (tem(n, ['prata', 'frata', 'arata', 'jrata'])) return [0xc9d2dc, 0xf2f5f8];
    if (tem(n, ['ouro', 'furo', 'auro', 'juro'])) return [0xd9a441, 0xf7e3a1];
    return [0x8a4a6b, 0xe8c9d9];
  }

  /* familiaDe: ordem importa — nome específico antes do tipo genérico. */
  function familiaDe(nome, tipo) {
    var n = ' ' + norm(nome) + ' ';
    var t = norm(tipo).trim();
    function F(familia, variante, cor, cor2, altura) {
      return { familia: familia, variante: variante || '',
        cor: cor, cor2: cor2, altura: altura || 1.9 };
    }

    /* ---- casos nomeados que cruzam tipos ---- */
    function idadeDragao() {
      return tem(n, ['filhote']) ? 'filhote' : tem(n, ['jovem']) ? 'jovem' :
        tem(n, ['anciao']) ? 'anciao' : tem(n, ['adulto']) ? 'adulto' : '';
    }
    function FD(variante, cor, cor2, altura) {
      var f = F('dragao', variante, cor, cor2, altura);
      f.idade = idadeDragao();
      return f;
    }
    if (tem(n, ['dracolich'])) { var cd = corDragao(n);
      return FD('osseo', 0xd8d2c0, cd[0], 2.1); }
    if (tem(n, ['tartaruga']) && tem(n, ['ragao', 'dragao']))
      return FD('tartaruga', 0x3c7d6b, 0xc9b46b, 1.6);
    if (tem(n, ['observador', 'espectador']))
      return F('olho', tem(n, ['zumbi']) ? 'zumbi' : '', 0x8a6bb5, 0xd9c9a8, 1.7);
    if (tem(n, ['cubo gelatinoso'])) return F('limo', 'cubo', 0x9fd8c9, 0xe8f5ee, 1.8);
    if (tem(n, ['mimico'])) return F('mimico', '', 0x7a5230, 0xd9a441, 1.1);
    if (tem(n, ['espada voadora'])) return F('espada', '', 0xc9d2dc, 0xd9a441, 1.5);
    if (tem(n, ['tapete'])) return F('tapete', '', 0x8a2e3c, 0xd9a441, 0.5);
    if (tem(n, ['garra rastejante'])) return F('garra', '', 0xd8c9a8, 0x8a6b4a, 0.6);
    if (tem(n, ['caveira flamejante', 'demilich']))
      return F('caveira', tem(n, ['demilich']) ? 'joias' : 'fogo', 0xe8e0c8, 0xff8a3c, 1.4);
    if (tem(n, ['fogo fatuo'])) return F('fatuo', '', 0x9fe8d8, 0xe8fff5, 1.3);
    if (tem(n, ['enxame'])) {
      var corEnx = tem(n, ['morcego']) ? 0x4a3c5a :
        tem(n, ['rato']) ? 0x6b5a4a : tem(n, ['aranha', 'iranha']) ? 0x3c3230 :
        tem(n, ['serpente', 'verpente']) ? 0x5a7d3c :
        tem(n, ['inseto', 'nseto']) ? 0x8a6b2e : 0x2e2a33;
      return F('enxame', '', corEnx, 0xd9c9a8, 1.2);
    }

    /* ---- dragões ---- */
    if (t === 'dragao' || tem(n, ['dragao', 'wyvern', 'pseudodragao'])) {
      var c = corDragao(n);
      if (tem(n, ['fada'])) return FD('fada', 0xe88ab5, 0x9fe8d8, 1.2);
      if (tem(n, ['pseudodragao'])) return FD('pseudo', 0xa84a3c, 0xe8c98a, 1.0);
      if (tem(n, ['wyvern'])) return FD('wyvern', 0x6b7d4a, 0xd9c98a, 2.0);
      if (tem(n, ['sombras'])) return FD('sombras', c[0], c[1], 2.1);
      return FD('', c[0], c[1], 2.1);
    }

    /* ---- insetos e aracnídeos ---- */
    if (tem(n, ['besouro'])) return F('inseto', 'besouro',
      tem(n, ['fogo']) ? 0x4a2c1c : 0x3c4a2e, 0xff8a3c, 0.9);
    if (tem(n, ['aranha', 'ettercap', 'drider']))
      return F('aracnideo', tem(n, ['drider']) ? 'drider' : 'aranha',
        tem(n, ['interplanar']) ? 0x5a4a8a : 0x3c3230, 0xb03a2e, 1.1);
    if (tem(n, ['escorpiao'])) return F('aracnideo', 'escorpiao', 0x8a6b3c, 0x3c2c1c, 0.9);
    if (tem(n, ['vespa', 'stirge'])) return F('inseto', 'vespa', 0xd9a441, 0x2e2a33, 1.1);
    if (tem(n, ['centopeia', 'ankheg', 'tribulo', 'perfurador']))
      return F('inseto', 'centopeia', 0x7a5a3c, 0xd9c98a, 0.8);
    if (tem(n, ['caranguejo', 'chuul'])) return F('caranguejo', '',
      tem(n, ['chuul']) ? 0x6b7d8a : 0xc95a3c, 0xe8c9a8, 0.9);
    if (tem(n, ['thri', 'khri', 'reen'])) return F('insetoide', '', 0x9a8a5a, 0x5a7d3c, 1.8);

    /* ---- limos ---- */
    if (t === 'limo') return F('limo',
      tem(n, ['cinzento']) ? 'cinzento' : tem(n, ['ocre']) ? 'ocre' :
      tem(n, ['pudim']) ? 'pudim' : '',
      tem(n, ['cinzento']) ? 0x8d929e : tem(n, ['ocre']) ? 0xc9a24a :
      tem(n, ['pudim']) ? 0x2e2430 : 0x4fd18a, 0xe8f5ee, 1.2);

    /* ---- plantas ---- */
    if (t === 'planta') {
      if (tem(n, ['miconide', 'fungo', 'esporo']))
        return F('cogumelo', tem(n, ['soberano']) ? 'soberano' : '', 0xc9b48a, 0xb03a2e, 1.7);
      if (tem(n, ['vinha', 'galho', 'espeto', 'guinchador']))
        return F('vinha', '', 0x4a7d3c, 0x8a2e5a, 1.6);
      return F('arvore', tem(n, ['ente']) ? 'ente' : '', 0x5a3d22, 0x3a7d3c, 2.2);
    }

    /* ---- elementais e gênios ---- */
    if (tem(n, ['dao', 'djinni', 'efreeti', 'marid']))
      return F('genio', tem(n, ['dao']) ? 'terra' : tem(n, ['djinni']) ? 'ar' :
        tem(n, ['efreeti']) ? 'fogo' : 'agua',
        tem(n, ['dao']) ? 0x8a6b4a : tem(n, ['djinni']) ? 0x7fc9d8 :
        tem(n, ['efreeti']) ? 0xc94a2e : 0x2e7db5, 0xd9a441, 2.1);
    if (tem(n, ['mephit', 'magmin']))
      return F('mephit', '', tem(n, ['lama', 'lda ama']) ? 0x6b5230 :
        tem(n, ['vapor', 'vdo apor']) ? 0xbfe3ea :
        tem(n, ['fumaca']) ? 0x5a5a66 : tem(n, ['gelo', 'gdo elo']) ? 0xa8d8ea :
        tem(n, ['magma', 'mdo agma']) ? 0xd95a2e :
        tem(n, ['poeira', 'pda oeira']) ? 0xc9b48a : 0xc94a2e, 0x2e2430, 1.1);
    if (t === 'elemental') {
      if (tem(n, ['fogo', 'fdo ogo', 'salamandra', 'serpente de fogo']))
        return F('elemental', tem(n, ['salamandra', 'serpente']) ? 'serpente-fogo' : 'fogo',
          0xe05a26, 0xffd23e, 2.0);
      if (tem(n, ['agua', 'ada gua'])) return F('elemental', 'agua', 0x2e8ab5, 0x9fe8f5, 2.0);
      if (tem(n, ['terra', 'erra', 'galeb', 'xorn']))
        return F('elemental', tem(n, ['xorn']) ? 'xorn' : 'terra', 0x7a6b52, 0x4a7d3c, 2.0);
      if (tem(n, ['ar', 'invisivel'])) return F('elemental', 'ar', 0xc9e8f2, 0xffffff, 2.0);
      if (tem(n, ['azer'])) return F('humanoide', 'azer', 0xc97a4a, 0xff8a3c, 1.7);
      if (tem(n, ['gargula'])) return F('gargula', '', 0x6b7078, 0x3c4048, 1.7);
      return F('elemental', 'terra', 0x7a6b52, 0x4a7d3c, 2.0);
    }

    /* ---- constructos ---- */
    if (t === 'constructo') {
      if (tem(n, ['golem', 'guardiao', 'horror', 'armadura']))
        return F('golem', tem(n, ['ferro']) ? 'ferro' : tem(n, ['pedra']) ? 'pedra' :
          tem(n, ['barro']) ? 'barro' : tem(n, ['carne', 'cde arne']) ? 'carne' :
          tem(n, ['armadura']) ? 'armadura' : tem(n, ['guardiao']) ? 'escudo' : 'elmo',
          tem(n, ['ferro']) ? 0x5a6068 : tem(n, ['barro']) ? 0x9a6b4a :
          tem(n, ['carne', 'cde arne']) ? 0xc98a7a : 0x8d929e, 0xd9a441, 2.1);
      if (tem(n, ['espantalho'])) return F('espantalho', '', 0xc9b46b, 0x6b4423, 1.9);
      if (tem(n, ['homunculo'])) return F('fada', 'homunculo', 0xc98a6b, 0x7fc9d8, 1.0);
      if (tem(n, ['drone'])) return F('modron',
        tem(n, ['mono']) ? 'mono' : tem(n, ['bi']) ? 'bi' :
        tem(n, ['tri']) ? 'tri' : tem(n, ['quad']) ? 'quad' : 'penta',
        0xb58a4a, 0x5a7d9a, 1.4);
      return F('golem', 'pedra', 0x8d929e, 0xd9a441, 2.0);
    }

    /* ---- mortos-vivos ---- */
    if (t === 'morto vivo' || tem(n, ['esqueleto', 'zumbi', 'vampiro', 'lich'])) {
      if (tem(n, ['esqueleto', 'naga dos ossos']))
        return F('esqueleto', tem(n, ['minotauro']) ? 'minotauro' :
          tem(n, ['cavalo', 'cde gavalo']) ? 'cavalo' :
          tem(n, ['naga']) ? 'naga' : '', 0xe8e0c8, 0x8a7d5a, 1.8);
      if (tem(n, ['vampiro', 'cria vampirica']))
        return F('vampiro', '', 0x2e2438, 0x8a1f2e, 1.9);
      if (tem(n, ['lich', 'tirano da morte']))
        return F('lich', '', 0x3c4a3a, 0xd9a441, 1.9);
      if (tem(n, ['mumia', 'senhor mdas umias']))
        return F('mumia', '', 0xc9b48a, 0x8a6b3c, 1.9);
      if (tem(n, ['fantasma', 'espectro', 'sombra', 'aparicao', 'banshee']))
        return F('fantasma', tem(n, ['banshee']) ? 'banshee' : '',
          tem(n, ['sombra']) ? 0x2e2a3a : 0xbfe0ea, 0xe8f5fa, 1.9);
      if (tem(n, ['cavaleiro'])) return F('cavaleiro-morto', '', 0x2e2a33, 0xff5a3c, 2.0);
      if (tem(n, ['ressurgido'])) return F('humanoide', 'ressurgido', 0x8a9a7a, 0x3c4a3a, 1.8);
      return F('zumbi', tem(n, ['ogro']) ? 'ogro' : '', 0x7a9a6b, 0x4a5a3c, 1.8);
    }

    /* ---- gigantes ---- */
    if (t === 'gigante' || tem(n, ['ogro', 'troll', 'ettin', 'ciclope', 'oni'])) {
      if (tem(n, ['troll'])) return F('gigante', 'troll', 0x5a8a4a, 0x2e4a2e, 2.2);
      if (tem(n, ['ettin'])) return F('gigante', 'ettin', 0xb58a6b, 0x6b4423, 2.2);
      if (tem(n, ['ciclope'])) return F('gigante', 'ciclope', 0xc9a06b, 0x8a6b3c, 2.2);
      if (tem(n, ['oni'])) return F('gigante', 'oni', 0x7a8ab5, 0x2e3a5a, 2.1);
      if (tem(n, ['fomori'])) return F('gigante', 'fomori', 0x9a7a8a, 0x5a3c4a, 2.2);
      if (tem(n, ['colina'])) return F('gigante', 'colina', 0xc9a06b, 0x7a5230, 2.2);
      if (tem(n, ['pedra', 'pde edra'])) return F('gigante', 'pedra', 0x9aa0a8, 0x5a6068, 2.2);
      if (tem(n, ['gelo', 'gdo elo'])) return F('gigante', 'gelo', 0xa8c9e8, 0xe8f5fa, 2.2);
      if (tem(n, ['fogo', 'fdo ogo'])) return F('gigante', 'fogo', 0x8a4a3c, 0xff8a3c, 2.2);
      if (tem(n, ['nuvens'])) return F('gigante', 'nuvens', 0x7a9ac9, 0xe8d9a8, 2.2);
      if (tem(n, ['tempestade', 'tda empestade'])) return F('gigante', 'tempestade', 0x6b7d9a, 0xd9a441, 2.2);
      return F('gigante', 'ogro', 0xa88a5a, 0x6b4423, 2.1);
    }

    /* ---- corruptores ---- */
    if (tem(n, ['cao infernal'])) return F('fera', 'cao-infernal', 0x3c2c2c, 0xff6a26, 1.2);
    if (tem(n, ['pesadelo'])) return F('cavalo', 'pesadelo', 0x2e2430, 0xff6a26, 1.7);
    if (tem(n, ['rakshasa'])) return F('humanoide', 'rakshasa', 0xc97a3c, 0x6b2e5a, 1.9);
    if (tem(n, ['sucubo', 'incubo'])) return F('demonio', 'sucubo', 0xc98a9a, 0x8a2e4a, 1.8);
    if (t === 'corruptor') {
      if (tem(n, ['diabo', 'erinia', 'diabrete']))
        return F('diabo', tem(n, ['gelo']) ? 'gelo' : tem(n, ['erinia']) ? 'erinia' :
          tem(n, ['ossos', 'odos ssos']) ? 'ossos' : tem(n, ['correntes', 'cdas orrentes']) ? 'correntes' :
          tem(n, ['barbado']) ? 'barbado' : '',
          tem(n, ['gelo']) ? 0xa8c9e8 : tem(n, ['erinia']) ? 0xc98a7a : 0xa8232a, 0x2e1418, 2.0);
      if (tem(n, ['loth'])) return F('demonio', 'yugoloth', 0x8a7a4a, 0x3c3420, 1.9);
      if (tem(n, ['marilith'])) return F('demonio', 'marilith', 0x5a8a6b, 0xd9a441, 2.0);
      if (tem(n, ['balor', 'senhor das profundezas', 'goristro', 'nalfeshnee']))
        return F('demonio', 'maior', 0x8a2e2e, 0xff8a3c, 2.2);
      if (tem(n, ['chasme', 'vrock'])) return F('demonio', 'ave', 0x6b5a7a, 0xc9b48a, 2.0);
      if (tem(n, ['yochlol'])) return F('limo', 'yochlol', 0xd8c9a8, 0x8a2e4a, 1.6);
      if (tem(n, ['quasit', 'diabrete'])) return F('demonio', 'pequeno', 0x7a9a5a, 0x3c4a2e, 1.0);
      return F('demonio', tem(n, ['lemure']) ? 'lemure' : '', 0xa85a4a, 0x5a2e2e, 1.9);
    }

    /* ---- aberrações ---- */
    if (t === 'aberracao' || tem(n, ['slaad', 'grell', 'otyugh', 'notico'])) {
      if (tem(n, ['slaad'])) return F('slaad', '',
        tem(n, ['vermelho']) ? 0xb03a2e : tem(n, ['azul']) ? 0x2e5aa8 :
        tem(n, ['verde']) ? 0x3c8a4a : tem(n, ['cinza']) ? 0x8d929e :
        tem(n, ['morte', 'mda orte']) ? 0x3c3c44 : 0xb03a2e, 0xd9c98a, 1.9);
      if (tem(n, ['devorador']) && tem(n, ['intelecto', 'ide ntelecto']))
        return F('cerebro', 'pernas', 0xc98aa8, 0x8a4a6b, 1.1);
      if (tem(n, ['devorador', 'grell']))
        return F('cerebro', tem(n, ['grell']) ? 'bico' : 'tentaculos', 0xb58aa8, 0x6b4a7a, 1.6);
      if (tem(n, ['flumph'])) return F('agua-viva', '', 0xe8c9d9, 0x9fd8c9, 1.3);
      if (tem(n, ['abolete'])) return F('aquatico', 'abolete', 0x4a7d8a, 0xd9c98a, 1.4);
      if (tem(n, ['notico'])) return F('humanoide', 'notico', 0x8a7a5a, 0xb03a2e, 1.5);
      if (tem(n, ['otyugh'])) return F('otyugh', '', 0x8a8a5a, 0x5a5a3c, 1.6);
      if (tem(n, ['abocanhador'])) return F('abocanhador', '', 0x9a8a6b, 0xd9c98a, 1.4);
      return F('aberracao', '', 0x7a4fd1, 0xd9c9f5, 1.8);
    }

    /* ---- celestiais e fadas ---- */
    if (tem(n, ['pegaso'])) return F('cavalo', 'pegaso', 0xf2f0ea, 0xd9c98a, 1.7);
    if (tem(n, ['unicornio'])) return F('cavalo', 'unicornio', 0xf5f2ea, 0xd9a441, 1.7);
    if (tem(n, ['couatl'])) return F('serpente', 'couatl', 0x3ca88a, 0xd9a441, 1.6);
    if (t === 'celestial') return F('anjo', tem(n, ['solar']) ? 'solar' : '',
      0xf2e3b8, 0xd9a441, 2.0);
    if (tem(n, ['pixie', 'sprite'])) return F('fada', 'pequena', 0x9fe8b8, 0xe88ab5, 1.0);
    if (tem(n, ['satiro'])) return F('humanoide', 'satiro', 0xc98a6b, 0x6b4423, 1.8);
    if (tem(n, ['driade'])) return F('humanoide', 'driade', 0x8ab57a, 0x3c6b2e, 1.8);
    if (tem(n, ['bruxa'])) return F('humanoide', 'bruxa',
      tem(n, ['verde']) ? 0x6b9a5a : 0x7a8a9a, 0x2e2430, 1.8);
    if (tem(n, ['cao teleportador'])) return F('fera', 'cao-fada', 0x5a9ac9, 0xe8f5fa, 1.2);
    if (t === 'fada') return F('fada', '', 0x7fd18a, 0xe8f5d9, 1.4);

    /* ---- monstruosidades nomeadas ---- */
    if (tem(n, ['hidra'])) return F('hidra', '', 0x4a7d6b, 0xc9d46b, 2.0);
    if (tem(n, ['quimera'])) return F('quimera', '', 0xc98a4a, 0x8a2e2e, 1.8);
    if (tem(n, ['grifo', 'hipogrifo'])) return F('grifo',
      tem(n, ['hipogrifo']) ? 'hipogrifo' : '', 0xc9a86b, 0xe8e0c8, 1.8);
    if (tem(n, ['manticora', 'mantor'])) return F('manticora', '', 0xb56a3c, 0x8a3c2e, 1.8);
    if (tem(n, ['minotauro'])) return F('minotauro', '', 0x8a6b4a, 0x5a3d22, 2.0);
    if (tem(n, ['centauro'])) return F('centauro', '', 0x9a6b4a, 0xc98a6b, 2.0);
    if (tem(n, ['medusa', 'lamia', 'yuan ti mesti', 'yuan ti abominacao']))
      return F('serpente', 'humanoide', 0x6b8a5a, 0xd9c98a, 1.9);
    if (tem(n, ['naga'])) return F('serpente', 'naga', 0x8a6bb5, 0xd9a441, 1.7);
    if (tem(n, ['basilisco', 'gorgon', 'behir', 'remorhaz']))
      return F('lagarto-grande', tem(n, ['gorgon']) ? 'touro' :
        tem(n, ['remorhaz']) ? 'verme-gelo' : '', 0x6b7d5a, 0xd9c98a, 1.6);
    if (tem(n, ['bulette'])) return F('bulette', '', 0x8a7a6b, 0xd9c98a, 1.6);
    if (tem(n, ['verme', 'grick', 'estrangulador']))
      return F('verme', tem(n, ['purpura']) ? 'purpura' : '',
        tem(n, ['purpura']) ? 0x7a4a8a : 0xa88a7a, 0xd9b48a, 1.5);
    if (tem(n, ['esfinxe', 'ginoesfinge', 'androesfinge']))
      return F('esfinxe', '', 0xc9a86b, 0x3c5a8a, 1.9);
    if (tem(n, ['kraken'])) return F('aquatico', 'kraken', 0x3c5a7d, 0x9fd8c9, 2.0);
    if (tem(n, ['tarrasque'])) return F('tarrasque', '', 0x8a6b52, 0xd9c98a, 2.2);
    if (tem(n, ['yeti'])) return F('yeti', '', 0xe8ecf2, 0x9ab5c9, 2.0);
    if (tem(n, ['pantera deslocadora'])) return F('fera', 'deslocadora', 0x2e3a5a, 0x7fc9d8, 1.4);
    if (tem(n, ['urso coruja', 'u crso oruja'])) return F('fera', 'urso-coruja', 0x8a6b4a, 0xd9c98a, 1.8);
    if (tem(n, ['harpia', 'peryon', 'peryton', 'cocatriz']))
      return F('ave', tem(n, ['harpia']) ? 'harpia' : 'cocatriz', 0x9a7a8a, 0xe8c9d9, 1.6);
    if (tem(n, ['manto negro', 'monstro da ferrugem', 'horror de gancho', 'duplo']))
      return F('aberracao', tem(n, ['ferrugem']) ? 'ferrugem' : '',
        tem(n, ['ferrugem']) ? 0xa86b3c : 0x4a3c5a, 0xd9c98a, 1.5);
    if (tem(n, ['worg', 'cao da morte', 'lobo invernal']))
      return F('fera', tem(n, ['invernal']) ? 'lobo-gelo' : 'lobo',
        tem(n, ['invernal']) ? 0xd8e8f2 : 0x4a4440, 0xb03a2e, 1.4);
    if (tem(n, ['roca'])) return F('ave', 'roca', 0xc9b48a, 0x8a6b3c, 2.0);
    if (tem(n, ['sirenideo', 'sirene'])) return F('humanoide', 'sereia', 0x7fc9b8, 0xe88ab5, 1.8);
    if (tem(n, ['ettercap'])) return F('aracnideo', 'ettercap', 0x8a7a6b, 0x3c3230, 1.8);

    if (tem(n, ['cavalo marinho']))
      return F('aquatico', 'cavalo-marinho', 0xd9b46b, 0x9fe8d8, 1.1);
    if (tem(n, ['lobisomem', 'homem javali', 'homem tigre', 'homem urso', 'homem rato']))
      return F('fera', tem(n, ['urso']) ? 'urso' : tem(n, ['tigre']) ? 'felino' :
        tem(n, ['javali']) ? 'javali' : 'lobo', 0x6b5a4a, 0xd9c98a, 1.7);

    /* ---- feras ---- */
    if (tem(n, ['lobo', 'mastim', 'chacal', 'hiena']))
      return F('fera', 'lobo', tem(n, ['hiena']) ? 0xc9a86b : 0x7a7d82, 0x4a4d52, 1.2);
    if (tem(n, ['urso'])) return F('fera', 'urso',
      tem(n, ['polar']) ? 0xe8ecf2 : tem(n, ['marrom']) ? 0x7a5230 : 0x3c3230,
      0xd9c98a, 1.6);
    if (tem(n, ['tigre', 'leao', 'pantera']))
      return F('fera', 'felino', tem(n, ['pantera']) ? 0x2e2a33 : 0xd98a3c,
        tem(n, ['tigre']) ? 0x2e2430 : 0xe8c98a, 1.3);
    if (tem(n, ['javali'])) return F('fera', 'javali', 0x6b5238, 0xd9c9a8, 1.1);
    if (tem(n, ['cavalo', 'ponei', 'mula', 'camelo', 'alce', 'veado', 'bode',
                'rinoceronte', 'elefante', 'mamute']))
      return F('cavalo', tem(n, ['bode']) ? 'bode' : tem(n, ['alce', 'veado']) ? 'alce' :
        tem(n, ['elefante', 'mamute']) ? 'elefante' : tem(n, ['rinoceronte']) ? 'rinoceronte' :
        tem(n, ['camelo']) ? 'camelo' : '',
        tem(n, ['elefante', 'mamute', 'rinoceronte']) ? 0x9aa0a8 :
        tem(n, ['bode']) ? 0xb3a189 : 0x8a6b4a,
        0xd9c98a, 1.7);
    if (tem(n, ['tiranossauro', 'alossauro', 'triceratops', 'anquilossauro',
                'plesiossauro', 'pteranodonte']))
      return F('dinossauro', tem(n, ['triceratops']) ? 'triceratops' :
        tem(n, ['anquilossauro']) ? 'anquilossauro' :
        tem(n, ['pteranodonte']) ? 'pteranodonte' :
        tem(n, ['plesiossauro']) ? 'plesiossauro' : 'rex',
        0x7d8a5a, 0xd9c98a, 2.0);
    if (tem(n, ['coruja', 'falcao', 'abutre', 'corvo', 'aguia', 'bico de machado']))
      return F('ave', tem(n, ['coruja']) ? 'coruja' : '',
        tem(n, ['corvo']) ? 0x2e2a33 : tem(n, ['abutre']) ? 0x8a7a6b : 0x9a7a52,
        0xe8d9a8, 1.3);
    if (tem(n, ['morcego'])) return F('morcego', '', 0x5a4a6b, 0xc98aa8, 1.1);
    if (tem(n, ['serpente', 'cobra']))
      return F('serpente', '', tem(n, ['venenosa']) ? 0x5a8a3c : 0x7d6b4a, 0xd9c98a, 1.0);
    if (tem(n, ['tubarao', 'baleia', 'polvo', 'piranha', 'cavalo marinho', 'crocodilo']))
      return F('aquatico', tem(n, ['polvo']) ? 'polvo' :
        tem(n, ['crocodilo']) ? 'crocodilo' : tem(n, ['cavalo marinho']) ? 'cavalo-marinho' : 'peixe',
        tem(n, ['crocodilo']) ? 0x5a7d4a : 0x6b8aa8, 0xe8f0f5, 1.2);
    if (tem(n, ['gorila', 'babuino'])) return F('primata',
        tem(n, ['babuino']) ? 'babuino' : 'gorila',
        tem(n, ['babuino']) ? 0x8a7a66 : 0x35322e,
        tem(n, ['babuino']) ? 0xd98a7a : 0x8a7a6b, 1.6);
    if (tem(n, ['rato', 'gato', 'texugo', 'arminho', 'sapo', 'ra gigante', 'lagarto']))
      return F('pequeno', tem(n, ['sapo', 'ra ']) ? 'sapo' :
        tem(n, ['lagarto']) ? 'lagarto' : tem(n, ['gato']) ? 'gato' : '',
        tem(n, ['sapo']) ? 0x6b9a4a : 0x8a7a6b, 0xd9c98a, 0.8);
    if (t === 'besta') return F('fera', '', 0x8a6b4a, 0xd9c98a, 1.3);
    if (t === 'monstruosidade') return F('aberracao', '', 0x6b4a7a, 0xd9c9f5, 1.8);

    /* ---- humanoides ---- */
    if (tem(n, ['goblin'])) return F('goblinoide', tem(n, ['chefe']) ? 'chefe' : 'goblin',
      0x6b9a4a, 0x8a6b3c, 1.3);
    if (tem(n, ['hobgoblin'])) return F('goblinoide', 'hobgoblin', 0xc97a5a, 0x8a2e2e, 1.8);
    if (tem(n, ['bugbear'])) return F('goblinoide', 'bugbear', 0x9a7a52, 0x5a3d22, 1.9);
    if (tem(n, ['orc', 'orog'])) return F('goblinoide', 'orc', 0x5a7d4a, 0x3c4a3a, 1.9);
    if (tem(n, ['kobold'])) return F('goblinoide', 'kobold', 0xb56a3c, 0xd9c98a, 1.3);
    if (tem(n, ['gnoll'])) return F('goblinoide', 'gnoll', 0xc9a86b, 0x6b4a2e, 1.9);
    if (tem(n, ['troglodita', 'grimlock', 'quaggoth']))
      return F('goblinoide', 'troglodita', 0x8a9a7a, 0x5a6b4a, 1.7);
    if (tem(n, ['povo lagarto', 'sahuagin', 'kuo toa', 'bullywug', 'povo do mar',
                'yuan ti puro', 'bahuagin']))
      return F('anfibio', tem(n, ['bullywug']) ? 'sapo' : '', 0x5a9a7a, 0xd9c98a, 1.8);
    if (tem(n, ['drow'])) return F('humanoide', 'drow', 0x6b5a7a, 0xe8e0f5, 1.8);
    if (tem(n, ['duergar'])) return F('humanoide', 'anao', 0x8a7a6b, 0x5a4a3c, 1.5);
    if (tem(n, ['gnomo', 'virfneblin', 'rofundezas']))
      return F('humanoide', 'gnomo', 0xc98a6b, 0x7fc9d8, 1.3);
    if (tem(n, ['aarakocra'])) return F('ave', 'aarakocra', 0xc95a3c, 0xe8d9a8, 1.8);
    if (tem(n, ['kenku'])) return F('ave', 'kenku', 0x3c3a44, 0x8a7a5a, 1.8);
    if (tem(n, ['lobisomem', 'homem javali', 'homem tigre', 'homem urso', 'homem rato']))
      return F('fera', tem(n, ['urso']) ? 'urso' : tem(n, ['tigre']) ? 'felino' :
        tem(n, ['javali']) ? 'javali' : 'lobo', 0x6b5a4a, 0xd9c98a, 1.7);
    if (tem(n, ['meio dragao'])) { var cm = corDragao(n);
      return F('humanoide', 'meio-dragao', cm[0], cm[1], 1.9); }
    if (t === 'humanoide' || t === '') {
      var papel = tem(n, ['mago', 'arcano', 'arquimago', 'zerth']) ? 'mago' :
        tem(n, ['sacerdote', 'sacerdotisa', 'acolito']) ? 'sacerdote' :
        tem(n, ['cultista', 'fanatico']) ? 'cultista' :
        tem(n, ['cavaleiro']) ? 'cavaleiro' :
        tem(n, ['assassino', 'espiao', 'batedor', 'rufiao']) ? 'ladino' :
        tem(n, ['druida']) ? 'druida' : tem(n, ['monge']) ? 'monge' :
        tem(n, ['gladiador', 'furioso', 'guerreiro', 'veterano', 'capitao',
                'comandante', 'guarda', 'bandido', 'gith']) ? 'guerreiro' :
        tem(n, ['nobre']) ? 'nobre' : 'plebeu';
      var corPapel = { mago: 0x4a3c7a, cultista: 0x5a2e3c, sacerdote: 0xe3d5b8, cavaleiro: 0x9aa5b5,
        ladino: 0x3c4048, druida: 0x4a7d3c, monge: 0xd98a3c,
        guerreiro: 0x7a6b52, nobre: 0x8a2e4a, plebeu: 0xa88a6b }[papel];
      return F('humanoide', papel, corPapel, 0xd9c98a, 1.8);
    }
    return F('generico', t, 0x7a5a8a, 0xd9c9f5, 1.8);
  }

  /* ================= construção 3D =================
     Primitivas compartilhadas (geometria nova por peça, material
     cacheado pelo util.mat). Cada família monta ~15–40 peças. */
  function mat(cor, opcoes) { return window.util.mat(cor, opcoes); }
  function peca(geo, material, x, y, z) {
    var m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  function cx(g, w, h, d, cor, x, y, z, op) {
    var m = peca(new THREE.BoxGeometry(w, h, d), mat(cor, op), x, y, z);
    g.add(m); return m;
  }
  function es(g, r, cor, x, y, z, op) {
    var m = peca(new THREE.SphereGeometry(r, 12, 10), mat(cor, op), x, y, z);
    g.add(m); return m;
  }
  function ci(g, rt, rb, h, cor, x, y, z, op, seg) {
    var m = peca(new THREE.CylinderGeometry(rt, rb, h, seg || 10),
      mat(cor, op), x, y, z);
    g.add(m); return m;
  }
  function co(g, r, h, cor, x, y, z, op, seg) {
    var m = peca(new THREE.ConeGeometry(r, h, seg || 9), mat(cor, op), x, y, z);
    g.add(m); return m;
  }
  function ico(g, r, cor, x, y, z, op) {
    var m = peca(new THREE.IcosahedronGeometry(r, 1), mat(cor, op), x, y, z);
    g.add(m); return m;
  }
  var ESCURO = 0x2e2430, OSSO = 0xe8e0c8, OLHO = { emissive: 0xffaa00, emissiveIntensity: 1.6 };
  function olhos(g, x, y, z, cor, r) {
    [-1, 1].forEach(function (s) {
      es(g, r || 0.045, cor || 0xffd23e, s * x, y, z,
        { emissive: cor || 0xffaa00, emissiveIntensity: 1.6 });
    });
  }
  function pernas4(g, cor, x, z, h, r) {
    [-1, 1].forEach(function (sx) {
      [-1, 1].forEach(function (sz) {
        ci(g, r * 0.85, r, h, cor, sx * x, h / 2, sz * z);
        cx(g, r * 2.1, r * 0.9, r * 2.6, cor, sx * x, r * 0.45, sz * z + 0.03);
      });
    });
  }
  function cauda(g, cor, x, y, z, comp, r, sobe) {
    var seg = 3;
    for (var i = 0; i < seg; i++) {
      var t = i / seg;
      var m = ci(g, r * (1 - t * 0.55), r * (1 - (t + 1 / seg) * 0.55),
        comp / seg, cor, x, y + (sobe || 0) * t * comp * 0.5,
        z - comp * (t + 0.5 / seg) * 0.82);
      m.rotation.x = Math.PI / 2 - (sobe || 0) * 0.7;
    }
  }
  function asaMembrana(g, cor, lado, x, y, z, esc, op) {
    var asa = new THREE.Group();
    asa.position.set(lado * x, y, z);
    var braco = ci(asa, 0.035, 0.05, 1.15 * esc, cor, lado * 0.5 * esc, 0.28 * esc, 0);
    braco.rotation.z = lado * -1.05;
    var membrana = cx(asa, 1.05 * esc, 0.72 * esc, 0.03, cor,
      lado * 0.52 * esc, -0.05 * esc, -0.06,
      Object.assign({ transparent: true, opacity: 0.92 }, op || {}));
    membrana.rotation.z = lado * 0.5;
    membrana.rotation.y = lado * -0.3;
    var ponta = co(asa, 0.05, 0.3 * esc, cor, lado * 1.02 * esc, 0.55 * esc, 0);
    ponta.rotation.z = lado * -1.2;
    g.add(asa);
    return asa;
  }
  function asaPena(g, cor, lado, x, y, z, esc) {
    var asa = new THREE.Group();
    asa.position.set(lado * x, y, z);
    for (var i = 0; i < 3; i++) {
      var pena = cx(asa, (0.95 - i * 0.16) * esc, 0.3 * esc, 0.04, cor,
        lado * (0.42 - i * 0.05) * esc, (0.22 - i * 0.2) * esc, -0.04 - i * 0.03);
      pena.rotation.z = lado * (0.55 - i * 0.28);
      pena.rotation.y = lado * -0.25;
    }
    g.add(asa);
    return asa;
  }
  /* ---- helpers do dragão (setor 1 da melhoria estética) ----
     Curvas de verdade: tubo segmentado com esferas nas juntas (pescoço,
     cauda, chifres), osso reto entre dois pontos (dedos da asa, canela)
     e asa de membrana desenhada em Shape com recorte curvo na borda. */
  function escurecer(hex, fator) {
    var r = Math.min(255, Math.round(((hex >> 16) & 255) * fator));
    var g = Math.min(255, Math.round(((hex >> 8) & 255) * fator));
    var b = Math.min(255, Math.round((hex & 255) * fator));
    return (r << 16) | (g << 8) | b;
  }
  /* Superfície lisa do dragão: smooth shading + segmentos suficientes
     pra faceta não aparecer (o resto do jogo segue flat/low-poly). */
  function liso(op) {
    var o = { flatShading: false };
    if (op) Object.keys(op).forEach(function (k) { o[k] = op[k]; });
    return o;
  }
  function esfera(g, r, cor, x, y, z, op) {
    var m = peca(new THREE.SphereGeometry(r, 28, 20),
      mat(cor, liso(op)), x, y, z);
    g.add(m); return m;
  }
  function osso(g, a, b, r1, r2, cor, op) {
    var va = new THREE.Vector3(a[0], a[1], a[2]);
    var vb = new THREE.Vector3(b[0], b[1], b[2]);
    var dir = vb.clone().sub(va);
    var comp = dir.length() || 0.001;
    var m = peca(new THREE.CylinderGeometry(r2, r1, comp, 16),
      mat(cor, liso(op)),
      (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0),
      dir.normalize());
    g.add(m); return m;
  }
  /* tubo curvo afunilado numa peça só: pontos [x,y,z,raio] viram uma
     malha lisa ao longo de uma curva Catmull-Rom (pescoço, cauda,
     chifres) — sem esfera em cada junta nem anel decorativo. */
  function tubo(g, pts, cor, op) {
    var segCurva = Math.max(10, (pts.length - 1) * 8), segRadial = 16;
    function ponto(t) {
      var n = pts.length - 1, u = Math.min(t, 0.9999) * n;
      var i = Math.floor(u), f = u - i;
      var p0 = pts[Math.max(0, i - 1)], p1 = pts[i],
        p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)];
      var saida = [0, 0, 0, 0];
      for (var k = 0; k < 4; k++) {
        saida[k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * f +
          (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f +
          (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f);
      }
      return saida;
    }
    var pos = [], nor = [], uv = [], idx = [];
    for (var s = 0; s <= segCurva; s++) {
      var t = s / segCurva, c = ponto(t);
      var c2 = ponto(Math.min(1, t + 0.01));
      var tx = c2[0] - c[0], ty = c2[1] - c[1], tz = c2[2] - c[2];
      var tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      var ref = Math.abs(ty) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      var sx = ref[1] * tz - ref[2] * ty, sy = ref[2] * tx - ref[0] * tz,
        sz = ref[0] * ty - ref[1] * tx;
      var sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      var ux = ty * sz - tz * sy, uy = tz * sx - tx * sz,
        uz = tx * sy - ty * sx;
      for (var r = 0; r <= segRadial; r++) {
        var a = r / segRadial * Math.PI * 2;
        var nx = sx * Math.cos(a) + ux * Math.sin(a);
        var ny = sy * Math.cos(a) + uy * Math.sin(a);
        var nz = sz * Math.cos(a) + uz * Math.sin(a);
        pos.push(c[0] + nx * c[3], c[1] + ny * c[3], c[2] + nz * c[3]);
        nor.push(nx, ny, nz);
        uv.push(r / segRadial, t);
      }
    }
    for (var s2 = 0; s2 < segCurva; s2++) {
      for (var r2 = 0; r2 < segRadial; r2++) {
        var a0 = s2 * (segRadial + 1) + r2, b0 = a0 + segRadial + 1;
        idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position',
      new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    var m = peca(geo, mat(cor, liso(op)), 0, 0, 0);
    g.add(m); return m;
  }
  /* Asa de dragão: membrana com dedos e borda recortada em curvas,
     dobrada em repouso ao longo do corpo (ponta varrida pra trás).
     Local: x = envergadura (lado), y = altura; o grupo gira pra trás. */
  function asaDragao(g, cor, corMembrana, lado, x, y, z, esc, opacidade) {
    var asa = new THREE.Group();
    asa.position.set(lado * x, y, z);
    asa.rotation.y = lado * 0.92;
    asa.rotation.x = -0.06;
    function X(v) { return lado * v * esc; }
    function Y(v) { return v * esc; }
    var forma = new THREE.Shape();
    forma.moveTo(X(0), Y(0.08));
    forma.quadraticCurveTo(X(0.2), Y(0.42), X(0.52), Y(0.54));
    forma.quadraticCurveTo(X(1.05), Y(0.8), X(1.58), Y(0.78));
    /* borda de trás: recortes curvos entre as pontas dos dedos */
    forma.quadraticCurveTo(X(1.34), Y(0.3), X(1.18), Y(-0.02));
    forma.quadraticCurveTo(X(0.98), Y(-0.08), X(0.8), Y(-0.36));
    forma.quadraticCurveTo(X(0.6), Y(-0.3), X(0.44), Y(-0.54));
    forma.quadraticCurveTo(X(0.2), Y(-0.58), X(0.04), Y(-0.46));
    forma.quadraticCurveTo(X(-0.04), Y(-0.18), X(0), Y(0.08));
    var geo = new THREE.ExtrudeGeometry(forma, {
      depth: 0.018, bevelEnabled: true, bevelThickness: 0.008,
      bevelSize: 0.008, bevelSegments: 2, curveSegments: 14
    });
    var membrana = peca(geo, mat(corMembrana, liso({
      transparent: true, opacity: opacidade != null ? opacidade : 0.96,
      side: THREE.DoubleSide
    })), 0, 0, -0.009);
    asa.add(membrana);
    /* braço da asa + dedos irradiando do pulso */
    var ombro = [X(0), Y(0.08), 0.03], cotovelo = [X(0.24), Y(0.42), 0.03],
      pulso = [X(0.52), Y(0.54), 0.03];
    osso(asa, ombro, cotovelo, 0.06 * esc, 0.048 * esc, cor);
    osso(asa, cotovelo, pulso, 0.048 * esc, 0.04 * esc, cor);
    var pontas = [[1.58, 0.78], [1.18, -0.02], [0.8, -0.36], [0.44, -0.54]];
    pontas.forEach(function (ponta) {
      osso(asa, pulso, [X(ponta[0]), Y(ponta[1]), 0.03],
        0.03 * esc, 0.013 * esc, cor);
    });
    var garra = co(asa, 0.032 * esc, 0.17 * esc, 0xf2ead2,
      X(0.56), Y(0.62), 0.05, liso(), 14);
    garra.rotation.z = lado * -0.7;
    g.add(asa);
    return asa;
  }
  function chifres(g, cor, x, y, z, h) {
    [-1, 1].forEach(function (s) {
      var c = co(g, 0.055, h || 0.42, cor, s * x, y, z);
      c.rotation.z = s * -0.4; c.rotation.x = -0.25;
    });
  }
  /* humanoide base estilizado: pernas, tronco, braços, cabeça moldada */
  function humanoide(g, cor, cor2, op) {
    op = op || {};
    var pele = op.pele != null ? op.pele : cor;
    var roupa = op.roupa != null ? op.roupa : cor2;
    var larg = op.largura || 1, alt = op.altura || 1;
    [-1, 1].forEach(function (s) {
      ci(g, 0.1 * larg, 0.12 * larg, 0.74 * alt, op.calca || ESCURO,
        s * 0.16 * larg, 0.37 * alt, 0);
      cx(g, 0.16, 0.09, 0.26, ESCURO, s * 0.16 * larg, 0.045, 0.05);
      var braco = ci(g, 0.075 * larg, 0.09 * larg, 0.72 * alt, pele,
        s * 0.38 * larg, 1.08 * alt, 0);
      braco.rotation.z = s * (op.bracoAberto || 0.22);
      es(g, 0.085 * larg, pele, s * 0.46 * larg, 0.74 * alt, 0.02);
    });
    var tronco = cx(g, 0.56 * larg, 0.74 * alt, 0.36 * larg, roupa, 0, 1.1 * alt, 0);
    tronco.scale.z = 1;
    if (op.barriga) {
      var b = es(g, 0.34 * larg, roupa, 0, 0.98 * alt, 0.1);
      b.scale.set(1, 1.05, 0.85);
    }
    cx(g, 0.58 * larg, 0.12, 0.38 * larg, ESCURO, 0, 0.76 * alt, 0);
    var cabeca = es(g, 0.27 * (op.cabeca || 1), pele, 0, 1.72 * alt, 0);
    cabeca.scale.set(0.92, 1.05, 0.98);
    if (!op.semOlhos) olhos(g, 0.1, 1.76 * alt, 0.24, op.corOlho, 0.042);
    if (op.cabelo) {
      es(g, 0.28 * (op.cabeca || 1), op.cabelo, 0, 1.84 * alt, -0.05)
        .scale.set(0.95, 0.8, 1);
    }
    if (op.focinho) {
      cx(g, 0.26, 0.18, 0.26, pele, 0, 1.62 * alt, 0.26);
      es(g, 0.055, ESCURO, 0, 1.68 * alt, 0.4);
    }
    if (op.orelhas) [-1, 1].forEach(function (s) {
      var o = co(g, 0.07, op.orelhas, pele, s * 0.3, 1.8 * alt, 0);
      o.rotation.z = s * -1.15;
    });
    if (op.presas) [-1, 1].forEach(function (s) {
      co(g, 0.03, 0.16, OSSO, s * 0.11, 1.52 * alt, 0.24);
    });
    return cabeca;
  }
  function clava(g, cor, x, y, z) {
    var c = ci(g, 0.09, 0.045, 0.85, cor, x, y, z);
    c.rotation.z = 0.5;
    es(g, 0.13, cor, x + 0.2, y + 0.38, z);
  }

  var CONSTRUTORES = {
    dragao: function (g, f) {
      var cor = f.cor, cor2 = f.cor2;
      var filhote = f.idade === 'filhote' || f.variante === 'pseudo' ||
        f.variante === 'fada';
      var anciao = f.idade === 'anciao';
      var osseo = f.variante === 'osseo';
      var wyvern = f.variante === 'wyvern';
      var fada = f.variante === 'fada';
      var pseudo = f.variante === 'pseudo';
      var sombras = f.variante === 'sombras';
      /* membrana mais escura que o corpo; corpo escuro usa a cor2 */
      var lum = ((cor >> 16) & 255) * 0.3 + ((cor >> 8) & 255) * 0.59 +
        (cor & 255) * 0.11;
      var corMembrana = osseo ? escurecer(cor2, 0.55) :
        lum < 60 ? escurecer(cor2, 0.7) : escurecer(cor, 0.68);
      /* íris na cor secundária do dragão (cobre = verde-água,
         vermelho = âmbar, negro/sombras = roxo...), levemente
         escurecida pra ler como olho, não como lâmpada */
      var corOlho = escurecer(cor2, osseo || sombras ? 1 : 0.78);
      /* paleta organizada por cor do dragão */
      var corEspinho = osseo ? OSSO : escurecer(cor2, 0.82);
      var corChifre = osseo ? OSSO : cor2;
      var corGarra = 0xf2ead2;
      var esp = filhote ? 0.55 : anciao ? 1.4 : 1; /* tamanho dos espinhos */

      /* olho natural de réptil: globo claro, íris da cor do dragão,
         pupila vertical, brilho pontual e pálpebra sutil por cima —
         nada de bola amarela brilhante nem círculo decorativo.
         osseo/sombras: globo escuro e íris acesa (olho sobrenatural). */
      function olhoNatural(grupo, lado, x, y, z, esc) {
        var olho = new THREE.Group();
        olho.position.set(lado * x, y, z);
        olho.rotation.y = lado * 0.55; /* olha pra frente e pra fora */
        olho.scale.set(esc, esc, esc);
        grupo.add(olho);
        var sobrenatural = osseo || sombras;
        var globo = esfera(olho, 0.06,
          sobrenatural ? 0x1c1626 : 0xf3ead8, 0, 0, 0,
          { roughness: 0.35 });
        globo.scale.set(0.85, 1, 0.78);
        var iris = esfera(olho, 0.036, corOlho, 0, 0, 0.036,
          { emissive: corOlho,
            emissiveIntensity: sobrenatural ? 1.5 : 0.35,
            roughness: 0.3 });
        iris.scale.set(1, 1, 0.45);
        var pupila = esfera(olho, 0.021, 0x14100e, 0, 0, 0.056,
          { roughness: 0.25 });
        pupila.scale.set(0.36, 1.18, 0.4); /* fenda vertical */
        var brilho = esfera(olho, 0.0095, 0xffffff, -0.015, 0.02, 0.064,
          { emissive: 0xffffff, emissiveIntensity: 1.8 });
        brilho.castShadow = false;
        /* pálpebra superior: calota da cor do corpo cobrindo o topo
           do globo, inclinada pra frente (sobrancelha de réptil) */
        var palpebra = esfera(olho, 0.066, cor, 0, 0.034, 0.002);
        palpebra.scale.set(0.94, 0.52, 0.82);
        palpebra.rotation.x = -0.38;
        palpebra.rotation.z = lado * -0.18;
        return olho;
      }
      /* perna com anatomia, não "coxa de frango": dianteira com
         ombro/cotovelo/pulso, traseira digitígrada com coxa
         musculosa, joelho pra frente, canela pra trás e pé com
         dedos e garras apoiados no chão. */
      function perna(lado, z, grande, xBase, traseira) {
        var x = lado * (xBase || 0.4);
        var grossura = grande * (filhote ? 1.14 : anciao ? 0.96 : 1);
        var quadril = [x * 0.88, traseira ? 1.04 : 1.0, z + (traseira ? -0.06 : 0.02)];
        var joelho = traseira
          ? [x + lado * 0.03, 0.56, z + 0.24]
          : [x + lado * 0.02, 0.58, z - 0.04];
        var tornozelo = traseira
          ? [x + lado * 0.03, 0.24, z - 0.1]
          : [x + lado * 0.03, 0.2, z + 0.04];
        if (traseira) {
          /* coxa: volume musculoso inclinado do quadril ao joelho */
          var coxa = esfera(g, 0.3 * grossura, cor,
            (quadril[0] + joelho[0]) / 2, 0.84, (quadril[2] + joelho[2]) / 2);
          coxa.scale.set(0.72, 1.16, 1.05);
          coxa.rotation.x = 0.42;
        }
        osso(g, quadril, joelho, (traseira ? 0.185 : 0.16) * grossura,
          0.108 * grossura, cor);
        var junta = esfera(g, 0.108 * grossura, cor,
          joelho[0], joelho[1], joelho[2]);
        junta.scale.set(0.9, 1, 1);
        osso(g, joelho, tornozelo, 0.1 * grossura, 0.068 * grossura, cor);
        /* metatarso curto até o pé, que apoia plano no chão */
        var peZ = z + (traseira ? 0.08 : 0.14);
        osso(g, tornozelo, [x + lado * 0.03, 0.08, peZ],
          0.066 * grossura, 0.056 * grossura, cor);
        var pata = esfera(g, 0.14 * grossura, cor,
          x + lado * 0.03, 0.07, peZ + 0.05);
        pata.scale.set(1.02, 0.5, 1.3);
        /* três dedos com garra, abertos em leque, ponta no chão */
        [-1, 0, 1].forEach(function (d) {
          var baseDedo = [x + lado * 0.03 + d * 0.055 * grossura, 0.065,
            peZ + 0.14];
          var pontaDedo = [x + lado * 0.03 + d * 0.105 * grossura, 0.05,
            peZ + 0.3];
          osso(g, baseDedo, pontaDedo, 0.046 * grossura,
            0.033 * grossura, cor);
          var garra = co(g, 0.03 * grossura, 0.15, corGarra,
            pontaDedo[0] + d * 0.012, 0.045, peZ + 0.39, liso(), 14);
          garra.rotation.x = 1.78;
          garra.rotation.z = d * -0.16;
        });
      }
      function espinho(grupo, x, y, z, h) {
        var e = co(grupo, 0.065 * esp, h * esp, corEspinho, x, y, z, liso(), 14);
        e.scale.set(0.72, 1, 1.15); /* lâmina, não cone redondo */
        e.rotation.x = -0.5;
        return e;
      }

      if (f.variante === 'tartaruga') {
        var casco = esfera(g, 0.74, cor, 0, 0.66, -0.12);
        casco.scale.set(1.02, 0.68, 1.22);
        var topo = esfera(g, 0.6, escurecer(cor, 0.8), 0, 0.88, -0.14);
        topo.scale.set(0.92, 0.55, 1.1);
        var barrigaT = esfera(g, 0.62, cor2, 0, 0.4, -0.1);
        barrigaT.scale.set(0.95, 0.5, 1.15);
        [-1, 1].forEach(function (s) {
          perna(s, 0.42, 0.85, 0.52, false);
          perna(s, -0.62, 0.95, 0.52, true);
        });
        tubo(g, [[0, 0.72, 0.6, 0.2], [0, 0.92, 0.82, 0.175]], cor);
        /* pivô do pescoço/cabeça: gira pro jogador mais próximo
           (js/mestre.js lê userData.cabecaOlhar) */
        var pivoT = new THREE.Group();
        pivoT.position.set(0, 0.94, 0.84);
        g.add(pivoT);
        tubo(pivoT, [[0, -0.04, -0.04, 0.17], [0, 0.14, 0.08, 0.155],
          [0, 0.3, 0.18, 0.145]], cor);
        var cabT = esfera(pivoT, 0.24, cor, 0, 0.36, 0.3);
        cabT.scale.set(0.9, 0.8, 1.1);
        var bico = co(pivoT, 0.14, 0.34, corChifre, 0, 0.3, 0.58, liso(), 18);
        bico.rotation.x = Math.PI / 2 + 0.25;
        bico.scale.set(1.15, 1, 0.55);
        [-1, 1].forEach(function (s) {
          olhoNatural(pivoT, s, 0.14, 0.44, 0.46, 0.92);
          tubo(pivoT, [[s * 0.13, 0.52, 0.18, 0.045],
            [s * 0.19, 0.66, 0, 0.032], [s * 0.22, 0.7, -0.2, 0.014]],
            corChifre);
        });
        g.userData.cabecaOlhar = { grupo: pivoT, yawMax: 0.55,
          pitchMax: 0.3 };
        tubo(g, [[0, 0.55, -0.9, 0.16], [0, 0.4, -1.28, 0.11],
          [0.06, 0.3, -1.55, 0.06]], cor);
        return;
      }

      /* ---- corpo: dois volumes principais bem proporcionados
         (tronco alongado + peito) e barriga clara numa peça só —
         sem placas, anéis ou bolas de emenda ---- */
      var tronco = esfera(g, 0.55, cor, 0, 1.0, -0.1);
      tronco.scale.set(0.92, 0.9, 1.5);
      var peito = esfera(g, 0.5, cor, 0, 1.05, 0.32);
      peito.scale.set(0.95, 0.95, 1.0);
      if (osseo) {
        [0.38, 0.08, -0.22, -0.52].forEach(function (z) {
          var costela = peca(new THREE.TorusGeometry(0.47, 0.033, 12, 36),
            mat(OSSO, liso()), 0, 1.0, z);
          costela.scale.set(0.92, 1, 1);
          g.add(costela);
        });
      } else {
        var barriga = esfera(g, 0.46, cor2, 0, 0.78, 0.02);
        barriga.scale.set(0.78, 0.8, 1.5);
      }

      /* ---- pescoço cônico curvo: base fixa no peito + trecho
         superior no pivô, pra cabeça virar pro jogador mais
         próximo sem descolar do corpo (js/mestre.js anima o pivô
         via userData.cabecaOlhar) ---- */
      tubo(g, [[0, 1.12, 0.42, 0.32], [0, 1.38, 0.68, 0.265],
        [0, 1.56, 0.82, 0.23]], cor);
      var pivo = new THREE.Group();
      pivo.position.set(0, 1.56, 0.82);
      g.add(pivo);
      tubo(pivo, [[0, -0.08, -0.05, 0.235], [0, 0.12, 0.05, 0.205],
        [0, 0.32, 0.15, 0.185]], cor);
      g.userData.cabecaOlhar = { grupo: pivo, yawMax: 0.62,
        pitchMax: 0.34 };

      /* ---- cabeça limpa: crânio, focinho alongado e mandíbula
         como volumes únicos; rosto só com olhos, narinas, boca e
         dentes — sem bolas/círculos decorativos ---- */
      var cabeca = new THREE.Group();
      cabeca.position.set(0, 0.42, 0.24); /* mundo: (0, 1.98, 1.06) */
      var escCab = filhote ? 1.18 : anciao ? 1.06 : 1;
      cabeca.scale.set(escCab, escCab, escCab);
      pivo.add(cabeca);
      var cranio = esfera(cabeca, 0.27, cor, 0, 0, 0);
      cranio.scale.set(0.88, 0.82, 1.05);
      var focinho = esfera(cabeca, 0.19, cor, 0, -0.05, 0.32);
      focinho.scale.set(0.82, 0.62, 1.7);
      var mandibula = esfera(cabeca, 0.16, osseo ? cor : cor2, 0, -0.19, 0.26);
      mandibula.scale.set(0.78, 0.42, 1.45);
      /* linha da boca fechada: faixa escura fina entre focinho e
         mandíbula, os dentes nascem dela (nada voando fora da boca) */
      var boca = esfera(cabeca, 0.15, escurecer(cor, 0.45), 0, -0.145, 0.3);
      boca.scale.set(0.78, 0.22, 1.5);
      [-1, 1].forEach(function (s) {
        olhoNatural(cabeca, s, 0.155, 0.07, 0.2, filhote ? 1.22 : 1);
        esfera(cabeca, 0.026, ESCURO, s * 0.06, 0.04, 0.6);
        /* chifre curvado pra trás numa peça só, sem anéis */
        var compChifre = pseudo ? 0.55 : anciao ? 1.3 : 1;
        tubo(cabeca, [
          [s * 0.15, 0.16, -0.08, 0.055],
          [s * 0.22, 0.16 + 0.14 * compChifre, -0.08 - 0.22 * compChifre, 0.04],
          [s * 0.26, 0.16 + 0.18 * compChifre, -0.08 - 0.47 * compChifre, 0.016]
        ], corChifre);
        /* dentes DENTRO da linha da boca: superiores apontam pra baixo
           nascendo da faixa da boca, inferiores menores pra cima entre
           eles, presas maiores só no canto da frente. x acompanha o
           afunilamento do focinho — nada fora nem lateral. */
        var escDente = filhote ? 0.55 : anciao ? 1.15 : 1;
        [[0.2, 0.088], [0.3, 0.084], [0.4, 0.072]].forEach(function (pp) {
          var dente = co(cabeca, 0.018, 0.075 * escDente, corGarra,
            s * pp[1], -0.155, pp[0], liso(), 12);
          dente.rotation.x = Math.PI;
        });
        var presa = co(cabeca, 0.024, 0.12 * escDente, corGarra,
          s * 0.055, -0.165, 0.5, liso(), 12);
        presa.rotation.x = Math.PI;
        [[0.25, 0.07], [0.35, 0.064], [0.45, 0.048]].forEach(function (pp) {
          co(cabeca, 0.014, 0.05 * escDente, corGarra,
            s * pp[1], -0.165, pp[0], liso(), 12);
        });
      });
      if (fada) {
        [-1, 1].forEach(function (s) {
          tubo(cabeca, [[s * 0.08, 0.2, 0.05, 0.02],
            [s * 0.16, 0.42, 0.1, 0.014], [s * 0.24, 0.52, 0.18, 0.01]], cor2);
          esfera(cabeca, 0.045, cor2, s * 0.26, 0.54, 0.2,
            { emissive: cor2, emissiveIntensity: 1.4 });
        });
      }

      /* ---- pernas com coxa, canela, pata e garras ---- */
      [-1, 1].forEach(function (s) {
        if (!wyvern) perna(s, 0.34, 0.92, 0.4, false);
        perna(s, -0.58, wyvern ? 1.25 : 1.12, 0.42, true);
      });

      /* ---- asas de membrana dobradas ao longo do corpo ---- */
      var escAsa = wyvern ? 1.28 : filhote ? 0.82 : anciao ? 1.12 : 1.05;
      asaDragao(g, cor, corMembrana, -1, 0.34, 1.3, 0.02, escAsa,
        fada ? 0.72 : osseo ? 0.88 : 0.96);
      asaDragao(g, cor, corMembrana, 1, 0.34, 1.3, 0.02, escAsa,
        fada ? 0.72 : osseo ? 0.88 : 0.96);

      /* ---- cauda longa segmentada curvada no chão ---- */
      var ptsCauda = [[0, 1.0, -0.78, 0.3], [0, 0.78, -1.22, 0.245],
        [0.1, 0.52, -1.66, 0.19], [0.3, 0.3, -2.05, 0.145],
        [0.58, 0.18, -2.36, 0.105], [0.88, 0.14, -2.56, 0.07],
        [1.12, 0.13, -2.66, 0.04]];
      tubo(g, ptsCauda, cor);
      if (wyvern || pseudo) {
        var ferrao = co(g, 0.07, pseudo ? 0.3 : 0.48, corGarra, 1.22, 0.26,
          -2.7, liso(), 14);
        ferrao.rotation.z = -0.9;
        ferrao.rotation.x = -0.4;
      } else {
        var ponta = co(g, 0.11, 0.36, corEspinho, 1.26, 0.14, -2.7,
          liso(), 14);
        ponta.scale.set(1.5, 1, 0.45);
        ponta.rotation.z = -1.35;
      }

      /* ---- espinhos dorsais alinhados, poucos e na curva; os do
         pescoço vão no pivô pra acompanhar a virada da cabeça ---- */
      [[0, 0.1, -0.16, 0.22], [0, 0.3, 0.02, 0.2]].forEach(function (pp) {
        espinho(pivo, pp[0], pp[1], pp[2], pp[3]);
      });
      [[0, 1.52, 0.28, 0.3], [0, 1.54, -0.1, 0.32], [0, 1.46, -0.5, 0.28],
       [0, 1.08, -1.22, 0.22], [0.1, 0.72, -1.66, 0.18],
       [0.3, 0.46, -2.05, 0.14]].forEach(function (pp) {
        espinho(g, pp[0], pp[1], pp[2], pp[3]);
      });
    },
    inseto: function (g, f) {
      if (f.variante === 'vespa') {
        var abd = es(g, 0.34, f.cor, 0, 0.95, -0.35); abd.scale.set(0.9, 0.9, 1.5);
        cx(g, 0.56, 0.14, 0.1, f.cor2, 0, 0.98, -0.42);
        cx(g, 0.5, 0.14, 0.1, f.cor2, 0, 0.92, -0.72);
        es(g, 0.3, f.cor2, 0, 1.0, 0.28);
        es(g, 0.24, f.cor, 0, 1.08, 0.66); olhos(g, 0.13, 1.14, 0.85, 0xb03a2e, 0.07);
        co(g, 0.06, 0.42, f.cor2, 0, 0.9, -1.0).rotation.x = -Math.PI / 2;
        [-1, 1].forEach(function (s) {
          var asa = cx(g, 0.85, 0.03, 0.34, 0xd8ecf5, s * 0.5, 1.32, 0.1,
            { transparent: true, opacity: 0.55 });
          asa.rotation.z = s * 0.45; asa.rotation.y = s * -0.4;
          for (var i = 0; i < 3; i++) {
            var p = ci(g, 0.03, 0.04, 0.85, f.cor2, s * 0.42, 0.5, 0.35 - i * 0.3);
            p.rotation.z = s * 0.65;
          }
        });
        return;
      }
      if (f.variante === 'centopeia') {
        for (var j = 0; j < 6; j++) {
          var segm = es(g, 0.34 - j * 0.02, j % 2 ? f.cor2 : f.cor, 0, 0.42, 0.85 - j * 0.36);
          segm.scale.set(1.1, 0.75, 1);
          [-1, 1].forEach(function (s) {
            var p = ci(g, 0.025, 0.035, 0.55, ESCURO, s * 0.42, 0.22, 0.85 - j * 0.36);
            p.rotation.z = s * 0.9;
          });
        }
        olhos(g, 0.14, 0.55, 1.14, 0xff3b30, 0.05);
        [-1, 1].forEach(function (s) {
          var mand = co(g, 0.05, 0.34, ESCURO, s * 0.2, 0.42, 1.2);
          mand.rotation.x = 1.2; mand.rotation.z = s * 0.5;
        });
        return;
      }
      /* besouro: carapaça oval, élitros, 6 pernas, antenas */
      var corpo = es(g, 0.58, f.cor, 0, 0.55, -0.12);
      corpo.scale.set(1.0, 0.72, 1.35);
      [-1, 1].forEach(function (s) {
        var elitro = es(g, 0.5, f.cor, s * 0.2, 0.66, -0.3);
        elitro.scale.set(0.62, 0.62, 1.25);
        elitro.rotation.z = s * 0.18;
        es(g, 0.09, f.cor2, s * 0.24, 0.78, -0.05,
          { emissive: 0xff6a26, emissiveIntensity: 2.2 });
        es(g, 0.07, f.cor2, s * 0.3, 0.72, -0.55,
          { emissive: 0xff6a26, emissiveIntensity: 2.2 });
        for (var i = 0; i < 3; i++) {
          var perna = ci(g, 0.035, 0.05, 0.72, ESCURO,
            s * 0.62, 0.3, 0.42 - i * 0.42);
          perna.rotation.z = s * 0.85;
          perna.rotation.x = (i - 1) * 0.35;
        }
        var antena = ci(g, 0.015, 0.025, 0.55, ESCURO, s * 0.18, 0.78, 0.72);
        antena.rotation.x = 0.9; antena.rotation.z = s * -0.4;
        es(g, 0.045, f.cor2, s * 0.3, 0.95, 0.92,
          { emissive: 0xff8a3c, emissiveIntensity: 2 });
      });
      es(g, 0.3, ESCURO, 0, 0.52, 0.62);
      olhos(g, 0.16, 0.62, 0.85, 0xff8a3c, 0.055);
      [-1, 1].forEach(function (s) {
        var mand = co(g, 0.05, 0.36, ESCURO, s * 0.18, 0.45, 0.92);
        mand.rotation.x = 1.25; mand.rotation.z = s * 0.45;
      });
    },
    aracnideo: function (g, f) {
      if (f.variante === 'drider' || f.variante === 'ettercap') {
        humanoide(g, f.cor, f.cor2, { pele: f.variante === 'drider' ? 0x6b5a7a : f.cor,
          roupa: f.cor2, orelhas: 0.4 });
        var abd2 = es(g, 0.5, f.cor, 0, 0.55, -0.75); abd2.scale.set(1, 0.85, 1.3);
      } else if (f.variante === 'escorpiao') {
        var corpo = es(g, 0.42, f.cor, 0, 0.5, 0); corpo.scale.set(0.95, 0.7, 1.6);
        [-1, 1].forEach(function (s) {
          es(g, 0.2, f.cor, s * 0.55, 0.55, 0.75);
          co(g, 0.09, 0.4, f.cor2, s * 0.62, 0.62, 1.05).rotation.x = 1.2;
          for (var i = 0; i < 4; i++) {
            var p = ci(g, 0.03, 0.045, 0.7, f.cor2, s * 0.55, 0.28, 0.45 - i * 0.3);
            p.rotation.z = s * 0.9;
          }
        });
        var caudaE = ci(g, 0.07, 0.11, 1.0, f.cor, 0, 1.0, -0.85);
        caudaE.rotation.x = -0.7;
        co(g, 0.07, 0.4, f.cor2, 0, 1.45, -0.55).rotation.x = 0.9;
        olhos(g, 0.12, 0.62, 0.62, 0xff3b30, 0.045);
        return;
      } else {
        var abd = es(g, 0.52, f.cor, 0, 0.72, -0.55); abd.scale.set(1, 0.9, 1.25);
        es(g, 0.24, f.cor2, 0, 0.95, -0.75);
        es(g, 0.34, f.cor, 0, 0.62, 0.28);
        olhos(g, 0.13, 0.74, 0.56, 0xff3b30, 0.055);
        olhos(g, 0.22, 0.66, 0.5, 0xff3b30, 0.04);
        [-1, 1].forEach(function (s) {
          co(g, 0.04, 0.3, ESCURO, s * 0.13, 0.45, 0.58).rotation.x = 0.5;
        });
      }
      [-1, 1].forEach(function (s) {
        for (var i = 0; i < 4; i++) {
          var z = 0.45 - i * 0.38;
          var coxa = ci(g, 0.04, 0.055, 0.85, ESCURO, s * 0.72, 0.72, z);
          coxa.rotation.z = s * 1.05; coxa.rotation.x = (i - 1.5) * 0.3;
          var canela = ci(g, 0.025, 0.04, 0.85, ESCURO, s * 1.12, 0.32, z + (i - 1.5) * 0.14);
          canela.rotation.z = s * 0.35;
        }
      });
    },
    caranguejo: function (g, f) {
      var corpo = es(g, 0.55, f.cor, 0, 0.55, 0); corpo.scale.set(1.25, 0.62, 1);
      [-1, 1].forEach(function (s) {
        es(g, 0.26, f.cor, s * 0.78, 0.62, 0.55);
        co(g, 0.12, 0.42, f.cor2, s * 0.9, 0.72, 0.92).rotation.x = 1.1;
        ci(g, 0.03, 0.03, 0.3, ESCURO, s * 0.16, 0.92, 0.42);
        es(g, 0.06, ESCURO, s * 0.16, 1.1, 0.45);
        for (var i = 0; i < 3; i++) {
          var p = ci(g, 0.035, 0.05, 0.8, f.cor, s * 0.78, 0.3, 0.3 - i * 0.35);
          p.rotation.z = s * 0.95;
        }
      });
    },
    insetoide: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, cabeca: 0.85 });
      [-1, 1].forEach(function (s) {
        var extra = ci(g, 0.06, 0.075, 0.66, f.cor, s * 0.42, 0.95, -0.08);
        extra.rotation.z = s * 0.55;
        var ant = ci(g, 0.015, 0.025, 0.6, ESCURO, s * 0.14, 2.1, 0.1);
        ant.rotation.z = s * -0.45; ant.rotation.x = 0.35;
        es(g, 0.09, 0x3c3230, s * 0.13, 1.78, 0.2);
      });
      var abd = es(g, 0.34, f.cor, 0, 0.85, -0.42); abd.scale.set(0.9, 0.9, 1.4);
    },
    fera: function (g, f) {
      var cor = f.cor, cor2 = f.cor2;
      var corpo = es(g, 0.5, cor, 0, 0.88, -0.08); corpo.scale.set(0.88, 0.9, 1.5);
      es(g, 0.42, cor2, 0, 0.72, 0.02).scale.set(0.8, 0.75, 1.35);
      pernas4(g, cor, 0.3, 0.48, 0.68, 0.12);
      [-1, 1].forEach(function (s) {
        [-1, 1].forEach(function (sz) {
          cx(g, 0.2, 0.1, 0.3, cor, s * 0.3, 0.05, sz * 0.48 + 0.06);
        });
      });
      var cabY = f.variante === 'urso' ? 1.22 : 1.18;
      es(g, 0.32, cor, 0, cabY, 0.72);
      var foc = cx(g, 0.3, 0.24, 0.42, cor2, 0, cabY - 0.1, 1.05);
      es(g, 0.07, ESCURO, 0, cabY - 0.02, 1.28);
      olhos(g, 0.14, cabY + 0.1, 0.98, f.variante === 'cao-infernal' ? 0xff6a26 : 0xffd23e, 0.05);
      [-1, 1].forEach(function (s) {
        if (f.variante === 'urso' || f.variante === 'felino') {
          es(g, 0.11, cor, s * 0.2, cabY + 0.3, 0.62);
        } else {
          co(g, 0.09, 0.34, cor, s * 0.18, cabY + 0.34, 0.62);
        }
        co(g, 0.03, 0.18, OSSO, s * 0.1, cabY - 0.26, 1.14).rotation.x = Math.PI;
      });
      if (f.variante === 'javali') {
        [-1, 1].forEach(function (s) {
          var presa = co(g, 0.04, 0.34, OSSO, s * 0.2, cabY - 0.12, 1.2);
          presa.rotation.z = s * -0.5;
        });
        for (var i = 0; i < 5; i++) co(g, 0.05, 0.3, ESCURO, 0, 1.38, 0.45 - i * 0.3);
      }
      if (f.variante === 'felino' && cor2 === 0x2e2430) {
        for (var j = 0; j < 4; j++) cx(g, 0.78, 0.5, 0.09, cor2, 0, 1.02, 0.42 - j * 0.34);
      }
      if (f.variante === 'urso-coruja') {
        var disco = ci(g, 0.3, 0.3, 0.08, cor2, 0, cabY + 0.02, 0.95);
        disco.rotation.x = Math.PI / 2;
        co(g, 0.09, 0.3, 0xd98a3c, 0, cabY - 0.08, 1.18).rotation.x = 1.35;
      }
      if (f.variante === 'deslocadora') {
        [-1, 1].forEach(function (s) {
          var t = ci(g, 0.04, 0.07, 1.0, cor, s * 0.5, 1.5, 0.1);
          t.rotation.z = s * -0.7;
          es(g, 0.11, cor2, s * 0.88, 1.85, 0.1);
        });
      }
      if (f.variante === 'cao-infernal') {
        for (var k = 0; k < 4; k++)
          es(g, 0.09, cor2, 0, 1.42, 0.4 - k * 0.32,
            { emissive: 0xff5a1c, emissiveIntensity: 2 });
      }
      cauda(g, cor, 0, 1.0, -0.78, f.variante === 'felino' ? 1.0 : 0.75, 0.09,
        f.variante === 'lobo' ? 0.25 : 0.55);
    },
    cavalo: function (g, f) {
      var cor = f.cor;
      var corpo = es(g, 0.52, cor, 0, 1.05, -0.1); corpo.scale.set(0.85, 0.92, 1.55);
      pernas4(g, cor, 0.3, 0.52, 0.85, 0.11);
      if (f.variante === 'elefante') {
        var cabE = es(g, 0.42, cor, 0, 1.35, 0.78);
        [-1, 1].forEach(function (s) {
          var orelha = es(g, 0.34, cor, s * 0.45, 1.4, 0.62);
          orelha.scale.set(0.25, 1, 0.9);
          var presa = co(g, 0.05, 0.62, OSSO, s * 0.2, 1.05, 1.18);
          presa.rotation.x = 1.15;
        });
        var tromba = ci(g, 0.07, 0.13, 0.95, cor, 0, 0.85, 1.12);
        tromba.rotation.x = 0.25;
        olhos(g, 0.2, 1.48, 1.1, 0x2e2430, 0.05);
        cauda(g, cor, 0, 1.15, -0.9, 0.8, 0.06, 0.1);
        return;
      }
      [-1, 1].forEach(function (s) {
        [-1, 1].forEach(function (sz) {
          ci(g, 0.12, 0.13, 0.16, ESCURO, s * 0.3, 0.08, sz * 0.52);
        });
      });
      var pesc = ci(g, 0.17, 0.26, 0.85, cor, 0, 1.5, 0.68);
      pesc.rotation.x = 0.55;
      var cab = cx(g, 0.34, 0.4, 0.72, cor, 0, 1.86, 1.02);
      cab.rotation.x = 0.35;
      es(g, 0.07, ESCURO, 0, 1.68, 1.36);
      olhos(g, 0.16, 1.98, 1.2, 0x2e2430, 0.05);
      [-1, 1].forEach(function (s) {
        co(g, 0.07, 0.3, cor, s * 0.14, 2.18, 0.82);
      });
      var crina = cx(g, 0.09, 0.85, 0.5, f.variante === 'pesadelo' ? f.cor2 : ESCURO,
        0, 1.72, 0.52, f.variante === 'pesadelo' ?
          { emissive: 0xff5a1c, emissiveIntensity: 1.8 } : null);
      crina.rotation.x = 0.55;
      if (f.variante === 'bode') {
        [-1, 1].forEach(function (s) {
          var chifre = peca(new THREE.TorusGeometry(0.22, 0.05, 7, 14, Math.PI * 1.15),
            mat(0x8a7a5c), s * 0.17, 2.12, 0.72);
          chifre.rotation.y = Math.PI / 2; chifre.rotation.z = 0.7;
          g.add(chifre);
          es(g, 0.09, cor, s * 0.26, 1.95, 0.85).scale.set(1.4, 0.6, 0.8);
        });
        co(g, 0.11, 0.42, 0xe8e0c8, 0, 1.42, 1.22).rotation.x = Math.PI;
        es(g, 0.09, 0xd9a441, 0, 1.52, 1.05,
          { metalness: 0.8, roughness: 0.25 });
        es(g, 0.3, 0xe8e0c8, 0, 0.95, 0.1).scale.set(0.9, 1, 1.4);
      }
      if (f.variante === 'alce') [-1, 1].forEach(function (s) {
        var galho = ci(g, 0.035, 0.055, 0.8, f.cor2, s * 0.42, 2.3, 0.8);
        galho.rotation.z = s * -0.85;
        co(g, 0.04, 0.4, f.cor2, s * 0.68, 2.5, 0.8).rotation.z = s * -0.4;
      });
      if (f.variante === 'rinoceronte') {
        co(g, 0.09, 0.62, f.cor2, 0, 2.05, 1.3).rotation.x = -0.35;
        co(g, 0.06, 0.36, f.cor2, 0, 2.2, 1.05).rotation.x = -0.35;
      }
      if (f.variante === 'camelo') {
        es(g, 0.3, cor, 0, 1.62, -0.25).scale.set(0.8, 0.9, 1.1);
      }
      if (f.variante === 'unicornio') {
        var chifre = co(g, 0.055, 0.62, f.cor2, 0, 2.25, 1.15,
          { metalness: 0.7, roughness: 0.3 });
        chifre.rotation.x = 0.5;
      }
      if (f.variante === 'pegaso') {
        asaPena(g, cor, -1, 0.4, 1.45, -0.1, 1.5);
        asaPena(g, cor, 1, 0.4, 1.45, -0.1, 1.5);
      }
      if (f.variante === 'pesadelo') {
        [-1, 1].forEach(function (s) {
          [-1, 1].forEach(function (sz) {
            es(g, 0.1, f.cor2, s * 0.3, 0.1, sz * 0.52,
              { emissive: 0xff5a1c, emissiveIntensity: 2 });
          });
        });
      }
      cauda(g, f.variante === 'pesadelo' ? f.cor2 : ESCURO, 0, 1.25, -0.88, 0.85, 0.09, 0.15);
    },
    dinossauro: function (g, f) {
      var cor = f.cor;
      if (f.variante === 'pteranodonte') {
        var corpoP = es(g, 0.36, cor, 0, 1.05, 0); corpoP.scale.set(0.85, 0.9, 1.4);
        es(g, 0.24, cor, 0, 1.35, 0.55);
        co(g, 0.09, 0.75, f.cor2, 0, 1.3, 1.05).rotation.x = Math.PI / 2;
        co(g, 0.07, 0.5, cor, 0, 1.62, 0.35).rotation.x = -0.7;
        olhos(g, 0.13, 1.44, 0.72, 0x2e2430, 0.045);
        [-1, 1].forEach(function (s) {
          var asa = cx(g, 1.7, 0.04, 0.55, cor, s * 1.05, 1.25, -0.1,
            { transparent: true, opacity: 0.95 });
          asa.rotation.z = s * 0.28; asa.rotation.y = s * -0.2;
          ci(g, 0.07, 0.09, 0.7, cor, s * 0.22, 0.4, -0.15);
        });
        return;
      }
      var corpo = es(g, 0.58, cor, 0, 1.0, -0.15); corpo.scale.set(0.9, 0.95, 1.6);
      if (f.variante === 'anquilossauro') {
        var casco = es(g, 0.62, 0x6b7d52, 0, 1.15, -0.15);
        casco.scale.set(1.05, 0.75, 1.55);
        for (var i = 0; i < 6; i++)
          co(g, 0.09, 0.32, f.cor2, (i % 2 ? 0.3 : -0.3), 1.55, 0.55 - i * 0.28);
        pernas4(g, cor, 0.45, 0.55, 0.62, 0.17);
        es(g, 0.3, cor, 0, 0.85, 0.95); olhos(g, 0.15, 0.95, 1.18, 0x2e2430, 0.05);
        cauda(g, cor, 0, 0.95, -1.05, 1.0, 0.14, 0.3);
        es(g, 0.24, 0x6b7d52, 0, 1.2, -1.95);
        return;
      }
      pernas4(g, cor, 0.38, 0.55, f.variante === 'rex' ? 0.85 : 0.75, 0.16);
      if (f.variante === 'triceratops') {
        var gola = ci(g, 0.55, 0.55, 0.09, f.cor2, 0, 1.35, 0.72);
        gola.rotation.x = Math.PI / 2 - 0.25;
        es(g, 0.36, cor, 0, 1.15, 1.0);
        co(g, 0.07, 0.66, OSSO, 0, 1.2, 1.42).rotation.x = 1.25;
        [-1, 1].forEach(function (s) {
          co(g, 0.06, 0.5, OSSO, s * 0.24, 1.55, 1.05).rotation.x = 0.5;
        });
        olhos(g, 0.2, 1.28, 1.28, 0x2e2430, 0.05);
      } else {
        var pesc = ci(g, 0.24, 0.34, 0.8, cor, 0, 1.5, 0.72);
        pesc.rotation.x = f.variante === 'plesiossauro' ? -0.15 : 0.6;
        var cabY = f.variante === 'plesiossauro' ? 2.05 : 1.85;
        var cabZ = f.variante === 'plesiossauro' ? 0.85 : 1.15;
        cx(g, 0.42, 0.4, 0.78, cor, 0, cabY, cabZ);
        cx(g, 0.36, 0.14, 0.6, f.cor2, 0, cabY - 0.26, cabZ + 0.08);
        olhos(g, 0.18, cabY + 0.12, cabZ + 0.3, 0xffd23e, 0.055);
        [-1, 1].forEach(function (s) {
          for (var d = 0; d < 3; d++)
            co(g, 0.03, 0.16, OSSO, s * 0.14, cabY - 0.2, cabZ + 0.42 - d * 0.2)
              .rotation.x = Math.PI;
          if (f.variante === 'rex') {
            var bracinho = ci(g, 0.045, 0.06, 0.42, cor, s * 0.42, 1.15, 0.55);
            bracinho.rotation.z = s * 0.4;
          }
        });
      }
      cauda(g, cor, 0, 1.05, -1.0, 1.3, 0.19, 0.4);
    },
    ave: function (g, f) {
      var cor = f.cor;
      if (f.variante === 'kenku') {
        humanoide(g, cor, cor, { pele: cor, roupa: 0x4a4238,
          corOlho: 0xffd23e });
        co(g, 0.11, 0.52, ESCURO, 0, 1.68, 0.42).rotation.x = 1.45;
        [-1, 1].forEach(function (s) {
          var asaK = cx(g, 0.5, 0.85, 0.04, cor, s * 0.48, 1.15, -0.22);
          asaK.rotation.z = s * 0.35; asaK.rotation.y = s * -0.25;
          ci(g, 0.035, 0.045, 0.4, 0xd98a3c, s * 0.16, 0.2, 0.05);
        });
        var caudaK = cx(g, 0.36, 0.05, 0.7, cor, 0, 0.72, -0.55);
        caudaK.rotation.x = 0.5;
        return;
      }
      if (f.variante === 'harpia' || f.variante === 'aarakocra') {
        humanoide(g, cor, f.cor2, { pele: 0xc98a6b, roupa: cor });
        asaPena(g, cor, -1, 0.38, 1.35, -0.12, 1.25);
        asaPena(g, cor, 1, 0.38, 1.35, -0.12, 1.25);
        if (f.variante === 'aarakocra') {
          co(g, 0.09, 0.4, 0xd98a3c, 0, 1.66, 0.36).rotation.x = 1.35;
        }
        return;
      }
      var corpo = es(g, 0.42, cor, 0, 0.95, -0.05); corpo.scale.set(0.9, 1, 1.35);
      es(g, 0.3, f.cor2, 0, 0.85, 0.28).scale.set(0.85, 1, 0.8);
      es(g, 0.27, cor, 0, 1.45, 0.42);
      co(g, 0.1, 0.44, 0xd98a3c, 0, 1.4, 0.78).rotation.x = 1.35;
      olhos(g, 0.14, 1.54, 0.62, 0xffd23e, 0.055);
      if (f.variante === 'coruja') {
        [-1, 1].forEach(function (s) {
          var disco = ci(g, 0.14, 0.14, 0.05, f.cor2, s * 0.14, 1.54, 0.64);
          disco.rotation.x = Math.PI / 2;
          co(g, 0.06, 0.26, cor, s * 0.18, 1.78, 0.36);
        });
      }
      asaPena(g, cor, -1, 0.36, 1.1, -0.1, 1.15);
      asaPena(g, cor, 1, 0.36, 1.1, -0.1, 1.15);
      var caudaA = cx(g, 0.4, 0.06, 0.65, cor, 0, 0.85, -0.75);
      caudaA.rotation.x = 0.35;
      [-1, 1].forEach(function (s) {
        ci(g, 0.04, 0.05, 0.55, 0xd98a3c, s * 0.16, 0.3, 0.05);
        for (var d = -1; d <= 1; d++) {
          var garra = co(g, 0.03, 0.24, ESCURO, s * 0.16 + d * 0.09, 0.05, 0.18);
          garra.rotation.x = 1.3;
        }
      });
      if (f.variante === 'cocatriz') {
        es(g, 0.13, 0xb03a2e, 0, 1.78, 0.42);
        cauda(g, 0x5a8a4a, 0, 0.95, -0.6, 0.9, 0.07, 0.6);
      }
    },
    morcego: function (g, f) {
      var corpo = es(g, 0.34, f.cor, 0, 1.05, 0); corpo.scale.set(0.9, 1.05, 1.1);
      es(g, 0.24, f.cor, 0, 1.42, 0.22);
      [-1, 1].forEach(function (s) {
        co(g, 0.09, 0.42, f.cor, s * 0.16, 1.78, 0.16);
        es(g, 0.05, f.cor2, s * 0.16, 1.72, 0.22);
        var asa = cx(g, 1.25, 0.72, 0.03, f.cor, s * 0.85, 1.15, -0.12,
          { transparent: true, opacity: 0.94 });
        asa.rotation.z = s * 0.42; asa.rotation.y = s * -0.3;
        ci(g, 0.04, 0.05, 0.45, f.cor, s * 0.16, 0.45, 0);
      });
      olhos(g, 0.1, 1.48, 0.42, 0xff3b30, 0.05);
      co(g, 0.05, 0.2, f.cor2, 0, 1.34, 0.46).rotation.x = 1.2;
    },
    serpente: function (g, f) {
      var cor = f.cor;
      if (f.variante === 'humanoide' || f.variante === 'naga') {
        var base = ci(g, 0.16, 0.42, 1.0, cor, 0, 0.5, -0.15);
        base.rotation.x = 0.18;
        cauda(g, cor, 0, 0.28, -0.45, 1.1, 0.16, 0.05);
        cx(g, 0.5, 0.66, 0.34, 0xc98a6b, 0, 1.28, 0.02);
        [-1, 1].forEach(function (s) {
          var braco = ci(g, 0.07, 0.085, 0.68, 0xc98a6b, s * 0.36, 1.3, 0);
          braco.rotation.z = s * 0.3;
        });
        es(g, 0.26, 0xc98a6b, 0, 1.88, 0.02);
        olhos(g, 0.1, 1.92, 0.24, 0xffd23e, 0.045);
        for (var i = 0; i < 6; i++) {
          var cobra = ci(g, 0.03, 0.045, 0.5, cor,
            Math.sin(i * 1.05) * 0.24, 2.18, Math.cos(i * 1.05) * 0.16);
          cobra.rotation.z = Math.sin(i * 1.05) * 0.6;
          es(g, 0.07, cor, Math.sin(i * 1.05) * 0.38, 2.42, Math.cos(i * 1.05) * 0.2);
        }
        return;
      }
      for (var j = 0; j < 6; j++) {
        var segm = es(g, 0.3 - j * 0.025, j % 2 ? f.cor2 : cor,
          Math.sin(j * 0.9) * 0.22, 0.3 + (j === 0 ? 0.35 : 0), 0.75 - j * 0.34);
        segm.scale.set(1, 0.85, 1.15);
      }
      var cab = es(g, 0.24, cor, 0, 0.95, 0.95); cab.scale.set(0.9, 0.8, 1.3);
      olhos(g, 0.12, 1.04, 1.14, 0xffd23e, 0.045);
      var lingua = cx(g, 0.05, 0.02, 0.34, 0xb03a2e, 0, 0.9, 1.32);
      if (f.variante === 'couatl') {
        asaPena(g, f.cor2, -1, 0.25, 0.75, 0.2, 1.1);
        asaPena(g, f.cor2, 1, 0.25, 0.75, 0.2, 1.1);
      }
    },
    aquatico: function (g, f) {
      var cor = f.cor;
      if (f.variante === 'polvo' || f.variante === 'kraken') {
        var cabeca = es(g, 0.48, cor, 0, 1.05, 0); cabeca.scale.set(1, 1.15, 1);
        olhos(g, 0.22, 1.05, 0.4, 0x2e2430, 0.08);
        for (var i = 0; i < 8; i++) {
          var ang = i / 8 * Math.PI * 2;
          var tent = ci(g, 0.05, 0.1, 1.05, cor,
            Math.sin(ang) * 0.52, 0.5, Math.cos(ang) * 0.52);
          tent.rotation.z = Math.sin(ang) * 0.55;
          tent.rotation.x = -Math.cos(ang) * 0.55;
        }
        if (f.variante === 'kraken') {
          [-1, 1].forEach(function (s) {
            var t2 = ci(g, 0.06, 0.11, 1.5, cor, s * 0.85, 0.85, 0.3);
            t2.rotation.z = s * -0.5;
          });
        }
        return;
      }
      if (f.variante === 'cavalo-marinho') {
        var troncoCM = ci(g, 0.16, 0.3, 1.05, cor, 0, 0.95, 0, null, 10);
        troncoCM.rotation.x = 0.25;
        es(g, 0.34, cor, 0, 0.72, 0.12).scale.set(0.9, 1, 1);
        var cabCM = cx(g, 0.26, 0.3, 0.55, cor, 0, 1.62, 0.28);
        ci(g, 0.05, 0.07, 0.5, cor, 0, 1.55, 0.68).rotation.x = Math.PI / 2;
        olhos(g, 0.12, 1.72, 0.5, 0x2e2430, 0.05);
        for (var cm = 0; cm < 4; cm++)
          co(g, 0.05, 0.26, f.cor2, 0, 1.55 - cm * 0.3, -0.28 - cm * 0.04);
        var caudaCM = peca(new THREE.TorusGeometry(0.3, 0.08, 8, 18, Math.PI * 1.4),
          mat(cor), 0, 0.42, 0.05);
        caudaCM.rotation.y = Math.PI / 2;
        g.add(caudaCM);
        var nadCM = cx(g, 0.04, 0.5, 0.34, f.cor2, 0, 1.05, -0.38,
          { transparent: true, opacity: 0.75 });
        nadCM.rotation.x = 0.4;
        return;
      }
      var corpo = es(g, 0.5, cor, 0, 0.85, -0.05); corpo.scale.set(0.8, 0.85, 1.7);
      es(g, 0.36, f.cor2, 0, 0.68, 0.15).scale.set(0.75, 0.8, 1.5);
      var focinho = co(g, 0.3, 0.7, cor, 0, 0.85, 0.95);
      focinho.rotation.x = Math.PI / 2;
      olhos(g, 0.24, 1.0, 0.62, 0x2e2430, 0.055);
      var dorsal = co(g, 0.22, 0.6, cor, 0, 1.45, -0.25);
      dorsal.scale.z = 0.35;
      [-1, 1].forEach(function (s) {
        var nad = cx(g, 0.62, 0.05, 0.34, cor, s * 0.55, 0.72, 0.25);
        nad.rotation.z = s * -0.5; nad.rotation.y = s * 0.4;
      });
      var caudaP = co(g, 0.42, 0.8, cor, 0, 0.9, -1.15);
      caudaP.rotation.x = -Math.PI / 2;
      caudaP.scale.x = 0.3;
      if (f.variante === 'crocodilo') {
        corpo.position.y = 0.55; corpo.scale.set(0.95, 0.62, 1.8);
        cx(g, 0.42, 0.2, 0.85, cor, 0, 0.62, 1.0);
        for (var d = 0; d < 4; d++) co(g, 0.07, 0.24, 0x4a6b3c, 0, 0.92, 0.5 - d * 0.4);
        pernas4(g, cor, 0.48, 0.55, 0.4, 0.13);
      }
      if (f.variante === 'abolete') {
        [-1, 1].forEach(function (s) {
          var t = ci(g, 0.04, 0.07, 1.1, cor, s * 0.45, 0.55, 0.75);
          t.rotation.x = 0.8; t.rotation.z = s * 0.4;
        });
        olhos(g, 0.16, 1.12, 0.55, 0xff3b30, 0.05);
      }
    },
    primata: function (g, f) {
      var babuino = f.variante === 'babuino';
      humanoide(g, f.cor, f.cor, { pele: f.cor, roupa: f.cor,
        largura: babuino ? 1.05 : 1.45, altura: babuino ? 0.85 : 0.95,
        bracoAberto: 0.55, corOlho: 0xffd23e });
      /* peito claro + focinho longo de cachorro (babuíno) ou peito
         prateado de gorila */
      es(g, 0.34, babuino ? 0xd8c9a8 : 0x9aa0a8, 0, 1.0, 0.16)
        .scale.set(1.1, 1.15, 0.7);
      var foc = cx(g, 0.26, 0.22, babuino ? 0.52 : 0.3,
        babuino ? 0x6b5a4a : 0x4a4440, 0, babuino ? 1.42 : 1.56, 0.34);
      es(g, 0.06, ESCURO, 0, babuino ? 1.48 : 1.6, babuino ? 0.62 : 0.5);
      [-1, 1].forEach(function (s) {
        es(g, 0.1, f.cor, s * 0.3, babuino ? 1.62 : 1.72, 0);
        co(g, 0.035, 0.2, OSSO, s * 0.1, babuino ? 1.3 : 1.44,
          babuino ? 0.52 : 0.44).rotation.x = Math.PI;
        /* mãos/pés grandes no chão */
        cx(g, 0.2, 0.09, 0.34, ESCURO, s * 0.52, 0.05, 0.18);
      });
      if (babuino) {
        /* juba de pelos + traseiro rosado + cauda pra cima */
        es(g, 0.4, 0xa8946e, 0, 1.32, -0.08).scale.set(1.15, 1.2, 0.9);
        es(g, 0.24, f.cor2, 0, 0.85, -0.3).scale.set(1.1, 1, 0.7);
        cauda(g, f.cor, 0, 0.95, -0.32, 0.95, 0.06, 0.85);
      } else {
        es(g, 0.3, f.cor, 0, 1.86, -0.05).scale.set(1.1, 0.9, 1);
        cauda(g, f.cor, 0, 0.8, -0.25, 0.4, 0.08, 0.3);
      }
    },
    pequeno: function (g, f) {
      if (f.variante === 'sapo') {
        var corpo = es(g, 0.44, f.cor, 0, 0.5, 0); corpo.scale.set(1.1, 0.8, 1.15);
        es(g, 0.3, f.cor2, 0, 0.38, 0.3).scale.set(1, 0.8, 0.8);
        [-1, 1].forEach(function (s) {
          es(g, 0.11, 0xffffff, s * 0.2, 0.88, 0.32);
          es(g, 0.06, ESCURO, s * 0.2, 0.92, 0.42);
          var coxa = es(g, 0.24, f.cor, s * 0.5, 0.35, -0.25);
          coxa.scale.set(0.7, 0.9, 1.3);
          ci(g, 0.06, 0.08, 0.45, f.cor, s * 0.3, 0.22, 0.42);
        });
        return;
      }
      var corpo2 = es(g, 0.4, f.cor, 0, 0.55, -0.05); corpo2.scale.set(0.85, 0.85, 1.45);
      pernas4(g, f.cor, 0.24, 0.38, 0.42, 0.09);
      es(g, 0.26, f.cor, 0, 0.78, 0.6);
      cx(g, 0.2, 0.16, 0.3, f.cor, 0, 0.7, 0.88);
      es(g, 0.05, ESCURO, 0, 0.76, 1.04);
      olhos(g, 0.11, 0.86, 0.8, 0x2e2430, 0.045);
      [-1, 1].forEach(function (s) {
        if (f.variante === 'gato') co(g, 0.08, 0.26, f.cor, s * 0.15, 1.05, 0.52);
        else es(g, 0.1, f.cor, s * 0.18, 1.0, 0.52);
      });
      cauda(g, f.cor, 0, 0.65, -0.62, 0.8, 0.06, 0.7);
    },
    esqueleto: function (g, f) {
      if (f.variante === 'cavalo' || f.variante === 'naga') {
        var corpo = es(g, 0.45, OSSO, 0, 0.95, -0.1); corpo.scale.set(0.75, 0.8, 1.6);
        [-0.45, -0.15, 0.15, 0.45].forEach(function (z) {
          var cost = peca(new THREE.TorusGeometry(0.42, 0.03, 7, 16, Math.PI),
            mat(OSSO), 0, 0.98, z);
          cost.rotation.z = Math.PI; g.add(cost);
        });
        pernas4(g, OSSO, 0.28, 0.5, 0.8, 0.07);
        var pesc = ci(g, 0.1, 0.14, 0.8, OSSO, 0, 1.45, 0.7); pesc.rotation.x = 0.55;
        cx(g, 0.3, 0.36, 0.66, OSSO, 0, 1.82, 1.05);
        olhos(g, 0.13, 1.9, 1.3, 0xff5a3c, 0.05);
        cauda(g, OSSO, 0, 1.1, -0.85, 0.8, 0.06, 0.2);
        return;
      }
      humanoide(g, OSSO, OSSO, { pele: OSSO, roupa: OSSO, largura: 0.78,
        calca: OSSO, corOlho: 0xff5a3c });
      [-0.12, 0.05, 0.22].forEach(function (dy) {
        var costela = peca(new THREE.TorusGeometry(0.3, 0.028, 7, 16, Math.PI),
          mat(OSSO), 0, 1.18 + dy, 0.02);
        costela.rotation.z = Math.PI; g.add(costela);
      });
      cx(g, 0.34, 0.1, 0.2, OSSO, 0, 1.5, 0.2);
      if (f.variante === 'minotauro') {
        chifres(g, OSSO, 0.24, 1.95, 0, 0.55);
        clava(g, 0x6b4423, 0.55, 1.0, 0.15);
      }
    },
    zumbi: function (g, f) {
      humanoide(g, f.cor, 0x5a5a4a, { pele: f.cor, roupa: 0x5a5a4a,
        largura: f.variante === 'ogro' ? 1.45 : 1.05,
        altura: f.variante === 'ogro' ? 1.12 : 0.96, bracoAberto: 0.75,
        corOlho: 0xd8e8a8 });
      cx(g, 0.4, 0.3, 0.06, 0x8a3c3c, 0.08, 1.15, 0.2);
    },
    vampiro: function (g, f) {
      humanoide(g, 0xe8d8c8, f.cor, { pele: 0xe8d8c8, roupa: f.cor, corOlho: 0xff3b30 });
      var capa = cx(g, 0.85, 1.5, 0.06, f.cor2, 0, 1.0, -0.3);
      capa.rotation.x = 0.12;
      [-1, 1].forEach(function (s) {
        var gola = cx(g, 0.3, 0.55, 0.05, f.cor2, s * 0.3, 1.78, -0.16);
        gola.rotation.z = s * -0.45;
        co(g, 0.025, 0.18, OSSO, s * 0.08, 1.52, 0.25).rotation.x = Math.PI;
      });
      cx(g, 0.5, 0.14, 0.4, f.cor2, 0, 1.42, 0);
    },
    lich: function (g, f) {
      humanoide(g, 0xd8d2b8, f.cor, { pele: 0xd8d2b8, roupa: f.cor, largura: 0.85,
        corOlho: 0x9fe8d8 });
      var manto = ci(g, 0.34, 0.58, 1.15, f.cor, 0, 0.62, 0, null, 12);
      var coroa = ci(g, 0.3, 0.3, 0.16, f.cor2, 0, 2.02, 0,
        { metalness: 0.75, roughness: 0.35 }, 12);
      for (var i = 0; i < 5; i++) {
        var ang = i / 5 * Math.PI * 2;
        co(g, 0.045, 0.24, f.cor2, Math.sin(ang) * 0.28, 2.2, Math.cos(ang) * 0.28);
      }
      es(g, 0.11, 0x9fe8d8, 0.55, 1.05, 0.25,
        { emissive: 0x3ca88a, emissiveIntensity: 2 });
    },
    mumia: function (g, f) {
      humanoide(g, f.cor, f.cor, { pele: f.cor, roupa: f.cor, corOlho: 0xffd23e });
      for (var i = 0; i < 5; i++) {
        var faixa = cx(g, 0.6, 0.11, 0.4, i % 2 ? 0xb59a6b : 0xd8c49a,
          0, 0.85 + i * 0.22, 0);
        faixa.rotation.z = (i % 2 ? 1 : -1) * 0.14;
      }
      cx(g, 0.44, 0.12, 0.44, 0xb59a6b, 0, 1.86, 0).rotation.z = 0.2;
    },
    fantasma: function (g, f) {
      var op = { transparent: true, opacity: 0.62, emissive: f.cor, emissiveIntensity: 0.35 };
      var corpo = ci(g, 0.3, 0.55, 1.35, f.cor, 0, 0.95, 0, op, 12);
      es(g, 0.29, f.cor, 0, 1.85, 0, op);
      [-1, 1].forEach(function (s) {
        var braco = ci(g, 0.07, 0.11, 0.75, f.cor, s * 0.42, 1.3, 0.08, op);
        braco.rotation.z = s * 0.65;
        es(g, 0.055, 0x1c2a33, s * 0.1, 1.9, 0.25);
      });
      es(g, 0.07, 0x1c2a33, 0, 1.72, 0.26).scale.set(0.8, 1.3, 0.6);
      if (f.variante === 'banshee') {
        for (var i = 0; i < 5; i++) {
          var cabelo = ci(g, 0.035, 0.06, 0.85, 0xe8f0f2,
            Math.sin(i * 1.26) * 0.24, 1.72, Math.cos(i * 1.26) * 0.2 - 0.05, op);
          cabelo.rotation.z = Math.sin(i * 1.26) * 0.35;
        }
      }
    },
    'cavaleiro-morto': function (g, f) {
      humanoide(g, 0x8a8d94, f.cor, { pele: 0x8a8d94, roupa: f.cor, largura: 1.15,
        corOlho: f.cor2 });
      ci(g, 0.3, 0.34, 0.42, 0x5a6068, 0, 1.82, 0, { metalness: 0.7, roughness: 0.4 }, 12);
      cx(g, 0.08, 0.3, 0.5, f.cor2, 0, 2.12, -0.05,
        { emissive: 0xff3b1c, emissiveIntensity: 1.2 });
      var espada = cx(g, 0.07, 1.05, 0.03, 0xc9d2dc, 0.62, 1.25, 0.1,
        { metalness: 0.8, roughness: 0.3 });
      espada.rotation.z = -0.35;
      cx(g, 0.5, 0.68, 0.06, f.cor, -0.55, 1.15, 0.12);
    },
    gigante: function (g, f) {
      var cor = f.cor;
      humanoide(g, cor, f.cor2, { pele: cor, roupa: f.cor2, largura: 1.5,
        altura: 1.14, barriga: f.variante !== 'pedra' && f.variante !== 'tempestade',
        focinho: f.variante === 'troll' || f.variante === 'ogro',
        presas: f.variante === 'troll' || f.variante === 'oni',
        corOlho: f.variante === 'fogo' ? 0xff8a3c : 0xffd23e });
      if (f.variante === 'ettin') {
        es(g, 0.26, cor, 0.34, 2.02, 0.02);
        olhos(g, 0.1, 2.06, 0.24, 0xffd23e, 0.04);
        es(g, 0.045, 0xffd23e, 0.44, 2.06, 0.24, OLHO);
        es(g, 0.045, 0xffd23e, 0.25, 2.06, 0.24, OLHO);
      }
      if (f.variante === 'ciclope') {
        es(g, 0.1, 0xffffff, 0, 2.0, 0.26);
        es(g, 0.055, ESCURO, 0, 2.0, 0.34);
      }
      if (f.variante === 'oni') chifres(g, OSSO, 0.2, 2.25, 0, 0.5);
      if (f.variante === 'fomori') {
        var corcunda = es(g, 0.42, cor, 0.15, 1.75, -0.3);
        corcunda.scale.set(1, 1.1, 0.8);
        es(g, 0.09, 0xffd23e, -0.16, 2.05, 0.24, OLHO);
      }
      if (f.variante === 'gelo') {
        cx(g, 0.55, 0.5, 0.42, 0xe8f5fa, 0, 1.62, 0.18);
        chifres(g, 0xe8f5fa, 0.24, 2.28, 0, 0.42);
      }
      if (f.variante === 'fogo') {
        cx(g, 0.85, 0.8, 0.55, 0x5a6068, 0, 1.35, 0, { metalness: 0.65, roughness: 0.45 });
        es(g, 0.16, 0xff8a3c, 0, 2.32, 0, { emissive: 0xff5a1c, emissiveIntensity: 2 });
      }
      if (f.variante === 'tempestade' || f.variante === 'nuvens') {
        cx(g, 0.8, 0.75, 0.52, f.cor2, 0, 1.38, 0, { metalness: 0.55, roughness: 0.4 });
        ci(g, 0.3, 0.34, 0.18, f.cor2, 0, 2.24, 0, { metalness: 0.7, roughness: 0.35 }, 12);
      }
      clava(g, 0x6b4423, 0.78, 1.15, 0.18);
    },
    goblinoide: function (g, f) {
      var pequeno = f.variante === 'goblin' || f.variante === 'kobold' ||
        f.variante === 'chefe';
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2,
        altura: pequeno ? 0.78 : 0.98, largura: f.variante === 'bugbear' ? 1.25 : 0.95,
        orelhas: f.variante === 'kobold' ? 0.3 : 0.46,
        focinho: f.variante === 'kobold' || f.variante === 'gnoll' ||
          f.variante === 'troglodita',
        presas: f.variante === 'orc' || f.variante === 'gnoll' ||
          f.variante === 'bugbear',
        corOlho: 0xffd23e });
      if (f.variante === 'kobold') {
        chifres(g, f.cor2, 0.14, 1.5, -0.05, 0.3);
        cauda(g, f.cor, 0, 0.62, -0.2, 0.85, 0.08, 0.35);
      }
      if (f.variante === 'gnoll') {
        for (var i = 0; i < 4; i++) co(g, 0.05, 0.3, ESCURO, 0, 1.95 - i * 0.16, -0.12 - i * 0.05);
        cauda(g, f.cor, 0, 0.8, -0.2, 0.7, 0.08, 0.4);
      }
      if (f.variante === 'hobgoblin' || f.variante === 'chefe') {
        ci(g, 0.3, 0.34, 0.3, 0x8a8d94, 0, 1.86, 0, { metalness: 0.7, roughness: 0.4 }, 12);
        cx(g, 0.62, 0.66, 0.42, 0x6b7078, 0, 1.12, 0, { metalness: 0.6, roughness: 0.45 });
      }
      var adaga = cx(g, 0.05, 0.5, 0.03, 0xc9d2dc, 0.52, 0.95, 0.12,
        { metalness: 0.8, roughness: 0.3 });
      adaga.rotation.z = -0.4;
    },
    anfibio: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: 0x6b5a3c,
        focinho: f.variante !== 'sapo', corOlho: 0xffd23e });
      [-1, 1].forEach(function (s) {
        var crista = cx(g, 0.04, 0.34, 0.3, f.cor2, s * 0.3, 1.82, -0.02);
        crista.rotation.z = s * -0.5;
        var membrana = cx(g, 0.3, 0.42, 0.03, f.cor2, s * 0.44, 1.05, -0.08,
          { transparent: true, opacity: 0.8 });
        membrana.rotation.z = s * 0.3;
      });
      cauda(g, f.cor, 0, 0.72, -0.2, 0.95, 0.11, 0.25);
      var tridente = ci(g, 0.03, 0.03, 1.5, 0x8a6b3c, 0.58, 1.15, 0.12);
      [-0.09, 0, 0.09].forEach(function (dx) {
        co(g, 0.028, 0.3, 0xc9d2dc, 0.58 + dx, 2.02, 0.12);
      });
    },
    demonio: function (g, f) {
      if (f.variante === 'lemure') {
        var massa = es(g, 0.5, f.cor, 0, 0.75, 0); massa.scale.set(1, 1.25, 0.95);
        es(g, 0.3, f.cor, 0, 1.5, 0.08);
        olhos(g, 0.11, 1.56, 0.34, 0xffd23e, 0.045);
        [-1, 1].forEach(function (s) {
          var braco = ci(g, 0.09, 0.13, 0.85, f.cor, s * 0.52, 0.95, 0.05);
          braco.rotation.z = s * 0.55;
        });
        return;
      }
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2,
        largura: f.variante === 'maior' ? 1.45 : 1.1,
        altura: f.variante === 'pequeno' ? 0.72 : 1.05,
        focinho: f.variante === 'ave', presas: true, corOlho: 0xff6a26 });
      chifres(g, ESCURO, 0.2, f.variante === 'pequeno' ? 1.5 : 2.12, -0.02,
        f.variante === 'maior' ? 0.65 : 0.45);
      asaMembrana(g, f.cor2, -1, 0.4, 1.45, -0.18, f.variante === 'maior' ? 1.5 : 1.15);
      asaMembrana(g, f.cor2, 1, 0.4, 1.45, -0.18, f.variante === 'maior' ? 1.5 : 1.15);
      cauda(g, f.cor, 0, 0.85, -0.22, 1.0, 0.08, 0.55);
      co(g, 0.09, 0.3, f.cor2, 0, 1.32, -1.05).rotation.x = -1.2;
      if (f.variante === 'marilith') {
        [-1, 1].forEach(function (s) {
          for (var i = 0; i < 2; i++) {
            var extra = ci(g, 0.06, 0.08, 0.7, f.cor, s * 0.48, 1.25 - i * 0.32, -0.05);
            extra.rotation.z = s * (0.5 + i * 0.35);
          }
        });
        cauda(g, f.cor, 0, 0.45, -0.3, 1.3, 0.16, 0.1);
      }
      if (f.variante === 'maior') {
        var chicote = ci(g, 0.025, 0.04, 1.2, 0xff8a3c, 0.85, 1.2, 0.2,
          { emissive: 0xff5a1c, emissiveIntensity: 2 });
        chicote.rotation.z = -0.9;
      }
    },
    diabo: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, largura: 1.08,
        altura: 1.04, presas: true, corOlho: 0xffd23e });
      chifres(g, ESCURO, 0.2, 2.12, -0.02, 0.5);
      asaMembrana(g, ESCURO, -1, 0.4, 1.48, -0.18, 1.2);
      asaMembrana(g, ESCURO, 1, 0.4, 1.48, -0.18, 1.2);
      cauda(g, f.cor, 0, 0.85, -0.22, 1.05, 0.07, 0.5);
      if (f.variante === 'barbado') {
        var barba = co(g, 0.2, 0.62, ESCURO, 0, 1.42, 0.22);
        barba.rotation.x = Math.PI;
        var glaive = ci(g, 0.03, 0.03, 1.9, 0x6b4423, 0.62, 1.25, 0.12);
        cx(g, 0.05, 0.55, 0.16, 0xc9d2dc, 0.62, 2.3, 0.12, { metalness: 0.8, roughness: 0.3 });
      }
      if (f.variante === 'ossos') {
        cx(g, 0.62, 0.8, 0.44, OSSO, 0, 1.25, 0);
        chifres(g, OSSO, 0.26, 2.2, 0, 0.55);
      }
      if (f.variante === 'correntes') {
        for (var i = 0; i < 3; i++) {
          var elo = peca(new THREE.TorusGeometry(0.34, 0.035, 7, 18),
            mat(0x5a6068, { metalness: 0.75, roughness: 0.4 }), 0, 1.15 + i * 0.22, 0);
          elo.rotation.x = Math.PI / 2; elo.rotation.z = i * 0.4;
          g.add(elo);
        }
      }
      if (f.variante === 'gelo') {
        var lanca = ci(g, 0.03, 0.03, 1.9, 0xd8ecf5, 0.62, 1.25, 0.12,
          { transparent: true, opacity: 0.85 });
        co(g, 0.07, 0.45, 0xd8ecf5, 0.62, 2.35, 0.12, { transparent: true, opacity: 0.85 });
      }
    },
    slaad: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor, largura: 1.25,
        focinho: true, corOlho: 0xffd23e });
      [-1, 1].forEach(function (s) {
        es(g, 0.1, 0xffffff, s * 0.16, 1.95, 0.16);
        es(g, 0.055, ESCURO, s * 0.16, 1.98, 0.25);
        for (var d = 0; d < 3; d++)
          co(g, 0.03, 0.24, OSSO, s * (0.45 + d * 0.05), 0.68, 0.16).rotation.x = 1.2;
      });
      es(g, 0.36, f.cor2, 0, 1.05, 0.14).scale.set(1.05, 1.15, 0.75);
    },
    olho: function (g, f) {
      var cor = f.variante === 'zumbi' ? 0x9aa87a : f.cor;
      var corpo = es(g, 0.58, cor, 0, 1.15, 0);
      es(g, 0.34, 0xffffff, 0, 1.22, 0.42);
      es(g, 0.17, 0x3c5a8a, 0, 1.22, 0.68);
      es(g, 0.09, ESCURO, 0, 1.22, 0.8);
      cx(g, 0.55, 0.14, 0.2, 0x8a3c4a, 0, 0.78, 0.48);
      for (var d = -2; d <= 2; d++)
        co(g, 0.035, 0.18, OSSO, d * 0.11, 0.68, 0.54).rotation.x = Math.PI;
      for (var i = 0; i < 8; i++) {
        var ang = (i / 8) * Math.PI * 1.5 - Math.PI * 0.75;
        var x = Math.sin(ang) * 0.5, y = 1.62 + Math.cos(ang * 0.7) * 0.12;
        var tent = ci(g, 0.035, 0.055, 0.62, cor, x, y, -0.05);
        tent.rotation.z = -Math.sin(ang) * 0.75;
        es(g, 0.09, 0xffffff, x * 1.55, y + 0.34, 0.08);
        es(g, 0.045, ESCURO, x * 1.55, y + 0.36, 0.16);
      }
    },
    cerebro: function (g, f) {
      var cerebro = es(g, 0.46, f.cor, 0, 1.15, 0);
      cerebro.scale.set(1, 0.88, 1.15);
      for (var i = 0; i < 6; i++) {
        var sulco = peca(new THREE.TorusGeometry(0.4, 0.03, 6, 18, Math.PI),
          mat(f.cor2), 0, 1.18, -0.4 + i * 0.16);
        sulco.rotation.y = Math.PI / 2;
        g.add(sulco);
      }
      olhos(g, 0.16, 1.22, 0.48, 0xffd23e, 0.05);
      if (f.variante === 'bico') {
        co(g, 0.14, 0.55, 0xd9c98a, 0, 1.02, 0.62).rotation.x = 1.35;
        for (var t = 0; t < 6; t++) {
          var ang = t / 6 * Math.PI * 2;
          var tent = ci(g, 0.035, 0.06, 0.95, f.cor,
            Math.sin(ang) * 0.42, 0.55, Math.cos(ang) * 0.42);
          tent.rotation.z = Math.sin(ang) * 0.5;
          tent.rotation.x = -Math.cos(ang) * 0.5;
        }
      } else if (f.variante === 'pernas') {
        [-1, 1].forEach(function (s) {
          [-0.25, 0.25].forEach(function (z) {
            var p = ci(g, 0.04, 0.055, 0.85, f.cor2, s * 0.4, 0.45, z);
            p.rotation.z = s * 0.45;
          });
        });
      } else {
        humanoide(g, 0x8a7a9a, 0x4a3c5a, { pele: 0x8a7a9a, roupa: 0x4a3c5a,
          altura: 0.82, semOlhos: true });
        [-1, 1].forEach(function (s) {
          for (var k = 0; k < 2; k++) {
            var tent2 = ci(g, 0.035, 0.055, 0.8, f.cor, s * 0.3, 1.45, 0.4);
            tent2.rotation.x = 0.9; tent2.rotation.z = s * (0.3 + k * 0.3);
          }
        });
      }
    },
    'agua-viva': function (g, f) {
      var sino = es(g, 0.5, f.cor, 0, 1.3, 0,
        { transparent: true, opacity: 0.85, emissive: f.cor, emissiveIntensity: 0.3 });
      sino.scale.set(1, 0.85, 1);
      olhos(g, 0.16, 1.38, 0.44, 0x2e2430, 0.055);
      for (var i = 0; i < 6; i++) {
        var ang = i / 6 * Math.PI * 2;
        var tent = ci(g, 0.03, 0.05, 0.95, f.cor2,
          Math.sin(ang) * 0.38, 0.72, Math.cos(ang) * 0.38,
          { transparent: true, opacity: 0.85 });
        tent.rotation.z = Math.sin(ang) * 0.3;
        tent.rotation.x = -Math.cos(ang) * 0.3;
      }
    },
    otyugh: function (g, f) {
      var corpo = es(g, 0.58, f.cor, 0, 0.85, -0.1); corpo.scale.set(1.05, 0.9, 1.2);
      pernas4(g, f.cor, 0.42, 0.42, 0.55, 0.14);
      var pesc = ci(g, 0.09, 0.13, 0.85, f.cor, 0, 1.55, 0.35);
      pesc.rotation.x = 0.35;
      es(g, 0.17, 0xffffff, 0, 1.98, 0.5);
      es(g, 0.08, ESCURO, 0, 2.0, 0.64);
      cx(g, 0.5, 0.2, 0.3, 0x8a3c4a, 0, 0.85, 0.62);
      [-1, 1].forEach(function (s) {
        var tent = ci(g, 0.05, 0.09, 1.15, f.cor, s * 0.62, 1.15, 0.3);
        tent.rotation.z = s * -0.65;
        es(g, 0.14, f.cor2, s * 0.98, 1.55, 0.3);
      });
    },
    abocanhador: function (g, f) {
      var corpo = es(g, 0.5, f.cor, 0, 0.8, 0); corpo.scale.set(1, 0.95, 1.1);
      cx(g, 0.62, 0.34, 0.24, 0x8a3c4a, 0, 0.78, 0.48);
      for (var d = -2; d <= 2; d++) {
        co(g, 0.04, 0.22, OSSO, d * 0.12, 0.98, 0.56).rotation.x = Math.PI;
        co(g, 0.04, 0.2, OSSO, d * 0.12, 0.6, 0.56);
      }
      olhos(g, 0.2, 1.18, 0.4, 0xffd23e, 0.06);
      [-1, 1].forEach(function (s) {
        ci(g, 0.09, 0.11, 0.6, f.cor, s * 0.3, 0.3, 0.15);
        var braco = ci(g, 0.07, 0.09, 0.7, f.cor, s * 0.58, 0.95, 0.1);
        braco.rotation.z = s * 0.5;
      });
    },
    aberracao: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, largura: 1.15,
        corOlho: 0xffd23e });
      olhos(g, 0.2, 1.92, 0.2, 0xffd23e, 0.04);
      es(g, 0.05, 0xffd23e, 0, 2.02, 0.2, OLHO);
      [-1, 1].forEach(function (s) {
        var tent = ci(g, 0.04, 0.07, 0.95, f.cor, s * 0.5, 1.0, -0.25);
        tent.rotation.z = s * -0.55; tent.rotation.x = -0.4;
      });
      chifres(g, ESCURO, 0.18, 2.05, -0.05, 0.4);
    },
    elemental: function (g, f) {
      var op = f.variante === 'ar' || f.variante === 'agua' ?
        { transparent: true, opacity: 0.78, emissive: f.cor, emissiveIntensity: 0.35 } :
        f.variante === 'fogo' ? { emissive: 0xd94a1c, emissiveIntensity: 0.85 } : null;
      if (f.variante === 'serpente-fogo') {
        for (var j = 0; j < 5; j++) {
          es(g, 0.34 - j * 0.03, j % 2 ? f.cor2 : f.cor,
            Math.sin(j * 0.9) * 0.2, 0.45 + (j === 0 ? 0.55 : 0), 0.7 - j * 0.36, op);
        }
        es(g, 0.26, f.cor, 0, 1.35, 0.95, op);
        olhos(g, 0.12, 1.44, 1.16, 0xffd23e, 0.05);
        [-1, 1].forEach(function (s) {
          var braco = ci(g, 0.06, 0.09, 0.8, f.cor, s * 0.48, 1.0, 0.45, op);
          braco.rotation.z = s * 0.6;
        });
        return;
      }
      if (f.variante === 'xorn') {
        var corpoX = es(g, 0.52, f.cor, 0, 0.95, 0); corpoX.scale.set(1, 1.1, 1);
        for (var i = 0; i < 3; i++) {
          var ang = i / 3 * Math.PI * 2;
          ci(g, 0.11, 0.14, 0.65, f.cor, Math.sin(ang) * 0.4, 0.32, Math.cos(ang) * 0.4);
          var bracoX = ci(g, 0.07, 0.1, 0.8, f.cor,
            Math.sin(ang + 0.5) * 0.58, 1.05, Math.cos(ang + 0.5) * 0.58);
          bracoX.rotation.z = Math.sin(ang + 0.5) * 0.7;
          es(g, 0.07, 0xffd23e, Math.sin(ang) * 0.42, 1.42, Math.cos(ang) * 0.42, OLHO);
        }
        cx(g, 0.4, 0.18, 0.2, ESCURO, 0, 0.95, 0.48);
        return;
      }
      var base = ci(g, 0.34, 0.62, 1.1, f.cor, 0, 0.58, 0, op, 11);
      var tronco = es(g, 0.48, f.cor, 0, 1.35, 0, op); tronco.scale.set(1.05, 1.1, 0.95);
      es(g, 0.3, f.cor, 0, 1.98, 0.02, op);
      olhos(g, 0.12, 2.04, 0.27, f.variante === 'terra' ? 0xffd23e : 0xffffff, 0.055);
      [-1, 1].forEach(function (s) {
        var braco = ci(g, 0.11, 0.16, 1.0, f.cor, s * 0.62, 1.35, 0, op);
        braco.rotation.z = s * 0.55;
        es(g, 0.17, f.cor, s * 0.88, 0.92, 0.02, op);
      });
      if (f.variante === 'fogo') {
        for (var k = 0; k < 5; k++) {
          var chama = co(g, 0.13, 0.55, k % 2 ? f.cor2 : 0xff6a26,
            Math.sin(k * 1.26) * 0.3, 2.35, Math.cos(k * 1.26) * 0.24,
            { emissive: 0xff5a1c, emissiveIntensity: 2, transparent: true, opacity: 0.9 });
          chama.rotation.z = Math.sin(k * 1.26) * 0.35;
        }
      }
      if (f.variante === 'terra') {
        ico(g, 0.3, 0x6b5a42, -0.45, 1.72, -0.1);
        ico(g, 0.24, 0x8a7a5c, 0.48, 1.6, 0.12);
        ico(g, 0.2, 0x5a7d4a, 0.2, 2.3, -0.08);
      }
      if (f.variante === 'agua') {
        var onda = peca(new THREE.TorusGeometry(0.55, 0.09, 8, 22),
          mat(0x9fe8f5, { transparent: true, opacity: 0.7 }), 0, 0.28, 0);
        onda.rotation.x = Math.PI / 2; g.add(onda);
      }
    },
    mephit: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor, altura: 0.68,
        orelhas: 0.34, corOlho: 0xffd23e });
      asaMembrana(g, f.cor2, -1, 0.3, 1.0, -0.14, 0.8);
      asaMembrana(g, f.cor2, 1, 0.3, 1.0, -0.14, 0.8);
      chifres(g, ESCURO, 0.13, 1.42, -0.02, 0.3);
      cauda(g, f.cor, 0, 0.55, -0.18, 0.7, 0.06, 0.5);
    },
    genio: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, largura: 1.3,
        altura: 1.05, corOlho: 0xffd23e });
      var caudaF = ci(g, 0.3, 0.05, 1.0, f.cor,
        0, 0.45, -0.05, { transparent: true, opacity: 0.75,
          emissive: f.cor, emissiveIntensity: 0.4 }, 11);
      cx(g, 0.72, 0.2, 0.48, f.cor2, 0, 0.92, 0, { metalness: 0.6, roughness: 0.4 });
      [-1, 1].forEach(function (s) {
        var bracelete = peca(new THREE.TorusGeometry(0.13, 0.04, 7, 16),
          mat(f.cor2, { metalness: 0.75, roughness: 0.3 }), s * 0.55, 0.95, 0.02);
        bracelete.rotation.x = Math.PI / 2; g.add(bracelete);
      });
      if (f.variante === 'fogo') {
        es(g, 0.15, 0xff8a3c, 0, 2.28, 0, { emissive: 0xff5a1c, emissiveIntensity: 2 });
      } else {
        ci(g, 0.3, 0.32, 0.22, f.cor2, 0, 2.1, 0, null, 12);
      }
    },
    gargula: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor, largura: 1.15,
        altura: 0.94, focinho: true, corOlho: 0xffd23e });
      chifres(g, f.cor2, 0.18, 1.95, -0.02, 0.42);
      asaMembrana(g, f.cor2, -1, 0.4, 1.35, -0.18, 1.1);
      asaMembrana(g, f.cor2, 1, 0.4, 1.35, -0.18, 1.1);
      cauda(g, f.cor, 0, 0.75, -0.2, 0.85, 0.09, 0.4);
    },
    golem: function (g, f) {
      var metal = f.variante === 'ferro' || f.variante === 'armadura' ||
        f.variante === 'escudo' || f.variante === 'elmo';
      var op = metal ? { metalness: 0.72, roughness: 0.42 } : null;
      humanoide(g, f.cor, f.cor, { pele: f.cor, roupa: f.cor, largura: 1.5,
        altura: 1.12, calca: f.cor, corOlho: 0xff8a3c });
      cx(g, 0.88, 0.85, 0.56, f.cor, 0, 1.32, 0, op);
      if (f.variante === 'pedra' || f.variante === 'barro') {
        ico(g, 0.26, f.cor, -0.5, 1.78, -0.08);
        ico(g, 0.2, f.cor, 0.52, 1.66, 0.14);
      }
      if (f.variante === 'carne') {
        cx(g, 0.7, 0.16, 0.58, 0x8a5a4a, 0, 1.5, 0).rotation.z = 0.16;
        cx(g, 0.7, 0.16, 0.58, 0xd9a88a, 0, 1.12, 0).rotation.z = -0.12;
      }
      if (f.variante === 'escudo') {
        cx(g, 0.72, 1.0, 0.09, f.cor2, -0.72, 1.2, 0.18, op);
        es(g, 0.14, f.cor2, -0.72, 1.25, 0.26, op);
      }
      if (f.variante === 'elmo') {
        ci(g, 0.34, 0.4, 0.5, f.cor, 0, 1.98, 0, op, 12);
        cx(g, 0.5, 0.09, 0.06, ESCURO, 0, 1.98, 0.34);
      }
      if (f.variante === 'armadura') {
        var espada = cx(g, 0.07, 1.1, 0.03, 0xc9d2dc, 0.72, 1.3, 0.12, op);
        espada.rotation.z = -0.35;
        cx(g, 0.55, 0.75, 0.07, f.cor, -0.68, 1.2, 0.14, op);
      }
    },
    espantalho: function (g, f) {
      ci(g, 0.06, 0.08, 1.9, 0x6b4423, 0, 0.95, -0.08);
      var travessao = ci(g, 0.045, 0.045, 1.5, 0x6b4423, 0, 1.45, -0.08);
      travessao.rotation.z = Math.PI / 2;
      humanoide(g, f.cor, 0x7a5a3c, { pele: f.cor, roupa: 0x7a5a3c,
        bracoAberto: 1.35, corOlho: 0xff8a3c });
      ci(g, 0.42, 0.44, 0.07, f.cor, 0, 2.0, 0, null, 14);
      ci(g, 0.26, 0.3, 0.3, f.cor, 0, 2.16, 0, null, 12);
      for (var i = 0; i < 6; i++) {
        var palha = ci(g, 0.02, 0.03, 0.5, f.cor,
          Math.sin(i * 1.05) * 0.4, 0.62, Math.cos(i * 1.05) * 0.2);
        palha.rotation.z = Math.sin(i * 1.05) * 0.6;
      }
    },
    modron: function (g, f) {
      var forma = f.variante;
      var corpo;
      if (forma === 'mono') {
        corpo = es(g, 0.5, f.cor, 0, 1.15, 0);
        asaPena(g, f.cor2, -1, 0.42, 1.3, -0.1, 0.95);
        asaPena(g, f.cor2, 1, 0.42, 1.3, -0.1, 0.95);
      } else if (forma === 'bi') {
        corpo = cx(g, 0.85, 0.85, 0.6, f.cor, 0, 1.15, 0);
      } else if (forma === 'tri') {
        corpo = co(g, 0.62, 1.15, f.cor, 0, 1.2, 0, null, 3);
      } else if (forma === 'quad') {
        corpo = cx(g, 0.8, 0.95, 0.8, f.cor, 0, 1.18, 0);
      } else {
        corpo = ci(g, 0.58, 0.58, 0.95, f.cor, 0, 1.18, 0, null, 5);
      }
      /* aro de latão no olho, placa do peito com rebites e engrenagem */
      var aro = peca(new THREE.TorusGeometry(0.23, 0.045, 8, 20),
        mat(0xd9a441, { metalness: 0.75, roughness: 0.3 }), 0, 1.28, 0.44);
      g.add(aro);
      es(g, 0.19, 0xffffff, 0, 1.28, 0.42);
      es(g, 0.095, 0x2e6b8a, 0, 1.28, 0.58, OLHO);
      cx(g, 0.4, 0.34, 0.06, f.cor2, 0, 0.88, 0.34,
        { metalness: 0.6, roughness: 0.4 });
      [[-0.15, 1.0], [0.15, 1.0], [-0.15, 0.76], [0.15, 0.76]].forEach(function (r) {
        es(g, 0.035, 0xd9a441, r[0], r[1], 0.39,
          { metalness: 0.8, roughness: 0.25 });
      });
      var engren = ci(g, 0.13, 0.13, 0.06, 0xd9a441, 0, 0.88, 0.4,
        { metalness: 0.75, roughness: 0.3 }, 8);
      engren.rotation.x = Math.PI / 2;
      cx(g, 0.3, 0.07, 0.06, ESCURO, 0, 0.62, 0.36);
      [-1, 1].forEach(function (s) {
        ci(g, 0.07, 0.09, 0.72, f.cor2, s * 0.24, 0.38, 0,
          { metalness: 0.6, roughness: 0.4 });
        cx(g, 0.18, 0.09, 0.3, ESCURO, s * 0.24, 0.045, 0.06);
        var braco = ci(g, 0.06, 0.08, 0.75, f.cor2, s * 0.56, 1.15, 0,
          { metalness: 0.6, roughness: 0.4 });
        braco.rotation.z = s * 0.35;
        es(g, 0.1, 0xd9a441, s * 0.5, 1.42, 0,
          { metalness: 0.75, roughness: 0.3 });
        [-0.06, 0.06].forEach(function (dx) {
          co(g, 0.03, 0.2, 0xc9d2dc, s * 0.7 + dx, 0.78, 0.05,
            { metalness: 0.8, roughness: 0.3 }).rotation.x = Math.PI;
        });
      });
    },
    limo: function (g, f) {
      var op = { transparent: true, opacity: 0.72, emissive: f.cor, emissiveIntensity: 0.28 };
      if (f.variante === 'cubo') {
        cx(g, 1.15, 1.5, 1.15, f.cor, 0, 0.78, 0, op);
        es(g, 0.2, 0xe8e0c8, -0.2, 0.85, 0.2, { transparent: true, opacity: 0.85 });
        ci(g, 0.05, 0.05, 0.7, 0xc9d2dc, 0.28, 0.7, -0.15,
          { transparent: true, opacity: 0.85 }).rotation.z = 0.6;
        es(g, 0.13, 0xd9c98a, 0.3, 1.05, -0.25, { transparent: true, opacity: 0.85 });
        cx(g, 0.34, 0.24, 0.08, 0x8a6b3c, -0.32, 0.45, -0.3,
          { transparent: true, opacity: 0.85 }).rotation.y = 0.5;
        [[-0.35, 1.25, 0.3], [0.42, 0.35, 0.35], [0.1, 1.4, -0.4]].forEach(function (b) {
          es(g, 0.07, 0xe8f5ee, b[0], b[1], b[2],
            { transparent: true, opacity: 0.6 });
        });
        return;
      }
      var corpo = es(g, 0.58, f.cor, 0, 0.62, 0, op);
      corpo.scale.set(1.18, 0.92, 1.18);
      es(g, 0.34, f.cor, 0.32, 0.42, 0.42, op);
      es(g, 0.26, f.cor, -0.42, 0.36, -0.3, op);
      olhos(g, 0.18, 0.82, 0.52, ESCURO, 0.06);
      if (f.variante === 'yochlol') {
        [-1, 1].forEach(function (s) {
          var tent = ci(g, 0.05, 0.09, 0.95, f.cor, s * 0.6, 0.95, 0.15, op);
          tent.rotation.z = s * -0.6;
        });
      }
    },
    arvore: function (g, f) {
      var tronco = ci(g, 0.3, 0.52, 1.7, f.cor, 0, 0.85, 0, null, 9);
      [-1, 1].forEach(function (s) {
        var galho = ci(g, 0.07, 0.13, 1.15, f.cor, s * 0.62, 1.35, 0.05);
        galho.rotation.z = s * -0.85;
        ico(g, 0.34, f.cor2, s * 1.0, 1.85, 0.05);
        var raiz = ci(g, 0.07, 0.13, 0.7, f.cor, s * 0.42, 0.18, 0.3);
        raiz.rotation.z = s * 0.9;
      });
      ico(g, 0.78, f.cor2, 0, 2.25, 0);
      ico(g, 0.5, 0x4a9a4c, -0.55, 1.95, 0.25);
      ico(g, 0.46, 0x2e6b34, 0.55, 2.0, -0.2);
      olhos(g, 0.15, 1.35, 0.42, 0xffd23e, 0.055);
      cx(g, 0.3, 0.09, 0.08, ESCURO, 0, 1.12, 0.44);
      if (f.variante === 'ente') {
        ci(g, 0.09, 0.13, 0.85, f.cor, -0.28, 0.42, 0.1);
        ci(g, 0.09, 0.13, 0.85, f.cor, 0.28, 0.42, -0.08);
      }
    },
    cogumelo: function (g, f) {
      humanoide(g, f.cor, f.cor, { pele: f.cor, roupa: f.cor, largura: 1.05,
        altura: 0.95, corOlho: 0x2e2430 });
      var chapeu = es(g, 0.52, f.cor2, 0, 1.98, 0);
      chapeu.scale.set(1.15, 0.55, 1.15);
      [[-0.3, 0.2], [0.25, -0.15], [0.05, 0.38], [-0.12, -0.35]].forEach(function (p) {
        es(g, 0.09, 0xf5ecd8, p[0], 2.18, p[1]).scale.set(1, 0.45, 1);
      });
      if (f.variante === 'soberano') {
        ci(g, 0.3, 0.34, 0.18, 0xd9a441, 0, 2.32, 0,
          { metalness: 0.7, roughness: 0.35 }, 12);
      }
    },
    vinha: function (g, f) {
      var base = ico(g, 0.5, f.cor, 0, 0.55, 0);
      base.scale.set(1.1, 0.85, 1.1);
      for (var i = 0; i < 5; i++) {
        var ang = i / 5 * Math.PI * 2;
        var tent = ci(g, 0.045, 0.08, 1.25, f.cor,
          Math.sin(ang) * 0.55, 1.05, Math.cos(ang) * 0.55);
        tent.rotation.z = Math.sin(ang) * 0.55;
        tent.rotation.x = -Math.cos(ang) * 0.55;
        es(g, 0.13, f.cor2, Math.sin(ang) * 0.88, 1.62, Math.cos(ang) * 0.88);
      }
      olhos(g, 0.16, 0.85, 0.46, 0xffd23e, 0.055);
      cx(g, 0.36, 0.14, 0.14, 0x8a3c4a, 0, 0.58, 0.48);
    },
    fada: function (g, f) {
      humanoide(g, 0xe8c9a8, f.cor, { pele: 0xe8c9a8, roupa: f.cor,
        altura: f.variante === 'pequena' || f.variante === 'homunculo' ? 0.72 : 0.92,
        orelhas: 0.36, corOlho: 0x3c8a5a });
      [-1, 1].forEach(function (s) {
        var asa = es(g, 0.42, f.cor2, s * 0.48, 1.25, -0.22,
          { transparent: true, opacity: 0.55, emissive: f.cor2, emissiveIntensity: 0.5 });
        asa.scale.set(1.25, 0.65, 0.12);
        asa.rotation.z = s * 0.55;
        var asa2 = es(g, 0.3, f.cor2, s * 0.42, 0.92, -0.22,
          { transparent: true, opacity: 0.45 });
        asa2.scale.set(1.2, 0.6, 0.12);
        asa2.rotation.z = s * -0.35;
      });
      es(g, 0.09, 0xfff2b8, 0.42, 1.05, 0.25,
        { emissive: 0xffd23e, emissiveIntensity: 2 });
    },
    anjo: function (g, f) {
      humanoide(g, 0xe8c9a8, 0xf5f0e0, { pele: 0xe8c9a8, roupa: 0xf5f0e0,
        altura: 1.06, corOlho: 0x7fc9d8 });
      asaPena(g, 0xf5f0e0, -1, 0.4, 1.5, -0.18, 1.6);
      asaPena(g, 0xf5f0e0, 1, 0.4, 1.5, -0.18, 1.6);
      var aureola = peca(new THREE.TorusGeometry(0.24, 0.035, 8, 24),
        mat(0xffd23e, { emissive: 0xd9a441, emissiveIntensity: 1.6,
          metalness: 0.7, roughness: 0.3 }), 0, 2.18, 0);
      aureola.rotation.x = Math.PI / 2 - 0.25;
      g.add(aureola);
      cx(g, 0.58, 0.16, 0.4, f.cor2, 0, 1.02, 0, { metalness: 0.6, roughness: 0.4 });
      var espada = cx(g, 0.07, 1.2, 0.03, 0xfff2b8, 0.66, 1.35, 0.12,
        { emissive: 0xffd23e, emissiveIntensity: 1.1, metalness: 0.6, roughness: 0.3 });
      espada.rotation.z = -0.3;
    },
    hidra: function (g, f) {
      var corpo = es(g, 0.58, f.cor, 0, 0.85, -0.25); corpo.scale.set(1, 0.92, 1.45);
      pernas4(g, f.cor, 0.42, 0.42, 0.62, 0.15);
      for (var i = 0; i < 5; i++) {
        var x = (i - 2) * 0.34;
        var pesc = ci(g, 0.09, 0.14, 1.05, f.cor, x, 1.55, 0.55);
        pesc.rotation.z = -x * 0.55; pesc.rotation.x = 0.3;
        var cabX = x * 1.45;
        es(g, 0.19, f.cor, cabX, 2.12, 0.78);
        cx(g, 0.2, 0.14, 0.34, f.cor, cabX, 2.05, 1.0);
        es(g, 0.04, 0xffd23e, cabX - 0.09, 2.18, 0.94, OLHO);
        es(g, 0.04, 0xffd23e, cabX + 0.09, 2.18, 0.94, OLHO);
      }
      cauda(g, f.cor, 0, 0.9, -1.05, 1.1, 0.16, 0.35);
    },
    quimera: function (g, f) {
      CONSTRUTORES.fera(g, { familia: 'fera', variante: 'felino',
        cor: f.cor, cor2: f.cor2 });
      var cabCabra = es(g, 0.24, 0xd8cdb8, -0.38, 1.72, 0.55);
      chifres(g, 0x8a7a5c, 0.14, 1.98, 0.5, 0.42);
      var pescD = ci(g, 0.1, 0.15, 0.85, 0xb03a2e, 0.42, 1.6, 0.5);
      pescD.rotation.z = -0.45;
      cx(g, 0.3, 0.26, 0.48, 0xb03a2e, 0.68, 1.98, 0.68);
      olhos(g, 0.1, 2.05, 0.9, 0xffd23e, 0.045);
      asaMembrana(g, 0x8a5a3c, -1, 0.42, 1.35, -0.2, 1.25);
      asaMembrana(g, 0x8a5a3c, 1, 0.42, 1.35, -0.2, 1.25);
    },
    grifo: function (g, f) {
      var corpo = es(g, 0.52, f.cor, 0, 0.98, -0.15); corpo.scale.set(0.9, 0.92, 1.5);
      pernas4(g, f.cor, 0.32, 0.48, 0.75, 0.13);
      es(g, 0.3, f.cor2, 0, 1.5, 0.68);
      co(g, 0.13, 0.55, 0xd98a3c, 0, 1.42, 1.08).rotation.x = 1.35;
      olhos(g, 0.15, 1.6, 0.9, 0xffd23e, 0.055);
      [-1, 1].forEach(function (s) {
        co(g, 0.07, 0.34, f.cor2, s * 0.2, 1.82, 0.55);
        for (var d = -1; d <= 1; d++) {
          var garra = co(g, 0.035, 0.26, ESCURO, s * 0.32 + d * 0.1, 0.06, 0.68);
          garra.rotation.x = 1.3;
        }
      });
      asaPena(g, f.cor2, -1, 0.42, 1.4, -0.2, 1.55);
      asaPena(g, f.cor2, 1, 0.42, 1.4, -0.2, 1.55);
      cauda(g, f.cor, 0, 1.1, -0.9, 0.9, 0.08, 0.55);
      es(g, 0.12, ESCURO, 0, 1.55, -1.62);
    },
    manticora: function (g, f) {
      CONSTRUTORES.fera(g, { familia: 'fera', variante: 'felino',
        cor: f.cor, cor2: f.cor2 });
      var juba = es(g, 0.44, 0x6b3c22, 0, 1.22, 0.55); juba.scale.set(1.05, 1.05, 0.7);
      es(g, 0.28, 0xc98a6b, 0, 1.24, 0.82);
      olhos(g, 0.12, 1.32, 1.05, 0xff3b30, 0.05);
      asaMembrana(g, 0x8a5a3c, -1, 0.42, 1.35, -0.2, 1.3);
      asaMembrana(g, 0x8a5a3c, 1, 0.42, 1.35, -0.2, 1.3);
      cauda(g, f.cor, 0, 1.15, -0.85, 1.0, 0.1, 0.7);
      for (var i = 0; i < 4; i++)
        co(g, 0.04, 0.3, OSSO, (i % 2 ? 0.1 : -0.1), 1.72, -1.55 + (i > 1 ? 0.12 : 0))
          .rotation.x = -0.8;
    },
    minotauro: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, largura: 1.4,
        altura: 1.1, focinho: true, corOlho: 0xff3b30 });
      chifres(g, OSSO, 0.3, 2.12, 0, 0.68);
      var anel = peca(new THREE.TorusGeometry(0.11, 0.028, 7, 18),
        mat(0xd9a441, { metalness: 0.75, roughness: 0.3 }), 0, 1.72, 0.42);
      g.add(anel);
      var machado = ci(g, 0.04, 0.04, 1.5, 0x6b4423, 0.78, 1.3, 0.15);
      machado.rotation.z = -0.25;
      cx(g, 0.42, 0.5, 0.06, 0xc9d2dc, 0.95, 1.95, 0.15,
        { metalness: 0.8, roughness: 0.3 });
    },
    centauro: function (g, f) {
      var corpo = es(g, 0.52, f.cor, 0, 1.0, -0.3); corpo.scale.set(0.88, 0.92, 1.55);
      pernas4(g, f.cor, 0.32, 0.55, 0.85, 0.12);
      cauda(g, ESCURO, 0, 1.2, -1.15, 0.85, 0.09, 0.15);
      var torso = cx(g, 0.52, 0.78, 0.36, f.cor2, 0, 1.72, 0.42);
      [-1, 1].forEach(function (s) {
        var braco = ci(g, 0.075, 0.09, 0.72, f.cor2, s * 0.38, 1.72, 0.42);
        braco.rotation.z = s * 0.25;
      });
      es(g, 0.27, f.cor2, 0, 2.38, 0.42);
      olhos(g, 0.1, 2.42, 0.66, 0x2e2430, 0.045);
      cx(g, 0.4, 0.5, 0.12, ESCURO, 0, 2.42, 0.24);
      var arco = peca(new THREE.TorusGeometry(0.55, 0.035, 7, 20, Math.PI),
        mat(0x6b4423), 0.62, 1.85, 0.55);
      arco.rotation.z = -Math.PI / 2;
      g.add(arco);
    },
    'lagarto-grande': function (g, f) {
      var corpo = es(g, 0.55, f.cor, 0, 0.82, -0.1); corpo.scale.set(0.95, 0.85, 1.6);
      pernas4(g, f.cor, 0.42, 0.5, 0.58, 0.15);
      es(g, 0.34, f.cor, 0, 1.05, 0.82);
      cx(g, 0.36, 0.24, 0.5, f.cor, 0, 0.94, 1.18);
      olhos(g, 0.16, 1.16, 1.08, 0xffd23e, 0.055);
      for (var i = 0; i < 5; i++)
        co(g, 0.08, 0.36 - i * 0.03, f.cor2, 0, 1.32, 0.55 - i * 0.36);
      if (f.variante === 'touro') chifres(g, OSSO, 0.26, 1.38, 0.72, 0.55);
      cauda(g, f.cor, 0, 0.85, -0.95, 1.2, 0.17, 0.3);
    },
    bulette: function (g, f) {
      var corpo = es(g, 0.62, f.cor, 0, 0.85, -0.1); corpo.scale.set(1.05, 0.95, 1.5);
      var cabeca = es(g, 0.44, f.cor, 0, 0.95, 0.85); cabeca.scale.set(1.1, 0.85, 1);
      cx(g, 0.62, 0.26, 0.3, 0x8a3c4a, 0, 0.78, 1.22);
      for (var d = -2; d <= 2; d++)
        co(g, 0.045, 0.24, OSSO, d * 0.13, 0.95, 1.32).rotation.x = Math.PI;
      olhos(g, 0.24, 1.14, 1.12, 0xff3b30, 0.055);
      var barbatana = co(g, 0.34, 0.85, f.cor2, 0, 1.65, -0.3);
      barbatana.scale.z = 0.32;
      pernas4(g, f.cor, 0.5, 0.5, 0.55, 0.18);
      cauda(g, f.cor, 0, 0.9, -1.05, 1.0, 0.18, 0.35);
    },
    verme: function (g, f) {
      for (var j = 0; j < 6; j++) {
        var segm = es(g, 0.52 - j * 0.045, j % 2 ? f.cor2 : f.cor,
          0, 0.62 + (j === 0 ? 0.35 : 0), 0.85 - j * 0.42);
        segm.scale.set(1, 0.92, 1.05);
      }
      var boca = ci(g, 0.36, 0.44, 0.3, 0x8a3c4a, 0, 1.02, 1.28, null, 12);
      boca.rotation.x = Math.PI / 2;
      for (var d = 0; d < 8; d++) {
        var ang = d / 8 * Math.PI * 2;
        co(g, 0.04, 0.26, OSSO, Math.sin(ang) * 0.34, 1.02 + Math.cos(ang) * 0.34, 1.42)
          .rotation.x = Math.PI / 2;
      }
    },
    esfinxe: function (g, f) {
      CONSTRUTORES.fera(g, { familia: 'fera', variante: 'felino',
        cor: f.cor, cor2: f.cor2 });
      es(g, 0.3, 0xc98a6b, 0, 1.62, 0.72);
      olhos(g, 0.11, 1.68, 0.98, 0x2e2430, 0.045);
      var toucado = cx(g, 0.62, 0.72, 0.14, f.cor2, 0, 1.66, 0.48);
      cx(g, 0.5, 0.14, 0.4, 0xd9a441, 0, 2.02, 0.62);
      asaPena(g, f.cor2, -1, 0.42, 1.35, -0.2, 1.45);
      asaPena(g, f.cor2, 1, 0.42, 1.35, -0.2, 1.45);
    },
    tarrasque: function (g, f) {
      var corpo = es(g, 0.68, f.cor, 0, 1.1, -0.15); corpo.scale.set(1, 1, 1.55);
      pernas4(g, f.cor, 0.48, 0.58, 0.85, 0.2);
      var carapaca = es(g, 0.62, 0x6b5238, 0, 1.45, -0.3);
      carapaca.scale.set(1.05, 0.75, 1.4);
      for (var i = 0; i < 6; i++)
        co(g, 0.1, 0.5 - Math.abs(i - 2.5) * 0.05, f.cor2,
          (i % 2 ? 0.28 : -0.28), 1.95, 0.45 - i * 0.34);
      es(g, 0.42, f.cor, 0, 1.45, 0.95);
      cx(g, 0.55, 0.32, 0.6, f.cor, 0, 1.28, 1.38);
      olhos(g, 0.2, 1.6, 1.28, 0xff3b30, 0.06);
      chifres(g, f.cor2, 0.3, 1.92, 0.78, 0.6);
      [-1, 1].forEach(function (s) {
        var braco = ci(g, 0.13, 0.17, 0.95, f.cor, s * 0.72, 1.15, 0.55);
        braco.rotation.z = s * 0.4;
        for (var d = -1; d <= 1; d++)
          co(g, 0.045, 0.34, OSSO, s * 0.95 + d * 0.12, 0.68, 0.62).rotation.x = 0.6;
      });
      cauda(g, f.cor, 0, 1.1, -1.2, 1.4, 0.22, 0.3);
    },
    yeti: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor, largura: 1.5,
        altura: 1.12, bracoAberto: 0.5, corOlho: 0xff3b30 });
      es(g, 0.34, 0x8aa5b5, 0, 1.95, 0.08);
      chifres(g, 0xd8e2ea, 0.22, 2.25, -0.02, 0.45);
      [-1, 1].forEach(function (s) {
        for (var d = 0; d < 3; d++)
          co(g, 0.04, 0.3, OSSO, s * (0.78 + d * 0.06), 0.78, 0.14).rotation.x = 0.7;
      });
    },
    mimico: function (g, f) {
      cx(g, 0.95, 0.55, 0.65, f.cor, 0, 0.32, 0);
      var tampa = ci(g, 0.34, 0.34, 0.95, 0x6b4423, 0, 0.62, -0.08, null, 14);
      tampa.rotation.z = Math.PI / 2; tampa.rotation.x = -0.35;
      cx(g, 0.8, 0.2, 0.1, 0x8a3c4a, 0, 0.58, 0.34);
      for (var d = -3; d <= 3; d++) {
        co(g, 0.04, 0.24, OSSO, d * 0.12, 0.72, 0.4).rotation.x = Math.PI;
        co(g, 0.04, 0.2, OSSO, d * 0.12, 0.48, 0.4);
      }
      var lingua = cx(g, 0.3, 0.07, 0.55, 0xc95a7a, 0.1, 0.5, 0.62);
      lingua.rotation.x = 0.25;
      olhos(g, 0.24, 0.88, 0.28, 0xffd23e, 0.06);
      cx(g, 0.2, 0.26, 0.06, f.cor2, 0, 0.45, 0.36, { metalness: 0.8, roughness: 0.3 });
      [-1, 1].forEach(function (s) {
        var braco = ci(g, 0.06, 0.09, 0.75, f.cor, s * 0.58, 0.55, 0.15);
        braco.rotation.z = s * 0.7;
      });
    },
    espada: function (g, f) {
      var lamina = cx(g, 0.16, 1.25, 0.035, f.cor, 0, 1.35, 0,
        { metalness: 0.85, roughness: 0.25 });
      co(g, 0.09, 0.34, f.cor, 0, 2.12, 0, { metalness: 0.85, roughness: 0.25 })
        .scale.z = 0.25;
      cx(g, 0.52, 0.09, 0.09, f.cor2, 0, 0.72, 0, { metalness: 0.75, roughness: 0.3 });
      ci(g, 0.045, 0.045, 0.34, 0x6b4423, 0, 0.52, 0);
      es(g, 0.09, f.cor2, 0, 0.32, 0, { metalness: 0.75, roughness: 0.3 });
      es(g, 0.07, 0x9fe8d8, 0, 1.55, 0.06,
        { emissive: 0x3ca88a, emissiveIntensity: 2 });
    },
    tapete: function (g, f) {
      var tapete = cx(g, 1.5, 0.06, 1.05, f.cor, 0, 0.55, 0);
      cx(g, 1.3, 0.07, 0.85, f.cor2, 0, 0.56, 0);
      cx(g, 0.9, 0.08, 0.55, f.cor, 0, 0.57, 0);
      [-1, 1].forEach(function (s) {
        var ponta = cx(g, 0.34, 0.05, 1.05, f.cor, s * 0.88, 0.68, 0);
        ponta.rotation.z = s * -0.5;
        for (var i = 0; i < 4; i++)
          ci(g, 0.015, 0.015, 0.24, f.cor2, s * 1.02, 0.72, -0.42 + i * 0.28)
            .rotation.z = s * 1.2;
      });
    },
    garra: function (g, f) {
      var palma = es(g, 0.3, f.cor, 0, 0.42, 0); palma.scale.set(1, 0.75, 1.2);
      for (var i = 0; i < 4; i++) {
        var x = (i - 1.5) * 0.17;
        var dedo = ci(g, 0.05, 0.065, 0.55, f.cor, x, 0.42, 0.42);
        dedo.rotation.x = 1.25;
        co(g, 0.035, 0.26, OSSO, x, 0.34, 0.72).rotation.x = 1.45;
      }
      var polegar = ci(g, 0.05, 0.065, 0.45, f.cor, 0.36, 0.42, 0.18);
      polegar.rotation.z = -0.9; polegar.rotation.x = 0.6;
      ci(g, 0.13, 0.16, 0.4, f.cor, 0, 0.42, -0.42).rotation.x = Math.PI / 2;
    },
    caveira: function (g, f) {
      var cranio = es(g, 0.42, f.cor, 0, 1.25, 0);
      cranio.scale.set(0.92, 1.05, 1);
      cx(g, 0.42, 0.3, 0.36, f.cor, 0, 0.92, 0.14);
      [-1, 1].forEach(function (s) {
        es(g, 0.11, ESCURO, s * 0.16, 1.3, 0.36);
        es(g, 0.05, f.variante === 'joias' ? 0xb03a8a : 0xff8a3c,
          s * 0.16, 1.3, 0.44, { emissive: 0xff5a1c, emissiveIntensity: 2 });
      });
      co(g, 0.07, 0.18, ESCURO, 0, 1.12, 0.42).rotation.x = Math.PI;
      for (var d = -2; d <= 2; d++)
        cx(g, 0.07, 0.16, 0.05, OSSO, d * 0.09, 0.82, 0.32);
      if (f.variante === 'fogo') {
        for (var k = 0; k < 6; k++) {
          var chama = co(g, 0.14, 0.62, k % 2 ? 0xffd23e : 0xff6a26,
            Math.sin(k * 1.05) * 0.34, 1.72, Math.cos(k * 1.05) * 0.3,
            { emissive: 0xff5a1c, emissiveIntensity: 2,
              transparent: true, opacity: 0.9 });
          chama.rotation.z = Math.sin(k * 1.05) * 0.4;
        }
      } else {
        ci(g, 0.34, 0.36, 0.16, 0xd9a441, 0, 1.66, 0,
          { metalness: 0.75, roughness: 0.3 }, 12);
        [0xb03a8a, 0x3ca88a, 0x3c6bb5].forEach(function (cor, i) {
          es(g, 0.07, cor, (i - 1) * 0.2, 1.78, 0.28,
            { emissive: cor, emissiveIntensity: 1.2 });
        });
      }
    },
    fatuo: function (g, f) {
      es(g, 0.3, f.cor, 0, 1.15, 0,
        { transparent: true, opacity: 0.8, emissive: f.cor, emissiveIntensity: 1.6 });
      es(g, 0.17, 0xffffff, 0, 1.18, 0.1,
        { transparent: true, opacity: 0.9, emissive: 0xffffff, emissiveIntensity: 1.4 });
      for (var k = 0; k < 5; k++) {
        var chama = co(g, 0.11, 0.55, f.cor,
          Math.sin(k * 1.26) * 0.26, 1.55, Math.cos(k * 1.26) * 0.22,
          { transparent: true, opacity: 0.75, emissive: f.cor, emissiveIntensity: 1.6 });
        chama.rotation.z = Math.sin(k * 1.26) * 0.4;
      }
      olhos(g, 0.1, 1.22, 0.27, 0x1c3a33, 0.045);
    },
    enxame: function (g, f) {
      for (var i = 0; i < 10; i++) {
        var ang = i * 2.4, raio = 0.25 + (i % 4) * 0.18;
        var x = Math.sin(ang) * raio, z = Math.cos(ang) * raio;
        var y = 0.45 + (i % 5) * 0.24;
        var bicho = es(g, 0.13, f.cor, x, y, z);
        bicho.scale.set(0.9, 0.85, 1.25);
        es(g, 0.09, f.cor, x, y + 0.08, z + 0.14);
        [-1, 1].forEach(function (s) {
          var asa = cx(g, 0.3, 0.02, 0.16, 0xd8ecf5, x + s * 0.18, y + 0.14, z - 0.04,
            { transparent: true, opacity: 0.55 });
          asa.rotation.z = s * 0.5;
        });
      }
    },
    humanoide: function (g, f) {
      var pele = 0xe0b48f;
      if (f.variante === 'drow') pele = 0x6b5a7a;
      if (f.variante === 'anao') pele = 0xd8a87a;
      if (f.variante === 'driade') pele = 0x9ac98a;
      if (f.variante === 'bruxa') pele = f.cor;
      if (f.variante === 'azer') pele = f.cor;
      if (f.variante === 'ressurgido') pele = 0xb5c4a8;
      if (f.variante === 'notico') pele = f.cor;
      if (f.variante === 'rakshasa') pele = f.cor;
      humanoide(g, pele, f.cor, { pele: pele, roupa: f.cor,
        cabelo: ['plebeu', 'ladino', 'guerreiro', 'nobre'].indexOf(f.variante) >= 0
          ? 0x5a3d22 : 0,
        altura: f.variante === 'anao' ? 0.82 : f.variante === 'gnomo' ? 0.72 : 1,
        largura: f.variante === 'anao' ? 1.3 : 1,
        orelhas: f.variante === 'drow' || f.variante === 'driade' ? 0.4 :
          f.variante === 'satiro' ? 0.3 : 0,
        focinho: f.variante === 'rakshasa' || f.variante === 'notico',
        corOlho: f.variante === 'drow' ? 0xff3b30 : 0x2e2430 });
      if (f.variante === 'mago' || f.variante === 'bruxa') {
        co(g, 0.42, 0.85, f.cor, 0, 2.25, 0);
        ci(g, 0.48, 0.5, 0.07, f.cor, 0, 1.92, 0, null, 14);
        var cajado = ci(g, 0.035, 0.045, 1.8, 0x6b4423, 0.58, 1.15, 0.12);
        es(g, 0.11, 0x9fe8d8, 0.58, 2.12, 0.12,
          { emissive: 0x3ca88a, emissiveIntensity: 2 });
      }
      if (f.variante === 'sacerdote') {
        /* túnica clara com faixa dourada, símbolo sagrado e cajado —
           nada de capuz de cultista */
        cx(g, 0.6, 0.16, 0.4, 0xd9a441, 0, 1.32, 0,
          { metalness: 0.6, roughness: 0.4 });
        var saia = ci(g, 0.3, 0.46, 0.78, f.cor, 0, 0.42, 0, null, 12);
        es(g, 0.1, 0xffd23e, 0, 1.22, 0.24,
          { emissive: 0xd9a441, emissiveIntensity: 1.6,
            metalness: 0.7, roughness: 0.3 });
        ci(g, 0.03, 0.03, 0.3, 0x8a6b3c, 0, 1.42, 0.22);
        var cajadoS = ci(g, 0.032, 0.04, 1.75, 0x8a6b3c, 0.58, 1.1, 0.12);
        es(g, 0.09, 0xfff2c9, 0.58, 2.05, 0.12,
          { emissive: 0xffd23e, emissiveIntensity: 1.8 });
        es(g, 0.28, 0x6b4a2e, 0, 1.86, -0.06).scale.set(0.95, 0.75, 0.95);
      }
      if (f.variante === 'cultista') {
        co(g, 0.4, 0.7, f.cor, 0, 2.05, -0.05);
        es(g, 0.09, 0xb03a2e, 0, 1.35, 0.22, { emissive: 0x8a1f2e, emissiveIntensity: 1.2 });
      }
      if (f.variante === 'cavaleiro' || f.variante === 'guerreiro') {
        cx(g, 0.62, 0.72, 0.44, 0x9aa5b5, 0, 1.18, 0,
          { metalness: 0.7, roughness: 0.4 });
        if (f.variante === 'cavaleiro') {
          ci(g, 0.3, 0.34, 0.42, 0xb5bfcc, 0, 1.84, 0,
            { metalness: 0.75, roughness: 0.35 }, 12);
          cx(g, 0.09, 0.34, 0.55, 0xb03a2e, 0, 2.18, -0.05);
          cx(g, 0.55, 0.8, 0.07, 0x8a2e3c, -0.58, 1.15, 0.14);
        }
        var espada = cx(g, 0.06, 1.0, 0.03, 0xc9d2dc, 0.6, 1.2, 0.12,
          { metalness: 0.8, roughness: 0.3 });
        espada.rotation.z = -0.35;
      }
      if (f.variante === 'ladino') {
        co(g, 0.38, 0.6, f.cor, 0, 2.0, -0.05);
        var adaga = cx(g, 0.05, 0.55, 0.03, 0xc9d2dc, 0.55, 0.95, 0.14,
          { metalness: 0.8, roughness: 0.3 });
        adaga.rotation.z = -0.5;
      }
      if (f.variante === 'druida') {
        ci(g, 0.035, 0.05, 1.7, 0x5a3d22, 0.58, 1.1, 0.12);
        ico(g, 0.2, 0x4a9a4c, 0.58, 2.05, 0.12);
        for (var i = 0; i < 4; i++)
          co(g, 0.04, 0.3, 0x8a6b3c, Math.sin(i * 1.57) * 0.24, 2.05,
            Math.cos(i * 1.57) * 0.24);
      }
      if (f.variante === 'monge') {
        cx(g, 0.6, 0.14, 0.4, 0x8a5a2e, 0, 1.0, 0);
        var bordao = ci(g, 0.035, 0.035, 1.85, 0x8a6b3c, 0.58, 1.15, 0.12);
      }
      if (f.variante === 'nobre') {
        ci(g, 0.28, 0.3, 0.18, 0xd9a441, 0, 2.02, 0,
          { metalness: 0.75, roughness: 0.3 }, 12);
        var capa = cx(g, 0.8, 1.35, 0.06, f.cor, 0, 1.05, -0.3);
        capa.rotation.x = 0.1;
      }
      if (f.variante === 'anao') {
        var barba = co(g, 0.3, 0.85, 0x8a4a2e, 0, 1.28, 0.24);
        barba.rotation.x = Math.PI;
        var machado = ci(g, 0.04, 0.04, 1.1, 0x6b4423, 0.62, 1.0, 0.14);
        cx(g, 0.36, 0.42, 0.06, 0xc9d2dc, 0.78, 1.42, 0.14,
          { metalness: 0.8, roughness: 0.3 });
      }
      if (f.variante === 'gnomo') {
        co(g, 0.34, 0.7, f.cor2, 0, 1.85, 0);
        es(g, 0.16, 0xf5f0e0, 0, 1.22, 0.2).scale.set(1.1, 1.2, 0.8);
      }
      if (f.variante === 'satiro') {
        chifres(g, 0x8a7a5c, 0.16, 2.05, -0.02, 0.4);
        [-1, 1].forEach(function (s) {
          ci(g, 0.09, 0.11, 0.5, 0x6b4a2e, s * 0.16, 0.32, 0);
          cx(g, 0.16, 0.1, 0.24, ESCURO, s * 0.16, 0.05, 0.06);
        });
        cauda(g, 0x6b4a2e, 0, 0.8, -0.2, 0.5, 0.07, 0.6);
      }
      if (f.variante === 'driade') {
        ico(g, 0.34, 0x4a9a4c, 0, 2.05, -0.08);
        ico(g, 0.24, 0x6bb55a, -0.28, 1.88, 0.05);
        ico(g, 0.22, 0x3c8a4a, 0.3, 1.9, -0.05);
      }
      if (f.variante === 'azer') {
        es(g, 0.16, 0xff8a3c, 0, 2.12, 0, { emissive: 0xff5a1c, emissiveIntensity: 2 });
        cx(g, 0.62, 0.7, 0.44, 0xb56a3c, 0, 1.18, 0, { metalness: 0.65, roughness: 0.4 });
      }
      if (f.variante === 'meio-dragao') {
        chifres(g, f.cor2, 0.18, 2.05, -0.02, 0.45);
        asaMembrana(g, f.cor, -1, 0.4, 1.4, -0.18, 1.15);
        asaMembrana(g, f.cor, 1, 0.4, 1.4, -0.18, 1.15);
        cauda(g, f.cor, 0, 0.8, -0.2, 0.95, 0.1, 0.4);
      }
      if (f.variante === 'sereia') {
        cauda(g, 0x3ca88a, 0, 0.55, -0.15, 1.1, 0.18, 0.1);
        var barbatana = co(g, 0.3, 0.55, 0x7fc9b8, 0, 0.45, -1.1);
        barbatana.scale.x = 0.25; barbatana.rotation.x = -1.2;
      }
      if (f.variante === 'notico') {
        es(g, 0.14, 0xffffff, 0, 1.82, 0.24);
        es(g, 0.07, 0xb03a2e, 0, 1.82, 0.36, OLHO);
        cauda(g, f.cor, 0, 0.75, -0.2, 0.8, 0.07, 0.5);
      }
    },
    generico: function (g, f) {
      humanoide(g, f.cor, f.cor2, { pele: f.cor, roupa: f.cor2, largura: 1.15,
        corOlho: 0xffd23e });
      chifres(g, ESCURO, 0.18, 2.05, -0.02, 0.42);
      cauda(g, f.cor, 0, 0.8, -0.2, 0.9, 0.08, 0.5);
    }
  };

  function construir(grupo, dados) {
    var f = familiaDe(dados.nome, dados.tipoCriatura);
    var construtor = CONSTRUTORES[f.familia] || CONSTRUTORES.generico;
    construtor(grupo, f);
    /* dragão tem muitas peças curvas: funde por material p/ draw calls
       baixos (tamanhoPequeno 0 = sombra de todas as peças preservada).
       O pivô pescoço/cabeça funde por dentro e é marcado animado,
       senão a fusão do corpo congelaria a virada da cabeça. */
    if (f.familia === 'dragao' && typeof window !== 'undefined' &&
        window.util && window.util.fundirEstaticos) {
      var olhar = grupo.userData && grupo.userData.cabecaOlhar;
      if (olhar && olhar.grupo) {
        window.util.fundirEstaticos(olhar.grupo, { tamanhoPequeno: 0 });
        olhar.grupo.userData.animado = true;
      }
      window.util.fundirEstaticos(grupo, { tamanhoPequeno: 0 });
    }
    return f;
  }

  var api = { familiaDe: familiaDe, construir: construir,
    familias: Object.keys(CONSTRUTORES) };
  if (typeof window !== 'undefined') window.MONSTROS_MODELOS = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
