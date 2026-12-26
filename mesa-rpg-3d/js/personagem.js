/* personagem.js — bonequinho estilizado de primitivas (~1,7 de altura).
   Contrato: window.criarPersonagem(THREE, util) -> { grupo, animar(velocidade, t, noAr) }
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
      var bota = peca(new THREE.BoxGeometry(0.13, 0.10, 0.27), util.mat(COURO, { roughness: 0.7 }), 0, -0.375, 0.045);
      joelho.add(bota);
      var canoBota = peca(new THREE.CylinderGeometry(0.075, 0.068, 0.14, 8), util.mat(COURO, { roughness: 0.7 }), 0, -0.30, 0);
      joelho.add(canoBota);
      quadril.add(joelho);

      corpo.add(quadril);
      return { quadril: quadril, joelho: joelho };
    }
    var pernaE = criarPerna(-1);
    var pernaD = criarPerna(1);

    /* ---------- tronco: túnica vinho, cinto, capa, espada nas costas ---------- */
    var tronco = new THREE.Group();
    tronco.position.y = 0.82;
    corpo.add(tronco);

    var tunica = peca(
      new THREE.CylinderGeometry(0.205, 0.285, 0.56, 10),
      util.mat(VINHO), 0, 0.27, 0
    );
    tronco.add(tunica);

    // peito levemente mais claro para dar volume
    var peito = peca(
      new THREE.CylinderGeometry(0.215, 0.235, 0.30, 10),
      util.mat(0xa81c1e), 0, 0.40, 0
    );
    tronco.add(peito);

    // cinto com fivela dourada
    var cinto = peca(new THREE.CylinderGeometry(0.272, 0.282, 0.09, 10), util.mat(COURO, { roughness: 0.65 }), 0, 0.10, 0);
    tronco.add(cinto);
    var fivela = peca(new THREE.BoxGeometry(0.11, 0.075, 0.03), util.mat(DOURADO, { roughness: 0.35, metalness: 0.7 }), 0, 0.10, 0.275);
    tronco.add(fivela);

    // faixa diagonal no peito
    var faixa = peca(new THREE.BoxGeometry(0.09, 0.52, 0.02), util.mat(VINHO_ESCURO), 0.02, 0.38, 0.225);
    faixa.rotation.z = 0.65;
    tronco.add(faixa);

    // capa nas costas (pivô nos ombros, balança ao andar)
    var capa = new THREE.Group();
    capa.position.set(0, 0.54, -0.20);
    var tecidoCapa = peca(
      new THREE.BoxGeometry(0.46, 0.78, 0.035),
      util.mat(VINHO_ESCURO, { side: THREE.DoubleSide }), 0, -0.38, -0.03
    );
    capa.add(tecidoCapa);
    tronco.add(capa);

    // espada cruzada nas costas, por cima da capa
    var espada = new THREE.Group();
    espada.position.set(0.05, 0.34, -0.30);
    espada.rotation.z = 0.62;
    espada.rotation.x = 0.10;
    var lamina = peca(new THREE.BoxGeometry(0.055, 0.62, 0.016),
      util.mat(0xc8ccd4, { roughness: 0.3, metalness: 0.85 }), 0, -0.36, 0);
    espada.add(lamina);
    var ponta = peca(new THREE.ConeGeometry(0.04, 0.12, 4),
      util.mat(0xc8ccd4, { roughness: 0.3, metalness: 0.85 }), 0, -0.72, 0);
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

      var ombreira = peca(new THREE.SphereGeometry(0.115, 10, 8), util.mat(VINHO_ESCURO), 0.015 * lado, 0.01, 0);
      ombreira.scale.y = 0.82;
      ombro.add(ombreira);

      var manga = peca(new THREE.CylinderGeometry(0.082, 0.066, 0.30, 8), util.mat(VINHO), 0.02 * lado, -0.17, 0);
      ombro.add(manga);
      var antebraco = peca(new THREE.CylinderGeometry(0.055, 0.048, 0.26, 8), util.mat(PELE), 0.025 * lado, -0.43, 0);
      ombro.add(antebraco);
      // bracelete de couro
      var bracelete = peca(new THREE.CylinderGeometry(0.062, 0.062, 0.07, 8), util.mat(COURO, { roughness: 0.65 }), 0.025 * lado, -0.50, 0);
      ombro.add(bracelete);
      var mao = peca(new THREE.SphereGeometry(0.062, 9, 8), util.mat(PELE), 0.025 * lado, -0.60, 0);
      mao.scale.y = 1.15;
      ombro.add(mao);

      tronco.add(ombro);
      return ombro;
    }
    var bracoE = criarBraco(-1);
    var bracoD = criarBraco(1);

    /* ---------- cabeça ---------- */
    var cabeca = new THREE.Group();
    cabeca.position.y = 0.58; // y absoluto ≈ 1,40 (base do pescoço)
    tronco.add(cabeca);

    var pescoco = peca(new THREE.CylinderGeometry(0.065, 0.075, 0.10, 8), util.mat(PELE), 0, 0.02, 0);
    cabeca.add(pescoco);
    // lenço vermelho no pescoço
    var lenco = peca(new THREE.TorusGeometry(0.105, 0.045, 8, 14), util.mat(VERMELHO), 0, 0.045, 0);
    lenco.rotation.x = Math.PI / 2;
    cabeca.add(lenco);

    var rosto = peca(new THREE.SphereGeometry(0.185, 18, 14), util.mat(PELE, { roughness: 0.65, flatShading: false }), 0, 0.20, 0);
    rosto.scale.set(0.94, 1.04, 0.98);
    cabeca.add(rosto); // topo ≈ 1,40 + 0,20 + 0,19 = 1,79 com cabelo; rosto até ~1,72

    // cabelo: calota deslocada para trás + franja
    var cabelo = peca(new THREE.SphereGeometry(0.195, 16, 12), util.mat(CABELO), 0, 0.245, -0.035);
    cabelo.scale.set(0.98, 0.92, 1.0);
    cabeca.add(cabelo);
    var franja = peca(new THREE.BoxGeometry(0.30, 0.09, 0.10), util.mat(CABELO), 0, 0.345, 0.115);
    franja.rotation.x = 0.35;
    cabeca.add(franja);

    // faixa vinho na testa com nó atrás
    var faixaTesta = peca(new THREE.TorusGeometry(0.183, 0.032, 8, 20), util.mat(VINHO), 0, 0.30, -0.01);
    faixaTesta.rotation.x = Math.PI / 2 - 0.16;
    faixaTesta.scale.set(0.96, 1.0, 1.0);
    cabeca.add(faixaTesta);

    // olhos e nariz (frente = +Z)
    [-1, 1].forEach(function (lado) {
      var olho = peca(new THREE.SphereGeometry(0.021, 8, 8),
        util.mat(0x1a1210, { roughness: 0.35, flatShading: false }), 0.066 * lado, 0.205, 0.168);
      cabeca.add(olho);
      var sobrancelha = peca(new THREE.BoxGeometry(0.055, 0.014, 0.014), util.mat(CABELO), 0.066 * lado, 0.255, 0.172);
      sobrancelha.rotation.z = -0.12 * lado;
      cabeca.add(sobrancelha);
      var orelha = peca(new THREE.SphereGeometry(0.038, 8, 8), util.mat(PELE), 0.172 * lado, 0.19, 0);
      orelha.scale.set(0.55, 1, 0.8);
      cabeca.add(orelha);
    });
    var nariz = peca(new THREE.ConeGeometry(0.024, 0.055, 6), util.mat(0xe0a878), 0, 0.155, 0.185);
    nariz.rotation.x = Math.PI / 2;
    cabeca.add(nariz);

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
      bracoE.rotation.x = misturar(balancoBraco, -0.35, pulo);
      bracoD.rotation.x = misturar(-balancoBraco, -0.35, pulo);
      var abertura = 0.13 + respiracao * 0.02 * parado;
      bracoE.rotation.z = -misturar(abertura, 2.35, pulo);
      bracoD.rotation.z = misturar(abertura, 2.35, pulo);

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
    }

    grupo.scale.setScalar(0.94); // altura final ≈ 1,7
    animar(0, 0, false);
    return { grupo: grupo, animar: animar };
  };
})();
