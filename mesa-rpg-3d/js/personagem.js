/* personagem.js — bonequinho estilizado de primitivas (~1,7 de altura).
   Contrato: window.criarPersonagem(THREE, util)
     -> { grupo, animar(velocidade, t, noAr), aplicarAparencia(cfg) }
   Sem cfg, é o aventureiro vinho de sempre (capa + espada nas costas).
   aplicarAparencia(cfg) reconfigura raça/classe/cores/escala ao vivo e pode
   ser chamado muitas vezes (ex.: a cada clique no criador de personagem).
   A frente do modelo é +Z; a origem do grupo fica no chão, entre os pés. */
(function () {
  'use strict';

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
    var matPele = matProprio(PELE, { roughness: 0.65, flatShading: false });
    var matNariz = matProprio(0xe0a878);
    var matCabelo = matProprio(CABELO);
    var matTronco = matProprio(VINHO);
    var matTroncoClaro = matProprio(0xa81c1e);
    var matManga = matProprio(VINHO);
    var matCapa = matProprio(VINHO_ESCURO, { side: THREE.DoubleSide });
    var matCinto = matProprio(COURO, { roughness: 0.65 });
    var matFaixa = matProprio(VINHO_ESCURO);
    var matOmbreira = matProprio(VINHO_ESCURO);
    var matBracelete = matProprio(COURO, { roughness: 0.65 });
    var matBota = matProprio(COURO, { roughness: 0.7 });
    var matOlho = matProprio(0x1a1210, { roughness: 0.35, flatShading: false });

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
      var coxa = peca(new THREE.CylinderGeometry(0.085, 0.07, 0.42, 8), util.mat(CALCA), 0, -0.20, 0);
      quadril.add(coxa);

      var joelho = new THREE.Group();
      joelho.position.set(0, -0.40, 0);
      var canela = peca(new THREE.CylinderGeometry(0.062, 0.052, 0.34, 8), util.mat(CALCA), 0, -0.16, 0);
      joelho.add(canela);
      // bota de couro com a ponta para a frente (+Z)
      var bota = peca(new THREE.BoxGeometry(0.13, 0.10, 0.27), matBota, 0, -0.375, 0.045);
      joelho.add(bota);
      var canoBota = peca(new THREE.CylinderGeometry(0.075, 0.068, 0.14, 8), matBota, 0, -0.30, 0);
      joelho.add(canoBota);
      quadril.add(joelho);

      corpo.add(quadril);
      return { quadril: quadril, joelho: joelho, bota: bota, canoBota: canoBota };
    }
    var pernaE = criarPerna(-1);
    var pernaD = criarPerna(1);

    /* ---------- tronco: túnica vinho, cinto, capa, espada nas costas ---------- */
    var tronco = new THREE.Group();
    tronco.position.y = 0.82;
    corpo.add(tronco);

    var tunica = peca(
      new THREE.CylinderGeometry(0.205, 0.285, 0.56, 10),
      matTronco, 0, 0.27, 0
    );
    tronco.add(tunica);

    // peito levemente mais claro para dar volume
    var peito = peca(
      new THREE.CylinderGeometry(0.215, 0.235, 0.30, 10),
      matTroncoClaro, 0, 0.40, 0
    );
    tronco.add(peito);

    // cinto com fivela dourada
    var cinto = peca(new THREE.CylinderGeometry(0.272, 0.282, 0.09, 10), matCinto, 0, 0.10, 0);
    tronco.add(cinto);
    var fivela = peca(new THREE.BoxGeometry(0.11, 0.075, 0.03), util.mat(DOURADO, { roughness: 0.35, metalness: 0.7 }), 0, 0.10, 0.275);
    tronco.add(fivela);

    // faixa diagonal no peito
    var faixa = peca(new THREE.BoxGeometry(0.09, 0.52, 0.02), matFaixa, 0.02, 0.38, 0.225);
    faixa.rotation.z = 0.65;
    tronco.add(faixa);

    // capa nas costas (pivô nos ombros, balança ao andar)
    var capa = new THREE.Group();
    capa.position.set(0, 0.54, -0.20);
    var tecidoCapa = peca(
      new THREE.BoxGeometry(0.46, 0.78, 0.035),
      matCapa, 0, -0.38, -0.03
    );
    capa.add(tecidoCapa);
    tronco.add(capa);

    // espada cruzada nas costas, por cima da capa
    var espada = new THREE.Group();
    espada.position.set(0.05, 0.34, -0.30);
    espada.rotation.z = 0.62;
    espada.rotation.x = 0.10;
    var lamina = peca(new THREE.BoxGeometry(0.055, 0.62, 0.016),
      util.mat(METAL, { roughness: 0.3, metalness: 0.85 }), 0, -0.36, 0);
    espada.add(lamina);
    var ponta = peca(new THREE.ConeGeometry(0.04, 0.12, 4),
      util.mat(METAL, { roughness: 0.3, metalness: 0.85 }), 0, -0.72, 0);
    ponta.rotation.x = Math.PI;
    ponta.scale.z = 0.3;
    espada.add(ponta);
    var guarda = peca(new THREE.BoxGeometry(0.20, 0.035, 0.045),
      util.mat(DOURADO, { roughness: 0.35, metalness: 0.7 }), 0, -0.03, 0);
    espada.add(guarda);
    var cabo = peca(new THREE.CylinderGeometry(0.026, 0.026, 0.17, 8), util.mat(COURO), 0, 0.075, 0);
    espada.add(cabo);
    var pomo = peca(new THREE.SphereGeometry(0.04, 8, 8),
      util.mat(VERMELHO, { roughness: 0.3, emissive: 0x550000 }), 0, 0.18, 0);
    espada.add(pomo);
    tronco.add(espada);

    /* ---------- braços (pivô no ombro) ---------- */
    function criarBraco(lado) {
      var ombro = new THREE.Group();
      ombro.position.set(0.27 * lado, 0.50, 0); // y absoluto ≈ 1,32

      var ombreira = peca(new THREE.SphereGeometry(0.115, 10, 8), matOmbreira, 0.015 * lado, 0.01, 0);
      ombreira.scale.y = 0.82;
      ombro.add(ombreira);

      var manga = peca(new THREE.CylinderGeometry(0.082, 0.066, 0.30, 8), matManga, 0.02 * lado, -0.17, 0);
      ombro.add(manga);
      var antebraco = peca(new THREE.CylinderGeometry(0.055, 0.048, 0.26, 8), matPele, 0.025 * lado, -0.43, 0);
      ombro.add(antebraco);
      // bracelete de couro
      var bracelete = peca(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 8), matBracelete, 0.025 * lado, -0.50, 0);
      ombro.add(bracelete);
      var mao = peca(new THREE.SphereGeometry(0.062, 9, 8), matPele, 0.025 * lado, -0.60, 0);
      mao.scale.y = 1.15;
      ombro.add(mao);

      tronco.add(ombro);
      return { ombro: ombro, ombreira: ombreira, manga: manga, bracelete: bracelete };
    }
    var bracoE = criarBraco(-1);
    var bracoD = criarBraco(1);

    /* ---------- cabeça ---------- */
    var cabeca = new THREE.Group();
    cabeca.position.y = 0.58; // y absoluto ≈ 1,40 (base do pescoço)
    tronco.add(cabeca);

    var pescoco = peca(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 8), matPele, 0, 0.02, 0);
    cabeca.add(pescoco);
    // lenço vermelho no pescoço
    var lenco = peca(new THREE.TorusGeometry(0.105, 0.045, 8, 14), util.mat(VERMELHO), 0, 0.045, 0);
    lenco.rotation.x = Math.PI / 2;
    cabeca.add(lenco);

    var rosto = peca(new THREE.SphereGeometry(0.185, 18, 14), matPele, 0, 0.20, 0);
    rosto.scale.set(0.94, 1.04, 0.98);
    cabeca.add(rosto); // topo ≈ 1,40 + 0,20 + 0,19 = 1,79 com cabelo; rosto até ~1,72

    // cabelo: calota deslocada para trás + franja
    var cabelo = peca(new THREE.SphereGeometry(0.195, 16, 12), matCabelo, 0, 0.245, -0.035);
    cabelo.scale.set(0.98, 0.92, 1.0);
    cabeca.add(cabelo);
    var franja = peca(new THREE.BoxGeometry(0.30, 0.09, 0.10), matCabelo, 0, 0.345, 0.115);
    franja.rotation.x = 0.35;
    cabeca.add(franja);

    // faixa vinho na testa com nó atrás
    var faixaTesta = peca(new THREE.TorusGeometry(0.183, 0.032, 8, 20), util.mat(VINHO), 0, 0.30, -0.01);
    faixaTesta.rotation.x = Math.PI / 2 - 0.16;
    faixaTesta.scale.set(0.96, 1.0, 1.0);
    cabeca.add(faixaTesta);

    // olhos e nariz (frente = +Z)
    var olhos = [], sobrancelhas = [], orelhasBase = [];
    [-1, 1].forEach(function (lado) {
      var olho = peca(new THREE.SphereGeometry(0.021, 8, 8), matOlho, 0.066 * lado, 0.205, 0.168);
      cabeca.add(olho);
      olhos.push(olho);
      var sobrancelha = peca(new THREE.BoxGeometry(0.055, 0.014, 0.014), matCabelo, 0.066 * lado, 0.255, 0.172);
      sobrancelha.rotation.z = -0.12 * lado;
      cabeca.add(sobrancelha);
      sobrancelhas.push(sobrancelha);
      var orelha = peca(new THREE.SphereGeometry(0.038, 8, 8), matPele, 0.172 * lado, 0.19, 0);
      orelha.scale.set(0.55, 1, 0.8);
      cabeca.add(orelha);
      orelhasBase.push(orelha);
    });
    var nariz = peca(new THREE.ConeGeometry(0.024, 0.055, 6), matNariz, 0, 0.155, 0.185);
    nariz.rotation.x = Math.PI / 2;
    cabeca.add(nariz);

    /* ================================================================
       APARÊNCIA — raça, classe, cores e escala (aplicarAparencia)
       ================================================================ */
    var RACAS = ['humano', 'anao', 'elfo', 'halfling', 'draconato', 'gnomo',
      'meio-elfo', 'meio-orc', 'tiefling'];
    var LARGURA_RACA = {
      anao: 1.25, 'meio-orc': 1.3, draconato: 1.2,
      elfo: 0.88, 'meio-elfo': 0.88, gnomo: 0.88
    };
    var PESO_REF = {
      halfling: 20, gnomo: 20, anao: 75, elfo: 55, 'meio-elfo': 70,
      humano: 80, tiefling: 80, draconato: 125, 'meio-orc': 105
    };
    /* Ancestral dracônico -> cor da escama (chaves com/sem acento). */
    var ANCESTRAL_COR = {
      negro: 0x23232a, preto: 0x23232a, azul: 0x2456a8, latao: 0xb08a3e,
      'latão': 0xb08a3e, bronze: 0x9a6a34, cobre: 0xb05a2e,
      dourado: 0xd8a820, ouro: 0xd8a820, prata: 0xc8ccd4, prateado: 0xc8ccd4,
      verde: 0x2e7a3a, vermelho: 0xb02a1e, branco: 0xe4e8ec
    };
    /* Roupa/capa por classe. capa: null = sem capa. ombreira: padrao|metal|pele|oculta */
    var CLASSE_VISUAL = {
      guerreiro:  { tronco: 0x6a7078, metal: 0.6,  rugoso: 0.45, capa: VINHO_ESCURO, faixa: VINHO,    ombreira: 'metal' },
      paladino:   { tronco: 0xd8dce2, metal: 0.75, rugoso: 0.3,  capa: 0xe8e0cc,     faixa: DOURADO,  ombreira: 'metal' },
      barbaro:    { tronco: null,     metal: 0,    rugoso: 0.7,  capa: null,         faixa: COURO,    ombreira: 'pele' },
      mago:       { tronco: 0x4a1440, metal: 0,    rugoso: 0.9,  capa: 0x2e0a2e,     faixa: DOURADO,  ombreira: 'padrao' },
      feiticeiro: { tronco: 0xa81c2e, metal: 0.05, rugoso: 0.6,  capa: VINHO_ESCURO, faixa: DOURADO,  ombreira: 'padrao' },
      bruxo:      { tronco: 0x241428, metal: 0,    rugoso: 0.9,  capa: 0x120a18,     faixa: 0x5a2a7a, ombreira: 'padrao' },
      clerigo:    { tronco: 0x8a8f98, metal: 0.55, rugoso: 0.45, capa: VINHO_ESCURO, faixa: VINHO,    ombreira: 'metal' },
      druida:     { tronco: 0x4a5a2e, metal: 0,    rugoso: 0.95, capa: 0x3a2e1a,     faixa: COURO,    ombreira: 'padrao' },
      ladino:     { tronco: 0x2e2620, metal: 0,    rugoso: 0.8,  capa: 0x1c1814,     faixa: 0x171310, ombreira: 'padrao' },
      patrulheiro:{ tronco: 0x2e4a2e, metal: 0,    rugoso: 0.9,  capa: 0x1e3620,     faixa: COURO,    ombreira: 'padrao' },
      bardo:      { tronco: 0x146a6a, metal: 0,    rugoso: 0.7,  capa: VINHO_ESCURO, faixa: VERMELHO, ombreira: 'padrao' },
      monge:      { tronco: 0xd8c8a8, metal: 0,    rugoso: 0.95, capa: null,         faixa: 0xe07a1e, ombreira: 'oculta' }
    };

    var gruposAcessorios = []; // todos os grupos removíveis atuais
    var caudaAtual = null;     // balança no animar
    var orbeFlutuante = null;  // { grupo, yBase } — flutua no animar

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

    /* Grupo de acessório removível: um por pai (cabeça, tronco, braços),
       todos com o mesmo nome ('acessoriosRaca' / 'acessoriosClasse'). */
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
        // descarta só as geometrias; materiais são cacheados (util.mat)
        // ou próprios compartilhados (pele/cabelo) — nunca descartar.
        g.traverse(function (obj) {
          if (obj.geometry && obj.geometry.dispose) obj.geometry.dispose();
        });
      });
      gruposAcessorios = [];
      caudaAtual = null;
      orbeFlutuante = null;
    }

    /* ---------- construtores de peças de acessório ---------- */
    function caixa(pai, w, h, d, material, x, y, z) {
      var m = peca(new THREE.BoxGeometry(w, h, d), material, x, y, z);
      pai.add(m); return m;
    }
    function cilindro(pai, rTopo, rBase, h, material, x, y, z, seg) {
      var m = peca(new THREE.CylinderGeometry(rTopo, rBase, h, seg || 8), material, x, y, z);
      pai.add(m); return m;
    }
    function esfera(pai, r, material, x, y, z) {
      var m = peca(new THREE.SphereGeometry(r, 10, 8), material, x, y, z);
      pai.add(m); return m;
    }
    function cone(pai, r, h, material, x, y, z, seg) {
      var m = peca(new THREE.ConeGeometry(r, h, seg || 8), material, x, y, z);
      pai.add(m); return m;
    }
    function matMetal() { return util.mat(METAL, { roughness: 0.3, metalness: 0.85 }); }
    function matDourado() { return util.mat(DOURADO, { roughness: 0.35, metalness: 0.7 }); }
    function matBrilho(cor, emissivo) {
      return util.mat(cor, { roughness: 0.25, emissive: emissivo, emissiveIntensity: 0.9, flatShading: false });
    }

    function orelhasPontudas(pai, comprimento, inclinacao) {
      [-1, 1].forEach(function (lado) {
        var o = cone(pai, 0.045, comprimento, matPele, 0.185 * lado, 0.26, -0.01);
        o.rotation.z = -lado * inclinacao;
        o.scale.z = 0.55;
      });
      orelhasBase.forEach(function (o) { o.visible = false; });
    }

    function barba(pai, raio, comprimento, y) {
      var b = cone(pai, raio, comprimento, matCabelo, 0, y, 0.095, 10);
      b.rotation.x = Math.PI; // ponta para baixo, até o peito
      b.scale.z = 0.72;
      var bochechas = esfera(pai, raio * 0.92, matCabelo, 0, 0.10, 0.085);
      bochechas.scale.set(1.05, 0.8, 0.75);
      caixa(pai, 0.17, 0.05, 0.05, matCabelo, 0, 0.095, 0.165); // bigode
    }

    /* Cauda segmentada atrás do tronco; guarda referência p/ balançar. */
    function cauda(pai, segmentos, raio, comprimentoSeg, material, pontaSeta) {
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
        atual = seg;
      }
      var pontaCauda = cone(atual, raio * (pontaSeta ? 1.5 : 0.9),
        pontaSeta ? 0.14 : 0.12, material, 0, -comprimentoSeg - 0.05, 0, pontaSeta ? 4 : 8);
      pontaCauda.rotation.x = Math.PI;
      if (pontaSeta) pontaCauda.scale.z = 0.3;
      caudaAtual = raiz;
      return raiz;
    }

    function capuz(pai, cor) {
      var g = new THREE.Group();
      pai.add(g);
      var m = util.mat(cor);
      var calota = esfera(g, 0.215, m, 0, 0.24, -0.07);
      calota.scale.set(1, 1.06, 1);
      var pontaCapuz = cone(g, 0.09, 0.26, m, 0, 0.32, -0.25);
      pontaCapuz.rotation.x = -1.95; // ponta caída nas costas
      var aro = peca(new THREE.TorusGeometry(0.165, 0.034, 8, 18), m, 0, 0.21, 0.085);
      aro.scale.y = 1.12;
      g.add(aro);
      cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
      return g;
    }

    /* Arma na mão: grupo no punho, lâmina/haste para cima (+Y local). */
    function grupoMao(pai, lado) {
      var g = new THREE.Group();
      g.position.set(0.025 * lado, -0.60, 0);
      pai.add(g);
      return g;
    }
    function espadaMao(pai, lado, compLamina, corPomo) {
      var g = grupoMao(pai, lado);
      g.rotation.x = 0.12;
      cilindro(g, 0.024, 0.024, 0.16, util.mat(COURO), 0, 0, 0);
      esfera(g, 0.038, util.mat(corPomo, { roughness: 0.3, emissive: 0x330000 }), 0, -0.10, 0);
      caixa(g, 0.19, 0.032, 0.042, matDourado(), 0, 0.095, 0);
      caixa(g, 0.052, compLamina, 0.015, matMetal(), 0, 0.11 + compLamina / 2, 0);
      var p = cone(g, 0.037, 0.11, matMetal(), 0, 0.11 + compLamina + 0.05, 0, 4);
      p.scale.z = 0.3;
      return g;
    }
    function adagaMao(pai, lado) {
      var g = grupoMao(pai, lado);
      g.rotation.x = 0.35;
      cilindro(g, 0.02, 0.02, 0.11, util.mat(0x2a2018), 0, 0, 0);
      caixa(g, 0.11, 0.025, 0.035, matDourado(), 0, 0.065, 0);
      caixa(g, 0.04, 0.24, 0.012, matMetal(), 0, 0.20, 0);
      var p = cone(g, 0.028, 0.08, matMetal(), 0, 0.36, 0, 4);
      p.scale.z = 0.3;
      return g;
    }
    function escudoBraco(pai, corFundo, simbolo) {
      var g = new THREE.Group();
      g.position.set(-0.14, -0.44, 0.01); // braço esquerdo, face p/ fora (-X)
      pai.add(g);
      var disco = cilindro(g, 0.21, 0.21, 0.035, util.mat(corFundo, { roughness: 0.45, metalness: 0.55 }), 0, 0, 0, 18);
      disco.rotation.z = Math.PI / 2;
      var aro = peca(new THREE.TorusGeometry(0.21, 0.02, 8, 22), matMetal(), -0.012, 0, 0);
      aro.rotation.y = Math.PI / 2;
      g.add(aro);
      if (simbolo === 'cruz') {
        caixa(g, 0.02, 0.26, 0.07, matDourado(), -0.028, 0, 0);
        caixa(g, 0.02, 0.07, 0.20, matDourado(), -0.028, 0.03, 0);
      } else if (simbolo === 'sol') {
        var sol = cilindro(g, 0.075, 0.075, 0.02, matDourado(), -0.028, 0, 0, 12);
        sol.rotation.z = Math.PI / 2;
        caixa(g, 0.015, 0.30, 0.035, matDourado(), -0.024, 0, 0);
        caixa(g, 0.015, 0.035, 0.30, matDourado(), -0.024, 0, 0);
      } else { // emblema vinho
        var emblema = cilindro(g, 0.085, 0.085, 0.02, util.mat(VINHO, { roughness: 0.5 }), -0.028, 0, 0, 14);
        emblema.rotation.z = Math.PI / 2;
        esfera(g, 0.035, matDourado(), -0.04, 0, 0);
      }
      return g;
    }
    function grimorioMao(pai, corCapa) {
      var g = new THREE.Group();
      g.position.set(-0.07, -0.62, 0.09);
      g.rotation.set(-0.5, 0.25, 0.15);
      pai.add(g);
      caixa(g, 0.17, 0.23, 0.055, util.mat(corCapa, { roughness: 0.6 }), 0, 0, 0);
      caixa(g, 0.15, 0.21, 0.045, util.mat(0xe8dfc8, { roughness: 0.95 }), 0.012, 0, 0.008);
      caixa(g, 0.05, 0.05, 0.012, matDourado(), 0, 0.03, 0.035);
      return g;
    }
    function cajadoMao(pai, lado, tipo) {
      var g = grupoMao(pai, lado);
      g.rotation.x = 0.06;
      if (tipo === 'druida') {
        var baixo = cilindro(g, 0.026, 0.032, 0.75, util.mat(0x5a4028, { roughness: 0.95 }), 0, 0.05, 0);
        baixo.rotation.z = 0.06;
        var alto = cilindro(g, 0.02, 0.026, 0.62, util.mat(0x6a4a2e, { roughness: 0.95 }), 0.045, 0.68, 0);
        alto.rotation.z = -0.14; // torto
        esfera(g, 0.075, util.mat(0x4a7a2e), 0.09, 1.0, 0);
        esfera(g, 0.055, util.mat(0x5e9438), 0.02, 1.06, 0.04);
        esfera(g, 0.05, util.mat(0x3a6624), 0.15, 0.94, -0.03);
      } else { // mago: orbe brilhante na ponta
        cilindro(g, 0.024, 0.03, 1.3, util.mat(0x3a2a4a, { roughness: 0.7 }), 0, 0.35, 0);
        var garra = cone(g, 0.055, 0.12, matDourado(), 0, 1.02, 0);
        garra.rotation.x = Math.PI;
        esfera(g, 0.075, matBrilho(0xb04ae0, 0x6a1a9a), 0, 1.13, 0);
      }
      return g;
    }

    /* ---------- acessórios de raça ---------- */
    function montarRaca(cfg, corPele, corCabelo) {
      var cab = novoGrupoAcessorio('acessoriosRaca', cabeca);
      var cor = novoGrupoAcessorio('acessoriosRaca', tronco);
      var raca = cfg.raca, sub = cfg.subraca;

      if (raca === 'elfo') {
        orelhasPontudas(cab, sub === 'alto' ? 0.34 : 0.30, 0.85);
      } else if (raca === 'meio-elfo') {
        orelhasPontudas(cab, 0.16, 0.65);
      } else if (raca === 'gnomo') {
        orelhasPontudas(cab, 0.20, 0.75);
        nariz.scale.set(1.7, 1.5, 1.7); // nariz maior
        barba(cab, 0.125, 0.27, 0.0);   // barba curta
      } else if (raca === 'anao') {
        cabelo.scale.set(1.14, 1.05, 1.12); // cabelo mais volumoso
        barba(cab, 0.17, sub === 'colina' ? 0.58 : 0.48, -0.06);
      } else if (raca === 'halfling') {
        // pés grandes e descalços: bota vira pele, sem cano
        [pernaE, pernaD].forEach(function (p) {
          p.bota.scale.set(1.3, 0.8, 1.4);
          p.canoBota.visible = false;
        });
        definirCor(matBota, corPele);
        [-1, 1].forEach(function (lado) { // costeletas
          caixa(cab, 0.05, 0.15, 0.09, matCabelo, 0.165 * lado, 0.13, 0.03);
        });
      } else if (raca === 'draconato') {
        cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
        nariz.visible = false;
        orelhasBase.forEach(function (o) { o.visible = false; });
        // focinho afunilado + mandíbula + narinas
        caixa(cab, 0.17, 0.11, 0.20, matPele, 0, 0.135, 0.20);
        caixa(cab, 0.125, 0.085, 0.11, matPele, 0, 0.13, 0.325);
        caixa(cab, 0.135, 0.045, 0.19, matNariz, 0, 0.055, 0.20);
        [-1, 1].forEach(function (lado) {
          esfera(cab, 0.016, util.mat(0x1a1210), 0.035 * lado, 0.155, 0.375);
          var dente = cone(cab, 0.013, 0.045, util.mat(0xf2ead8), 0.055 * lado, 0.075, 0.33, 6);
          dente.rotation.x = Math.PI;
          // chifre varrido para trás
          var chifre = cone(cab, 0.042, 0.32, util.mat(0xe0d4b8, { roughness: 0.6 }),
            0.11 * lado, 0.37, -0.07);
          chifre.rotation.x = -1.12;
          chifre.rotation.z = lado * 0.22;
          // crista sobre o olho
          var cristaOlho = caixa(cab, 0.09, 0.03, 0.05, matPele, 0.07 * lado, 0.265, 0.145);
          cristaOlho.rotation.z = -0.25 * lado;
        });
        // crista central atrás da cabeça
        [0, 1, 2].forEach(function (i) {
          var espinho = cone(cab, 0.035 - i * 0.007, 0.16 - i * 0.03, matNariz,
            0, 0.36 - i * 0.09, -0.13 - i * 0.045);
          espinho.rotation.x = -0.9;
        });
        cauda(cor, 3, 0.075, 0.20, matPele, false); // cauda curta e grossa
      } else if (raca === 'meio-orc') {
        [-1, 1].forEach(function (lado) {
          cone(cab, 0.018, 0.075, util.mat(0xf2ead8), 0.06 * lado, 0.08, 0.16, 6); // presa
        });
        caixa(cab, 0.17, 0.08, 0.09, matPele, 0, 0.045, 0.115); // mandíbula pesada
        sobrancelhas.forEach(function (s, i) {
          s.scale.set(1.35, 2.4, 1.5);
          s.rotation.z = (i === 0 ? 1 : -1) * 0.28; // sobrancelha pesada/franzida
        });
      } else if (raca === 'tiefling') {
        orelhasPontudas(cab, 0.15, 0.7);
        var matChifre = util.mat(0x3a2e2a, { roughness: 0.55 });
        [-1, 1].forEach(function (lado) {
          // chifre curvo em 2 segmentos: sobe e curva para fora/frente
          var seg1 = cone(cab, 0.046, 0.21, matChifre, 0.125 * lado, 0.40, -0.01);
          seg1.rotation.z = -lado * 0.5;
          var seg2 = cone(cab, 0.031, 0.19, matChifre, 0.205 * lado, 0.495, 0.025);
          seg2.rotation.z = -lado * 1.15;
          seg2.rotation.x = 0.35;
        });
        cauda(cor, 4, 0.042, 0.21, matPele, true); // cauda longa, ponta de seta
      }
      // humano: nada. drow (subraca de elfo): só as cores.
    }

    /* ---------- kit de classe ---------- */
    function montarClasse(cfg) {
      var classe = cfg.classe;
      if (!classe) return; // visual atual: túnica vinho, capa, espada nas costas
      var cab = novoGrupoAcessorio('acessoriosClasse', cabeca);
      var cor = novoGrupoAcessorio('acessoriosClasse', tronco);
      var maoD = novoGrupoAcessorio('acessoriosClasse', bracoD.ombro);
      var maoE = novoGrupoAcessorio('acessoriosClasse', bracoE.ombro);

      if (classe === 'guerreiro') {
        espadaMao(maoD, 1, 0.55, VERMELHO);
        escudoBraco(maoE, 0x7a808a, 'vinho');
      } else if (classe === 'paladino') {
        espadaMao(maoD, 1, 0.72, DOURADO);
        escudoBraco(maoE, 0xd8dce2, 'cruz');
        var halo = peca(new THREE.TorusGeometry(0.13, 0.014, 8, 20), matDourado(), 0, 0.50, -0.02);
        halo.rotation.x = Math.PI / 2 - 0.25;
        cab.add(halo);
      } else if (classe === 'barbaro') {
        var g = grupoMao(maoD, 1);
        g.rotation.x = 0.10;
        cilindro(g, 0.028, 0.032, 0.98, util.mat(0x4a3018, { roughness: 0.9 }), 0, 0.22, 0);
        [-1, 1].forEach(function (lado) { // lâmina dupla
          var lam = cone(g, 0.16, 0.30, matMetal(), 0.16 * lado, 0.60, 0, 6);
          lam.rotation.z = -lado * Math.PI / 2;
          lam.scale.z = 0.22;
        });
        cone(g, 0.035, 0.14, matMetal(), 0, 0.76, 0, 6);
        [bracoE, bracoD].forEach(function (b) { // braceletes largos
          b.bracelete.scale.set(1.18, 2.1, 1.18);
        });
        faixa.scale.x = 1.7; // faixa de couro larga no peito nu
      } else if (classe === 'mago') {
        cajadoMao(maoD, 1, 'mago');
        grimorioMao(maoE, 0x4a1440);
        var aba = cilindro(cab, 0.27, 0.29, 0.03, util.mat(0x4a1440), 0, 0.37, 0, 16);
        aba.rotation.z = 0.05;
        var chapeu = cone(cab, 0.175, 0.46, util.mat(0x5a1a4e), 0.01, 0.60, -0.01, 12);
        chapeu.rotation.z = 0.10;
        var pontaChapeu = cone(cab, 0.07, 0.20, util.mat(0x5a1a4e), 0.09, 0.83, -0.01, 10);
        pontaChapeu.rotation.z = 0.85; // ponta dobrada
        var banda = cilindro(cab, 0.182, 0.188, 0.06, util.mat(VINHO), 0, 0.40, 0, 14);
        banda.rotation.z = 0.05;
        cabelo.visible = false; franja.visible = false; faixaTesta.visible = false;
      } else if (classe === 'feiticeiro') {
        var orbe = new THREE.Group();
        orbe.position.set(-0.025, -0.80, 0.07); // flutua sobre a mão esquerda
        maoE.add(orbe);
        esfera(orbe, 0.07, matBrilho(0xe0342f, 0x8a0f0f), 0, 0, 0);
        var anel = peca(new THREE.TorusGeometry(0.095, 0.012, 8, 20), matDourado(), 0, 0, 0);
        anel.rotation.x = Math.PI / 2.6;
        orbe.add(anel);
        orbeFlutuante = { grupo: orbe, yBase: -0.80 };
      } else if (classe === 'bruxo') {
        grimorioMao(maoE, 0x241428);
        capuz(cab, 0x1c1024);
        var foco = new THREE.Group();
        foco.position.set(0.025, -0.76, 0.06);
        maoD.add(foco);
        esfera(foco, 0.042, matBrilho(0x9a4ae0, 0x4a1a7a), 0, 0, 0);
        orbeFlutuante = { grupo: foco, yBase: -0.76 };
      } else if (classe === 'clerigo') {
        var m = grupoMao(maoD, 1);
        cilindro(m, 0.024, 0.024, 0.44, util.mat(COURO), 0, 0.10, 0);
        esfera(m, 0.085, matMetal(), 0, 0.40, 0);
        [0, 1, 2, 3].forEach(function (i) {
          var ang = i * Math.PI / 2;
          var cravo = cone(m, 0.028, 0.09, matMetal(),
            Math.cos(ang) * 0.09, 0.40, Math.sin(ang) * 0.09, 6);
          cravo.rotation.z = -Math.PI / 2;
          cravo.rotation.y = -ang;
        });
        escudoBraco(maoE, 0x8a8f98, 'sol');
        var simbolo = cilindro(cor, 0.055, 0.055, 0.018,
          matBrilho(DOURADO, 0x6a4a10), 0, 0.42, 0.235, 14);
        simbolo.rotation.x = Math.PI / 2; // símbolo sagrado no peito
      } else if (classe === 'druida') {
        cajadoMao(maoD, 1, 'druida');
        var coroa = peca(new THREE.TorusGeometry(0.175, 0.028, 8, 18),
          util.mat(0x4a7a2e), 0, 0.335, -0.01);
        coroa.rotation.x = Math.PI / 2 - 0.14;
        cab.add(coroa);
        [-0.12, 0, 0.12].forEach(function (x) {
          var folha = esfera(cab, 0.045, util.mat(0x5e9438), x, 0.40, 0.10);
          folha.scale.set(1, 1.5, 0.45);
          folha.rotation.z = -x * 2.2;
        });
        faixaTesta.visible = false;
      } else if (classe === 'ladino') {
        adagaMao(maoD, 1);
        adagaMao(maoE, -1);
        capuz(cab, 0x2a211a);
      } else if (classe === 'patrulheiro') {
        capuz(cab, 0x2e4a2e);
        // arco nas costas + corda
        var arco = new THREE.Group();
        arco.position.set(0.04, 0.36, -0.30);
        arco.rotation.z = 0.5;
        cor.add(arco);
        var curva = peca(new THREE.TorusGeometry(0.36, 0.021, 8, 22, Math.PI * 1.05),
          util.mat(0x5a3a22, { roughness: 0.85 }), 0, 0, 0);
        curva.rotation.z = -Math.PI * 0.525;
        arco.add(curva);
        var corda = cilindro(arco, 0.006, 0.006, 0.68, util.mat(0xd8d0bc), -0.20, 0, 0, 5);
        corda.rotation.z = 0.0;
        [-1, 1].forEach(function (lado) { // lâminas curtas na cintura
          var bainha = caixa(cor, 0.045, 0.26, 0.03, util.mat(COURO),
            0.26 * lado, 0.02, 0.10);
          bainha.rotation.z = lado * 0.35;
          caixa(cor, 0.035, 0.07, 0.025, matDourado(), 0.215 * lado, 0.16, 0.10);
        });
      } else if (classe === 'bardo') {
        // alaúde nas costas, diagonal como a espada
        var alaude = new THREE.Group();
        alaude.position.set(0.05, 0.34, -0.30);
        alaude.rotation.z = 0.62;
        cor.add(alaude);
        var corpoAlaude = esfera(alaude, 0.17, util.mat(0x9a6a34, { roughness: 0.65 }), 0, -0.22, 0);
        corpoAlaude.scale.set(1, 1.25, 0.42);
        var boca = cilindro(alaude, 0.05, 0.05, 0.02, util.mat(0x2a1a0e), 0, -0.18, -0.065, 12);
        boca.rotation.x = Math.PI / 2;
        var bracoAlaude = caixa(alaude, 0.055, 0.42, 0.035, util.mat(0x5a3a22), 0, 0.16, 0);
        bracoAlaude.rotation.x = 0.06;
        caixa(alaude, 0.075, 0.11, 0.04, util.mat(0x4a2e18), 0, 0.41, -0.015);
        // chapéu com pena
        cilindro(cab, 0.24, 0.26, 0.028, util.mat(0x146a6a), 0, 0.40, 0, 16);
        cilindro(cab, 0.155, 0.17, 0.15, util.mat(0x0f5252), 0, 0.48, 0, 14);
        var pena = cone(cab, 0.035, 0.26, util.mat(VERMELHO), 0.16, 0.60, -0.02, 6);
        pena.rotation.z = -0.45;
        pena.scale.z = 0.35;
        faixaTesta.visible = false;
      } else if (classe === 'monge') {
        cinto.scale.y = 1.9; // faixa laranja larga na cintura
        [bracoE, bracoD].forEach(function (b, idx) {
          b.bracelete.visible = false;
          var contas = novoGrupoAcessorio('acessoriosClasse', b.ombro);
          for (var i = 0; i < 6; i++) {
            var ang = i * Math.PI / 3;
            esfera(contas, 0.021, util.mat(0x6a3a1a, { roughness: 0.55 }),
              0.025 * (idx === 0 ? -1 : 1) + Math.cos(ang) * 0.058,
              -0.50, Math.sin(ang) * 0.058);
          }
        });
      }
    }

    /* ---------- aplicarAparencia(cfg) ---------- */
    function aplicarAparencia(cfg) {
      cfg = cfg || {};
      var raca = RACAS.indexOf(cfg.raca) >= 0 ? cfg.raca : 'humano';
      var classe = CLASSE_VISUAL[cfg.classe] ? cfg.classe : null;
      var subraca = cfg.subraca || null;
      var normalizado = {
        raca: raca, subraca: subraca, ancestral: cfg.ancestral || null,
        classe: classe,
        altura: (typeof cfg.altura === 'number' && cfg.altura > 0) ? cfg.altura : 1.70,
        peso: (typeof cfg.peso === 'number' && cfg.peso > 0) ? cfg.peso : null,
        corPele: corValida(cfg.corPele), corCabelo: corValida(cfg.corCabelo),
        corEscama: corValida(cfg.corEscama)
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
      definirCor(matNariz, clarear(corPele, 0.88));
      definirCor(matCabelo, corCabelo);
      definirCor(matBota, COURO);
      if (raca === 'draconato' || raca === 'tiefling') {
        definirCor(matOlho, raca === 'draconato' ? 0xf0c020 : 0xd02020);
        definirEmissivo(matOlho, raca === 'draconato' ? 0x5a4400 : 0x550000, 0.7);
      } else {
        definirCor(matOlho, 0x1a1210);
        definirEmissivo(matOlho, 0x000000, 0);
      }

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
      cabelo.scale.set(0.98, 0.92, 1.0);
      nariz.visible = true; nariz.scale.set(1, 1, 1);
      orelhasBase.forEach(function (o) { o.visible = true; });
      sobrancelhas.forEach(function (s, i) {
        s.scale.set(1, 1, 1);
        s.rotation.z = (i === 0 ? 1 : -1) * 0.12;
      });
      [pernaE, pernaD].forEach(function (p) {
        p.bota.scale.set(1, 1, 1);
        p.canoBota.visible = true;
      });
      capa.visible = true;
      espada.visible = !classe; // kit de classe substitui a espada das costas
      cinto.scale.y = 1;
      faixa.scale.x = 1;
      [bracoE, bracoD].forEach(function (b) {
        b.bracelete.visible = true;
        b.bracelete.scale.set(1, 1, 1);
        b.ombreira.visible = true;
        b.ombreira.scale.set(1, 0.82, 1);
      });

      /* roupa do tronco / manga / capa / ombreira por classe */
      var visual = classe ? CLASSE_VISUAL[classe] : null;
      var corTronco = visual ? (visual.tronco === null ? corPele : visual.tronco) : VINHO;
      definirCor(matTronco, corTronco);
      definirCor(matTroncoClaro, clarear(corTronco, 1.18));
      definirCor(matManga, classe === 'barbaro' ? corPele : corTronco);
      matTronco.metalness = visual ? visual.metal : 0;
      matTronco.roughness = visual ? visual.rugoso : 0.85;
      matTroncoClaro.metalness = matTronco.metalness;
      matTroncoClaro.roughness = matTronco.roughness;
      definirCor(matFaixa, visual ? visual.faixa : VINHO_ESCURO);
      definirCor(matCinto, classe === 'monge' ? 0xe07a1e : COURO);
      if (visual && visual.capa === null) capa.visible = false;
      else definirCor(matCapa, visual ? visual.capa : VINHO_ESCURO);
      var tipoOmbreira = visual ? visual.ombreira : 'padrao';
      [bracoE, bracoD].forEach(function (b) {
        if (tipoOmbreira === 'oculta') b.ombreira.visible = false;
        else if (tipoOmbreira === 'metal') b.ombreira.scale.set(1.35, 1.1, 1.35);
        else if (tipoOmbreira === 'pele') b.ombreira.scale.set(0.85, 0.7, 0.85);
      });
      definirCor(matOmbreira,
        tipoOmbreira === 'metal' ? 0x9aa0a8
        : tipoOmbreira === 'pele' ? corPele : VINHO_ESCURO);
      matOmbreira.metalness = tipoOmbreira === 'metal' ? 0.7 : 0;
      matOmbreira.roughness = tipoOmbreira === 'metal' ? 0.4 : 0.85;
      definirCor(matBracelete, COURO);

      montarRaca(normalizado, corPele, corCabelo);
      montarClasse(normalizado);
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

      // corpo: quique da passada, inclinação ao correr, respiração parado
      corpo.position.y = Math.abs(Math.cos(fase)) * 0.055 * amplitude + respiracao * 0.008 * parado;
      corpo.rotation.y = Math.sin(fase) * 0.07 * amplitude;
      tronco.rotation.x = 0.05 * amplitude + 0.10 * amplitude * amplitude - 0.06 * pulo;
      tronco.rotation.z = Math.sin(fase) * 0.035 * amplitude;
      peito.scale.y = 1 + respiracao * 0.02 * parado;
      cabeca.rotation.y = Math.sin(t * 0.45) * 0.10 * parado;
      cabeca.rotation.x = -0.05 * amplitude + Math.sin(t * 1.7 + 0.6) * 0.02 * parado;
      capa.rotation.x = 0.10 + amplitude * 0.38 + Math.sin(fase * 1.0) * 0.05 * amplitude + pulo * 0.35;
      espada.rotation.x = 0.10 + amplitude * 0.06;

      // cauda balança de leve; orbe/foco flutua sobre a mão
      if (caudaAtual) {
        caudaAtual.rotation.y = Math.sin(t * 2.1) * 0.14 + Math.sin(fase) * 0.10 * amplitude;
        caudaAtual.rotation.x = Math.sin(t * 1.6) * 0.05;
      }
      if (orbeFlutuante) {
        orbeFlutuante.grupo.position.y =
          orbeFlutuante.yBase + Math.sin(t * 2.6) * 0.03;
        orbeFlutuante.grupo.rotation.y = t * 1.4;
      }
    }

    grupo.scale.setScalar(0.94); // altura final ≈ 1,7
    animar(0, 0, false);
    return { grupo: grupo, animar: animar, aplicarAparencia: aplicarAparencia };
  };
})();
