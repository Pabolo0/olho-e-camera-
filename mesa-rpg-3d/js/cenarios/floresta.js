// Cenário: Floresta Sussurrante — floresta mágica de fim de tarde, bem maior:
// miolo original (spawn, caminho, clareira dos cogumelos e lago nas mesmas
// coordenadas, altura ≈ 0) cercado por rio com ponte de tronco, ruína,
// acampamento abandonado, árvore gigante oca, colina-mirante e clareiras novas.
// O limite é natural: anel de montanhas + mata fechada em volta do raio
// jogável (contem recuado ~0,35m da barreira visível).
// Sem assets externos: tudo é geometria primitiva + textura desenhada em canvas.
// A distribuição usa semente fixa, então a cena nasce igual em toda sessão
// (caminho, spawn e clareiras sempre livres).
window.CENARIOS = window.CENARIOS || {};

window.CENARIOS['floresta'] = {
  nome: 'Floresta',
  construir: function (THREE, util) {
    var grupo = new THREE.Group();
    var colisores = [];
    var animados = {
      copas: [],        // { grupo, fase, forca, x, z }
      borboletas: [],   // { grupo, asaE, asaD, centro, raio, altura, velocidade, fase }
      aneisLago: [],    // { mesh, fase }
      raios: [],        // { mesh, material, opacidade, fase, x, z }
      lanternas: [],    // { material, fase }
      cogumelosBrilho: [], // materiais emissivos pulsantes
      brilhosNovos: [], // { material, base, fase, x, z } cristal da ruína / árvore oca
      rio: null,        // { textura, material }
      fumaca: null      // { geo, base } fumaça fraca da fogueira apagada
    };

    // ---------- aleatório com semente (cena estável) ----------
    var semente = 987654321;
    function rng() {
      semente |= 0; semente = (semente + 0x6D2B79F5) | 0;
      var t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    function faixa(min, max) { return min + rng() * (max - min); }
    function escolherLocal(lista) { return lista[Math.floor(rng() * lista.length)]; }

    // ---------- geografia da cena ----------
    var SPAWN = { x: 0, z: 10 };
    var CLAREIRA = { x: 0, z: -8 };          // cogumelos gigantes
    var LAGO = { x: 13.5, z: 3.5, rx: 4.6, rz: 3.4 };
    var TRONCO_CAIDO = { x: -10, z: 5 };
    var RAIO_JOGAVEL = 44.65;                // contem; barreira visível em ~45,6+
    // Lugares novos, fora do miolo original (raio 26).
    var RUINA = { x: 18, z: -34 };
    var ACAMPAMENTO = { x: -30, z: 24 };
    var ARVORE_OCA = { x: 34, z: 18, raio: 3.15 };
    var MIRANTE = { x: -35, z: 0 };
    var CLAREIRA_SE = { x: 24, z: 30 };      // clareira das flores, sudeste
    var CLAREIRA_NO = { x: -26, z: -16 };    // clareira a caminho do vau
    // Caminho de terra sinuoso, do sul (entrada) ao norte, passando
    // pelo spawn e pela clareira dos cogumelos (pontos originais preservados;
    // só as pontas foram estendidas até a mata fechada / além do rio).
    var CAMINHO = [
      { x: 4.4, z: 45 }, { x: 3.2, z: 38 }, { x: 1.6, z: 24 }, { x: 0, z: 12 },
      { x: -1.8, z: 3 }, { x: 0, z: -8 }, { x: 2.6, z: -18 },
      { x: 1.2, z: -38 }, { x: 0.6, z: -45 }
    ];

    // Rio sinuoso atravessando a floresta de oeste a leste, ao norte.
    // A linha central é função de x; a distância usa |z - centro| (a inclinação
    // da curva é pequena, então a aproximação é boa e barata).
    function centroRio(x) {
      return -28 + 2.4 * Math.sin(x * 0.065 - 0.2) + Math.sin(x * 0.15 + 1.2);
    }
    function distRio(x, z) { return Math.abs(z - centroRio(x)); }
    var PONTE = { x: 2.0, z: centroRio(2.0), meioComp: 4.4 };   // tronco caído sobre o rio, no caminho
    var VAU = { x: -24, z: centroRio(-24) };                     // trecho raso p/ atravessar a pé

    // Trilhas secundárias (terra batida) ligando os lugares novos.
    var TRILHAS = [
      // ponte -> ruína (margem norte)
      [{ x: 1.8, z: -32 }, { x: 9, z: -33.5 }, { x: 15, z: -34 }, { x: 17.2, z: -34 }],
      // margem norte: vau -> ponte (fecha o circuito)
      [{ x: VAU.x - 0.5, z: -34.5 }, { x: -16, z: -35 }, { x: -6, z: -34 }, { x: 1.8, z: -32 }],
      // clareira NO -> vau -> margem norte
      [{ x: -22, z: 1.5 }, { x: -25, z: -8 }, { x: CLAREIRA_NO.x, z: CLAREIRA_NO.z },
       { x: -25, z: -23 }, { x: VAU.x, z: VAU.z }, { x: VAU.x - 0.5, z: -34.5 }],
      // tronco caído -> mirante
      [{ x: -13, z: 3 }, { x: -22, z: 1.5 }, { x: -30, z: 0.5 }, { x: MIRANTE.x + 0.5, z: MIRANTE.z }],
      // spawn -> acampamento
      [{ x: -3, z: 13 }, { x: -12, z: 17 }, { x: -21, z: 21 }, { x: -27.5, z: 23.2 }],
      // lago -> árvore oca (boca virada para o centro)
      [{ x: 19, z: 9 }, { x: 25, z: 13 }, { x: 30.6, z: 16.2 }],
      // caminho sul -> clareira das flores
      [{ x: 5, z: 15 }, { x: 14, z: 22 }, { x: 21, z: 28 }, { x: CLAREIRA_SE.x, z: CLAREIRA_SE.z }]
    ];

    function distSegmento(px, pz, a, b) {
      var dx = b.x - a.x, dz = b.z - a.z;
      var comp2 = dx * dx + dz * dz;
      var t = comp2 === 0 ? 0 : ((px - a.x) * dx + (pz - a.z) * dz) / comp2;
      t = Math.max(0, Math.min(1, t));
      var qx = a.x + t * dx, qz = a.z + t * dz;
      return Math.hypot(px - qx, pz - qz);
    }
    function distCaminho(x, z) {
      var menor = Infinity;
      for (var i = 0; i < CAMINHO.length - 1; i++) {
        menor = Math.min(menor, distSegmento(x, z, CAMINHO[i], CAMINHO[i + 1]));
      }
      return menor;
    }
    function distTrilhas(x, z) {
      var menor = distCaminho(x, z);
      for (var t = 0; t < TRILHAS.length; t++) {
        var trilha = TRILHAS[t];
        for (var i = 0; i < trilha.length - 1; i++) {
          menor = Math.min(menor, distSegmento(x, z, trilha[i], trilha[i + 1]));
        }
      }
      return menor;
    }
    function dist(x, z, p) { return Math.hypot(x - p.x, z - p.z); }

    // ---------- altura do solo (terreno visual segue a mesma função) ----------
    function suave(a, b, x) {
      var t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    }
    // Colinas suaves (gaussianas baixas) só fora do miolo original.
    var COLINAS = [
      { x: MIRANTE.x, z: MIRANTE.z, amp: 2.4, sigma: 9 },   // colina do mirante
      { x: 32, z: -16, amp: 1.4, sigma: 10 },
      { x: 26, z: 34, amp: 1.3, sigma: 9 },
      { x: -18, z: 36, amp: 1.1, sigma: 9 },
      { x: 38, z: 4, amp: 1.2, sigma: 8 },
      { x: 36, z: -34, amp: 1.6, sigma: 9 },
      { x: -38, z: -30, amp: 1.3, sigma: 9 }
    ];
    // Discos achatados: lugares com props assentados (altura ≈ 0 no miolo
    // das clareiras/ruína/acampamento/árvore, relevo só em volta).
    var ACHATAR = [
      { x: RUINA.x, z: RUINA.z, ri: 6.5, ro: 10.5 },
      { x: ACAMPAMENTO.x, z: ACAMPAMENTO.z, ri: 5.5, ro: 9 },
      { x: ARVORE_OCA.x, z: ARVORE_OCA.z, ri: 5, ro: 8.5 },
      { x: CLAREIRA_SE.x, z: CLAREIRA_SE.z, ri: 5, ro: 8.5 },
      { x: CLAREIRA_NO.x, z: CLAREIRA_NO.z, ri: 5, ro: 8.5 }
    ];
    function alturaTerreno(x, z) {
      var r = Math.hypot(x, z);
      var h = 0;
      for (var i = 0; i < COLINAS.length; i++) {
        var c = COLINAS[i];
        var dx = x - c.x, dz = z - c.z;
        h += c.amp * Math.exp(-(dx * dx + dz * dz) / (2 * c.sigma * c.sigma));
      }
      // Miolo original plano (props antigos em y=0 não flutuam nem afundam),
      // margens do rio planas e discos dos lugares novos achatados.
      var fator = suave(25, 33, r);
      fator = Math.min(fator, suave(3.4, 8.5, distRio(x, z)));
      for (var a = 0; a < ACHATAR.length; a++) {
        var d = ACHATAR[a];
        fator = Math.min(fator, suave(d.ri, d.ro, Math.hypot(x - d.x, z - d.z)));
      }
      h *= fator;
      // Leito do rio: mergulha ~0,45m (no vau, só ~0,18m: molha o pé).
      var dRio = distRio(x, z);
      if (dRio < 3.4) {
        var perfil = 0.5 + 0.5 * Math.cos(Math.PI * Math.min(dRio, 3.2) / 3.2);
        var dxVau = x - VAU.x;
        var profundidade = 0.45 - 0.27 * Math.exp(-(dxVau * dxVau) / (2 * 2.2 * 2.2));
        h = h * (1 - perfil) - profundidade * perfil;
      }
      // Saia das montanhas além da barreira (o chão sobe até o anel de pedra).
      h += suave(46, 57, r) * 7;
      return h;
    }
    // Altura pisável: terreno + dorso do tronco-ponte numa faixa estreita.
    // yRef decide o andar: quem vem da margem/dorso pisa no tronco; quem já
    // está no leito (yRef baixo) passa por baixo, na água.
    function alturaEm(x, z, yRef) {
      var base = alturaTerreno(x, z);
      var dx = Math.abs(x - PONTE.x);
      var dz = z - PONTE.z;
      if (dx < 1.2 && Math.abs(dz) < PONTE.meioComp && (yRef === undefined || yRef > -0.12)) {
        var t = (dz + PONTE.meioComp) / (PONTE.meioComp * 2);
        var dorso = 0.78 * Math.pow(Math.sin(Math.PI * t), 0.75);
        var mistura = 1 - suave(0.48, 1.15, dx);
        var alvo = Math.max(base, dorso);
        return base + (alvo - base) * mistura;
      }
      return base;
    }
    // Área andável: disco até a mata fechada/montanhas (barreira visível
    // começa em ~45,6, ou seja ~0,35m além do corpo do jogador na borda).
    // O interior da árvore oca está dentro do disco, então já está incluído.
    function contem(x, z) {
      return Math.hypot(x, z) <= RAIO_JOGAVEL;
    }

    // Ponto livre para plantar/espalhar: longe do caminho e das trilhas, do
    // spawn, das clareiras, do lago, do rio e dos lugares novos.
    var BLOQUEIOS = [
      { x: RUINA.x, z: RUINA.z, r: 6.8 },
      { x: ACAMPAMENTO.x, z: ACAMPAMENTO.z, r: 5.6 },
      { x: ARVORE_OCA.x, z: ARVORE_OCA.z, r: 5.4 },
      { x: MIRANTE.x, z: MIRANTE.z, r: 3.4 },
      { x: CLAREIRA_SE.x, z: CLAREIRA_SE.z, r: 4.6 },
      { x: CLAREIRA_NO.x, z: CLAREIRA_NO.z, r: 4.6 },
      { x: PONTE.x, z: PONTE.z, r: 3.2 }
    ];
    function lugarLivre(x, z, margemCaminho) {
      if (Math.hypot(x, z) > RAIO_JOGAVEL - 0.6) return false;
      if (distTrilhas(x, z) < margemCaminho) return false;
      if (dist(x, z, SPAWN) < 4.5) return false;
      if (dist(x, z, CLAREIRA) < 5.4) return false;
      if (distRio(x, z) < 3.8) return false;
      var ex = (x - LAGO.x) / (LAGO.rx + 1.2), ez = (z - LAGO.z) / (LAGO.rz + 1.2);
      if (ex * ex + ez * ez < 1) return false;
      for (var i = 0; i < BLOQUEIOS.length; i++) {
        if (Math.hypot(x - BLOQUEIOS[i].x, z - BLOQUEIOS[i].z) < BLOQUEIOS[i].r) return false;
      }
      return true;
    }

    // ---------- geometrias e materiais compartilhados ----------
    var geoTronco = new THREE.CylinderGeometry(0.62, 1, 1, 7);   // afunilado, escala por árvore
    var geoCopa = new THREE.IcosahedronGeometry(1, 0);
    var geoCone = new THREE.ConeGeometry(1, 1, 8);
    var geoPedra = new THREE.DodecahedronGeometry(1, 0);
    var geoEsfera = new THREE.SphereGeometry(1, 10, 8);
    var geoGalho = new THREE.CylinderGeometry(0.35, 0.6, 1, 5);

    var VERDES_COPA = [0x3e7d32, 0x4c9141, 0x2f6b2e, 0x5da24a, 0x6fae4e, 0x35705a];
    var VERDES_PINHEIRO = [0x1f5138, 0x265c3e, 0x1a4630];
    var ROSAS_FLOR = [0xf2a7c3, 0xef8fb5, 0xf7c3d9];
    var TRONCOS = [0x6b4a2f, 0x7a5636, 0x5d3f28];

    function sombra(mesh, projetar, receber) {
      mesh.castShadow = !!projetar;
      mesh.receiveShadow = !!receber;
      return mesh;
    }

    // ---------- luz de fim de tarde ----------
    var sol = new THREE.DirectionalLight(0xffb36b, 2.1);
    sol.position.set(-42, 32, 15); // sol baixo, vindo do oeste
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 2048);
    sol.shadow.camera.left = -54;
    sol.shadow.camera.right = 54;
    sol.shadow.camera.top = 54;
    sol.shadow.camera.bottom = -54;
    sol.shadow.camera.near = 1;
    sol.shadow.camera.far = 140;
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.03;
    grupo.add(sol);
    grupo.add(sol.target);

    var ambiente = new THREE.HemisphereLight(0xbfe0f2, 0x4a7a3a, 0.85);
    grupo.add(ambiente);

    // Brilho quente pontual na clareira e na entrada (lanternas).
    function luzQuente(x, y, z, intensidade) {
      var luz = new THREE.PointLight(0xffc37a, intensidade, 11, 1.8);
      luz.position.set(x, y, z);
      grupo.add(luz);
      return luz;
    }
    var luzClareira = luzQuente(CLAREIRA.x, 2.4, CLAREIRA.z, 14);
    var luzEntrada = luzQuente(2.5, 2.2, 7.6, 9);
    // Brilho frio dos cogumelos dentro da árvore oca.
    var luzArvoreOca = new THREE.PointLight(0x7fe8d8, 10, 10, 1.8);
    luzArvoreOca.position.set(ARVORE_OCA.x, alturaTerreno(ARVORE_OCA.x, ARVORE_OCA.z) + 2.2, ARVORE_OCA.z);
    grupo.add(luzArvoreOca);

    // ---------- chão com textura pintada ----------
    var RAIO_CHAO = 59;
    var texturaChao = util.texturaCanvas(2048, 2048, function (ctx, w, h) {
      var W = w || 2048, H = h || 2048;
      function px(x) { return (x / (RAIO_CHAO * 2) + 0.5) * W; }
      function pz(z) { return (z / (RAIO_CHAO * 2) + 0.5) * H; }
      function escala(v) { return v / (RAIO_CHAO * 2) * W; }

      // Base: verde que escurece rumo à mata fechada da borda.
      var grad = ctx.createRadialGradient(W / 2, H / 2, escala(4), W / 2, H / 2, escala(RAIO_CHAO));
      grad.addColorStop(0, '#5d9c46');
      grad.addColorStop(0.42, '#4c8a3c');
      grad.addColorStop(0.72, '#386636');
      grad.addColorStop(1, '#24492a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Manchas de grama em vários tons.
      var tons = ['#67a84e', '#558f3e', '#71b356', '#47803a', '#7fae4a', '#3f7a38'];
      for (var i = 0; i < 1700; i++) {
        ctx.fillStyle = tons[Math.floor(rng() * tons.length)];
        ctx.globalAlpha = faixa(0.12, 0.4);
        ctx.beginPath();
        ctx.ellipse(rng() * W, rng() * H, faixa(6, 42), faixa(4, 22), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Clareira dos cogumelos: terra macia com musgo.
      ctx.fillStyle = '#7a9a4e';
      ctx.beginPath();
      ctx.ellipse(px(CLAREIRA.x), pz(CLAREIRA.z), escala(5.2), escala(5.2), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a6f45';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(px(CLAREIRA.x), pz(CLAREIRA.z), escala(3.4), escala(3.4), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      // Clareiras novas e chão dos lugares novos.
      function discoChao(p, raio, cor, alfa) {
        ctx.fillStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.beginPath();
        ctx.ellipse(px(p.x), pz(p.z), escala(raio), escala(raio), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      discoChao(CLAREIRA_SE, 5.2, '#7fae4a', 0.85);
      discoChao(CLAREIRA_SE, 3.6, '#8fbf57', 0.7);
      discoChao(CLAREIRA_NO, 5.2, '#749c4a', 0.85);
      discoChao(RUINA, 7.2, '#7d8a68', 0.9);        // terra e pedra velha
      discoChao(RUINA, 5.4, '#8a8f7a', 0.75);
      discoChao(ACAMPAMENTO, 5.6, '#8a6f45', 0.8);  // terra batida do acampamento
      discoChao(ACAMPAMENTO, 3.8, '#9a7a4e', 0.7);
      discoChao(ARVORE_OCA, 5.6, '#4a6b38', 0.9);   // musgo escuro em volta da árvore
      discoChao(MIRANTE, 4.2, '#8d9299', 0.55);     // topo rochoso da colina

      // Rio: faixa de areia, margem molhada e leito de pedra/areia escura
      // (a água animada é um mesh por cima, seguindo a mesma curva).
      function tracarRio(largura, cor, alfa) {
        ctx.strokeStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.lineWidth = escala(largura);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        for (var rx = -RAIO_CHAO; rx <= RAIO_CHAO; rx += 2) {
          if (rx === -RAIO_CHAO) ctx.moveTo(px(rx), pz(centroRio(rx)));
          else ctx.lineTo(px(rx), pz(centroRio(rx)));
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      tracarRio(8.2, '#c9b083', 0.95);
      tracarRio(6.2, '#a98f5f', 0.95);
      tracarRio(4.8, '#77643f', 1);

      // Trilhas secundárias de terra batida.
      function tracarTrilha(trilha, largura, cor, alfa) {
        ctx.strokeStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.lineWidth = escala(largura);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px(trilha[0].x), pz(trilha[0].z));
        for (var j = 1; j < trilha.length - 1; j++) {
          var mx = (trilha[j].x + trilha[j + 1].x) / 2;
          var mz = (trilha[j].z + trilha[j + 1].z) / 2;
          ctx.quadraticCurveTo(px(trilha[j].x), pz(trilha[j].z), px(mx), pz(mz));
        }
        ctx.lineTo(px(trilha[trilha.length - 1].x), pz(trilha[trilha.length - 1].z));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      for (var tt = 0; tt < TRILHAS.length; tt++) {
        tracarTrilha(TRILHAS[tt], 2.0, '#7a5f3a', 0.75);
        tracarTrilha(TRILHAS[tt], 1.35, '#a8895a', 0.9);
      }

      // Margem de areia do lago (a água é um mesh por cima).
      ctx.fillStyle = '#c9b083';
      ctx.beginPath();
      ctx.ellipse(px(LAGO.x), pz(LAGO.z), escala(LAGO.rx + 0.9), escala(LAGO.rz + 0.9), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b39a68';
      ctx.beginPath();
      ctx.ellipse(px(LAGO.x), pz(LAGO.z), escala(LAGO.rx + 0.35), escala(LAGO.rz + 0.35), 0, 0, Math.PI * 2);
      ctx.fill();

      // Caminho de terra sinuoso: borda escura, miolo claro, pedrinhas.
      function tracarCaminho(largura, cor, alfa) {
        ctx.strokeStyle = cor;
        ctx.globalAlpha = alfa;
        ctx.lineWidth = escala(largura);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(px(CAMINHO[0].x), pz(CAMINHO[0].z));
        for (var j = 1; j < CAMINHO.length - 1; j++) {
          var mx = (CAMINHO[j].x + CAMINHO[j + 1].x) / 2;
          var mz = (CAMINHO[j].z + CAMINHO[j + 1].z) / 2;
          ctx.quadraticCurveTo(px(CAMINHO[j].x), pz(CAMINHO[j].z), px(mx), pz(mz));
        }
        ctx.lineTo(px(CAMINHO[CAMINHO.length - 1].x), pz(CAMINHO[CAMINHO.length - 1].z));
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      tracarCaminho(3.1, '#6e5636', 0.9);
      tracarCaminho(2.5, '#9a7a4e', 1);
      tracarCaminho(1.7, '#b08d5a', 1);
      tracarCaminho(0.8, '#c2a06e', 0.7);

      // Pedrinhas e torrões espalhados pelo caminho.
      for (var k = 0; k < 260; k++) {
        var seg = Math.floor(rng() * (CAMINHO.length - 1));
        var t = rng();
        var cx = CAMINHO[seg].x + (CAMINHO[seg + 1].x - CAMINHO[seg].x) * t + faixa(-1.1, 1.1);
        var cz = CAMINHO[seg].z + (CAMINHO[seg + 1].z - CAMINHO[seg].z) * t + faixa(-1.1, 1.1);
        ctx.fillStyle = rng() < 0.5 ? '#8a6f45' : '#cbb086';
        ctx.globalAlpha = faixa(0.35, 0.8);
        ctx.beginPath();
        ctx.ellipse(px(cx), pz(cz), faixa(1.5, 4.5), faixa(1, 3), rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Fios de grama desenhados (detalhe fino por cima de tudo).
      ctx.strokeStyle = '#6fae4e';
      ctx.lineWidth = 1.4;
      for (var g = 0; g < 3200; g++) {
        var gx = rng() * W, gy = rng() * H;
        ctx.globalAlpha = faixa(0.25, 0.65);
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + faixa(-3, 3), gy - faixa(3, 8));
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
    if (texturaChao && THREE.SRGBColorSpace) texturaChao.colorSpace = THREE.SRGBColorSpace;

    // Chão deslocado pela mesma alturaTerreno que o jogador pisa
    // (colinas, leito do rio e saia das montanhas de verdade, sem truque).
    var geoChao = new THREE.PlaneGeometry(RAIO_CHAO * 2, RAIO_CHAO * 2, 148, 148);
    geoChao.rotateX(-Math.PI / 2);
    var posChao = geoChao.attributes.position;
    for (var v = 0; v < posChao.count; v++) {
      posChao.setY(v, alturaTerreno(posChao.getX(v), posChao.getZ(v)));
    }
    geoChao.computeVertexNormals();
    var chao = new THREE.Mesh(
      geoChao,
      new THREE.MeshStandardMaterial({ map: texturaChao, roughness: 1, metalness: 0, flatShading: true })
    );
    chao.receiveShadow = true;
    grupo.add(chao);

    // Tapete escuro até o horizonte, para a borda do plano não aparecer.
    var horizonte = new THREE.Mesh(
      new THREE.CircleGeometry(150, 32),
      util.mat(0x24492a, { roughness: 1 })
    );
    horizonte.rotation.x = -Math.PI / 2;
    horizonte.position.y = -0.08;
    grupo.add(horizonte);

    // ---------- árvores ----------
    var arvoresPlantadas = []; // {x, z} para não amontoar

    function copaFolhosa(pai, alturaBase, tamanho, florida) {
      var copa = new THREE.Group();
      copa.position.y = alturaBase;
      var bolas = 3;
      for (var i = 0; i < bolas; i++) {
        var cor = florida && i === 0 ? escolherLocal(ROSAS_FLOR) : escolherLocal(VERDES_COPA);
        if (florida && i > 0 && rng() < 0.45) cor = escolherLocal(ROSAS_FLOR);
        var bola = new THREE.Mesh(geoCopa, util.mat(cor, { roughness: 0.95 }));
        var r = tamanho * (i === 0 ? faixa(1.05, 1.3) : faixa(0.65, 0.9));
        bola.scale.set(r, r * faixa(0.82, 0.95), r);
        bola.position.set(
          i === 0 ? 0 : faixa(-0.85, 0.85) * tamanho,
          i === 0 ? tamanho * 0.55 : faixa(0.1, 0.75) * tamanho,
          i === 0 ? 0 : faixa(-0.85, 0.85) * tamanho
        );
        bola.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
        sombra(bola, true, false);
        copa.add(bola);
      }
      pai.add(copa);
      animados.copas.push({
        grupo: copa, fase: rng() * Math.PI * 2, forca: faixa(0.012, 0.026),
        x: pai.position.x, z: pai.position.z
      });
      return copa;
    }

    function plantarArvore(x, z, escalaGeral, tipoForcado) {
      var arvore = new THREE.Group();
      arvore.position.set(x, alturaTerreno(x, z) - 0.08, z);
      arvore.rotation.y = rng() * Math.PI * 2;
      var sorteio = rng();
      var tipo = tipoForcado || (sorteio < 0.34 ? 'pinheiro' : (sorteio < 0.48 ? 'florida' : 'folhosa'));
      var raioTronco = faixa(0.26, 0.42) * escalaGeral;

      if (tipo === 'pinheiro') {
        var alturaTroncoP = faixa(1.6, 2.4) * escalaGeral;
        var troncoP = new THREE.Mesh(geoTronco, util.mat(escolherLocal(TRONCOS), { roughness: 1 }));
        troncoP.scale.set(raioTronco, alturaTroncoP, raioTronco);
        troncoP.position.y = alturaTroncoP / 2;
        sombra(troncoP, true, true);
        arvore.add(troncoP);

        var copaP = new THREE.Group();
        copaP.position.y = alturaTroncoP * 0.8;
        var corP = escolherLocal(VERDES_PINHEIRO);
        var andares = 3;
        for (var i = 0; i < andares; i++) {
          var cone = new THREE.Mesh(geoCone, util.mat(corP, { roughness: 0.95 }));
          var rCone = (1.55 - i * 0.38) * escalaGeral;
          var hCone = 2.1 * escalaGeral;
          cone.scale.set(rCone, hCone, rCone);
          cone.position.y = i * 1.15 * escalaGeral + hCone / 2;
          cone.rotation.y = rng() * Math.PI;
          sombra(cone, true, false);
          copaP.add(cone);
        }
        arvore.add(copaP);
        animados.copas.push({ grupo: copaP, fase: rng() * Math.PI * 2, forca: 0.008, x: x, z: z });
      } else {
        var alturaTronco = faixa(2.4, 3.6) * escalaGeral;
        var corTronco = tipo === 'florida' && rng() < 0.5 ? 0xd8cfc0 : escolherLocal(TRONCOS);
        var tronco = new THREE.Mesh(geoTronco, util.mat(corTronco, { roughness: 1 }));
        tronco.scale.set(raioTronco, alturaTronco, raioTronco);
        tronco.position.y = alturaTronco / 2;
        tronco.rotation.z = faixa(-0.05, 0.05);
        sombra(tronco, true, true);
        arvore.add(tronco);

        // Dois galhos subindo para dentro da copa.
        for (var g = 0; g < 2; g++) {
          var galho = new THREE.Mesh(geoGalho, util.mat(corTronco, { roughness: 1 }));
          var compGalho = faixa(1.1, 1.6) * escalaGeral;
          galho.scale.set(raioTronco * 0.55, compGalho, raioTronco * 0.55);
          galho.position.set((g === 0 ? -1 : 1) * 0.35 * escalaGeral, alturaTronco * 0.92, faixa(-0.2, 0.2));
          galho.rotation.z = (g === 0 ? 1 : -1) * faixa(0.55, 0.85);
          sombra(galho, true, false);
          arvore.add(galho);
        }

        copaFolhosa(arvore, alturaTronco, faixa(1.35, 1.8) * escalaGeral, tipo === 'florida');
      }

      grupo.add(arvore);
      arvoresPlantadas.push({ x: x, z: z });
      // Colisor só para troncos que o jogador pode alcançar.
      if (Math.hypot(x, z) < RAIO_JOGAVEL) {
        colisores.push({ x: x, z: z, raio: raioTronco + 0.32 });
      }
    }

    // Árvores da área jogável, sem bloquear caminho/spawn/clareira/lago.
    var plantadas = 0, tentativas = 0;
    while (plantadas < 30 && tentativas < 900) {
      tentativas++;
      var ang = rng() * Math.PI * 2;
      var raioPos = 5 + Math.pow(rng(), 0.8) * 21.5; // 5..26,5
      var ax = Math.cos(ang) * raioPos, az = Math.sin(ang) * raioPos;
      if (!lugarLivre(ax, az, 3.6)) continue;
      var perto = false;
      for (var i = 0; i < arvoresPlantadas.length; i++) {
        if (dist(ax, az, arvoresPlantadas[i]) < 3.4) { perto = true; break; }
      }
      if (perto) continue;
      plantarArvore(ax, az, faixa(0.9, 1.25));
      plantadas++;
    }

    // ---------- mata nova instanciada + limite natural ----------
    // Árvores da área expandida e do anel de barreira vão em 3 InstancedMesh
    // (tronco, copa folhosa, cones de pinheiro) para segurar a performance.
    var dummy = new THREE.Object3D();
    var corTmp = new THREE.Color();
    var mataSpecs = []; // { x, z, escala, pinheiro, florida }

    // Mata jogável fora do miolo (com colisor, sem bloquear trilhas/lugares).
    var mataPlantadas = 0, mataTentativas = 0;
    while (mataPlantadas < 115 && mataTentativas < 6000) {
      mataTentativas++;
      var angM = rng() * Math.PI * 2;
      var raioM = 26.5 + Math.sqrt(rng()) * 17.2; // 26,5..43,7
      var mx = Math.cos(angM) * raioM, mz = Math.sin(angM) * raioM;
      if (!lugarLivre(mx, mz, 3.1)) continue;
      var pertoM = false;
      for (var im = 0; im < arvoresPlantadas.length; im++) {
        if (dist(mx, mz, arvoresPlantadas[im]) < 3.1) { pertoM = true; break; }
      }
      if (pertoM) continue;
      var escM = faixa(0.95, 1.45);
      mataSpecs.push({
        x: mx, z: mz, escala: escM,
        pinheiro: rng() < 0.38, florida: rng() < 0.16
      });
      arvoresPlantadas.push({ x: mx, z: mz });
      colisores.push({ x: mx, z: mz, raio: 0.34 * escM + 0.32 });
      mataPlantadas++;
    }

    // Mata fechada da barreira: duas fileiras densas logo além do contem
    // (troncos a partir de ~45,6), sem colisor — quem segura é o contem,
    // encostado na barreira visível.
    for (var bf = 0; bf < 95; bf++) {
      var angF = (bf / 95) * Math.PI * 2 + faixa(-0.03, 0.03);
      var raioF = faixa(45.9, 47.4);
      mataSpecs.push({
        x: Math.cos(angF) * raioF, z: Math.sin(angF) * raioF,
        escala: faixa(1.35, 1.85), pinheiro: rng() < 0.5, florida: false
      });
    }
    for (var bs = 0; bs < 75; bs++) {
      var angS = (bs / 75) * Math.PI * 2 + faixa(-0.04, 0.04);
      var raioS = faixa(48.2, 50.5);
      mataSpecs.push({
        x: Math.cos(angS) * raioS, z: Math.sin(angS) * raioS,
        escala: faixa(1.6, 2.15), pinheiro: rng() < 0.55, florida: false
      });
    }

    (function construirMataInstanciada() {
      var nTroncos = mataSpecs.length;
      var nCopas = 0, nCones = 0;
      mataSpecs.forEach(function (s) {
        if (s.pinheiro) nCones += 3; else nCopas += 2;
      });
      var troncos = new THREE.InstancedMesh(geoTronco, util.mat(0xffffff, { roughness: 1 }), nTroncos);
      var copas = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.95 }), nCopas);
      var cones = new THREE.InstancedMesh(geoCone, util.mat(0xffffff, { roughness: 0.95 }), nCones);
      var iTronco = 0, iCopa = 0, iCone = 0;
      mataSpecs.forEach(function (s) {
        var baseY = alturaTerreno(s.x, s.z) - 0.12;
        var raioTronco = faixa(0.27, 0.4) * s.escala;
        var alturaTronco = (s.pinheiro ? faixa(1.7, 2.3) : faixa(2.5, 3.5)) * s.escala;
        dummy.position.set(s.x, baseY + alturaTronco / 2, s.z);
        dummy.rotation.set(faixa(-0.03, 0.03), rng() * Math.PI * 2, faixa(-0.03, 0.03));
        dummy.scale.set(raioTronco, alturaTronco, raioTronco);
        dummy.updateMatrix();
        troncos.setMatrixAt(iTronco, dummy.matrix);
        troncos.setColorAt(iTronco, corTmp.setHex(escolherLocal(TRONCOS)));
        iTronco++;
        if (s.pinheiro) {
          var corP = escolherLocal(VERDES_PINHEIRO);
          for (var a = 0; a < 3; a++) {
            var rCone = (1.6 - a * 0.4) * s.escala;
            var hCone = 2.2 * s.escala;
            dummy.position.set(s.x, baseY + alturaTronco * 0.8 + a * 1.2 * s.escala + hCone / 2, s.z);
            dummy.rotation.set(0, rng() * Math.PI, 0);
            dummy.scale.set(rCone, hCone, rCone);
            dummy.updateMatrix();
            cones.setMatrixAt(iCone, dummy.matrix);
            cones.setColorAt(iCone, corTmp.setHex(corP));
            iCone++;
          }
        } else {
          var tamCopa = faixa(1.4, 1.85) * s.escala;
          for (var bIdx = 0; bIdx < 2; bIdx++) {
            var cor = (s.florida && (bIdx === 0 || rng() < 0.5))
              ? escolherLocal(ROSAS_FLOR) : escolherLocal(VERDES_COPA);
            var rBola = tamCopa * (bIdx === 0 ? faixa(1.05, 1.3) : faixa(0.7, 0.95));
            dummy.position.set(
              s.x + (bIdx === 0 ? 0 : faixa(-0.9, 0.9) * tamCopa),
              baseY + alturaTronco + (bIdx === 0 ? tamCopa * 0.55 : faixa(0.1, 0.7) * tamCopa),
              s.z + (bIdx === 0 ? 0 : faixa(-0.9, 0.9) * tamCopa)
            );
            dummy.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
            dummy.scale.set(rBola, rBola * faixa(0.82, 0.95), rBola);
            dummy.updateMatrix();
            copas.setMatrixAt(iCopa, dummy.matrix);
            copas.setColorAt(iCopa, corTmp.setHex(cor));
            iCopa++;
          }
        }
      });
      [troncos, copas, cones].forEach(function (mesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        grupo.add(mesh);
      });
    })();

    // Anel de montanhas/rochas atrás da mata fechada, visível de dentro.
    (function montanhas() {
      var geoMontanha = new THREE.ConeGeometry(1, 1, 7);
      var qtd = 46;
      var montes = new THREE.InstancedMesh(geoMontanha, util.mat(0xffffff, { roughness: 1 }), qtd);
      for (var i = 0; i < qtd; i++) {
        var ang = (i / qtd) * Math.PI * 2 + faixa(-0.05, 0.05);
        var raioPos = faixa(49.5, 55);
        var x = Math.cos(ang) * raioPos, z = Math.sin(ang) * raioPos;
        var hMonte = faixa(8, 15);
        var rMonte = faixa(5, 8.5);
        dummy.position.set(x, alturaTerreno(x, z) + hMonte / 2 - 1.6, z);
        dummy.rotation.set(0, rng() * Math.PI * 2, 0);
        dummy.scale.set(rMonte, hMonte, rMonte * faixa(0.8, 1.1));
        dummy.updateMatrix();
        montes.setMatrixAt(i, dummy.matrix);
        montes.setColorAt(i, corTmp.setHex(escolherLocal([0x5d6b5e, 0x4c5f52, 0x6b7a66, 0x54655a])));
      }
      if (montes.instanceColor) montes.instanceColor.needsUpdate = true;
      grupo.add(montes);

      // Rochas grandes tapando onde o rio some na mata (leste e oeste).
      [45.6, -45.6].forEach(function (x) {
        var z = centroRio(x);
        for (var k = 0; k < 5; k++) {
          var pedra = new THREE.Mesh(geoPedra, util.mat(0x6f7a72, { roughness: 1 }));
          var s = faixa(1.1, 2.0);
          var px2 = x + faixa(-0.8, 0.8), pz2 = z + (k - 2) * 1.5 + faixa(-0.4, 0.4);
          pedra.scale.set(s, s * faixa(0.8, 1.15), s);
          pedra.position.set(px2, alturaTerreno(px2, pz2) + s * 0.4, pz2);
          pedra.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
          sombra(pedra, true, true);
          grupo.add(pedra);
          var musgo = new THREE.Mesh(geoCopa, util.mat(0x4c8a3c, { roughness: 1 }));
          musgo.scale.set(s * 0.6, s * 0.22, s * 0.55);
          musgo.position.set(px2, alturaTerreno(px2, pz2) + s * 1.05, pz2);
          grupo.add(musgo);
        }
      });
    })();

    // Silhuetas distantes para profundidade além das montanhas.
    for (var d = 0; d < 16; d++) {
      var angD = (d / 16) * Math.PI * 2 + faixa(-0.15, 0.15);
      var raioD = faixa(64, 80);
      var silhueta = new THREE.Mesh(geoCone, util.mat(0x24492e, { roughness: 1 }));
      var hSil = faixa(13, 20);
      silhueta.scale.set(faixa(5, 8), hSil, faixa(5, 8));
      silhueta.position.set(Math.cos(angD) * raioD, hSil / 2 - 0.3, Math.sin(angD) * raioD);
      grupo.add(silhueta);
    }

    // ---------- arbustos, grama alta e flores (instanciados) ----------
    function espalharInstancias(quantidade, margemCaminho, raioMax) {
      var pontos = [];
      var tent = 0;
      while (pontos.length < quantidade && tent < quantidade * 30) {
        tent++;
        var a = rng() * Math.PI * 2;
        var r = Math.sqrt(rng()) * raioMax;
        var x = Math.cos(a) * r, z = Math.sin(a) * r;
        if (!lugarLivre(x, z, margemCaminho)) continue;
        pontos.push({ x: x, z: z });
      }
      return pontos;
    }

    // Arbustos arredondados.
    var pontosArbusto = espalharInstancias(95, 2.3, 43.5);
    var arbustos = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.95 }), pontosArbusto.length);
    pontosArbusto.forEach(function (p, idx) {
      var s = faixa(0.45, 0.95);
      dummy.position.set(p.x, alturaTerreno(p.x, p.z) + s * 0.55, p.z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * faixa(0.6, 0.8), s);
      dummy.updateMatrix();
      arbustos.setMatrixAt(idx, dummy.matrix);
      arbustos.setColorAt(idx, corTmp.setHex(escolherLocal(VERDES_COPA)));
    });
    arbustos.castShadow = true;
    arbustos.receiveShadow = true;
    if (arbustos.instanceColor) arbustos.instanceColor.needsUpdate = true;
    grupo.add(arbustos);

    // Tufos de grama alta.
    var pontosGrama = espalharInstancias(950, 1.7, 44);
    var grama = new THREE.InstancedMesh(geoCone, util.mat(0xffffff, { roughness: 1 }), pontosGrama.length);
    pontosGrama.forEach(function (p, idx) {
      var s = faixa(0.1, 0.2);
      dummy.position.set(p.x, alturaTerreno(p.x, p.z) + faixa(0.14, 0.26), p.z);
      dummy.rotation.set(faixa(-0.18, 0.18), rng() * Math.PI * 2, faixa(-0.18, 0.18));
      dummy.scale.set(s, faixa(0.3, 0.55), s);
      dummy.updateMatrix();
      grama.setMatrixAt(idx, dummy.matrix);
      grama.setColorAt(idx, corTmp.setHex(escolherLocal([0x5da24a, 0x6fae4e, 0x4c9141, 0x86bb55])));
    });
    if (grama.instanceColor) grama.instanceColor.needsUpdate = true;
    grupo.add(grama);

    // Flores coloridas em canteiros: caule fininho + cabecinha.
    var centrosFlor = espalharInstancias(30, 2.0, 42);
    var flores = [];
    centrosFlor.forEach(function (c) {
      var n = Math.floor(faixa(7, 14));
      for (var i = 0; i < n; i++) {
        var x = c.x + faixa(-1.4, 1.4), z = c.z + faixa(-1.4, 1.4);
        if (lugarLivre(x, z, 1.6)) flores.push({ x: x, z: z, h: faixa(0.22, 0.42) });
      }
    });
    var CORES_FLOR = [0xf27bb5, 0xffd94d, 0xffffff, 0xb78bf2, 0xff9a4d, 0xf25d5d];
    var geoCaule = new THREE.CylinderGeometry(0.016, 0.022, 1, 4);
    var caules = new THREE.InstancedMesh(geoCaule, util.mat(0x3e7d32, { roughness: 1 }), flores.length);
    var cabecas = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.7 }), flores.length);
    flores.forEach(function (f, idx) {
      var baseF = alturaTerreno(f.x, f.z);
      dummy.position.set(f.x, baseF + f.h / 2, f.z);
      dummy.rotation.set(faixa(-0.12, 0.12), 0, faixa(-0.12, 0.12));
      dummy.scale.set(1, f.h, 1);
      dummy.updateMatrix();
      caules.setMatrixAt(idx, dummy.matrix);

      var s = faixa(0.07, 0.13);
      dummy.position.set(f.x, baseF + f.h + s * 0.6, f.z);
      dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      dummy.scale.set(s, s * 0.8, s);
      dummy.updateMatrix();
      cabecas.setMatrixAt(idx, dummy.matrix);
      cabecas.setColorAt(idx, corTmp.setHex(escolherLocal(CORES_FLOR)));
    });
    if (cabecas.instanceColor) cabecas.instanceColor.needsUpdate = true;
    grupo.add(caules);
    grupo.add(cabecas);

    // ---------- pedras ----------
    var pontosPedra = espalharInstancias(65, 2.0, 43.5);
    var pedrinhas = new THREE.InstancedMesh(geoPedra, util.mat(0xffffff, { roughness: 1 }), pontosPedra.length);
    pontosPedra.forEach(function (p, idx) {
      var s = faixa(0.16, 0.42);
      dummy.position.set(p.x, alturaTerreno(p.x, p.z) + s * 0.45, p.z);
      dummy.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
      dummy.scale.set(s, s * faixa(0.6, 0.9), s * faixa(0.75, 1.1));
      dummy.updateMatrix();
      pedrinhas.setMatrixAt(idx, dummy.matrix);
      pedrinhas.setColorAt(idx, corTmp.setHex(escolherLocal([0x8d9299, 0x7c8288, 0x9aa0a3, 0x6f7a72])));
    });
    pedrinhas.castShadow = true;
    pedrinhas.receiveShadow = true;
    if (pedrinhas.instanceColor) pedrinhas.instanceColor.needsUpdate = true;
    grupo.add(pedrinhas);

    // Pedras grandes com colisor, incluindo um pequeno círculo de pedras a oeste.
    var pedrasGrandes = [
      { x: -14, z: -6, s: 1.15 }, { x: -16.5, z: -3.5, s: 0.85 },
      { x: -15.5, z: -9, s: 0.7 }, { x: 9, z: -15, s: 1.0 },
      { x: 17, z: 11, s: 0.9 }, { x: -7, z: 16, s: 0.8 }
    ];
    pedrasGrandes.forEach(function (p) {
      var baseP = alturaTerreno(p.x, p.z);
      var pedra = new THREE.Mesh(geoPedra, util.mat(0x848b91, { roughness: 1 }));
      pedra.scale.set(p.s, p.s * faixa(0.75, 1), p.s * 0.9);
      pedra.position.set(p.x, baseP + p.s * 0.42, p.z);
      pedra.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
      sombra(pedra, true, true);
      grupo.add(pedra);
      // Musgo no topo.
      var musgo = new THREE.Mesh(geoCopa, util.mat(0x5da24a, { roughness: 1 }));
      musgo.scale.set(p.s * 0.55, p.s * 0.18, p.s * 0.5);
      musgo.position.set(p.x + faixa(-0.2, 0.2), baseP + p.s * 0.95, p.z + faixa(-0.2, 0.2));
      grupo.add(musgo);
      colisores.push({ x: p.x, z: p.z, raio: p.s * 0.95 });
    });

    // ---------- tronco caído com musgo e cogumelinhos ----------
    (function troncoCaido() {
      var tronco = new THREE.Group();
      tronco.position.set(TRONCO_CAIDO.x, alturaTerreno(TRONCO_CAIDO.x, TRONCO_CAIDO.z), TRONCO_CAIDO.z);
      tronco.rotation.y = 0.65;

      var corpo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.5, 4.6, 9),
        util.mat(0x6b4a2f, { roughness: 1 })
      );
      corpo.rotation.z = Math.PI / 2;
      corpo.position.y = 0.45;
      sombra(corpo, true, true);
      tronco.add(corpo);

      // Anéis do corte nas pontas.
      [-2.31, 2.31].forEach(function (x) {
        var corte = new THREE.Mesh(
          new THREE.CircleGeometry(0.42, 12),
          util.mat(0xd9bd8f, { roughness: 1 })
        );
        corte.position.set(x, 0.45, 0);
        corte.rotation.y = x < 0 ? -Math.PI / 2 : Math.PI / 2;
        tronco.add(corte);
      });

      for (var i = 0; i < 5; i++) {
        var musgo = new THREE.Mesh(geoCopa, util.mat(escolherLocal(VERDES_COPA), { roughness: 1 }));
        var s = faixa(0.35, 0.6);
        musgo.scale.set(s, s * 0.35, s * 0.8);
        musgo.position.set(faixa(-1.9, 1.9), 0.82, faixa(-0.15, 0.15));
        sombra(musgo, true, false);
        tronco.add(musgo);
      }
      grupo.add(tronco);

      // Colisores ao longo do tronco (na direção girada).
      var dirX = Math.cos(0.65), dirZ = -Math.sin(0.65);
      [-1.6, 0, 1.6].forEach(function (d) {
        colisores.push({
          x: TRONCO_CAIDO.x + dirX * d,
          z: TRONCO_CAIDO.z + dirZ * d,
          raio: 0.62
        });
      });
    })();

    // ---------- cogumelos gigantes da clareira ----------
    var pintas = []; // transformações das pintas brancas (uma InstancedMesh só)
    var geoChapeu = new THREE.SphereGeometry(1, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.55);
    var geoCauleCogumelo = new THREE.CylinderGeometry(0.62, 1, 1, 9);

    function cogumelo(x, z, tamanho, corChapeu) {
      var baseCog = alturaTerreno(x, z);
      var cog = new THREE.Group();
      cog.position.set(x, baseCog, z);
      cog.rotation.y = rng() * Math.PI * 2;
      cog.rotation.z = faixa(-0.06, 0.06);

      var alturaCaule = 1.5 * tamanho;
      var caule = new THREE.Mesh(geoCauleCogumelo, util.mat(0xf0e3c8, { roughness: 0.9 }));
      caule.scale.set(0.34 * tamanho, alturaCaule, 0.34 * tamanho);
      caule.position.y = alturaCaule / 2;
      sombra(caule, true, true);
      cog.add(caule);

      // Saiazinha sob o chapéu.
      var saia = new THREE.Mesh(geoCone, util.mat(0xe6d3ae, { roughness: 0.9 }));
      saia.scale.set(0.42 * tamanho, 0.3 * tamanho, 0.42 * tamanho);
      saia.position.y = alturaCaule * 0.82;
      saia.rotation.x = Math.PI;
      cog.add(saia);

      var raioChapeu = 1.05 * tamanho;
      var chapeu = new THREE.Mesh(geoChapeu, util.mat(corChapeu, { roughness: 0.55 }));
      chapeu.scale.set(raioChapeu, raioChapeu * 0.72, raioChapeu);
      chapeu.position.y = alturaCaule;
      sombra(chapeu, true, false);
      cog.add(chapeu);

      // Parte de baixo do chapéu (lamelas creme).
      var lamelas = new THREE.Mesh(
        new THREE.CircleGeometry(raioChapeu * 0.94, 16),
        util.mat(0xf5e8cc, { roughness: 1 })
      );
      lamelas.rotation.x = Math.PI / 2;
      lamelas.position.y = alturaCaule + raioChapeu * 0.1;
      cog.add(lamelas);

      // Pintas brancas sobre o chapéu (coordenadas do mundo p/ instanciar).
      var nPintas = 6;
      for (var i = 0; i < nPintas; i++) {
        var phi = faixa(0.25, 1.15);           // do topo para a borda
        var theta = rng() * Math.PI * 2;
        var lx = raioChapeu * Math.sin(phi) * Math.cos(theta);
        var lz = raioChapeu * Math.sin(phi) * Math.sin(theta);
        var ly = alturaCaule + raioChapeu * 0.72 * Math.cos(phi);
        // Aplica a rotação Y do grupo (a inclinação Z é mínima, ignorada).
        var cosY = Math.cos(cog.rotation.y), sinY = Math.sin(cog.rotation.y);
        pintas.push({
          x: x + lx * cosY + lz * sinY,
          y: baseCog + ly,
          z: z - lx * sinY + lz * cosY,
          s: faixa(0.1, 0.2) * tamanho
        });
      }

      grupo.add(cog);
      if (tamanho > 0.75) colisores.push({ x: x, z: z, raio: 0.42 * tamanho + 0.15 });
    }

    cogumelo(-3.6, -10.6, 1.7, 0xd93a2e);
    cogumelo(3.9, -11.2, 1.45, 0xe04a30);
    cogumelo(-4.4, -5.2, 1.15, 0xc93328);
    cogumelo(4.6, -5.6, 1.0, 0xd93a2e);
    cogumelo(1.8, -12.6, 0.8, 0xe86a3a);
    cogumelo(-2.2, -4.4, 0.62, 0xd93a2e);
    cogumelo(5.6, -8.6, 0.55, 0xe04a30);
    // Cogumelos menores espalhados pela mata.
    cogumelo(-8.6, 3.2, 0.5, 0xd93a2e);
    cogumelo(8.2, 9.4, 0.45, 0xe86a3a);
    cogumelo(-12.5, -13, 0.6, 0xc93328);

    var pintasMesh = new THREE.InstancedMesh(geoEsfera, util.mat(0xffffff, { roughness: 0.8 }), pintas.length);
    pintas.forEach(function (p, idx) {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(p.s, p.s * 0.38, p.s);
      dummy.updateMatrix();
      pintasMesh.setMatrixAt(idx, dummy.matrix);
    });
    grupo.add(pintasMesh);

    // Círculo de fadas: cogumelinhos luminosos em anel na clareira.
    var matBrilhoAzul = new THREE.MeshStandardMaterial({
      color: 0x9fe8ff, emissive: 0x2fb9d8, emissiveIntensity: 1.6, roughness: 0.4
    });
    var matBrilhoRoxo = new THREE.MeshStandardMaterial({
      color: 0xe3b8ff, emissive: 0x9a4de0, emissiveIntensity: 1.4, roughness: 0.4
    });
    animados.cogumelosBrilho.push(matBrilhoAzul, matBrilhoRoxo);
    for (var f = 0; f < 16; f++) {
      var angF = (f / 16) * Math.PI * 2;
      var fx = CLAREIRA.x + Math.cos(angF) * 2.9;
      var fz = CLAREIRA.z + Math.sin(angF) * 2.9;
      var mini = new THREE.Group();
      mini.position.set(fx, alturaTerreno(fx, fz), fz);
      var cauleMini = new THREE.Mesh(geoCauleCogumelo, util.mat(0xf0e3c8, { roughness: 0.9 }));
      cauleMini.scale.set(0.07, 0.3, 0.07);
      cauleMini.position.y = 0.15;
      mini.add(cauleMini);
      var chapeuMini = new THREE.Mesh(geoChapeu, f % 2 === 0 ? matBrilhoAzul : matBrilhoRoxo);
      chapeuMini.scale.set(0.2, 0.15, 0.2);
      chapeuMini.position.y = 0.3;
      mini.add(chapeuMini);
      grupo.add(mini);
    }

    // ---------- lago espelhado ----------
    var aguaMat = new THREE.MeshStandardMaterial({
      color: 0x3fa7c4, roughness: 0.12, metalness: 0.15,
      transparent: true, opacity: 0.88,
      emissive: 0x1a5a78, emissiveIntensity: 0.35
    });
    var agua = new THREE.Mesh(new THREE.CircleGeometry(1, 36), aguaMat);
    agua.rotation.x = -Math.PI / 2;
    agua.scale.set(LAGO.rx, LAGO.rz, 1);
    agua.position.set(LAGO.x, 0.06, LAGO.z);
    agua.receiveShadow = true;
    grupo.add(agua);
    // Três círculos acompanhando o formato oval do lago.
    colisores.push({ x: LAGO.x - 2.3, z: LAGO.z, raio: 2.2 });
    colisores.push({ x: LAGO.x, z: LAGO.z, raio: 2.7 });
    colisores.push({ x: LAGO.x + 2.3, z: LAGO.z, raio: 2.2 });

    // Anéis de ondulação que nascem e somem.
    for (var anel = 0; anel < 3; anel++) {
      var anelMat = new THREE.MeshBasicMaterial({
        color: 0xd8f4ff, transparent: true, opacity: 0.35,
        depthWrite: false, side: THREE.DoubleSide
      });
      var anelMesh = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 32), anelMat);
      anelMesh.rotation.x = -Math.PI / 2;
      anelMesh.position.set(LAGO.x + faixa(-1.6, 1.6), 0.09, LAGO.z + faixa(-1, 1));
      grupo.add(anelMesh);
      animados.aneisLago.push({ mesh: anelMesh, fase: anel / 3 });
    }

    // Vitórias-régias com flor.
    [[-1.8, -0.8], [1.4, 1.1], [0.4, -1.7], [-0.6, 1.6]].forEach(function (desloc, idx) {
      var folha = new THREE.Mesh(
        new THREE.CircleGeometry(faixa(0.4, 0.6), 10),
        util.mat(0x3e8a4a, { roughness: 0.8 })
      );
      folha.rotation.x = -Math.PI / 2;
      folha.rotation.z = rng() * Math.PI * 2;
      folha.position.set(LAGO.x + desloc[0], 0.1, LAGO.z + desloc[1]);
      grupo.add(folha);
      if (idx < 2) {
        var florLago = new THREE.Mesh(geoCopa, util.mat(0xf2a7c3, { roughness: 0.6 }));
        florLago.scale.set(0.16, 0.13, 0.16);
        florLago.position.set(LAGO.x + desloc[0] + 0.2, 0.2, LAGO.z + desloc[1]);
        grupo.add(florLago);
      }
    });

    // Juncos na margem.
    var juncos = new THREE.InstancedMesh(geoCaule, util.mat(0x4c7a3a, { roughness: 1 }), 36);
    var pontasJunco = new THREE.InstancedMesh(geoCopa, util.mat(0x7a5636, { roughness: 1 }), 36);
    for (var j = 0; j < 36; j++) {
      var angJ = rng() * Math.PI * 2;
      var jx = LAGO.x + Math.cos(angJ) * (LAGO.rx + faixa(-0.15, 0.45));
      var jz = LAGO.z + Math.sin(angJ) * (LAGO.rz + faixa(-0.15, 0.45));
      var hJ = faixa(0.8, 1.4);
      dummy.position.set(jx, hJ / 2, jz);
      dummy.rotation.set(faixa(-0.1, 0.1), 0, faixa(-0.1, 0.1));
      dummy.scale.set(2.2, hJ, 2.2);
      dummy.updateMatrix();
      juncos.setMatrixAt(j, dummy.matrix);
      dummy.position.y = hJ + 0.09;
      dummy.scale.set(0.055, 0.16, 0.055);
      dummy.updateMatrix();
      pontasJunco.setMatrixAt(j, dummy.matrix);
    }
    grupo.add(juncos);
    grupo.add(pontasJunco);

    // ---------- placa da entrada + lanternas do caminho ----------
    (function placaEntrada() {
      var placaGrupo = new THREE.Group();
      // Logo à frente do spawn, ao lado do caminho, virada para quem chega.
      placaGrupo.position.set(2.5, alturaTerreno(2.5, 7.6), 7.6);
      placaGrupo.rotation.y = -0.35;

      [-0.85, 0.85].forEach(function (x) {
        var poste = new THREE.Mesh(geoTronco, util.mat(0x6b4a2f, { roughness: 1 }));
        poste.scale.set(0.11, 1.7, 0.11);
        poste.position.set(x, 0.85, -0.06);
        sombra(poste, true, true);
        placaGrupo.add(poste);
      });

      var placa = util.placa('Floresta Sussurrante');
      placa.position.set(0, 1.45, 0);
      sombra(placa, true, false);
      placaGrupo.add(placa);
      grupo.add(placaGrupo);
      colisores.push({ x: 2.5, z: 7.6, raio: 0.45 });
    })();

    function lanterna(x, z) {
      var baseL = alturaTerreno(x, z);
      var poste = new THREE.Mesh(geoTronco, util.mat(0x5d3f28, { roughness: 1 }));
      poste.scale.set(0.09, 1.5, 0.09);
      poste.position.set(x, baseL + 0.75, z);
      sombra(poste, true, true);
      grupo.add(poste);

      var matLamparina = new THREE.MeshStandardMaterial({
        color: 0xffd9a0, emissive: 0xffa63d, emissiveIntensity: 2.2, roughness: 0.4
      });
      var lamparina = new THREE.Mesh(geoEsfera, matLamparina);
      lamparina.scale.set(0.17, 0.2, 0.17);
      lamparina.position.set(x, baseL + 1.62, z);
      grupo.add(lamparina);

      var chapeuzinho = new THREE.Mesh(geoCone, util.mat(0x8a4a2e, { roughness: 0.9 }));
      chapeuzinho.scale.set(0.3, 0.24, 0.3);
      chapeuzinho.position.set(x, baseL + 1.88, z);
      sombra(chapeuzinho, true, false);
      grupo.add(chapeuzinho);

      animados.lanternas.push({ material: matLamparina, fase: rng() * Math.PI * 2 });
      colisores.push({ x: x, z: z, raio: 0.3 });
    }
    lanterna(-2.1, 8.6);
    lanterna(-2.9, 0.5);
    lanterna(2.1, -4.6);
    lanterna(-2.4, -13.5);
    // Lanternas dos lugares novos (ponte, ruína, acampamento, árvore, mirante).
    lanterna(PONTE.x + 1.7, PONTE.z + PONTE.meioComp + 0.6);
    lanterna(PONTE.x - 1.7, PONTE.z - PONTE.meioComp - 0.6);
    lanterna(RUINA.x - 5.6, RUINA.z + 2.5);
    lanterna(ACAMPAMENTO.x + 3.6, ACAMPAMENTO.z + 2.6);
    lanterna(30.2, 15.2);
    lanterna(MIRANTE.x + 2.6, MIRANTE.z + 1.8);

    // Placa de madeira com postes, assentada no terreno.
    function placaEm(x, z, texto, rotY) {
      var g = new THREE.Group();
      g.position.set(x, alturaTerreno(x, z), z);
      g.rotation.y = rotY || 0;
      [-0.8, 0.8].forEach(function (px3) {
        var poste = new THREE.Mesh(geoTronco, util.mat(0x6b4a2f, { roughness: 1 }));
        poste.scale.set(0.1, 1.6, 0.1);
        poste.position.set(px3, 0.8, -0.06);
        sombra(poste, true, true);
        g.add(poste);
      });
      var placa = util.placa(texto);
      placa.position.set(0, 1.35, 0);
      sombra(placa, true, false);
      g.add(placa);
      grupo.add(g);
      colisores.push({ x: x, z: z, raio: 0.42 });
    }

    // ---------- rio com ponte de tronco e vau ----------
    (function rio() {
      // Água: faixa (ribbon) seguindo a curva do rio, com textura de
      // correnteza que desliza no atualizar().
      var texturaRio = util.texturaCanvas(256, 128, function (ctx, w, h) {
        ctx.fillStyle = '#3fa7c4';
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 46; i++) {
          ctx.strokeStyle = i % 3 === 0 ? '#bfeaf7' : '#2e8aa8';
          ctx.globalAlpha = faixa(0.25, 0.6);
          ctx.lineWidth = faixa(1.5, 3.5);
          var y = rng() * h, x = rng() * w, comp = faixa(24, 80);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x + comp / 2, y + faixa(-4, 4), x + comp, y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      });
      texturaRio.wrapS = THREE.RepeatWrapping;
      texturaRio.wrapT = THREE.RepeatWrapping;
      texturaRio.repeat.set(14, 1);
      var matRio = new THREE.MeshStandardMaterial({
        map: texturaRio, color: 0xbfe6f2, roughness: 0.15, metalness: 0.1,
        transparent: true, opacity: 0.85,
        emissive: 0x1a5a78, emissiveIntensity: 0.3
      });
      animados.rio = { textura: texturaRio, material: matRio };

      var passos = 64, meiaLargura = 2.35;
      var posicoes = [], uvs = [], indices = [];
      for (var i = 0; i <= passos; i++) {
        var x = -48 + (96 * i) / passos;
        var zc = centroRio(x);
        posicoes.push(x, -0.16, zc - meiaLargura, x, -0.16, zc + meiaLargura);
        uvs.push(i / passos, 0, i / passos, 1);
        if (i < passos) {
          var a = i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      var geoRio = new THREE.BufferGeometry();
      geoRio.setAttribute('position', new THREE.Float32BufferAttribute(posicoes, 3));
      geoRio.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geoRio.setIndex(indices);
      geoRio.computeVertexNormals();
      var aguaRio = new THREE.Mesh(geoRio, matRio);
      aguaRio.receiveShadow = true;
      grupo.add(aguaRio);

      // Pedras nas margens e juncos ao longo do rio (instanciados).
      var pedrasMargem = new THREE.InstancedMesh(geoPedra, util.mat(0xffffff, { roughness: 1 }), 120);
      for (var pm = 0; pm < 120; pm++) {
        var xm = faixa(-44, 44);
        var lado = rng() < 0.5 ? -1 : 1;
        var zm = centroRio(xm) + lado * faixa(2.5, 3.3);
        var sm = faixa(0.18, 0.5);
        dummy.position.set(xm, alturaTerreno(xm, zm) + sm * 0.4, zm);
        dummy.rotation.set(rng() * 0.8, rng() * Math.PI * 2, rng() * 0.8);
        dummy.scale.set(sm, sm * faixa(0.6, 0.9), sm);
        dummy.updateMatrix();
        pedrasMargem.setMatrixAt(pm, dummy.matrix);
        pedrasMargem.setColorAt(pm, corTmp.setHex(escolherLocal([0x8d9299, 0x9aa0a3, 0x7c8a7a, 0xb3a888])));
      }
      pedrasMargem.castShadow = true;
      pedrasMargem.receiveShadow = true;
      if (pedrasMargem.instanceColor) pedrasMargem.instanceColor.needsUpdate = true;
      grupo.add(pedrasMargem);

      var juncosRio = new THREE.InstancedMesh(geoCone, util.mat(0xffffff, { roughness: 1 }), 110);
      for (var jr = 0; jr < 110; jr++) {
        var xj = faixa(-44, 44);
        var ladoJ = rng() < 0.5 ? -1 : 1;
        var zj = centroRio(xj) + ladoJ * faixa(2.35, 3.0);
        var hj = faixa(0.5, 0.95);
        dummy.position.set(xj, alturaTerreno(xj, zj) + hj / 2, zj);
        dummy.rotation.set(faixa(-0.16, 0.16), rng() * Math.PI * 2, faixa(-0.16, 0.16));
        dummy.scale.set(faixa(0.09, 0.16), hj, faixa(0.09, 0.16));
        dummy.updateMatrix();
        juncosRio.setMatrixAt(jr, dummy.matrix);
        juncosRio.setColorAt(jr, corTmp.setHex(escolherLocal([0x4c7a3a, 0x5da24a, 0x3e7d32])));
      }
      if (juncosRio.instanceColor) juncosRio.instanceColor.needsUpdate = true;
      grupo.add(juncosRio);

      // Ponte: tronco caído atravessando o rio no caminho principal.
      // O dorso visual segue a mesma curva que alturaEm devolve.
      function dorsoPonte(dz) {
        var t = Math.max(0, Math.min(1, (dz + PONTE.meioComp) / (PONTE.meioComp * 2)));
        return 0.78 * Math.pow(Math.sin(Math.PI * t), 0.75);
      }
      var pontosTronco = [];
      [-5.6, -4.4, -3.2, -1.6, 0, 1.6, 3.2, 4.4, 5.6].forEach(function (dz) {
        var centroY = Math.abs(dz) > PONTE.meioComp ? -0.3 : dorsoPonte(dz) - 0.43;
        pontosTronco.push(new THREE.Vector3(PONTE.x, centroY, PONTE.z + dz));
      });
      var troncoPonte = new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontosTronco), 24, 0.48, 9, false),
        util.mat(0x6b4a2f, { roughness: 1 })
      );
      sombra(troncoPonte, true, true);
      grupo.add(troncoPonte);
      // Cortes claros nas pontas, galhos quebrados e musgo nas laterais.
      [-5.6, 5.6].forEach(function (dz) {
        var corte = new THREE.Mesh(new THREE.CircleGeometry(0.46, 12), util.mat(0xd9bd8f, { roughness: 1 }));
        corte.position.set(PONTE.x, -0.3, PONTE.z + dz);
        corte.rotation.y = dz < 0 ? Math.PI : 0;
        grupo.add(corte);
      });
      [[-2.6, 1], [0.8, -1], [3.1, 1]].forEach(function (par) {
        var galho = new THREE.Mesh(geoGalho, util.mat(0x5d3f28, { roughness: 1 }));
        galho.scale.set(0.16, 1.1, 0.16);
        galho.position.set(PONTE.x + par[1] * 0.55, dorsoPonte(par[0]) - 0.15, PONTE.z + par[0]);
        galho.rotation.z = par[1] * 1.15;
        sombra(galho, true, false);
        grupo.add(galho);
      });
      for (var mg = 0; mg < 7; mg++) {
        var dzM = faixa(-3.8, 3.8);
        var musgoP = new THREE.Mesh(geoCopa, util.mat(escolherLocal(VERDES_COPA), { roughness: 1 }));
        var sMusgo = faixa(0.3, 0.5);
        musgoP.scale.set(sMusgo, sMusgo * 0.32, sMusgo * 0.8);
        musgoP.position.set(PONTE.x + (rng() < 0.5 ? -0.42 : 0.42), dorsoPonte(dzM) - 0.08, PONTE.z + dzM);
        grupo.add(musgoP);
      }
      // Pedras de apoio no leito, sob o tronco.
      [-1.8, 1.8].forEach(function (dz) {
        var apoio = new THREE.Mesh(geoPedra, util.mat(0x7c8288, { roughness: 1 }));
        apoio.scale.set(0.85, 0.6, 0.85);
        apoio.position.set(PONTE.x + faixa(-0.2, 0.2), -0.32, PONTE.z + dz);
        sombra(apoio, true, true);
        grupo.add(apoio);
      });
      // Quem está no leito não atravessa o tronco por dentro (colisor só
      // vale no andar baixo); quem está no dorso passa livre.
      [-2.2, 0, 2.2].forEach(function (dz) {
        colisores.push({ x: PONTE.x, z: PONTE.z + dz, raio: 0.55, yMax: -0.05 });
      });
      placaEm(PONTE.x + 2.3, PONTE.z + PONTE.meioComp + 1.1, 'Ponte do Tronco', 0.25);

      // Vau: pedras achatadas no trecho raso, para atravessar molhando o pé.
      [[-0.9, -1.4], [0.7, -0.5], [-0.6, 0.5], [0.8, 1.5]].forEach(function (par) {
        var pedraVau = new THREE.Mesh(geoPedra, util.mat(0x8d9299, { roughness: 1 }));
        pedraVau.scale.set(0.62, 0.22, 0.55);
        pedraVau.position.set(VAU.x + par[0], -0.2, VAU.z + par[1]);
        pedraVau.rotation.y = rng() * Math.PI * 2;
        sombra(pedraVau, true, true);
        grupo.add(pedraVau);
      });
      placaEm(VAU.x + 2.2, VAU.z + 4.6, 'Vau Raso', 0.2);
    })();

    // ---------- ruína antiga ----------
    (function ruina() {
      var baseY = alturaTerreno(RUINA.x, RUINA.z);
      var g = new THREE.Group();
      g.position.set(RUINA.x, baseY, RUINA.z);
      grupo.add(g);
      var pedraVelha = util.mat(0x9aa0a3, { roughness: 1 });
      var pedraEscura = util.mat(0x7c8288, { roughness: 1 });

      function bloco(lx, ly, lz, sx, sy, sz, mat, rotY) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat || pedraVelha);
        m.position.set(lx, ly, lz);
        m.rotation.y = rotY || 0;
        sombra(m, true, true);
        g.add(m);
        return m;
      }
      function musgoEm(lx, ly, lz, s) {
        var m = new THREE.Mesh(geoCopa, util.mat(escolherLocal([0x5da24a, 0x4c8a3c, 0x6fae4e]), { roughness: 1 }));
        m.scale.set(s, s * 0.3, s * 0.85);
        m.position.set(lx, ly, lz);
        g.add(m);
      }
      function pilar(lx, lz, altura, quebrado) {
        bloco(lx, 0.18, lz, 1.25, 0.36, 1.25, pedraEscura);
        var fuste = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, altura, 10), pedraVelha);
        fuste.position.set(lx, 0.36 + altura / 2, lz);
        if (quebrado) fuste.rotation.z = faixa(-0.045, 0.045);
        sombra(fuste, true, true);
        g.add(fuste);
        if (!quebrado) bloco(lx, 0.36 + altura + 0.16, lz, 1.15, 0.32, 1.15, pedraEscura);
        else musgoEm(lx, 0.36 + altura + 0.05, lz, 0.5);
        musgoEm(lx + faixa(-0.3, 0.3), faixa(0.5, 1.1), lz + faixa(-0.3, 0.3), faixa(0.35, 0.55));
        colisores.push({ x: RUINA.x + lx, z: RUINA.z + lz, raio: 0.68 });
      }
      // Pilares do salão perdido: alguns de pé, outros quebrados.
      pilar(-3.6, -3.2, 3.4, false);
      pilar(0.2, -3.6, 1.5, true);
      pilar(3.8, -3.2, 2.7, true);
      pilar(3.8, 3.2, 3.4, false);
      pilar(-0.2, 3.6, 0.9, true);
      pilar(-3.6, 3.2, 2.1, true);

      // Arco de entrada a oeste, virado para a trilha que vem da ponte.
      pilar(-5.6, -1.7, 3.1, false);
      pilar(-5.6, 1.7, 3.1, false);
      var arco = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.34, 8, 14, Math.PI), pedraEscura);
      arco.position.set(-5.6, 3.62, 0);
      arco.rotation.y = Math.PI / 2;
      sombra(arco, true, false);
      g.add(arco);
      musgoEm(-5.6, 5.35, 0, 0.65);
      // Pedra caída do arco, no chão da entrada.
      var pedraArco = bloco(-4.6, 0.32, 0.9, 0.9, 0.62, 0.7, pedraEscura, 0.5);
      pedraArco.rotation.z = 0.18;

      // Altar de pedra com musgo e cristal que pulsa de leve.
      bloco(0, 0.22, 0, 3.4, 0.44, 2.4, pedraEscura);
      bloco(0, 0.62, 0, 2.7, 0.38, 1.9, pedraVelha);
      bloco(0, 1.02, 0, 2.0, 0.42, 1.4, pedraEscura);
      musgoEm(-0.8, 1.28, 0.4, 0.55);
      musgoEm(0.85, 0.86, -0.6, 0.45);
      musgoEm(1.3, 0.48, 0.8, 0.6);
      var matCristal = new THREE.MeshStandardMaterial({
        color: 0x9fe8ff, emissive: 0x2fb9d8, emissiveIntensity: 1.5, roughness: 0.3
      });
      var cristal = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), matCristal);
      cristal.scale.set(0.75, 1.5, 0.75);
      cristal.position.set(0, 1.72, 0);
      cristal.rotation.y = 0.5;
      g.add(cristal);
      animados.brilhosNovos.push({ material: matCristal, base: 1.5, fase: 0, x: RUINA.x, z: RUINA.z });
      colisores.push({ x: RUINA.x, z: RUINA.z, raio: 1.55 });

      // Coluna caída em pedaços, a leste do altar.
      [[2.6, 0.6, 0.3], [3.9, 0.9, 0.9], [5.1, 1.3, 1.5]].forEach(function (par) {
        var pedaco = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.15, 10), pedraVelha);
        pedaco.position.set(par[0], 0.44, par[1]);
        pedaco.rotation.z = Math.PI / 2;
        pedaco.rotation.y = par[2];
        sombra(pedaco, true, true);
        g.add(pedaco);
        musgoEm(par[0], 0.88, par[1], 0.42);
      });
      colisores.push({ x: RUINA.x + 3.9, z: RUINA.z + 0.9, raio: 0.85 });

      // Círculo de pedras maior em volta da ruína (aberto na entrada oeste).
      for (var i = 0; i < 12; i++) {
        var ang = (i / 12) * Math.PI * 2;
        if (Math.abs(Math.atan2(Math.sin(ang - Math.PI), Math.cos(ang - Math.PI))) < 0.42) continue;
        var lx = Math.cos(ang) * 6.1, lz = Math.sin(ang) * 6.1;
        var s = faixa(0.65, 1.05);
        var pedra = new THREE.Mesh(geoPedra, pedraEscura);
        pedra.scale.set(s, s * faixa(0.95, 1.35), s * 0.85);
        pedra.position.set(lx, s * 0.5, lz);
        pedra.rotation.set(rng() * 0.4, rng() * Math.PI * 2, rng() * 0.4);
        sombra(pedra, true, true);
        g.add(pedra);
        musgoEm(lx, s * 1.12, lz, s * 0.55);
        colisores.push({ x: RUINA.x + lx, z: RUINA.z + lz, raio: s * 0.9 });
      }
      placaEm(RUINA.x - 5.2, RUINA.z + 3.4, 'Ruína Antiga', 0.35);
    })();

    // ---------- acampamento abandonado ----------
    (function acampamento() {
      var baseY = alturaTerreno(ACAMPAMENTO.x, ACAMPAMENTO.z);
      var g = new THREE.Group();
      g.position.set(ACAMPAMENTO.x, baseY, ACAMPAMENTO.z);
      grupo.add(g);
      var madeira = util.mat(0x8a6a42, { roughness: 1 });
      var madeiraEscura = util.mat(0x6b4a2f, { roughness: 1 });

      // Fogueira apagada: cinzas, pedras em anel, troncos carbonizados,
      // tripé com panelinha e um fio de fumaça fraca.
      var cinzas = new THREE.Mesh(new THREE.CircleGeometry(0.85, 14), util.mat(0x9a958c, { roughness: 1 }));
      cinzas.rotation.x = -Math.PI / 2;
      cinzas.position.y = 0.04;
      cinzas.receiveShadow = true;
      g.add(cinzas);
      for (var i = 0; i < 9; i++) {
        var ang = (i / 9) * Math.PI * 2;
        var pedra = new THREE.Mesh(geoPedra, util.mat(0x7c8288, { roughness: 1 }));
        var s = faixa(0.2, 0.32);
        pedra.scale.set(s, s * 0.75, s);
        pedra.position.set(Math.cos(ang) * 0.95, s * 0.4, Math.sin(ang) * 0.95);
        pedra.rotation.y = rng() * Math.PI * 2;
        sombra(pedra, true, true);
        g.add(pedra);
      }
      [[0.4, 0.2], [-0.5, 0.9], [0.9, -0.4]].forEach(function (par) {
        var lenha = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.95, 7),
          util.mat(0x2e2622, { roughness: 1 }));
        lenha.position.set(par[0] * 0.35, 0.14, par[1] * 0.35);
        lenha.rotation.z = Math.PI / 2;
        lenha.rotation.y = par[0] + par[1];
        sombra(lenha, true, false);
        g.add(lenha);
      });
      for (var tp = 0; tp < 3; tp++) {
        var angT = (tp / 3) * Math.PI * 2 + 0.5;
        var vara = new THREE.Mesh(geoGalho, madeiraEscura);
        vara.scale.set(0.07, 1.7, 0.07);
        vara.position.set(Math.cos(angT) * 0.42, 0.72, Math.sin(angT) * 0.42);
        vara.rotation.z = Math.cos(angT) * 0.42;
        vara.rotation.x = -Math.sin(angT) * 0.42;
        sombra(vara, true, false);
        g.add(vara);
      }
      var panela = new THREE.Mesh(geoEsfera, util.mat(0x3a3f44, { roughness: 0.6, metalness: 0.4 }));
      panela.scale.set(0.3, 0.26, 0.3);
      panela.position.y = 0.78;
      sombra(panela, true, false);
      g.add(panela);
      colisores.push({ x: ACAMPAMENTO.x, z: ACAMPAMENTO.z, raio: 1.05 });

      // Fumaça fraca subindo das cinzas (animada só de perto).
      var QTD_FUMACA = 22;
      var posFumaca = new Float32Array(QTD_FUMACA * 3);
      var geoFumaca = new THREE.BufferGeometry();
      geoFumaca.setAttribute('position', new THREE.Float32BufferAttribute(posFumaca, 3));
      var fumaca = new THREE.Points(geoFumaca, new THREE.PointsMaterial({
        color: 0xcfd4d6, size: 0.32, transparent: true, opacity: 0.4, depthWrite: false
      }));
      grupo.add(fumaca);
      animados.fumaca = {
        pontos: fumaca, geo: geoFumaca, qtd: QTD_FUMACA,
        base: { x: ACAMPAMENTO.x, y: baseY + 0.5, z: ACAMPAMENTO.z }
      };

      // Tenda rasgada a oeste da fogueira.
      var tenda = new THREE.Group();
      tenda.position.set(-3.1, 0, -1.3);
      tenda.rotation.y = 0.35;
      g.add(tenda);
      var lona = util.mat(0xb5763f, { roughness: 1 });
      var lonaClara = util.mat(0xc98d52, { roughness: 1 });
      [-1, 1].forEach(function (lado) {
        var painel = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.07, 2.5), lado < 0 ? lona : lonaClara);
        painel.position.set(lado * 0.78, 0.98, 0);
        painel.rotation.z = lado * -0.78;
        sombra(painel, true, true);
        tenda.add(painel);
      });
      // Boca escura da tenda e o rasgo com a aba pendurada.
      var boca = new THREE.Mesh(new THREE.CircleGeometry(0.95, 3),
        util.mat(0x241a12, { roughness: 1, side: THREE.DoubleSide }));
      boca.position.set(0, 0.72, 1.26);
      boca.rotation.z = Math.PI / 2;
      boca.scale.set(1.15, 1.05, 1);
      tenda.add(boca);
      var rasgo = new THREE.Mesh(new THREE.CircleGeometry(0.42, 3),
        util.mat(0x2e2015, { roughness: 1, side: THREE.DoubleSide }));
      rasgo.position.set(0.95, 1.25, 0.55);
      rasgo.rotation.set(-0.4, 0.7, 2.4);
      tenda.add(rasgo);
      var aba = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.05, 0.7), lonaClara);
      aba.position.set(1.35, 0.85, 0.6);
      aba.rotation.z = 0.9;
      sombra(aba, true, false);
      tenda.add(aba);
      [-1.28, 1.28].forEach(function (z) {
        var mastro = new THREE.Mesh(geoGalho, madeiraEscura);
        mastro.scale.set(0.08, 2.05, 0.08);
        mastro.position.set(0, 1.0, z);
        sombra(mastro, true, false);
        tenda.add(mastro);
      });
      colisores.push({ x: ACAMPAMENTO.x - 3.1, z: ACAMPAMENTO.z - 1.3, raio: 1.55 });

      // Caixotes de madeira, um aberto com a tampa caída.
      function caixote(lx, ly, lz, rotY) {
        var caixa = new THREE.Group();
        caixa.position.set(lx, ly, lz);
        caixa.rotation.y = rotY;
        var corpo = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.92), madeira);
        sombra(corpo, true, true);
        caixa.add(corpo);
        [-0.32, 0.32].forEach(function (off) {
          var ripa = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.98), madeiraEscura);
          ripa.position.y = off;
          caixa.add(ripa);
        });
        g.add(caixa);
        return caixa;
      }
      caixote(2.5, 0.46, -1.9, 0.25);
      caixote(2.45, 1.38, -1.85, -0.15);
      caixote(3.55, 0.46, -1.15, 0.7);
      var tampa = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.95), madeira);
      tampa.position.set(4.35, 0.3, -0.5);
      tampa.rotation.set(0.2, 0.4, 1.15);
      sombra(tampa, true, true);
      g.add(tampa);
      colisores.push({ x: ACAMPAMENTO.x + 2.7, z: ACAMPAMENTO.z - 1.6, raio: 1.05 });

      // Mochila esquecida junto à tenda, com saco de dormir enrolado.
      var mochila = new THREE.Group();
      mochila.position.set(-1.15, 0, 1.55);
      mochila.rotation.y = -0.6;
      g.add(mochila);
      var corpoMochila = new THREE.Mesh(geoEsfera, util.mat(0x5d6b3a, { roughness: 1 }));
      corpoMochila.scale.set(0.44, 0.58, 0.34);
      corpoMochila.position.y = 0.5;
      sombra(corpoMochila, true, true);
      mochila.add(corpoMochila);
      var bolso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.18), util.mat(0x4c5a30, { roughness: 1 }));
      bolso.position.set(0, 0.45, 0.36);
      sombra(bolso, true, false);
      mochila.add(bolso);
      var rolo = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.85, 9),
        util.mat(0x8a4a3a, { roughness: 1 }));
      rolo.rotation.z = Math.PI / 2;
      rolo.position.y = 1.08;
      sombra(rolo, true, false);
      mochila.add(rolo);
      colisores.push({ x: ACAMPAMENTO.x - 1.15, z: ACAMPAMENTO.z + 1.55, raio: 0.5 });

      // Troncos de sentar em volta da fogueira.
      [[1.9, 1.3, 0.5], [-0.4, 2.3, 1.35]].forEach(function (par) {
        var banco = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 1.9, 9), madeiraEscura);
        banco.position.set(par[0], 0.26, par[1]);
        banco.rotation.z = Math.PI / 2;
        banco.rotation.y = par[2];
        sombra(banco, true, true);
        g.add(banco);
        colisores.push({ x: ACAMPAMENTO.x + par[0], z: ACAMPAMENTO.z + par[1], raio: 0.55 });
      });
      placaEm(ACAMPAMENTO.x + 4.4, ACAMPAMENTO.z + 1.6, 'Acampamento', 0.85);
    })();

    // Cogumelinho brilhante reutilizável (árvore oca, clareiras).
    function cogumeloBrilhante(x, z, tamanho, material) {
      var base = alturaTerreno(x, z);
      var mini = new THREE.Group();
      mini.position.set(x, base, z);
      var caule = new THREE.Mesh(geoCauleCogumelo, util.mat(0xf0e3c8, { roughness: 0.9 }));
      caule.scale.set(0.09 * tamanho, 0.38 * tamanho, 0.09 * tamanho);
      caule.position.y = 0.19 * tamanho;
      mini.add(caule);
      var chapeu = new THREE.Mesh(geoChapeu, material);
      chapeu.scale.set(0.26 * tamanho, 0.19 * tamanho, 0.26 * tamanho);
      chapeu.position.y = 0.38 * tamanho;
      mini.add(chapeu);
      grupo.add(mini);
    }

    // ---------- árvore gigante oca (enterável) ----------
    (function arvoreOca() {
      var baseY = alturaTerreno(ARVORE_OCA.x, ARVORE_OCA.z);
      var g = new THREE.Group();
      g.position.set(ARVORE_OCA.x, baseY, ARVORE_OCA.z);
      grupo.add(g);
      // Boca virada para o centro da floresta (de onde vem a trilha).
      var phiBoca = Math.atan2(-ARVORE_OCA.z, -ARVORE_OCA.x);
      function difAng(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
      var cascas = [0x5d3f28, 0x6b4a2f, 0x54381f, 0x715233];

      // Parede do tronco em segmentos ao redor, deixando a boca livre;
      // sobre a boca, segmentos altos fazem o lintel (dá para entrar).
      var SEGMENTOS = 18;
      for (var i = 0; i < SEGMENTOS; i++) {
        var phi = (i / SEGMENTOS) * Math.PI * 2;
        var naBoca = Math.abs(difAng(phi, phiBoca)) < 0.62;
        var alturaSeg = faixa(8.6, 10.4);
        var yBase = naBoca ? 3.55 : -0.25;
        var seg = new THREE.Mesh(
          new THREE.BoxGeometry(1.3, alturaSeg - yBase, 0.62),
          util.mat(escolherLocal(cascas), { roughness: 1 })
        );
        seg.position.set(
          Math.cos(phi) * ARVORE_OCA.raio,
          yBase + (alturaSeg - yBase) / 2,
          Math.sin(phi) * ARVORE_OCA.raio
        );
        seg.rotation.y = Math.PI / 2 - phi;
        sombra(seg, true, true);
        g.add(seg);
        // Nervura de casca por fora, em alguns segmentos.
        if (!naBoca && rng() < 0.6) {
          var nervura = new THREE.Mesh(new THREE.BoxGeometry(0.34, alturaSeg * 0.8, 0.3),
            util.mat(0x4a3018, { roughness: 1 }));
          nervura.position.set(
            Math.cos(phi) * (ARVORE_OCA.raio + 0.38),
            alturaSeg * 0.42,
            Math.sin(phi) * (ARVORE_OCA.raio + 0.38)
          );
          nervura.rotation.y = Math.PI / 2 - phi;
          sombra(nervura, true, false);
          g.add(nervura);
        }
        // Colisor por segmento, menos na boca (entrada livre).
        if (!naBoca) {
          colisores.push({
            x: ARVORE_OCA.x + Math.cos(phi) * ARVORE_OCA.raio,
            z: ARVORE_OCA.z + Math.sin(phi) * ARVORE_OCA.raio,
            raio: 0.74
          });
        }
      }
      // Teto interno escuro e chão de musgo dentro do oco.
      var teto = new THREE.Mesh(new THREE.CircleGeometry(ARVORE_OCA.raio + 0.3, 18),
        util.mat(0x3a2817, { roughness: 1, side: THREE.DoubleSide }));
      teto.rotation.x = Math.PI / 2;
      teto.position.y = 8.7;
      g.add(teto);
      var chaoInterno = new THREE.Mesh(new THREE.CircleGeometry(ARVORE_OCA.raio - 0.15, 18),
        util.mat(0x3f6132, { roughness: 1 }));
      chaoInterno.rotation.x = -Math.PI / 2;
      chaoInterno.position.y = 0.04;
      chaoInterno.receiveShadow = true;
      g.add(chaoInterno);

      // Raízes grossas saindo da base (menos na boca) e raízes internas.
      for (var rIdx = 0; rIdx < 9; rIdx++) {
        var phiR = (rIdx / 9) * Math.PI * 2 + 0.2;
        if (Math.abs(difAng(phiR, phiBoca)) < 0.5) continue;
        var raizGrupo = new THREE.Group();
        raizGrupo.rotation.y = Math.PI / 2 - phiR;
        var raiz = new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.9, 7),
          util.mat(escolherLocal(cascas), { roughness: 1 }));
        raiz.position.set(0, 0.55, ARVORE_OCA.raio + 0.9);
        raiz.rotation.x = 1.82;
        sombra(raiz, true, true);
        raizGrupo.add(raiz);
        g.add(raizGrupo);
      }
      for (var ri = 0; ri < 3; ri++) {
        var arcoRaiz = new THREE.Mesh(new THREE.TorusGeometry(1.7 - ri * 0.35, 0.15, 7, 12, Math.PI * 0.9),
          util.mat(0x54381f, { roughness: 1 }));
        arcoRaiz.position.y = 0.12;
        arcoRaiz.rotation.x = Math.PI / 2;
        arcoRaiz.rotation.z = ri * 2.1;
        g.add(arcoRaiz);
      }

      // Cogumelos brilhantes dentro do oco, junto às paredes.
      for (var cm = 0; cm < 14; cm++) {
        var phiC = rng() * Math.PI * 2;
        if (Math.abs(difAng(phiC, phiBoca)) < 0.45) continue;
        var raioC = faixa(1.9, 2.55);
        cogumeloBrilhante(
          ARVORE_OCA.x + Math.cos(phiC) * raioC,
          ARVORE_OCA.z + Math.sin(phiC) * raioC,
          faixa(0.9, 1.9),
          cm % 2 === 0 ? matBrilhoAzul : matBrilhoRoxo
        );
      }
      // Cipós pendurados nas laterais da boca (sem fechar a entrada).
      [-0.58, 0.58].forEach(function (desloc) {
        var phiV = phiBoca + desloc;
        var vx = Math.cos(phiV) * (ARVORE_OCA.raio - 0.1);
        var vz = Math.sin(phiV) * (ARVORE_OCA.raio - 0.1);
        var cipo = new THREE.Mesh(geoGalho, util.mat(0x3e7d32, { roughness: 1 }));
        cipo.scale.set(0.07, 1.9, 0.07);
        cipo.position.set(vx, 2.65, vz);
        g.add(cipo);
        for (var folhaIdx = 0; folhaIdx < 3; folhaIdx++) {
          var folha = new THREE.Mesh(geoCopa, util.mat(escolherLocal(VERDES_COPA), { roughness: 1 }));
          folha.scale.set(0.3, 0.2, 0.3);
          folha.position.set(vx + faixa(-0.18, 0.18), 3.3 - folhaIdx * 0.65, vz + faixa(-0.18, 0.18));
          g.add(folha);
        }
      });

      // Galhos e copa gigante por cima.
      var copaGigante = new THREE.Group();
      copaGigante.position.y = 9.4;
      g.add(copaGigante);
      for (var galhoIdx = 0; galhoIdx < 5; galhoIdx++) {
        var phiG = (galhoIdx / 5) * Math.PI * 2 + 0.4;
        var galho = new THREE.Mesh(geoGalho, util.mat(0x5d3f28, { roughness: 1 }));
        galho.scale.set(0.5, 4.2, 0.5);
        galho.position.set(Math.cos(phiG) * 1.7, 0.9, Math.sin(phiG) * 1.7);
        galho.rotation.z = Math.cos(phiG) * -0.85;
        galho.rotation.x = Math.sin(phiG) * 0.85;
        sombra(galho, true, false);
        copaGigante.add(galho);
      }
      [[0, 2.6, 0, 3.7], [-2.7, 1.7, 0.8, 2.7], [2.8, 1.9, -0.6, 2.9],
       [0.6, 1.5, 2.8, 2.5], [-0.8, 1.6, -2.8, 2.6]].forEach(function (par) {
        var bola = new THREE.Mesh(geoCopa, util.mat(escolherLocal(VERDES_COPA), { roughness: 0.95 }));
        bola.scale.set(par[3], par[3] * 0.82, par[3]);
        bola.position.set(par[0], par[1], par[2]);
        bola.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
        sombra(bola, true, false);
        copaGigante.add(bola);
      });
      animados.copas.push({
        grupo: copaGigante, fase: rng() * Math.PI * 2, forca: 0.006,
        x: ARVORE_OCA.x, z: ARVORE_OCA.z
      });
      placaEm(29.4, 18.6, 'Árvore Oca', -0.65);
    })();

    // ---------- mirante da colina + clareiras novas ----------
    (function miranteEClareiras() {
      var topoY = alturaTerreno(MIRANTE.x, MIRANTE.z);
      // Anel de pedras e banquinho no topo da colina.
      for (var i = 0; i < 8; i++) {
        var ang = (i / 8) * Math.PI * 2;
        var lx = MIRANTE.x + Math.cos(ang) * 2.3;
        var lz = MIRANTE.z + Math.sin(ang) * 2.3;
        var pedra = new THREE.Mesh(geoPedra, util.mat(0x848b91, { roughness: 1 }));
        var s = faixa(0.32, 0.5);
        pedra.scale.set(s, s * 0.8, s);
        pedra.position.set(lx, alturaTerreno(lx, lz) + s * 0.4, lz);
        pedra.rotation.y = rng() * Math.PI * 2;
        sombra(pedra, true, true);
        grupo.add(pedra);
      }
      // Luneta de madeira apontando para o oeste, sobre a floresta.
      var luneta = new THREE.Group();
      luneta.position.set(MIRANTE.x - 0.8, topoY, MIRANTE.z - 0.6);
      var posteLuneta = new THREE.Mesh(geoTronco, util.mat(0x6b4a2f, { roughness: 1 }));
      posteLuneta.scale.set(0.13, 1.15, 0.13);
      posteLuneta.position.y = 0.57;
      sombra(posteLuneta, true, true);
      luneta.add(posteLuneta);
      var tubo = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 1.25, 9),
        util.mat(0x8a6a42, { roughness: 0.8 }));
      tubo.position.set(-0.25, 1.3, 0);
      tubo.rotation.z = 1.25;
      sombra(tubo, true, false);
      luneta.add(tubo);
      var aro = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 12),
        util.mat(0xc9a24d, { roughness: 0.45, metalness: 0.5 }));
      aro.position.set(-0.83, 1.48, 0);
      aro.rotation.y = Math.PI / 2;
      aro.rotation.x = 0.32;
      luneta.add(aro);
      grupo.add(luneta);
      colisores.push({ x: MIRANTE.x - 0.8, z: MIRANTE.z - 0.6, raio: 0.38 });
      var bancoMirante = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 1.9, 9),
        util.mat(0x6b4a2f, { roughness: 1 }));
      bancoMirante.position.set(MIRANTE.x + 1.1, alturaTerreno(MIRANTE.x + 1.1, MIRANTE.z + 1.2) + 0.26, MIRANTE.z + 1.2);
      bancoMirante.rotation.z = Math.PI / 2;
      bancoMirante.rotation.y = 0.7;
      sombra(bancoMirante, true, true);
      grupo.add(bancoMirante);
      placaEm(MIRANTE.x + 3.2, MIRANTE.z + 2.6, 'Mirante', 0.85);

      // Clareiras novas: anel de pedrinhas, flores e cogumelos brilhantes.
      [CLAREIRA_SE, CLAREIRA_NO].forEach(function (clareira, idxClareira) {
        for (var pIdx = 0; pIdx < 9; pIdx++) {
          var angP = (pIdx / 9) * Math.PI * 2 + idxClareira;
          var px4 = clareira.x + Math.cos(angP) * 4.1;
          var pz4 = clareira.z + Math.sin(angP) * 4.1;
          var pedrinha = new THREE.Mesh(geoPedra, util.mat(0x9aa0a3, { roughness: 1 }));
          var sp = faixa(0.26, 0.42);
          pedrinha.scale.set(sp, sp * 0.75, sp);
          pedrinha.position.set(px4, alturaTerreno(px4, pz4) + sp * 0.38, pz4);
          pedrinha.rotation.y = rng() * Math.PI * 2;
          sombra(pedrinha, true, true);
          grupo.add(pedrinha);
        }
        for (var cmIdx = 0; cmIdx < 6; cmIdx++) {
          var angC = rng() * Math.PI * 2;
          var raioC2 = faixa(2.6, 3.7);
          cogumeloBrilhante(
            clareira.x + Math.cos(angC) * raioC2,
            clareira.z + Math.sin(angC) * raioC2,
            faixa(0.8, 1.4),
            cmIdx % 2 === 0 ? matBrilhoRoxo : matBrilhoAzul
          );
        }
      });
      // Flores das clareiras novas (instanciadas, assentadas no terreno).
      var floresClareira = [];
      [CLAREIRA_SE, CLAREIRA_NO].forEach(function (clareira) {
        for (var fIdx = 0; fIdx < 55; fIdx++) {
          var angF2 = rng() * Math.PI * 2;
          var raioF2 = Math.sqrt(rng()) * 3.8;
          floresClareira.push({
            x: clareira.x + Math.cos(angF2) * raioF2,
            z: clareira.z + Math.sin(angF2) * raioF2,
            h: faixa(0.22, 0.45)
          });
        }
      });
      var caulesClareira = new THREE.InstancedMesh(geoCaule, util.mat(0x3e7d32, { roughness: 1 }), floresClareira.length);
      var cabecasClareira = new THREE.InstancedMesh(geoCopa, util.mat(0xffffff, { roughness: 0.7 }), floresClareira.length);
      floresClareira.forEach(function (f, idx) {
        var baseF = alturaTerreno(f.x, f.z);
        dummy.position.set(f.x, baseF + f.h / 2, f.z);
        dummy.rotation.set(faixa(-0.12, 0.12), 0, faixa(-0.12, 0.12));
        dummy.scale.set(1, f.h, 1);
        dummy.updateMatrix();
        caulesClareira.setMatrixAt(idx, dummy.matrix);
        var s = faixa(0.08, 0.14);
        dummy.position.set(f.x, baseF + f.h + s * 0.6, f.z);
        dummy.rotation.set(rng() * 0.5, rng() * Math.PI * 2, rng() * 0.5);
        dummy.scale.set(s, s * 0.8, s);
        dummy.updateMatrix();
        cabecasClareira.setMatrixAt(idx, dummy.matrix);
        cabecasClareira.setColorAt(idx, corTmp.setHex(escolherLocal(CORES_FLOR)));
      });
      if (cabecasClareira.instanceColor) cabecasClareira.instanceColor.needsUpdate = true;
      grupo.add(caulesClareira);
      grupo.add(cabecasClareira);
      placaEm(CLAREIRA_SE.x - 4.6, CLAREIRA_SE.z - 2.4, 'Clareira das Flores', 0.7);
    })();

    // ---------- raios de luz entre as copas ----------
    var geoRaio = new THREE.ConeGeometry(1, 1, 12, 1, true);
    [[-6, -2], [5, -13], [-11, 9], [9, 6], [-3, -17], [13, -6],
     [18, -34], [-30, 24], [24, 30], [-26, -16], [2, -27], [30, 12]].forEach(function (pos) {
      var opacidade = faixa(0.05, 0.1);
      var matRaio = new THREE.MeshBasicMaterial({
        color: 0xffdf8a, transparent: true, opacity: opacidade,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      var raio = new THREE.Mesh(geoRaio, matRaio);
      var largura = faixa(1.3, 2.3);
      raio.scale.set(largura, 15, largura);
      raio.position.set(pos[0], alturaTerreno(pos[0], pos[1]) + 7.2, pos[1]);
      raio.rotation.z = 0.34;  // inclinado na direção do sol da tarde
      raio.rotation.x = -0.1;
      grupo.add(raio);
      animados.raios.push({
        mesh: raio, material: matRaio, opacidade: opacidade,
        fase: rng() * Math.PI * 2, x: pos[0], z: pos[1]
      });
    });

    // ---------- pólen / vaga-lumes flutuando ----------
    var QTD_POLEN = 220;
    var posPolen = new Float32Array(QTD_POLEN * 3);
    var basePolen = [];
    for (var p = 0; p < QTD_POLEN; p++) {
      var angP = rng() * Math.PI * 2;
      var raioP = Math.sqrt(rng()) * 42;
      var pxPolen = Math.cos(angP) * raioP, pzPolen = Math.sin(angP) * raioP;
      basePolen.push({
        x: pxPolen,
        y: alturaTerreno(pxPolen, pzPolen) + faixa(0.4, 4.2),
        z: pzPolen,
        fase: rng() * Math.PI * 2,
        velocidade: faixa(0.5, 1.1)
      });
    }
    var geoPolen = new THREE.BufferGeometry();
    geoPolen.setAttribute('position', new THREE.Float32BufferAttribute(posPolen, 3));
    var polen = new THREE.Points(geoPolen, new THREE.PointsMaterial({
      color: 0xffe9a8, size: 0.14, transparent: true, opacity: 0.9,
      depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
    }));
    grupo.add(polen);

    // Pétalas rosadas caindo devagar das árvores floridas.
    var QTD_PETALAS = 90;
    var posPetalas = new Float32Array(QTD_PETALAS * 3);
    var basePetalas = [];
    for (var pe = 0; pe < QTD_PETALAS; pe++) {
      var angPe = rng() * Math.PI * 2;
      var raioPe = 4 + Math.sqrt(rng()) * 36;
      var pxPetala = Math.cos(angPe) * raioPe, pzPetala = Math.sin(angPe) * raioPe;
      basePetalas.push({
        x: pxPetala,
        z: pzPetala,
        baseY: alturaTerreno(pxPetala, pzPetala),
        desloc: rng(),
        velocidade: faixa(0.05, 0.09),
        fase: rng() * Math.PI * 2
      });
    }
    var geoPetalas = new THREE.BufferGeometry();
    geoPetalas.setAttribute('position', new THREE.Float32BufferAttribute(posPetalas, 3));
    var petalas = new THREE.Points(geoPetalas, new THREE.PointsMaterial({
      color: 0xf7b8d0, size: 0.16, transparent: true, opacity: 0.85,
      depthWrite: false, sizeAttenuation: true
    }));
    grupo.add(petalas);

    // ---------- borboletas ----------
    function borboleta(centro, raioVoo, altura, corAsa) {
      var b = new THREE.Group();
      var corpo = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.05, 0.42, 6),
        util.mat(0x3a2e28, { roughness: 0.9 })
      );
      corpo.rotation.x = Math.PI / 2;
      b.add(corpo);

      var matAsa = new THREE.MeshStandardMaterial({
        color: corAsa, roughness: 0.6, side: THREE.DoubleSide,
        emissive: corAsa, emissiveIntensity: 0.25
      });
      var geoAsa = new THREE.CircleGeometry(0.24, 7);
      function asa(lado) {
        var pivo = new THREE.Group();
        var folha = new THREE.Mesh(geoAsa, matAsa);
        folha.rotation.x = -Math.PI / 2;
        folha.scale.set(1, 0.72, 1);
        folha.position.x = lado * 0.24;
        pivo.add(folha);
        b.add(pivo);
        return pivo;
      }
      grupo.add(b);
      animados.borboletas.push({
        grupo: b, asaE: asa(-1), asaD: asa(1),
        centro: centro, raio: raioVoo, altura: altura,
        velocidade: faixa(0.35, 0.55) * (rng() < 0.5 ? 1 : -1),
        fase: rng() * Math.PI * 2
      });
    }
    borboleta({ x: -6, z: 8 }, 3.2, 1.6, 0xf27bb5);
    borboleta({ x: LAGO.x - 3, z: LAGO.z + 3 }, 2.8, 1.4, 0x6fc3f2);
    borboleta({ x: CLAREIRA.x + 3.5, z: CLAREIRA.z + 2 }, 2.6, 1.8, 0xffb84d);
    borboleta({ x: 7, z: 13 }, 3.6, 1.5, 0xb78bf2);
    borboleta({ x: CLAREIRA_SE.x, z: CLAREIRA_SE.z }, 3.4, 1.6, 0xf27bb5);
    borboleta({ x: CLAREIRA_NO.x, z: CLAREIRA_NO.z }, 3.0, 1.5, 0xffd94d);
    borboleta({ x: PONTE.x + 4, z: PONTE.z + 3 }, 3.2, 1.7, 0x6fc3f2);
    borboleta({ x: RUINA.x, z: RUINA.z + 4 }, 3.6, 1.9, 0xb78bf2);

    // ---------- animação ----------
    // Detalhe longe do jogador é pulado/escondido (borboletas, raios de luz,
    // pólen, pétalas, fumaça e balanço de copa só perto).
    function atualizar(t, dt, posJogador) {
      function perto(x, z, raio) {
        if (!posJogador) return true;
        var dx = posJogador.x - x, dz = posJogador.z - z;
        return dx * dx + dz * dz < raio * raio;
      }

      // Balanço leve das copas ao vento (só as perto do jogador).
      for (var i = 0; i < animados.copas.length; i++) {
        var copa = animados.copas[i];
        if (!perto(copa.x, copa.z, 38)) continue;
        copa.grupo.rotation.z = Math.sin(t * 0.7 + copa.fase) * copa.forca;
        copa.grupo.rotation.x = Math.cos(t * 0.55 + copa.fase) * copa.forca * 0.7;
      }

      // Correnteza do rio deslizando (barato: só o offset da textura).
      if (animados.rio) {
        animados.rio.textura.offset.x = (t * 0.045) % 1;
        animados.rio.material.emissiveIntensity = 0.28 + Math.sin(t * 0.9) * 0.08;
      }

      // Pólen/vaga-lumes e pétalas cobrem a floresta toda; só somem se o
      // jogador sair da área (o custo é atualizar ~310 pontos).
      var mostrarParticulas = !posJogador || Math.hypot(posJogador.x, posJogador.z) < 46;
      polen.visible = mostrarParticulas;
      petalas.visible = mostrarParticulas;
      if (mostrarParticulas) {
        var arrPolen = geoPolen.attributes.position.array;
        for (var p = 0; p < QTD_POLEN; p++) {
          var bp = basePolen[p];
          arrPolen[p * 3] = bp.x + Math.sin(t * 0.3 * bp.velocidade + bp.fase) * 0.7;
          arrPolen[p * 3 + 1] = bp.y + Math.sin(t * bp.velocidade + bp.fase * 2) * 0.45;
          arrPolen[p * 3 + 2] = bp.z + Math.cos(t * 0.24 * bp.velocidade + bp.fase) * 0.7;
        }
        geoPolen.attributes.position.needsUpdate = true;

        var arrPetalas = geoPetalas.attributes.position.array;
        for (var pe = 0; pe < QTD_PETALAS; pe++) {
          var bpe = basePetalas[pe];
          var queda = (bpe.desloc + t * bpe.velocidade) % 1;
          arrPetalas[pe * 3] = bpe.x + Math.sin(t * 0.9 + bpe.fase) * 0.8;
          arrPetalas[pe * 3 + 1] = bpe.baseY + 5.5 - queda * 5.3;
          arrPetalas[pe * 3 + 2] = bpe.z + Math.cos(t * 0.7 + bpe.fase) * 0.8;
        }
        geoPetalas.attributes.position.needsUpdate = true;
      }

      // Borboletas voando em círculo, batendo as asas (só perto).
      for (var b = 0; b < animados.borboletas.length; b++) {
        var borb = animados.borboletas[b];
        var visivel = perto(borb.centro.x, borb.centro.z, 34);
        borb.grupo.visible = visivel;
        if (!visivel) continue;
        var ang = t * borb.velocidade + borb.fase;
        var x = borb.centro.x + Math.cos(ang) * borb.raio;
        var z = borb.centro.z + Math.sin(ang) * borb.raio;
        var y = alturaTerreno(borb.centro.x, borb.centro.z) + borb.altura
          + Math.sin(t * 1.7 + borb.fase) * 0.35;
        borb.grupo.position.set(x, y, z);
        var angSeg = ang + 0.12 * Math.sign(borb.velocidade);
        borb.grupo.lookAt(
          borb.centro.x + Math.cos(angSeg) * borb.raio,
          y,
          borb.centro.z + Math.sin(angSeg) * borb.raio
        );
        var batida = Math.sin(t * 17 + borb.fase * 3) * 0.95;
        borb.asaE.rotation.z = batida;
        borb.asaD.rotation.z = -batida;
      }

      // Fumaça fraca da fogueira apagada (só perto do acampamento).
      if (animados.fumaca) {
        var fum = animados.fumaca;
        var fumVisivel = perto(fum.base.x, fum.base.z, 32);
        fum.pontos.visible = fumVisivel;
        if (fumVisivel) {
          var arrFum = fum.geo.attributes.position.array;
          for (var fi = 0; fi < fum.qtd; fi++) {
            var cicloF = (fi / fum.qtd + t * 0.07) % 1;
            arrFum[fi * 3] = fum.base.x + Math.sin(t * 0.8 + fi * 1.7) * 0.22 + cicloF * 0.9;
            arrFum[fi * 3 + 1] = fum.base.y + cicloF * 2.6;
            arrFum[fi * 3 + 2] = fum.base.z + Math.cos(t * 0.6 + fi * 2.3) * 0.22;
          }
          fum.geo.attributes.position.needsUpdate = true;
        }
      }

      // Ondulações do lago expandindo e sumindo.
      for (var a = 0; a < animados.aneisLago.length; a++) {
        var anelLago = animados.aneisLago[a];
        var ciclo = (t * 0.22 + anelLago.fase) % 1;
        var escalaAnel = 0.4 + ciclo * 2.4;
        anelLago.mesh.scale.set(escalaAnel, escalaAnel, 1);
        anelLago.mesh.material.opacity = 0.4 * (1 - ciclo);
      }
      aguaMat.emissiveIntensity = 0.3 + Math.sin(t * 0.8) * 0.1;

      // Raios de luz respirando bem de leve (só os perto do jogador).
      for (var r = 0; r < animados.raios.length; r++) {
        var raioLuz = animados.raios[r];
        var raioVisivel = perto(raioLuz.x, raioLuz.z, 38);
        raioLuz.mesh.visible = raioVisivel;
        if (!raioVisivel) continue;
        raioLuz.material.opacity = raioLuz.opacidade * (0.8 + 0.25 * Math.sin(t * 0.45 + raioLuz.fase));
      }

      // Lanternas tremulando e cogumelos do círculo de fadas pulsando.
      for (var l = 0; l < animados.lanternas.length; l++) {
        var lant = animados.lanternas[l];
        lant.material.emissiveIntensity = 2.1 + Math.sin(t * 6 + lant.fase) * 0.35
          + Math.sin(t * 13.7 + lant.fase * 2) * 0.15;
      }
      luzClareira.intensity = 14 + Math.sin(t * 2.2) * 2.2;
      luzEntrada.intensity = 9 + Math.sin(t * 5.1) * 1.1;
      luzArvoreOca.intensity = 10 + Math.sin(t * 1.8) * 2.4;
      matBrilhoAzul.emissiveIntensity = 1.5 + Math.sin(t * 2) * 0.55;
      matBrilhoRoxo.emissiveIntensity = 1.35 + Math.cos(t * 2) * 0.5;
      for (var bn = 0; bn < animados.brilhosNovos.length; bn++) {
        var brilho = animados.brilhosNovos[bn];
        if (!perto(brilho.x, brilho.z, 36)) continue;
        brilho.material.emissiveIntensity = brilho.base + Math.sin(t * 2.1 + brilho.fase) * 0.5;
      }
    }

    atualizar(0, 0); // partículas e borboletas já no lugar no primeiro frame

    // Performance: funde o estático por material; o que anima fica fora.
    // (rio/lanternas/brilhos animam só material/textura: fundir não quebra)
    animados.copas.forEach(function (c) { util.marcarAnimado(c.grupo); });
    animados.borboletas.forEach(function (b) {
      util.marcarAnimado([b.grupo, b.asaE, b.asaD]);
    });
    animados.aneisLago.forEach(function (a) { util.marcarAnimado(a.mesh); });
    animados.raios.forEach(function (r) { util.marcarAnimado(r.mesh); });
    // dentro das copas que balançam, as peças são rígidas: funde lá dentro
    animados.copas.forEach(function (c) { util.fundirEstaticos(c.grupo); });
    animados.borboletas.forEach(function (b) { util.fundirEstaticos(b.grupo); });
    util.fundirEstaticos(grupo, { celula: 16 }); /* celulas p/ culling por distancia/frustum */

    return {
      grupo: grupo,
      spawn: { x: SPAWN.x, z: SPAWN.z, rotY: Math.PI },
      limites: { minX: -46, maxX: 46, minZ: -46, maxZ: 46 },
      colisores: colisores,
      pontosInteresse: [
        { x: CLAREIRA.x, z: CLAREIRA.z, raio: 3.5, texto: 'Clareira dos cogumelos' },
        { x: LAGO.x, z: LAGO.z, raio: 4.5, texto: 'Lago espelhado' },
        { x: 0.8, z: 8.8, raio: 3, texto: 'Entrada da Floresta Sussurrante' },
        { x: TRONCO_CAIDO.x, z: TRONCO_CAIDO.z, raio: 2.8, texto: 'Tronco caído coberto de musgo' },
        { x: PONTE.x, z: PONTE.z, raio: 4.2, texto: 'Rio Sussurrante — ponte de tronco' },
        { x: VAU.x, z: VAU.z, raio: 3.6, texto: 'Vau raso do rio' },
        { x: RUINA.x, z: RUINA.z, raio: 5.5, texto: 'Ruína antiga' },
        { x: ACAMPAMENTO.x, z: ACAMPAMENTO.z, raio: 5, texto: 'Acampamento abandonado' },
        { x: ARVORE_OCA.x, z: ARVORE_OCA.z, raio: 5.5, texto: 'Árvore gigante oca' },
        { x: MIRANTE.x, z: MIRANTE.z, raio: 4, y: alturaTerreno(MIRANTE.x, MIRANTE.z), texto: 'Mirante da colina' },
        { x: CLAREIRA_SE.x, z: CLAREIRA_SE.z, raio: 4.2, texto: 'Clareira das flores' },
        { x: CLAREIRA_NO.x, z: CLAREIRA_NO.z, raio: 4.2, texto: 'Clareira do vau' }
      ],
      ceu: 0xa9cde3,
      neblina: { cor: 0xb4d2b2, perto: 30, longe: 98 },
      atualizar: atualizar,
      alturaEm: alturaEm,
      contem: contem
    };
  }
};
