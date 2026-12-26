// Cenário: Taberna do Javali — interior quente e acolhedor para a mesa de RPG 3D.
// Contrato: window.CENARIOS['taberna'] = { nome, construir(THREE, util) }
// Sem assets externos: todas as texturas são desenhadas em canvas via util.
window.CENARIOS = window.CENARIOS || {};

window.CENARIOS['taberna'] = {
  nome: 'Taberna',
  construir: function (THREE, util) {
    var grupo = new THREE.Group();

    // ---------- RNG determinístico (cena estável a cada entrada) ----------
    var semente = 1234567;
    function rnd() {
      semente = (semente * 1664525 + 1013904223) >>> 0;
      return semente / 4294967296;
    }
    function entre(a, b) { return a + rnd() * (b - a); }
    function pegar(arr) { return arr[Math.floor(rnd() * arr.length) % arr.length]; }

    // ---------- Texturas desenhadas em canvas ----------
    function textura(larg, alt, desenhar, repX, repY) {
      var tex = util.texturaCanvas(larg, alt, function (ctx) {
        desenhar(ctx, ctx.canvas.width, ctx.canvas.height);
      });
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      if (repX) tex.repeat.set(repX, repY || 1);
      if ('colorSpace' in tex && THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }

    // Piso de tábuas com veios, juntas e nós
    var texPiso = textura(512, 512, function (ctx, w, h) {
      var tons = ['#7a5230', '#835a34', '#714a2a', '#8a6238', '#79522e', '#6e4726'];
      var altTabua = h / 6;
      for (var i = 0; i < 6; i++) {
        ctx.fillStyle = tons[i % tons.length];
        ctx.fillRect(0, i * altTabua, w, altTabua);
        // veios
        for (var v = 0; v < 26; v++) {
          var y = i * altTabua + rnd() * altTabua;
          ctx.strokeStyle = 'rgba(46,26,12,' + entre(0.10, 0.30).toFixed(2) + ')';
          ctx.lineWidth = entre(0.6, 1.8);
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (var x = 0; x <= w; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.02 + v) * 2.2);
          ctx.stroke();
        }
        // nó
        if (rnd() > 0.35) {
          var kx = entre(40, w - 40), ky = i * altTabua + altTabua / 2;
          ctx.fillStyle = 'rgba(40,22,10,0.75)';
          ctx.beginPath(); ctx.ellipse(kx, ky, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(40,22,10,0.4)';
          ctx.beginPath(); ctx.ellipse(kx, ky, 13, 8, 0, 0, Math.PI * 2); ctx.stroke();
        }
        // junta horizontal + junta vertical desencontrada
        ctx.fillStyle = 'rgba(24,13,6,0.9)';
        ctx.fillRect(0, i * altTabua - 1.5, w, 3);
        var jx = ((i * 197) % w);
        ctx.fillRect(jx, i * altTabua, 3, altTabua);
        // pregos
        ctx.fillStyle = 'rgba(20,16,14,0.85)';
        [jx + 12, jx + w / 2].forEach(function (px) {
          ctx.beginPath(); ctx.arc(px % w, i * altTabua + 9, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px % w, (i + 1) * altTabua - 9, 2.2, 0, Math.PI * 2); ctx.fill();
        });
      }
    }, 4, 8);

    // Parede: reboco quente em cima, pedra embaixo, viga de transição
    function desenhaParede(ctx, w, h) {
      var grad = ctx.createLinearGradient(0, 0, 0, h * 0.68);
      grad.addColorStop(0, '#a87f57');
      grad.addColorStop(1, '#96714c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h * 0.70);
      for (var i = 0; i < 260; i++) { // manchas do reboco
        ctx.fillStyle = 'rgba(' + (rnd() > 0.5 ? '70,48,28' : '210,175,130') + ',' + entre(0.04, 0.12).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(rnd() * w, rnd() * h * 0.68, entre(8, 46), entre(5, 22), rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // base de pedra
      ctx.fillStyle = '#4c4238';
      ctx.fillRect(0, h * 0.70, w, h * 0.30);
      var tonsPedra = ['#7d7060', '#8a7a66', '#6f6152', '#94826c', '#776855'];
      var linhaH = h * 0.30 / 3;
      for (var l = 0; l < 3; l++) {
        var x = (l % 2) * -40;
        while (x < w) {
          var bw = entre(70, 120);
          ctx.fillStyle = pegar(tonsPedra);
          ctx.fillRect(x + 3, h * 0.70 + l * linhaH + 3, bw - 6, linhaH - 6);
          ctx.fillStyle = 'rgba(255,240,210,0.10)';
          ctx.fillRect(x + 3, h * 0.70 + l * linhaH + 3, bw - 6, 5);
          x += bw;
        }
      }
      // viga horizontal separando pedra e reboco
      ctx.fillStyle = '#4a2f1a';
      ctx.fillRect(0, h * 0.665, w, h * 0.04);
      ctx.fillStyle = 'rgba(255,220,170,0.14)';
      ctx.fillRect(0, h * 0.665, w, 3);
    }
    var texParedeLonga = textura(512, 512, desenhaParede, 4, 1);
    var texParedeCurta = textura(512, 512, desenhaParede, 3, 1);

    // Pedra grande da lareira
    var texPedra = textura(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#453b31';
      ctx.fillRect(0, 0, w, h);
      var tons = ['#857664', '#776855', '#91816c', '#6d5f4f', '#7e6f5c'];
      var linhaH = h / 6;
      for (var l = 0; l < 6; l++) {
        var x = (l % 2) * -55;
        while (x < w) {
          var bw = entre(95, 150);
          ctx.fillStyle = pegar(tons);
          ctx.fillRect(x + 4, l * linhaH + 4, bw - 8, linhaH - 8);
          ctx.fillStyle = 'rgba(255,240,210,0.10)';
          ctx.fillRect(x + 4, l * linhaH + 4, bw - 8, 6);
          ctx.fillStyle = 'rgba(0,0,0,0.18)';
          ctx.fillRect(x + 4, (l + 1) * linhaH - 11, bw - 8, 7);
          for (var p = 0; p < 14; p++) {
            ctx.fillStyle = 'rgba(40,30,20,' + entre(0.05, 0.16).toFixed(2) + ')';
            ctx.beginPath();
            ctx.arc(x + rnd() * bw, l * linhaH + rnd() * linhaH, entre(1.5, 5), 0, Math.PI * 2);
            ctx.fill();
          }
          x += bw;
        }
      }
    }, 1.6, 1.6);

    // Madeira com veios (balcão, mesas, vigas)
    function desenhaMadeira(base, veio) {
      return function (ctx, w, h) {
        ctx.fillStyle = base;
        ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 70; i++) {
          var y = rnd() * h;
          ctx.strokeStyle = veio.replace('A', entre(0.10, 0.32).toFixed(2));
          ctx.lineWidth = entre(0.7, 2.4);
          ctx.beginPath();
          ctx.moveTo(0, y);
          for (var x = 0; x <= w; x += 24) ctx.lineTo(x, y + Math.sin(x * 0.03 + i * 1.7) * 2.6);
          ctx.stroke();
        }
        for (var n = 0; n < 5; n++) {
          var kx = rnd() * w, ky = rnd() * h;
          ctx.strokeStyle = veio.replace('A', '0.45');
          ctx.beginPath(); ctx.ellipse(kx, ky, 9, 5, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(kx, ky, 4, 2.4, 0, 0, Math.PI * 2); ctx.stroke();
        }
      };
    }
    var texMadeira = textura(256, 256, desenhaMadeira('#7c522c', 'rgba(44,25,11,A)'), 1, 1);
    var texMadeiraVertical = textura(256, 256, function (ctx, w, h) {
      ctx.fillStyle = '#7c522c';
      ctx.fillRect(0, 0, w, h);
      var duelas = 6;
      for (var i = 0; i < duelas; i++) {
        ctx.fillStyle = 'rgba(' + (i % 2 ? '255,214,160' : '40,22,10') + ',0.10)';
        ctx.fillRect(i * w / duelas, 0, w / duelas, h);
        ctx.fillStyle = 'rgba(30,17,8,0.85)';
        ctx.fillRect(i * w / duelas - 1, 0, 2.5, h);
        for (var v = 0; v < 9; v++) {
          var x = i * w / duelas + rnd() * w / duelas;
          ctx.strokeStyle = 'rgba(44,25,11,' + entre(0.12, 0.3).toFixed(2) + ')';
          ctx.lineWidth = entre(0.7, 1.8);
          ctx.beginPath();
          ctx.moveTo(x, 0);
          for (var y = 0; y <= h; y += 24) ctx.lineTo(x + Math.sin(y * 0.03 + v * 2.1) * 2.2, y);
          ctx.stroke();
        }
      }
    }, 2, 1);
    var texMadeiraEscura = textura(256, 256, desenhaMadeira('#54371e', 'rgba(26,14,6,A)'), 1, 1);

    // Tapete vermelho com bordas e losangos
    var texTapete = textura(512, 340, function (ctx, w, h) {
      ctx.fillStyle = '#6e1a1e';
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) {
        ctx.fillStyle = 'rgba(' + (rnd() > 0.5 ? '40,8,10' : '150,60,55') + ',' + entre(0.05, 0.16).toFixed(2) + ')';
        ctx.fillRect(rnd() * w, rnd() * h, entre(2, 9), entre(1, 4));
      }
      ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 7;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      ctx.strokeStyle = '#3d2b16'; ctx.lineWidth = 14;
      ctx.strokeRect(38, 38, w - 76, h - 76);
      ctx.strokeStyle = '#c9973f'; ctx.lineWidth = 3;
      ctx.strokeRect(52, 52, w - 104, h - 104);
      function losango(cx, cy, r, cor) {
        ctx.strokeStyle = cor; ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r * 0.72, cy);
        ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r * 0.72, cy);
        ctx.closePath(); ctx.stroke();
        ctx.fillStyle = cor;
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
      }
      for (var d = 0; d < 4; d++) {
        losango(w * (0.2 + d * 0.2), h / 2, 58, '#d9a94e');
        losango(w * (0.2 + d * 0.2), h / 2, 34, '#e8d5a8');
      }
      for (var b = 0; b < 12; b++) {
        losango(38 + b * (w - 76) / 11, 38, 11, '#c9973f');
        losango(38 + b * (w - 76) / 11, h - 38, 11, '#c9973f');
      }
    });

    // Pôster "PROCURA-SE" com o javali desenhado
    var texPoster = textura(256, 340, function (ctx, w, h) {
      ctx.fillStyle = '#d9c08f';
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 160; i++) {
        ctx.fillStyle = 'rgba(140,105,60,' + entre(0.05, 0.18).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, entre(4, 26), entre(3, 14), rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = 5;
      ctx.strokeRect(10, 10, w - 20, h - 20);
      ctx.fillStyle = '#402a12';
      ctx.textAlign = 'center';
      ctx.font = 'bold 34px Georgia, serif';
      ctx.fillText('PROCURA-SE', w / 2, 52);
      // javali
      ctx.fillStyle = '#4a3520';
      ctx.beginPath(); ctx.ellipse(w / 2 - 6, 158, 74, 44, 0, 0, Math.PI * 2); ctx.fill(); // corpo
      ctx.beginPath(); ctx.ellipse(w / 2 + 62, 146, 32, 28, 0, 0, Math.PI * 2); ctx.fill(); // cabeça
      ctx.beginPath(); ctx.ellipse(w / 2 + 92, 158, 13, 11, 0, 0, Math.PI * 2); ctx.fill(); // focinho
      ctx.beginPath(); // orelha
      ctx.moveTo(w / 2 + 40, 122); ctx.lineTo(w / 2 + 52, 96); ctx.lineTo(w / 2 + 62, 124);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(w / 2 - 62, 188, 13, 40); // pernas
      ctx.fillRect(w / 2 + 30, 188, 13, 40);
      ctx.strokeStyle = '#4a3520'; ctx.lineWidth = 5; // rabo
      ctx.beginPath(); ctx.moveTo(w / 2 - 78, 140);
      ctx.quadraticCurveTo(w / 2 - 98, 150, w / 2 - 92, 172); ctx.stroke();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 6; // presas
      ctx.beginPath(); ctx.arc(w / 2 + 84, 168, 15, Math.PI * 0.9, Math.PI * 1.75); ctx.stroke();
      ctx.fillStyle = '#d9c08f'; // olho
      ctx.beginPath(); ctx.arc(w / 2 + 66, 140, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#402a12';
      ctx.font = 'bold 27px Georgia, serif';
      ctx.fillText('O JAVALI', w / 2, 272);
      ctx.font = '19px Georgia, serif';
      ctx.fillText('500 moedas de ouro', w / 2, 302);
    });

    // Quadro: paisagem ao entardecer
    var texQuadro = textura(384, 256, function (ctx, w, h) {
      var ceu = ctx.createLinearGradient(0, 0, 0, h);
      ceu.addColorStop(0, '#2c3a63');
      ceu.addColorStop(0.55, '#b45a3c');
      ceu.addColorStop(0.78, '#e8a04e');
      ceu.addColorStop(1, '#3a2a1a');
      ctx.fillStyle = ceu;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f7d98a';
      ctx.beginPath(); ctx.arc(w * 0.68, h * 0.62, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d3455'; // montanhas
      ctx.beginPath();
      ctx.moveTo(0, h * 0.72); ctx.lineTo(w * 0.22, h * 0.38); ctx.lineTo(w * 0.42, h * 0.66);
      ctx.lineTo(w * 0.60, h * 0.44); ctx.lineTo(w, h * 0.74); ctx.lineTo(w, h); ctx.lineTo(0, h);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241a12'; // chão e casinha
      ctx.fillRect(0, h * 0.80, w, h * 0.20);
      ctx.fillRect(w * 0.12, h * 0.66, 64, 40);
      ctx.beginPath();
      ctx.moveTo(w * 0.12 - 8, h * 0.66); ctx.lineTo(w * 0.12 + 32, h * 0.52); ctx.lineTo(w * 0.12 + 72, h * 0.66);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffca6a';
      ctx.fillRect(w * 0.12 + 12, h * 0.71, 11, 13);
      ctx.fillRect(w * 0.12 + 40, h * 0.71, 11, 13);
      for (var i = 0; i < 40; i++) { // estrelas
        ctx.fillStyle = 'rgba(255,250,230,' + entre(0.4, 1).toFixed(2) + ')';
        ctx.fillRect(rnd() * w, rnd() * h * 0.35, 2, 2);
      }
    });

    // Cardápio de giz
    var texCardapio = textura(256, 320, function (ctx, w, h) {
      ctx.fillStyle = '#26221e';
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 120; i++) {
        ctx.fillStyle = 'rgba(230,225,210,' + entre(0.02, 0.07).toFixed(2) + ')';
        ctx.beginPath(); ctx.ellipse(rnd() * w, rnd() * h, entre(6, 30), entre(3, 10), rnd() * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f0e6cc';
      ctx.textAlign = 'center';
      ctx.font = 'bold 30px Georgia, serif';
      ctx.fillText('CARDÁPIO', w / 2, 48);
      ctx.strokeStyle = '#f0e6cc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(36, 64); ctx.lineTo(w - 36, 64); ctx.stroke();
      ctx.font = '20px Georgia, serif';
      ctx.textAlign = 'left';
      var itens = [['Cerveja', '2'], ['Hidromel', '5'], ['Ensopado', '6'], ['Pão e queijo', '3'], ['Javali assado', '12'], ['Cama p/ noite', '8']];
      itens.forEach(function (item, idx) {
        var y = 104 + idx * 34;
        ctx.fillText(item[0], 28, y);
        ctx.textAlign = 'right';
        ctx.fillText(item[1] + ' po', w - 28, y);
        ctx.textAlign = 'left';
      });
    });

    // Janela: noite lá fora, lua, telhados
    var texJanela = textura(256, 320, function (ctx, w, h) {
      var ceu = ctx.createLinearGradient(0, 0, 0, h);
      ceu.addColorStop(0, '#0d1836');
      ceu.addColorStop(0.7, '#233a66');
      ceu.addColorStop(1, '#31497a');
      ctx.fillStyle = ceu;
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 90; i++) {
        ctx.fillStyle = 'rgba(255,252,235,' + entre(0.35, 1).toFixed(2) + ')';
        var r = entre(0.7, 2.1);
        ctx.beginPath(); ctx.arc(rnd() * w, rnd() * h * 0.72, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f2ecd8'; // lua
      ctx.beginPath(); ctx.arc(w * 0.72, h * 0.20, 27, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#16264c';
      ctx.beginPath(); ctx.arc(w * 0.72 + 15, h * 0.20 - 7, 23, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a1020'; // telhados
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(0, h * 0.80); ctx.lineTo(w * 0.30, h * 0.68);
      ctx.lineTo(w * 0.55, h * 0.82); ctx.lineTo(w * 0.78, h * 0.70); ctx.lineTo(w, h * 0.84);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      ctx.fillRect(w * 0.80, h * 0.58, 13, 42); // chaminé
      ctx.fillStyle = '#ffca6a';
      [[0.16, 0.86], [0.40, 0.90], [0.66, 0.87], [0.88, 0.92]].forEach(function (p) {
        ctx.fillRect(w * p[0], h * p[1], 9, 12);
      });
    });

    // Sprite suave para partículas de faísca
    var texFaisca = textura(64, 64, function (ctx, w, h) {
      var g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,210,130,0.85)');
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });

    // ---------- Materiais ----------
    function matTex(tex, cor, rugosidade) {
      return new THREE.MeshStandardMaterial({
        map: tex, color: cor || 0xffffff,
        roughness: rugosidade == null ? 0.92 : rugosidade, metalness: 0
      });
    }
    var M = {
      piso: matTex(texPiso),
      paredeLonga: matTex(texParedeLonga),
      paredeCurta: matTex(texParedeCurta),
      pedra: matTex(texPedra),
      madeira: matTex(texMadeira, 0xffffff, 0.85),
      madeiraVertical: matTex(texMadeiraVertical, 0xffffff, 0.88),
      madeiraEscura: matTex(texMadeiraEscura, 0xffffff, 0.9),
      teto: matTex(texPiso, 0x5f4630, 0.95),
      viga: util.mat(0x4a2f1a, { roughness: 0.92 }),
      madeiraClara: util.mat(0xa9743f, { roughness: 0.85 }),
      ferro: util.mat(0x33302e, { roughness: 0.5, metalness: 0.65 }),
      latao: util.mat(0xc9973f, { roughness: 0.35, metalness: 0.8 }),
      couro: util.mat(0x6e3b22, { roughness: 0.95 }),
      tecidoVermelho: util.mat(0x7a2026, { roughness: 1 }),
      tecidoVerde: util.mat(0x44582e, { roughness: 1 }),
      tecidoBege: util.mat(0xb49a72, { roughness: 1 }),
      ceramica: util.mat(0xcbb59a, { roughness: 0.6 }),
      papel: util.mat(0xe8dcc0, { roughness: 0.95 }),
      cera: util.mat(0xf0e2c4, { roughness: 0.55 }),
      carvao: util.mat(0x1c1512, { roughness: 1 }),
      pao: util.mat(0xc98d4e, { roughness: 0.9 }),
      queijo: util.mat(0xe8b84e, { roughness: 0.7 }),
      maca: util.mat(0xa8281e, { roughness: 0.45 }),
      folha: util.mat(0x4a6b2e, { roughness: 1 }),
      espuma: util.mat(0xf5ead0, { roughness: 0.8 }),
      cerveja: util.mat(0xc47e22, { roughness: 0.3 })
    };
    var matBrasa = new THREE.MeshStandardMaterial({
      color: 0x2a0f06, roughness: 1, emissive: 0xff5a14, emissiveIntensity: 1.6
    });
    var matChamaExterna = new THREE.MeshBasicMaterial({
      color: 0xff7a1e, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var matChamaInterna = new THREE.MeshBasicMaterial({
      color: 0xffc93e, transparent: true, opacity: 0.8,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var matChamaVela = new THREE.MeshBasicMaterial({
      color: 0xffd98a, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var coresGarrafa = [0x2e6b34, 0x7a4a16, 0x5e1f24, 0x24486e, 0x6b5a16, 0x3d2a5e];
    var matsGarrafa = coresGarrafa.map(function (cor) {
      return new THREE.MeshStandardMaterial({
        color: cor, roughness: 0.18, metalness: 0.05,
        transparent: true, opacity: 0.82, emissive: cor, emissiveIntensity: 0.16
      });
    });

    // ---------- Helpers de montagem (geometrias reaproveitadas) ----------
    var cacheGeo = {};
    function geoCaixa(w, h, d) {
      var k = 'c' + w + ',' + h + ',' + d;
      if (!cacheGeo[k]) cacheGeo[k] = new THREE.BoxGeometry(w, h, d);
      return cacheGeo[k];
    }
    function geoCil(rt, rb, h, seg) {
      var k = 'y' + rt + ',' + rb + ',' + h + ',' + (seg || 14);
      if (!cacheGeo[k]) cacheGeo[k] = new THREE.CylinderGeometry(rt, rb, h, seg || 14);
      return cacheGeo[k];
    }
    function caixa(pai, mat, w, h, d, x, y, z, ry) {
      var m = new THREE.Mesh(geoCaixa(w, h, d), mat);
      m.position.set(x, y, z);
      if (ry) m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true;
      pai.add(m);
      return m;
    }
    function cil(pai, mat, rt, rb, h, x, y, z, seg) {
      var m = new THREE.Mesh(geoCil(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      m.castShadow = true; m.receiveShadow = true;
      pai.add(m);
      return m;
    }
    function esfera(pai, mat, r, x, y, z, sx, sy, sz) {
      var k = 'e' + r;
      if (!cacheGeo[k]) cacheGeo[k] = new THREE.SphereGeometry(r, 14, 10);
      var m = new THREE.Mesh(cacheGeo[k], mat);
      m.position.set(x, y, z);
      if (sx) m.scale.set(sx, sy || 1, sz || 1);
      m.castShadow = true; m.receiveShadow = true;
      pai.add(m);
      return m;
    }
    function torus(pai, mat, r, tubo, x, y, z, rx, ry) {
      var k = 't' + r + ',' + tubo;
      if (!cacheGeo[k]) cacheGeo[k] = new THREE.TorusGeometry(r, tubo, 8, 28);
      var m = new THREE.Mesh(cacheGeo[k], mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      m.castShadow = true; m.receiveShadow = true;
      pai.add(m);
      return m;
    }

    // Animações registradas para o atualizar()
    var chamasLareira = [];
    var chamasVela = [];
    var luzesTremulantes = [];
    var pendurados = [];

    // ---------- Sala: piso, paredes, teto, vigas ----------
    var LARG = 18, PROF = 14, ALT = 6.3;
    var piso = new THREE.Mesh(new THREE.PlaneGeometry(LARG, PROF), M.piso);
    piso.rotation.x = -Math.PI / 2;
    piso.receiveShadow = true;
    grupo.add(piso);

    var teto = new THREE.Mesh(new THREE.PlaneGeometry(LARG, PROF), M.teto);
    teto.rotation.x = Math.PI / 2;
    teto.position.y = ALT;
    teto.castShadow = true; // segura o sol do núcleo lá fora
    grupo.add(teto);

    function parede(mat, w, x, z, ry) {
      return caixa(grupo, mat, w, ALT, 0.3, x, ALT / 2, z, ry); // castShadow: interior noturno
    }
    // norte (balcão) com vão de porta p/ cozinha em x=4,6 (lintel acima de 2,45)
    caixa(grupo, M.paredeLonga, 13.35, ALT, 0.3, -2.625, ALT / 2, -PROF / 2 - 0.15);
    caixa(grupo, M.paredeLonga, 4.15, ALT, 0.3, 7.225, ALT / 2, -PROF / 2 - 0.15);
    caixa(grupo, M.paredeLonga, 1.1, ALT - 2.45, 0.3, 4.6, 2.45 + (ALT - 2.45) / 2, -PROF / 2 - 0.15);
    parede(M.paredeLonga, LARG + 0.6, 0, PROF / 2 + 0.15, 0);           // sul (porta)
    parede(M.paredeCurta, PROF + 0.6, -LARG / 2 - 0.15, 0, Math.PI / 2); // oeste (lareira)
    // leste (janela) com vão de porta p/ quintal em z=-5,6 (lintel acima de 2,4)
    caixa(grupo, M.paredeCurta, 1.1, ALT, 0.3, LARG / 2 + 0.15, ALT / 2, -6.75, Math.PI / 2);
    caixa(grupo, M.paredeCurta, 12.3, ALT, 0.3, LARG / 2 + 0.15, ALT / 2, 1.15, Math.PI / 2);
    caixa(grupo, M.paredeCurta, 1.2, ALT - 2.4, 0.3, LARG / 2 + 0.15, 2.4 + (ALT - 2.4) / 2, -5.6, Math.PI / 2);

    // Rodapé e lambril de madeira nas paredes livres
    function lambril(x, z, comprimento, ry) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      grupo.add(g);
      caixa(g, M.madeiraEscura, comprimento, 1.02, 0.06, 0, 0.51, 0);
      caixa(g, M.viga, comprimento, 0.09, 0.1, 0, 1.06, 0);
      for (var i = 0; i <= Math.floor(comprimento / 1.5); i++) {
        caixa(g, M.viga, 0.09, 1.02, 0.085, -comprimento / 2 + 0.4 + i * 1.5, 0.51, 0);
      }
    }
    lambril(0, PROF / 2 - 0.04, LARG - 0.4, Math.PI);       // sul
    lambril(LARG / 2 - 0.04, 0.9, 11.0, -Math.PI / 2);       // leste (sem cruzar a porta do quintal)
    lambril(-LARG / 2 + 0.04, 4.4, 5.0, Math.PI / 2);       // oeste, trecho sul
    lambril(6.95, -PROF / 2 + 0.04, 3.5, 0);                // norte, trecho leste (sem cruzar a porta da cozinha)

    // Vigas do teto + caibros
    for (var vz = -5.6; vz <= 5.7; vz += 2.8) {
      caixa(grupo, M.viga, LARG, 0.3, 0.34, 0, ALT - 0.16, vz);
    }
    for (var vx = -7.5; vx <= 7.6; vx += 2.5) {
      caixa(grupo, M.madeiraEscura, 0.16, 0.16, PROF, vx, ALT - 0.06, 0);
    }

    // Pilares de madeira com base de pedra e mão-francesa
    var pilares = [[-6.5, 3.8], [6.5, 3.8], [-6.5, -3.6], [6.5, -3.6]];
    pilares.forEach(function (p) {
      var topoPilar = p[1] > 0 ? 3.0 : ALT; // sul: sustenta o mezanino; norte: teto
      caixa(grupo, M.pedra, 0.62, 0.5, 0.62, p[0], 0.25, p[1]);
      caixa(grupo, M.viga, 0.34, topoPilar - 0.5, 0.34, p[0], 0.5 + (topoPilar - 0.5) / 2, p[1]);
      caixa(grupo, M.madeiraEscura, 0.52, 0.2, 0.52, p[0], topoPilar - 0.42, p[1]);
      var mao = caixa(grupo, M.viga, 0.14, 1.15, 0.14, p[0] + (p[0] < 0 ? 0.42 : -0.42), topoPilar - 0.85, p[1]);
      mao.rotation.z = (p[0] < 0 ? -1 : 1) * Math.PI / 4.6;
    });

    // Tapete central
    var tapete = new THREE.Mesh(
      new THREE.PlaneGeometry(6.6, 4.4),
      new THREE.MeshStandardMaterial({ map: texTapete, roughness: 1 })
    );
    tapete.rotation.x = -Math.PI / 2;
    tapete.position.set(0.2, 0.015, 0.9);
    tapete.receiveShadow = true;
    grupo.add(tapete);
    for (var f = 0; f < 16; f++) { // franjas
      caixa(grupo, M.tecidoBege, 0.05, 0.012, 0.22, -2.9 + f * 0.42, 0.012, 3.2).castShadow = false;
      caixa(grupo, M.tecidoBege, 0.05, 0.012, 0.22, -2.9 + f * 0.42, 0.012, -1.4).castShadow = false;
    }

    // ---------- Peças reutilizáveis ----------
    // Garrafa (lathe único, material colorido translúcido)
    var perfilGarrafa = [];
    [[0.001, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.17], [0.045, 0.23], [0.02, 0.27], [0.02, 0.34], [0.026, 0.35], [0.026, 0.37], [0.001, 0.37]]
      .forEach(function (p) { perfilGarrafa.push(new THREE.Vector2(p[0], p[1])); });
    var geoGarrafa = new THREE.LatheGeometry(perfilGarrafa, 12);
    function garrafa(pai, x, y, z, escala) {
      var m = new THREE.Mesh(geoGarrafa, pegar(matsGarrafa));
      m.position.set(x, y, z);
      var e = escala || entre(0.85, 1.15);
      m.scale.set(e, e * entre(0.9, 1.2), e);
      m.castShadow = false;
      pai.add(m);
      return m;
    }

    // Caneca de cerveja com espuma e alça
    function caneca(pai, x, y, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || rnd() * Math.PI * 2;
      pai.add(g);
      cil(g, M.ceramica, 0.062, 0.052, 0.13, 0, 0.065, 0, 12);
      cil(g, M.cerveja, 0.055, 0.055, 0.02, 0, 0.125, 0, 12).castShadow = false;
      esfera(g, M.espuma, 0.055, 0, 0.135, 0, 1, 0.45, 1).castShadow = false;
      var alca = torus(g, M.ceramica, 0.042, 0.011, 0.072, 0.07, 0);
      alca.scale.set(1, 1.25, 1);
      return g;
    }

    // Vela acesa (chama registrada para tremular)
    function vela(pai, x, y, z, altura) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      pai.add(g);
      cil(g, M.latao, 0.07, 0.085, 0.02, 0, 0.01, 0, 12);
      var h = altura || entre(0.1, 0.2);
      cil(g, M.cera, 0.026, 0.03, h, 0, 0.02 + h / 2, 0, 10);
      var chama = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 8), matChamaVela);
      chama.position.set(0, 0.05 + h, 0);
      chama.scale.set(0.75, 1.9, 0.75);
      g.add(chama);
      chamasVela.push({ mesh: chama, fase: rnd() * 20, y: chama.position.y });
      return g;
    }

    // Barril bojudo com aros de ferro
    var perfilBarril = [];
    [[0.001, 0], [0.30, 0], [0.36, 0.14], [0.395, 0.45], [0.36, 0.76], [0.30, 0.9], [0.001, 0.9]]
      .forEach(function (p) { perfilBarril.push(new THREE.Vector2(p[0], p[1])); });
    var geoBarril = new THREE.LatheGeometry(perfilBarril, 18);
    function barril(pai, x, y, z, deitado) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      if (deitado) { g.rotation.z = Math.PI / 2; g.rotation.y = entre(-0.3, 0.3); }
      pai.add(g);
      var corpo = new THREE.Mesh(geoBarril, M.madeiraVertical);
      corpo.castShadow = true; corpo.receiveShadow = true;
      g.add(corpo);
      [0.12, 0.45, 0.78].forEach(function (hy) {
        var r = hy === 0.45 ? 0.40 : 0.365;
        torus(g, M.ferro, r, 0.018, 0, hy, 0, Math.PI / 2);
      });
      cil(g, M.madeiraClara, 0.29, 0.29, 0.03, 0, 0.9, 0, 18);
      return g;
    }

    function caixaMadeira(pai, x, y, z, tam, ry) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || 0;
      pai.add(g);
      caixa(g, M.madeiraVertical, tam, tam, tam, 0, tam / 2, 0);
      caixa(g, M.viga, tam + 0.04, 0.07, tam + 0.04, 0, tam - 0.035, 0);
      caixa(g, M.viga, tam + 0.04, 0.07, tam + 0.04, 0, 0.035, 0);
      return g;
    }

    function saco(pai, x, z) {
      var s = esfera(pai, M.tecidoBege, 0.34, x, 0.3, z, 1, 0.92, 1);
      s.rotation.y = rnd() * 3;
      cil(pai, M.couro, 0.09, 0.13, 0.16, x, 0.64, z, 10);
    }

    // Banquinho de três pernas
    function banquinho(pai, x, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      pai.add(g);
      cil(g, M.madeira, 0.21, 0.19, 0.06, 0, 0.46, 0, 14);
      for (var i = 0; i < 3; i++) {
        var a = (i / 3) * Math.PI * 2;
        var perna = cil(g, M.viga, 0.028, 0.034, 0.48, Math.cos(a) * 0.14, 0.22, Math.sin(a) * 0.14, 8);
        perna.rotation.z = Math.cos(a) * 0.18;
        perna.rotation.x = -Math.sin(a) * 0.18;
      }
      return g;
    }

    // Cadeira com encosto
    function cadeira(pai, x, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = ry;
      pai.add(g);
      caixa(g, M.madeira, 0.46, 0.06, 0.44, 0, 0.46, 0);
      [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(function (p) {
        cil(g, M.viga, 0.026, 0.03, 0.46, p[0], 0.23, p[1], 8);
      });
      caixa(g, M.viga, 0.05, 0.62, 0.05, -0.19, 0.78, -0.2);
      caixa(g, M.viga, 0.05, 0.62, 0.05, 0.19, 0.78, -0.2);
      caixa(g, M.madeira, 0.44, 0.11, 0.04, 0, 1.02, -0.2);
      caixa(g, M.madeira, 0.44, 0.09, 0.04, 0, 0.8, -0.2);
      return g;
    }

    // ---------- Balcão + prateleiras (parede norte) ----------
    var balcao = new THREE.Group();
    grupo.add(balcao);
    caixa(balcao, M.madeiraEscura, 9, 1.02, 1.05, -2, 0.51, -5.55);            // corpo
    caixa(balcao, M.madeira, 9.5, 0.09, 1.35, -2, 1.09, -5.5);               // tampo
    caixa(balcao, M.viga, 9.5, 0.12, 0.08, -2, 0.99, -4.86);                 // saia do tampo
    for (var bp = 0; bp < 9; bp++) {                                          // painéis da frente
      caixa(balcao, M.madeira, 0.78, 0.72, 0.05, -6 + bp, 0.52, -5.0);
      caixa(balcao, M.viga, 0.07, 0.9, 0.07, -6.5 + bp, 0.52, -4.99);
    }
    var apoioPe = cil(balcao, M.latao, 0.03, 0.03, 8.6, -2, 0.22, -4.78, 10); // barra de pé
    apoioPe.rotation.z = Math.PI / 2;
    [-6.2, -2, 2.2].forEach(function (x) {
      var suporte = cil(balcao, M.ferro, 0.018, 0.018, 0.26, x, 0.22, -4.9, 8);
      suporte.rotation.x = Math.PI / 2;
    });
    // sobre o balcão: canecas, garrafas, vela, pano, tigela de moedas
    caneca(balcao, -5.6, 1.14, -5.25); caneca(balcao, -3.1, 1.14, -5.7);
    caneca(balcao, -0.4, 1.14, -5.2); caneca(balcao, 1.7, 1.14, -5.65);
    garrafa(balcao, -4.5, 1.14, -5.75); garrafa(balcao, 0.8, 1.14, -5.8); garrafa(balcao, -1.8, 1.14, -5.85);
    vela(balcao, 2.25, 1.14, -5.3, 0.16);
    caixa(balcao, M.tecidoBege, 0.5, 0.025, 0.36, -2.3, 1.15, -5.3, 0.4);     // pano
    cil(balcao, M.latao, 0.16, 0.1, 0.07, -4.9, 1.17, -5.35, 14);            // tigela
    for (var mo = 0; mo < 7; mo++) {
      cil(balcao, M.latao, 0.032, 0.032, 0.008, -4.9 + entre(-0.08, 0.08), 1.21, -5.35 + entre(-0.08, 0.08), 10).castShadow = false;
    }
    // torneira de barril atrás do balcão
    barril(balcao, 2.9, 0.35, -6.35);
    caixa(balcao, M.viga, 0.9, 0.35, 0.9, 2.9, 0.175, -6.35);
    var torneira = cil(balcao, M.latao, 0.025, 0.025, 0.22, 2.9, 0.62, -5.95, 8);
    torneira.rotation.x = Math.PI / 2;

    // Prateleiras com garrafas atrás do balcão
    [1.72, 2.38, 3.04].forEach(function (py, idx) {
      caixa(grupo, M.madeiraEscura, 8.6, 0.07, 0.36, -2, py, -6.78);
      [-6, -2, 2].forEach(function (x) {
        var mao = caixa(grupo, M.viga, 0.08, 0.34, 0.08, x, py - 0.2, -6.86);
        mao.rotation.x = 0.5;
      });
      var x = -6.05;
      while (x < 2.1) {
        if (idx === 1 && x > -0.6 && x < 0.9) { // espaço para canecas penduradas
          caneca(grupo, x + 0.15, py + 0.04, -6.78);
          x += 0.42;
          continue;
        }
        garrafa(grupo, x, py + 0.04, -6.78 + entre(-0.05, 0.05));
        x += entre(0.24, 0.4);
      }
    });
    // ervas e presunto pendurados sob a prateleira de baixo
    for (var ev = 0; ev < 4; ev++) {
      var ex = -5.6 + ev * 0.55;
      cil(grupo, M.couro, 0.008, 0.008, 0.3, ex, 1.52, -6.62, 6).castShadow = false;
      var molho = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 9), M.folha);
      molho.position.set(ex, 1.18, -6.62);
      molho.rotation.x = Math.PI;
      molho.castShadow = true;
      grupo.add(molho);
    }
    var presunto = esfera(grupo, util.mat(0x8a4a3a, { roughness: 0.8 }), 0.17, 1.6, 1.32, -6.62, 0.85, 1.5, 0.85);
    cil(grupo, M.couro, 0.008, 0.008, 0.3, 1.6, 1.55, -6.62, 6).castShadow = false;

    // Placa principal sobre as prateleiras
    caixa(grupo, M.viga, 3.75, 1.2, 0.07, -2, 3.9, -6.9);
    var placa = util.placa('Taberna do Javali', {
      largura: 3.45, altura: 1.02, fundo: '#3d2415', corTexto: '#f3d9a4', icone: '🐗'
    });
    placa.position.set(-2, 3.9, -6.84);
    grupo.add(placa);

    // Lanternas penduradas sobre o balcão
    function lanterna(x, z, alturaCorda) {
      var g = new THREE.Group();
      g.position.set(x, ALT - 0.3, z);
      grupo.add(g);
      cil(g, M.ferro, 0.012, 0.012, alturaCorda, 0, -alturaCorda / 2, 0, 6).castShadow = false;
      var corpoY = -alturaCorda - 0.14;
      cil(g, M.ferro, 0.05, 0.16, 0.1, 0, corpoY + 0.17, 0, 10);
      cil(g, M.ferro, 0.15, 0.12, 0.04, 0, corpoY - 0.15, 0, 10);
      var vidro = cil(g, new THREE.MeshBasicMaterial({ color: 0xffc36a, transparent: true, opacity: 0.85 }),
        0.105, 0.105, 0.26, 0, corpoY, 0, 10);
      vidro.castShadow = false;
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 2 + 0.4;
        cil(g, M.ferro, 0.012, 0.012, 0.3, Math.cos(a) * 0.125, corpoY, Math.sin(a) * 0.125, 6).castShadow = false;
      }
      pendurados.push({ grupo: g, fase: rnd() * 10, amp: 0.025 });
      return g;
    }
    lanterna(-4.6, -5.3, 2.85);
    lanterna(0.6, -5.3, 2.85);

    // Porta real da cozinha (norte, leste): batentes, lintel de madeira e
    // cortina amarrada de lado — o vão na parede está na montagem das paredes
    caixa(grupo, M.viga, 0.14, 2.5, 0.36, 4.0, 1.25, -7.12);
    caixa(grupo, M.viga, 0.14, 2.5, 0.36, 5.2, 1.25, -7.12);
    caixa(grupo, M.viga, 1.5, 0.2, 0.4, 4.6, 2.52, -7.12);
    var cortina = caixa(grupo, M.tecidoVermelho, 0.3, 2.3, 0.07, 4.16, 1.28, -6.88);
    cortina.rotation.z = 0.05;
    torus(grupo, M.latao, 0.16, 0.02, 4.16, 1.35, -6.86, Math.PI / 2);
    cil(grupo, M.latao, 0.02, 0.02, 1.5, 4.6, 2.68, -6.85, 8).rotation.z = Math.PI / 2;

    // Cardápio na parede norte
    caixa(grupo, M.viga, 0.95, 1.2, 0.06, 6.6, 2.35, -6.93);
    var cardapio = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.08),
      new THREE.MeshStandardMaterial({ map: texCardapio, roughness: 0.95 }));
    cardapio.position.set(6.6, 2.35, -6.89);
    grupo.add(cardapio);

    // ---------- Lareira (parede oeste) ----------
    var lareira = new THREE.Group();
    grupo.add(lareira);
    var LZ = -1; // centro da lareira em z
    caixa(lareira, M.pedra, 1.7, 0.09, 3.3, -8.15, 0.045, LZ);                 // soleira
    caixa(lareira, M.pedra, 1.0, 1.75, 0.62, -8.5, 0.875, LZ - 1.19);          // ombreiras
    caixa(lareira, M.pedra, 1.0, 1.75, 0.62, -8.5, 0.875, LZ + 1.19);
    caixa(lareira, M.pedra, 1.0, 0.42, 3.0, -8.5, 1.96, LZ);                   // verga
    caixa(lareira, M.pedra, 0.72, ALT - 2.17, 2.35, -8.64, 2.17 + (ALT - 2.17) / 2, LZ); // chaminé
    caixa(lareira, M.madeiraEscura, 1.25, 0.11, 3.3, -8.42, 2.23, LZ);         // prateleira do manto
    caixa(lareira, M.carvao, 0.08, 1.75, 1.8, -8.94, 0.875, LZ).castShadow = false; // fundo
    caixa(lareira, M.carvao, 0.95, 0.08, 1.8, -8.5, 1.72, LZ).castShadow = false;   // teto interno
    // grade e espeto
    for (var gr = 0; gr < 5; gr++) {
      cil(lareira, M.ferro, 0.014, 0.014, 0.55, -7.98, 0.32, LZ - 0.6 + gr * 0.3, 6);
    }
    cil(lareira, M.ferro, 0.016, 0.016, 1.4, -7.98, 0.58, LZ, 6).rotation.x = Math.PI / 2;
    // panela pendurada
    cil(lareira, M.ferro, 0.012, 0.012, 0.7, -8.35, 1.35, LZ + 0.55, 6).castShadow = false;
    esfera(lareira, M.ferro, 0.19, -8.35, 0.92, LZ + 0.55, 1, 0.82, 1);
    cil(lareira, M.ferro, 0.17, 0.19, 0.05, -8.35, 1.06, LZ + 0.55, 12);
    // lenha
    var pilhaLenha = [[-8.55, 0.16, LZ - 0.32, 0.1], [-8.5, 0.16, LZ + 0.05, -0.08],
      [-8.58, 0.16, LZ + 0.38, 0.16], [-8.52, 0.34, LZ - 0.12, 0.5], [-8.55, 0.34, LZ + 0.22, -0.4]];
    pilhaLenha.forEach(function (t) {
      var tronco = cil(lareira, M.couro, 0.085, 0.095, 1.05, t[0], t[1], t[2], 10);
      tronco.rotation.x = Math.PI / 2;
      tronco.rotation.y = t[3];
      var ponta = cil(lareira, M.madeiraClara, 0.082, 0.082, 0.02, t[0], t[1], t[2] + 0.53, 10);
      ponta.rotation.x = Math.PI / 2;
    });
    // brasas
    for (var br = 0; br < 16; br++) {
      var brasa = esfera(lareira, matBrasa, entre(0.035, 0.07),
        entre(-8.75, -8.3), entre(0.1, 0.22), LZ + entre(-0.55, 0.55), 1, 0.6, 1);
      brasa.castShadow = false;
    }
    // chamas: cones translúcidos em camadas
    var geoChama = new THREE.ConeGeometry(1, 1, 10);
    for (var ch = 0; ch < 7; ch++) {
      var cz = LZ + (ch - 3) * 0.19 + entre(-0.04, 0.04);
      var alturaChama = entre(0.75, 1.15) * (1 - Math.abs(ch - 3) * 0.11);
      var externa = new THREE.Mesh(geoChama, matChamaExterna);
      externa.position.set(-8.52 + entre(-0.05, 0.05), 0.28 + alturaChama / 2, cz);
      externa.scale.set(0.21, alturaChama, 0.21);
      lareira.add(externa);
      var interna = new THREE.Mesh(geoChama, matChamaInterna);
      interna.position.set(externa.position.x, 0.28 + alturaChama * 0.32, cz);
      interna.scale.set(0.115, alturaChama * 0.64, 0.115);
      lareira.add(interna);
      chamasLareira.push({
        externa: externa, interna: interna, fase: rnd() * 20,
        alt: alturaChama, yExt: externa.position.y, yInt: interna.position.y
      });
    }
    // decoração do manto: velas, caneca, troféu de javali
    vela(lareira, -8.45, 2.29, LZ - 1.3, 0.2);
    vela(lareira, -8.45, 2.29, LZ + 1.32, 0.13);
    caneca(lareira, -8.4, 2.29, LZ + 0.95);
    garrafa(lareira, -8.5, 2.29, LZ - 0.95);
    var escudo = cil(lareira, M.madeiraEscura, 0.42, 0.42, 0.06, -8.24, 3.25, LZ, 20);
    escudo.rotation.z = Math.PI / 2;
    var aroEscudo = torus(lareira, M.latao, 0.42, 0.028, -8.2, 3.25, LZ, 0, Math.PI / 2);
    esfera(lareira, util.mat(0x5a4632, { roughness: 0.95 }), 0.2, -8.12, 3.28, LZ, 1.15, 0.95, 0.9); // cabeça
    esfera(lareira, util.mat(0x8a6a52, { roughness: 0.9 }), 0.1, -7.92, 3.2, LZ, 1.1, 0.85, 0.9);     // focinho
    [-0.14, 0.14].forEach(function (dz) {
      var presa = torus(lareira, M.papel, 0.085, 0.02, -7.94, 3.14, LZ + dz, 0, Math.PI / 2);
      presa.scale.set(1, 1, 0.6);
      var orelha = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 8), util.mat(0x5a4632, { roughness: 0.95 }));
      orelha.position.set(-8.2, 3.5, LZ + dz * 1.4);
      orelha.rotation.z = -0.5;
      lareira.add(orelha);
    });
    // lenha empilhada ao lado + machado no cepo
    for (var lx = 0; lx < 3; lx++) {
      for (var ly = 0; ly < 3 - lx; ly++) {
        var t2 = cil(grupo, M.couro, 0.09, 0.1, 0.95, -8.45, 0.12 + ly * 0.19, LZ + 2.05 + lx * 0.05, 10);
        t2.rotation.x = Math.PI / 2;
        t2.position.z = LZ + 1.95 + (lx - 1) * 0.2;
      }
    }
    cil(grupo, M.madeira, 0.26, 0.3, 0.42, -7.9, 0.21, LZ + 2.9, 14);
    var cabo = cil(grupo, M.madeiraClara, 0.025, 0.03, 0.85, -7.82, 0.72, LZ + 2.9, 8);
    cabo.rotation.z = 0.55;
    caixa(grupo, M.ferro, 0.2, 0.16, 0.045, -7.98, 0.46, LZ + 2.9);

    // Faíscas subindo da lareira
    var N_FAISCAS = 64;
    var posFaiscas = new Float32Array(N_FAISCAS * 3);
    var velFaiscas = [];
    function renasceFaisca(i, aleatorioY) {
      posFaiscas[i * 3] = entre(-8.72, -8.32);
      posFaiscas[i * 3 + 1] = aleatorioY ? entre(0.4, 1.9) : entre(0.35, 0.6);
      posFaiscas[i * 3 + 2] = LZ + entre(-0.6, 0.6);
      velFaiscas[i] = { x: entre(0.02, 0.14), y: entre(0.35, 0.85), z: entre(-0.08, 0.08), fase: rnd() * 20 };
    }
    for (var fi = 0; fi < N_FAISCAS; fi++) renasceFaisca(fi, true);
    var geoFaiscas = new THREE.BufferGeometry();
    geoFaiscas.setAttribute('position', new THREE.BufferAttribute(posFaiscas, 3));
    var faiscas = new THREE.Points(geoFaiscas, new THREE.PointsMaterial({
      map: texFaisca, size: 0.075, transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, color: 0xffb45e
    }));
    grupo.add(faiscas);

    // ---------- Janela leste com luz fria ----------
    var JAN_Z = -3.9, JAN_Y = 2.45;
    var vidroJanela = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.0),
      new THREE.MeshBasicMaterial({ map: texJanela }));
    vidroJanela.position.set(LARG / 2 - 0.03, JAN_Y, JAN_Z);
    vidroJanela.rotation.y = -Math.PI / 2;
    grupo.add(vidroJanela);
    caixa(grupo, M.viga, 0.14, 2.24, 0.16, LARG / 2 - 0.07, JAN_Y, JAN_Z - 1.12);
    caixa(grupo, M.viga, 0.14, 2.24, 0.16, LARG / 2 - 0.07, JAN_Y, JAN_Z + 1.12);
    caixa(grupo, M.viga, 0.14, 0.16, 2.4, LARG / 2 - 0.07, JAN_Y + 1.12, JAN_Z);
    caixa(grupo, M.madeira, 0.34, 0.09, 2.55, LARG / 2 - 0.14, JAN_Y - 1.12, JAN_Z); // peitoril
    caixa(grupo, M.viga, 0.07, 2.0, 0.09, LARG / 2 - 0.06, JAN_Y, JAN_Z);            // caixilhos
    caixa(grupo, M.viga, 0.07, 0.09, 2.1, LARG / 2 - 0.06, JAN_Y, JAN_Z);
    caixa(grupo, M.viga, 0.07, 0.07, 2.1, LARG / 2 - 0.06, JAN_Y + 0.52, JAN_Z);
    caixa(grupo, M.viga, 0.07, 0.07, 2.1, LARG / 2 - 0.06, JAN_Y - 0.52, JAN_Z);
    // cortinas recolhidas + varão
    cil(grupo, M.latao, 0.022, 0.022, 2.9, LARG / 2 - 0.22, JAN_Y + 1.32, JAN_Z, 8).rotation.x = Math.PI / 2;
    [JAN_Z - 1.28, JAN_Z + 1.28].forEach(function (cz) {
      var cort = cil(grupo, M.tecidoVermelho, 0.13, 0.2, 2.35, LARG / 2 - 0.24, JAN_Y + 0.08, cz, 10);
      cort.scale.x = 0.55;
      torus(grupo, M.latao, 0.15, 0.02, LARG / 2 - 0.24, JAN_Y - 0.25, cz, Math.PI / 2);
    });
    // vasinho no peitoril
    cil(grupo, util.mat(0x9a5638, { roughness: 0.9 }), 0.09, 0.07, 0.14, LARG / 2 - 0.16, JAN_Y - 1.0, JAN_Z + 0.8, 10);
    esfera(grupo, M.folha, 0.13, LARG / 2 - 0.16, JAN_Y - 0.84, JAN_Z + 0.8, 1, 0.85, 1);
    // feixe de luar bem sutil
    var feixe = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.0),
      new THREE.MeshBasicMaterial({
        color: 0x8fb4e8, transparent: true, opacity: 0.055,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      }));
    feixe.position.set(6.6, 1.55, JAN_Z);
    feixe.rotation.order = 'YZX';
    feixe.rotation.set(Math.PI / 2, 0, 0.42);
    grupo.add(feixe);

    // Janelinha sul do quarto 4 do mezanino (só vidro aceso, sem luz própria)
    var vidroSul = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3),
      new THREE.MeshBasicMaterial({ map: texJanela }));
    vidroSul.position.set(5.8, 4.75, PROF / 2 - 0.03);
    vidroSul.rotation.y = Math.PI;
    grupo.add(vidroSul);
    caixa(grupo, M.viga, 1.34, 0.13, 0.12, 5.8, 5.47, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 1.34, 0.13, 0.12, 5.8, 4.03, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 0.13, 1.56, 0.12, 5.14, 4.75, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 0.13, 1.56, 0.12, 6.46, 4.75, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 0.07, 1.3, 0.08, 5.8, 4.75, PROF / 2 - 0.05);
    caixa(grupo, M.viga, 1.1, 0.07, 0.08, 5.8, 4.75, PROF / 2 - 0.05);

    // ---------- Porta de entrada (sul) ----------
    caixa(grupo, M.viga, 1.7, 3.0, 0.14, 0, 1.5, PROF / 2 - 0.05);
    for (var pd = 0; pd < 4; pd++) {
      caixa(grupo, M.madeiraEscura, 0.34, 2.78, 0.08, -0.55 + pd * 0.37, 1.42, PROF / 2 - 0.1);
    }
    caixa(grupo, M.viga, 1.5, 0.16, 0.1, 0, 2.45, PROF / 2 - 0.13);
    caixa(grupo, M.viga, 1.5, 0.16, 0.1, 0, 0.45, PROF / 2 - 0.13);
    caixa(grupo, M.ferro, 0.5, 0.09, 0.04, -0.42, 2.45, PROF / 2 - 0.19);
    caixa(grupo, M.ferro, 0.5, 0.09, 0.04, -0.42, 0.45, PROF / 2 - 0.19);
    torus(grupo, M.ferro, 0.11, 0.018, 0.52, 1.35, PROF / 2 - 0.2);
    esfera(grupo, M.ferro, 0.045, 0.52, 1.48, PROF / 2 - 0.18);
    caixa(grupo, M.tecidoVermelho, 1.9, 0.05, 0.8, 0, 0.025, PROF / 2 - 0.75); // capacho

    // Pôster e quadro na parede sul
    var poster = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.04),
      new THREE.MeshStandardMaterial({ map: texPoster, roughness: 0.95 }));
    poster.position.set(-4.1, 2.35, PROF / 2 - 0.04);
    poster.rotation.y = Math.PI;
    poster.rotation.z = 0.025;
    grupo.add(poster);
    caixa(grupo, M.viga, 1.72, 1.22, 0.07, 3.4, 2.3, PROF / 2 - 0.05);
    var quadro = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.05),
      new THREE.MeshStandardMaterial({ map: texQuadro, roughness: 0.85 }));
    quadro.position.set(3.4, 2.3, PROF / 2 - 0.1);
    quadro.rotation.y = Math.PI;
    grupo.add(quadro);

    // Espadas cruzadas e escudo na parede leste (trecho sul)
    var escudo2 = cil(grupo, util.mat(0x7a2026, { roughness: 0.7 }), 0.4, 0.4, 0.06, LARG / 2 - 0.1, 1.95, 5.6, 20);
    escudo2.rotation.z = Math.PI / 2;
    torus(grupo, M.latao, 0.4, 0.026, LARG / 2 - 0.14, 1.95, 5.6, 0, Math.PI / 2);
    esfera(grupo, M.latao, 0.11, LARG / 2 - 0.16, 1.95, 5.6, 0.55, 1, 1);
    [-0.62, 0.62].forEach(function (inclinacao) {
      var espada = new THREE.Group();
      espada.position.set(LARG / 2 - 0.16, 1.88, 5.6);
      espada.rotation.x = inclinacao;
      grupo.add(espada);
      caixa(espada, util.mat(0xb9c2cc, { roughness: 0.28, metalness: 0.85 }), 0.025, 1.15, 0.075, 0, 0.28, 0);
      caixa(espada, M.latao, 0.05, 0.05, 0.3, 0, -0.32, 0);
      cil(espada, M.couro, 0.028, 0.028, 0.24, 0, -0.46, 0, 8);
      esfera(espada, M.latao, 0.045, 0, -0.6, 0);
    });

    // Arandelas com vela nas paredes (só emissive)
    function arandela(x, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, 2.55, z);
      g.rotation.y = ry;
      grupo.add(g);
      caixa(g, M.ferro, 0.07, 0.34, 0.04, 0, 0, 0);
      var braco = cil(g, M.ferro, 0.016, 0.016, 0.3, 0, 0.08, 0.15, 8);
      braco.rotation.x = Math.PI / 2;
      vela(g, 0, 0.1, 0.3, 0.13);
    }
    arandela(-6.8, PROF / 2 - 0.05, Math.PI);
    arandela(7.6, PROF / 2 - 0.05, Math.PI);
    arandela(LARG / 2 - 0.05, 5.6, -Math.PI / 2);
    arandela(-LARG / 2 + 0.05, 4.6, Math.PI / 2);

    // ---------- Mesas redondas ----------
    function itensMesa(g, tipo) {
      if (tipo === 'dados') {
        // mapa/pergaminho aberto, dados, cartas, moedas, canecas, vela
        var mapa = caixa(g, M.papel, 0.85, 0.012, 0.62, -0.05, 0.825, 0.05, 0.25);
        mapa.castShadow = false;
        caixa(g, M.tecidoVermelho, 0.5, 0.01, 0.36, 0.28, 0.82, -0.32, -0.5).castShadow = false;
        for (var d = 0; d < 5; d++) {
          var dado = caixa(g, pegar([M.papel, M.tecidoVermelho, util.mat(0x2e4a6e, { roughness: 0.5 })]),
            0.055, 0.055, 0.055, entre(-0.35, 0.45), 0.855, entre(-0.3, 0.4), rnd() * 3);
          dado.rotation.x = rnd() * 0.6;
        }
        for (var c = 0; c < 6; c++) {
          caixa(g, M.papel, 0.11, 0.006, 0.16, 0.42 + entre(-0.06, 0.06), 0.822 + c * 0.002, 0.38, entre(-0.7, 0.7)).castShadow = false;
        }
        for (var m = 0; m < 9; m++) {
          cil(g, M.latao, 0.03, 0.03, 0.008, entre(-0.15, 0.25), 0.825, entre(-0.5, -0.25), 10).castShadow = false;
        }
        caneca(g, -0.62, 0.82, -0.35);
        caneca(g, 0.6, 0.82, 0.12);
        vela(g, -0.55, 0.82, 0.45, 0.15);
      } else if (tipo === 'refeicao') {
        cil(g, M.ceramica, 0.2, 0.15, 0.035, -0.3, 0.835, 0.15, 16);
        esfera(g, M.pao, 0.13, -0.3, 0.89, 0.15, 1.35, 0.62, 0.9);
        cil(g, M.ceramica, 0.17, 0.13, 0.035, 0.38, 0.835, -0.28, 16);
        var queijo = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.07, 12, 1, false, 0, 1.15), M.queijo);
        queijo.position.set(0.38, 0.885, -0.28);
        queijo.castShadow = true;
        g.add(queijo);
        esfera(g, M.maca, 0.05, 0.15, 0.87, 0.42);
        esfera(g, util.mat(0x7a9a34, { roughness: 0.5 }), 0.048, 0.26, 0.87, 0.34);
        garrafa(g, -0.55, 0.82, -0.4);
        caneca(g, 0.55, 0.82, 0.3);
        caneca(g, -0.05, 0.82, -0.58);
        vela(g, 0.05, 0.82, 0.05, 0.18);
      } else {
        garrafa(g, entre(-0.4, 0.4), 0.82, entre(-0.4, 0.4));
        caneca(g, -0.5, 0.82, 0.3);
        caneca(g, 0.52, 0.82, -0.2);
        caneca(g, 0.1, 0.82, 0.58);
        vela(g, -0.15, 0.82, -0.15, entre(0.1, 0.2));
        caixa(g, util.mat(0x5e2a2e, { roughness: 0.8 }), 0.24, 0.055, 0.17, 0.42, 0.85, 0.42, 0.6); // livro
        caixa(g, M.papel, 0.22, 0.04, 0.155, 0.42, 0.85, 0.42, 0.6).castShadow = false;
      }
    }

    function mesa(x, z, tipo, comCadeiras) {
      var g = new THREE.Group();
      g.position.set(x, 0, z);
      grupo.add(g);
      cil(g, M.madeira, 0.95, 0.95, 0.08, 0, 0.78, 0, 24);              // tampo
      torus(g, M.viga, 0.95, 0.035, 0, 0.78, 0, Math.PI / 2);          // borda
      cil(g, M.madeiraEscura, 0.13, 0.17, 0.72, 0, 0.4, 0, 12);        // pé central
      for (var i = 0; i < 4; i++) {
        var a = i * Math.PI / 2 + 0.4;
        var pe = caixa(g, M.viga, 0.62, 0.09, 0.13, Math.cos(a) * 0.32, 0.06, Math.sin(a) * 0.32, -a);
        pe.castShadow = true;
      }
      itensMesa(g, tipo);
      var assentos = 3 + Math.floor(rnd() * 2);
      for (var s = 0; s < assentos; s++) {
        var ang = (s / assentos) * Math.PI * 2 + entre(-0.25, 0.25);
        var sx = x + Math.cos(ang) * 1.32, sz = z + Math.sin(ang) * 1.32;
        if (comCadeiras && s < 2) cadeira(grupo, sx, sz, -ang - Math.PI / 2);
        else banquinho(grupo, sx, sz, rnd() * 3);
      }
      return g;
    }

    mesa(0.2, -1.2, 'bebida', false);        // central, sobre o tapete
    mesa(-3.8, 2.6, 'refeicao', false);
    mesa(3.8, 2.8, 'dados', true);           // mesa de dados e cartas
    mesa(5.0, -2.6, 'bebida', false);        // perto da janela
    mesa(-4.6, -2.9, 'refeicao', true);      // perto da lareira/balcão
    // banquinho tombado (alguém saiu com pressa)
    var tombado = banquinho(grupo, 2.1, 4.5, 0.7);
    tombado.rotation.z = Math.PI / 2 - 0.12;
    tombado.position.y = 0.22;

    // ---------- Lustre de roda de carroça ----------
    var lustre = new THREE.Group();
    lustre.position.set(0.2, ALT - 0.3, 0.6);
    grupo.add(lustre);
    var rodaY = -2.85;
    torus(lustre, M.madeiraEscura, 1.12, 0.065, 0, rodaY, 0, Math.PI / 2);
    torus(lustre, M.ferro, 1.12, 0.02, 0, rodaY - 0.055, 0, Math.PI / 2);
    cil(lustre, M.viga, 0.14, 0.14, 0.16, 0, rodaY, 0, 12);
    for (var raio = 0; raio < 6; raio++) {
      var aR = raio * Math.PI / 3;
      var raioMesh = cil(lustre, M.viga, 0.032, 0.032, 1.05, Math.cos(aR) * 0.56, rodaY, Math.sin(aR) * 0.56, 8);
      raioMesh.rotation.z = Math.PI / 2;
      raioMesh.rotation.y = -aR;
    }
    for (var vc = 0; vc < 8; vc++) {
      var aV = vc * Math.PI / 4 + 0.2;
      vela(lustre, Math.cos(aV) * 1.12, rodaY + 0.06, Math.sin(aV) * 1.12, entre(0.1, 0.17));
    }
    for (var cor = 0; cor < 3; cor++) { // correntes até o teto
      var aC = cor * Math.PI * 2 / 3;
      var corrente = cil(lustre, M.ferro, 0.014, 0.014, 3.05, Math.cos(aC) * 0.58, rodaY + 1.48, Math.sin(aC) * 0.58, 6);
      corrente.rotation.z = Math.cos(aC) * 0.38;
      corrente.rotation.x = -Math.sin(aC) * 0.38;
      corrente.castShadow = false;
    }
    pendurados.push({ grupo: lustre, fase: 0, amp: 0.012 });

    // ---------- Barris, caixas e sacos nos cantos ----------
    barril(grupo, -7.7, 0, -12.65);   // (antes no canto NE; foram p/ a adega)
    barril(grupo, -6.85, 0, -12.8);
    barril(grupo, -7.28, 0.92, -12.72);
    barril(grupo, -7.7, 0, -5.8);
    barril(grupo, -6.85, 0, -6.15);
    barril(grupo, 7.9, 0, 5.9);
    barril(grupo, 7.0, 0, 6.2);
    var barrilMesa = barril(grupo, -7.85, 0, 2.6); // barril-mesa ao lado da lareira
    caneca(grupo, -7.95, 0.92, 2.45);
    garrafa(grupo, -7.7, 0.92, 2.8);
    vela(grupo, -7.85, 0.92, 2.62, 0.12);
    barril(grupo, -7.95, 0.4, 5.35, true);
    caixaMadeira(grupo, -7.6, 0, 6.2, 0.85, 0.2);
    caixaMadeira(grupo, -7.5, 0.85, 6.25, 0.62, -0.15);
    caixaMadeira(grupo, 5.9, 0, -6.2, 0.8, -0.1);
    caixaMadeira(grupo, -8.1, 0, -4.2, 0.75, 0.35);
    saco(grupo, 7.85, -8.15); // na cozinha (antes ao lado da porta, travava a passagem)
    saco(grupo, 6.0, 6.35);
    saco(grupo, -6.6, 6.3);
    // garrafas e canecas sobre caixas
    garrafa(grupo, -7.6, 1.47, 6.2);
    caneca(grupo, 5.9, 0.8, -6.2);

    // Alaúde encostado perto da lareira + tambor
    var alaude = new THREE.Group();
    alaude.position.set(-8.55, 0.12, 3.9);
    alaude.rotation.set(-0.28, 0.5, 0.1);
    grupo.add(alaude);
    esfera(alaude, M.madeiraClara, 0.3, 0, 0.3, 0, 1, 1.25, 0.5);
    cil(alaude, M.carvao, 0.09, 0.09, 0.03, 0, 0.36, 0.14, 14).rotation.x = Math.PI / 2;
    caixa(alaude, M.madeiraEscura, 0.09, 0.62, 0.05, 0, 0.88, 0.02);
    caixa(alaude, M.madeiraEscura, 0.11, 0.16, 0.05, 0, 1.24, -0.04);
    cil(grupo, M.tecidoBege, 0.3, 0.3, 0.42, -7.9, 0.21, 4.6, 16);
    torus(grupo, M.couro, 0.3, 0.025, -7.9, 0.42, 4.6, Math.PI / 2);
    torus(grupo, M.couro, 0.3, 0.025, -7.9, 0.03, 4.6, Math.PI / 2);

    // ---------- Iluminação ----------
    grupo.add(new THREE.AmbientLight(0xffd9b0, 0.2));
    grupo.add(new THREE.HemisphereLight(0x3a4a6e, 0x3a2415, 0.22));

    var luzLareira = new THREE.PointLight(0xff7a26, 30, 14, 1.9);
    luzLareira.position.set(-7.55, 1.15, LZ);
    grupo.add(luzLareira);
    luzesTremulantes.push({ luz: luzLareira, base: 30, amp: 0.22, vel: 9 });

    var luzLustre = new THREE.PointLight(0xffb45e, 17, 13, 1.9);
    luzLustre.position.set(0.2, 3.25, 0.6);
    grupo.add(luzLustre);
    luzesTremulantes.push({ luz: luzLustre, base: 17, amp: 0.07, vel: 5 });

    var luzBalcao = new THREE.PointLight(0xffa64e, 10, 8, 1.9); // alcance enxuto: menos vazamento p/ outros cômodos
    luzBalcao.position.set(-2, 2.7, -5.1);
    grupo.add(luzBalcao);
    luzesTremulantes.push({ luz: luzBalcao, base: 10, amp: 0.08, vel: 6 });

    var luzDados = new THREE.PointLight(0xffbe6a, 3.6, 4.5, 2);
    luzDados.position.set(3.25, 1.35, 3.25);
    grupo.add(luzDados);
    luzesTremulantes.push({ luz: luzDados, base: 3.6, amp: 0.16, vel: 11 });

    // Luar frio entrando pela janela (contraste com o quente)
    var luzJanela = new THREE.SpotLight(0x7fa8e0, 26, 16, 0.62, 0.9, 1.6);
    luzJanela.position.set(8.7, 2.9, JAN_Z);
    luzJanela.target.position.set(3.6, 0, JAN_Z + 0.4);
    luzJanela.castShadow = true;
    luzJanela.shadow.mapSize.set(1024, 1024);
    luzJanela.shadow.bias = -0.0006;
    grupo.add(luzJanela);
    grupo.add(luzJanela.target);

    // ---------- Colisores e pontos de interesse ----------
    var colisores = [];
    // mesas (tampo + assentos)
    [[0.2, -1.2], [-3.8, 2.6], [3.8, 2.8], [5.0, -2.6], [-4.6, -2.9]].forEach(function (p) {
      colisores.push({ x: p[0], z: p[1], raio: 1.3 });
    });
    // balcão (fileira de círculos)
    for (var bx = -6.2; bx <= 2.3; bx += 1.4) {
      colisores.push({ x: bx, z: -5.55, raio: 0.95 });
    }
    colisores.push({ x: 2.9, z: -6.2, raio: 0.75 });            // barril da torneira
    // lareira e lenha
    colisores.push({ x: -8.3, z: LZ - 1.2, raio: 0.95 });
    colisores.push({ x: -8.3, z: LZ, raio: 1.0 });
    colisores.push({ x: -8.3, z: LZ + 1.2, raio: 0.95 });
    colisores.push({ x: -8.2, z: LZ + 2.4, raio: 0.8 });        // lenha + cepo
    colisores.push({ x: -7.85, z: 2.6, raio: 0.62 });           // barril-mesa
    colisores.push({ x: -8.1, z: 4.3, raio: 0.75 });            // alaúde/tambor
    // pilares
    pilares.forEach(function (p) { colisores.push({ x: p[0], z: p[1], raio: 0.5 }); });
    // barris e caixas dos cantos
    colisores.push({ x: -7.28, z: -12.72, raio: 1.0 });
    colisores.push({ x: 5.9, z: -6.2, raio: 0.75 });
    colisores.push({ x: 7.85, z: -8.15, raio: 0.55 });
    colisores.push({ x: -7.3, z: -6.0, raio: 1.05 });
    colisores.push({ x: -8.1, z: -4.2, raio: 0.65 });
    colisores.push({ x: 7.45, z: 6.05, raio: 1.05 });
    colisores.push({ x: 6.0, z: 6.35, raio: 0.55 });
    colisores.push({ x: -7.6, z: 6.2, raio: 0.85 });
    colisores.push({ x: -8.35, z: 5.35, raio: 0.7 });
    colisores.push({ x: -6.6, z: 6.3, raio: 0.55 });

    colisores.forEach(function (c) { c.yMax = 1.6; }); // móveis do térreo não travam o mezanino

    var pontosInteresse = [
      { x: -2, z: -4.1, raio: 2.4, texto: 'Balcão — o taverneiro acena pra você' },
      { x: -6.6, z: LZ, raio: 2.4, texto: 'Lareira — o fogo crepita e espanta o frio da noite' },
      { x: 3.8, z: 2.8, raio: 2.3, texto: 'Mesa de dados — uma partida está em andamento' },
      { x: 7.2, z: JAN_Z, raio: 2.0, texto: 'Janela — a lua cheia ilumina os telhados da vila' },
      { x: 4.6, z: -6.0, raio: 1.8, texto: 'Porta da cozinha — cheiro de pão e ensopado vem lá de dentro' }
    ];


    // =====================================================================
    // EXPANSÃO: mezanino + quartos (sul, y=3,1), cozinha e adega (norte,
    // z de -13,5 a -7) e quintal cercado com estábulo (leste, x de 9 a
    // 20,5). O salão original e os móveis ancorados dos NPCs não mudam;
    // só o teto subiu (ALT 6,3) para caber o mezanino com pé-direito.
    // =====================================================================
    var MEZ = 3.1; // altura do piso do mezanino

    // texturas novas (grama do quintal e telhas)
    var texGrama = textura(512, 512, function (ctx, w, h) {
      ctx.fillStyle = '#33482a';
      ctx.fillRect(0, 0, w, h);
      for (var i = 0; i < 2600; i++) {
        ctx.fillStyle = 'rgba(' + (rnd() > 0.5 ? '86,120,58' : '38,58,30') + ',' + entre(0.15, 0.5).toFixed(2) + ')';
        ctx.fillRect(rnd() * w, rnd() * h, entre(1.5, 4), entre(3, 9));
      }
      for (var d = 0; d < 26; d++) { // manchas de terra batida
        ctx.fillStyle = 'rgba(96,74,48,' + entre(0.10, 0.30).toFixed(2) + ')';
        ctx.beginPath();
        ctx.ellipse(rnd() * w, rnd() * h, entre(18, 70), entre(10, 40), rnd() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }, 5, 11);
    var texTelha = textura(384, 384, function (ctx, w, h) {
      ctx.fillStyle = '#5e3226';
      ctx.fillRect(0, 0, w, h);
      var tons = ['#7a4430', '#8a4f36', '#6e3c2a', '#93573c'];
      var linhaH = h / 7, telhaW = w / 6;
      for (var l = 0; l < 7; l++) {
        for (var c = -1; c < 7; c++) {
          var x = c * telhaW + (l % 2) * telhaW / 2;
          ctx.fillStyle = pegar(tons);
          ctx.beginPath();
          ctx.arc(x + telhaW / 2, l * linhaH + linhaH * 0.25, telhaW * 0.52, 0, Math.PI);
          ctx.fillRect(x, l * linhaH, telhaW, linhaH * 0.3);
          ctx.fill();
          ctx.strokeStyle = 'rgba(30,14,8,0.55)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(x + telhaW / 2, l * linhaH + linhaH * 0.25, telhaW * 0.52, 0, Math.PI);
          ctx.stroke();
        }
      }
    }, 6, 3);
    var matGrama = matTex(texGrama, 0xb9c4a8, 1);
    var matTelha = matTex(texTelha, 0xffffff, 0.95);
    var matChaoPedra = matTex(texPedra, 0x9a8a76, 0.98);
    var matChaoAdega = matTex(texPedra, 0x6e6050, 1);
    var matPalha = util.mat(0xc9a856, { roughness: 1 });
    var matAgua = new THREE.MeshStandardMaterial({
      color: 0x2a4a66, roughness: 0.15, metalness: 0.1,
      emissive: 0x16283c, emissiveIntensity: 0.5
    });
    var matVidroAceso = new THREE.MeshBasicMaterial({ color: 0xffc36a, transparent: true, opacity: 0.9 });

    function planoChao(mat, w, d, x, y, z) {
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y, z);
      m.receiveShadow = true;
      grupo.add(m);
      return m;
    }
    function lanternaParede(x, y, z, ry) {
      var g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.y = ry || 0;
      grupo.add(g);
      caixa(g, M.ferro, 0.07, 0.3, 0.05, 0, 0, 0);
      var braco = cil(g, M.ferro, 0.016, 0.016, 0.3, 0, 0.1, 0.15, 8);
      braco.rotation.x = Math.PI / 2;
      cil(g, M.ferro, 0.05, 0.14, 0.09, 0, 0.24, 0.3, 10);
      cil(g, M.ferro, 0.13, 0.1, 0.04, 0, -0.14, 0.3, 10);
      var vidro = cil(g, matVidroAceso, 0.09, 0.09, 0.24, 0, 0.04, 0.3, 10);
      vidro.castShadow = false;
      return g;
    }

    // ---------- Mezanino sul: piso, vigas, postes, corrimão ----------
    caixa(grupo, M.madeira, 18, 0.18, 3.7, 0, MEZ - 0.09, 5.15);        // laje z 3,3..7
    caixa(grupo, M.viga, 18, 0.34, 0.2, 0, MEZ - 0.2, 3.34);            // viga da borda
    for (var jx = -8.25; jx <= 8.3; jx += 1.5) {                        // caibros sob a laje
      caixa(grupo, M.madeiraEscura, 0.14, 0.16, 3.7, jx, MEZ - 0.26, 5.15);
    }
    [-6, 0, 6].forEach(function (px) {                                   // postes de apoio
      caixa(grupo, M.pedra, 0.56, 0.42, 0.56, px, 0.21, 3.5);
      caixa(grupo, M.viga, 0.3, MEZ - 0.42, 0.3, px, 0.42 + (MEZ - 0.42) / 2, 3.5);
      caixa(grupo, M.madeiraEscura, 0.48, 0.18, 0.48, px, MEZ - 0.32, 3.5);
      colisores.push({ x: px, z: 3.5, raio: 0.34, yMax: 1.6 });
    });
    // corrimão do corredor (abertura só onde a escada chega, x > 7,55)
    caixa(grupo, M.madeira, 16.55, 0.09, 0.12, -0.725, MEZ + 0.98, 3.38);
    caixa(grupo, M.madeiraEscura, 16.55, 0.06, 0.08, -0.725, MEZ + 0.52, 3.38);
    for (var bx2 = -8.8; bx2 <= 7.45; bx2 += 0.58) {
      cil(grupo, M.viga, 0.028, 0.034, 0.94, bx2, MEZ + 0.49, 3.38, 8);
    }
    [-8.85, -4.5, 0, 4.5, 7.5].forEach(function (px) {
      caixa(grupo, M.viga, 0.13, 1.08, 0.13, px, MEZ + 0.54, 3.38);
      esfera(grupo, M.madeiraClara, 0.075, px, MEZ + 1.12, 3.38);
    });
    for (var rc = -8.2; rc <= 7.3; rc += 1.55) {
      colisores.push({ x: rc, z: 3.24, raio: 0.14, yMin: 2 });
    }
    // tapete comprido do corredor + lanternas na parede dos quartos
    var tapeteCorr = new THREE.Mesh(new THREE.PlaneGeometry(15.5, 0.95),
      new THREE.MeshStandardMaterial({ map: texTapete, roughness: 1 }));
    tapeteCorr.rotation.x = -Math.PI / 2;
    tapeteCorr.position.set(-0.4, MEZ + 0.015, 4.18);
    tapeteCorr.receiveShadow = true;
    grupo.add(tapeteCorr);
    [-4.5, 0, 4.5].forEach(function (lx) { lanternaParede(lx, MEZ + 1.55, 4.88, Math.PI); });

    // parede corredor/quartos (z=5) com 4 portas abertas + divisórias
    var centrosQuartos = [-6.75, -2.25, 2.25, 6.75];
    [[-9, -7.4], [-6.1, -2.9], [-1.6, 1.6], [2.9, 6.1], [7.4, 9]].forEach(function (seg) {
      caixa(grupo, M.madeiraVertical, seg[1] - seg[0], ALT - MEZ, 0.18,
        (seg[0] + seg[1]) / 2, MEZ + (ALT - MEZ) / 2, 5.0);
    });
    centrosQuartos.forEach(function (cx) {
      caixa(grupo, M.madeiraVertical, 1.3, ALT - MEZ - 2.25, 0.18,
        cx, MEZ + 2.25 + (ALT - MEZ - 2.25) / 2, 5.0);                  // lintel da porta
      caixa(grupo, M.viga, 1.44, 0.14, 0.24, cx, MEZ + 2.28, 5.0);
      caixa(grupo, M.viga, 0.12, 2.25, 0.24, cx - 0.68, MEZ + 1.12, 5.0);
      caixa(grupo, M.viga, 0.12, 2.25, 0.24, cx + 0.68, MEZ + 1.12, 5.0);
      var folha = caixa(grupo, M.madeiraEscura, 1.16, 2.14, 0.06, cx + 0.95, MEZ + 1.07, 5.42, -1.05);
      esfera(grupo, M.latao, 0.04, cx + 0.55, MEZ + 1.05, 5.62);
      var placaQ = util.placa('Quarto ' + (centrosQuartos.indexOf(cx) + 1), {
        largura: 0.85, altura: 0.3, fundo: '#3d2415', corTexto: '#f3d9a4'
      });
      placaQ.position.set(cx, MEZ + 2.62, 4.86);
      grupo.add(placaQ);
    });
    [-4.5, 0, 4.5].forEach(function (dx) {
      caixa(grupo, M.madeiraVertical, 0.18, ALT - MEZ, 2.0, dx, MEZ + (ALT - MEZ) / 2, 6.0);
    });

    // quartos enteráveis: cama, mesa com vela, baú, tapete, banquinho
    var coresCobertor = [0x7a2026, 0x2e4a6e, 0x44582e, 0x6e3a5e];
    centrosQuartos.forEach(function (cx, idx) {
      var cor = util.mat(coresCobertor[idx], { roughness: 1 });
      caixa(grupo, M.madeiraEscura, 2.05, 0.3, 1.08, cx - 1.0, MEZ + 0.22, 6.36);   // estrado
      caixa(grupo, M.madeiraEscura, 0.1, 0.95, 1.08, cx - 2.02, MEZ + 0.55, 6.36);  // cabeceira
      caixa(grupo, M.tecidoBege, 1.92, 0.18, 0.98, cx - 0.98, MEZ + 0.46, 6.36);    // colchão
      caixa(grupo, cor, 1.3, 0.1, 1.0, cx - 0.68, MEZ + 0.57, 6.36);                // cobertor
      caixa(grupo, M.papel, 0.46, 0.14, 0.62, cx - 1.72, MEZ + 0.6, 6.36);          // travesseiro
      caixa(grupo, M.madeira, 0.72, 0.07, 0.52, cx + 1.5, MEZ + 0.74, 6.48);        // mesinha
      [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]].forEach(function (p) {
        cil(grupo, M.viga, 0.028, 0.032, 0.72, cx + 1.5 + p[0], MEZ + 0.36, 6.48 + p[1], 8);
      });
      vela(grupo, cx + 1.32, MEZ + 0.78, 6.42, 0.14);
      caneca(grupo, cx + 1.68, MEZ + 0.78, 6.58);
      caixa(grupo, util.mat(0x5e2a2e, { roughness: 0.8 }), 0.24, 0.055, 0.17, cx + 1.52, MEZ + 0.81, 6.3, 0.4);
      caixaMadeira(grupo, cx + 1.45, MEZ, 5.62, 0.62, 0.15);                        // baú
      var tapQ = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.05),
        new THREE.MeshStandardMaterial({ map: texTapete, roughness: 1 }));
      tapQ.rotation.x = -Math.PI / 2;
      tapQ.position.set(cx - 0.3, MEZ + 0.015, 5.78);
      tapQ.receiveShadow = true;
      grupo.add(tapQ);
      var bancoQ = banquinho(grupo, cx + 0.75, 5.85, rnd() * 3);
      bancoQ.position.y = MEZ;
      // tapeçaria na parede sul (quartos do meio não têm janela)
      caixa(grupo, cor, 1.15, 1.5, 0.05, cx + 0.4, MEZ + 1.75, 6.93);
      caixa(grupo, M.latao, 1.25, 0.05, 0.07, cx + 0.4, MEZ + 2.52, 6.93);
      colisores.push({ x: cx - 1.0, z: 6.36, raio: 0.52, yMin: 2 });
      colisores.push({ x: cx + 1.5, z: 6.48, raio: 0.42, yMin: 2 });
      colisores.push({ x: cx + 1.45, z: 5.62, raio: 0.4, yMin: 2 });
    });
    // janelinha do quarto oeste (a do leste já existia, subiu para o quarto)
    var vidroOeste = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3),
      new THREE.MeshBasicMaterial({ map: texJanela }));
    vidroOeste.position.set(-6.6, MEZ + 1.65, PROF / 2 - 0.03);
    vidroOeste.rotation.y = Math.PI;
    grupo.add(vidroOeste);
    caixa(grupo, M.viga, 1.34, 0.13, 0.12, -6.6, MEZ + 2.37, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 1.34, 0.13, 0.12, -6.6, MEZ + 0.93, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 0.13, 1.56, 0.12, -7.26, MEZ + 1.65, PROF / 2 - 0.06);
    caixa(grupo, M.viga, 0.13, 1.56, 0.12, -5.94, MEZ + 1.65, PROF / 2 - 0.06);

    // ---------- Escada leste: degraus sólidos + corrimão ----------
    var ESC_X1 = 7.55, ESC_Z0 = -2.9, ESC_Z1 = 3.3, N_DEG = 14;
    for (var dg = 0; dg < N_DEG; dg++) {
      var topoDeg = (dg + 1) * MEZ / N_DEG;
      var zDeg = ESC_Z0 + (dg + 0.5) * (ESC_Z1 - ESC_Z0) / N_DEG;
      caixa(grupo, dg % 2 ? M.madeira : M.madeiraEscura, 1.42, topoDeg, 0.47,
        ESC_X1 + 0.71, topoDeg / 2, zDeg);
    }
    caixa(grupo, M.viga, 0.16, 1.25, 0.16, ESC_X1 + 0.02, 0.62, ESC_Z0 - 0.05); // pilar do arranque
    esfera(grupo, M.madeiraClara, 0.1, ESC_X1 + 0.02, 1.32, ESC_Z0 - 0.05);
    var lanternaEsc = cil(grupo, matVidroAceso, 0.085, 0.085, 0.22, ESC_X1 + 0.02, 1.52, ESC_Z0 - 0.05, 10);
    lanternaEsc.castShadow = false;
    cil(grupo, M.ferro, 0.04, 0.13, 0.08, ESC_X1 + 0.02, 1.67, ESC_Z0 - 0.05, 10);
    [-2.2, -0.7, 0.8, 2.3].forEach(function (pz) {
      var hBase = MEZ * (pz - ESC_Z0) / (ESC_Z1 - ESC_Z0);
      cil(grupo, M.viga, 0.035, 0.04, 0.95, ESC_X1 + 0.03, hBase + 0.47, pz, 8);
      colisores.push({ x: ESC_X1 - 0.13, z: pz, raio: 0.16 });
    });
    var compCorrimao = Math.hypot(ESC_Z1 - ESC_Z0, MEZ);
    [0.98, 0.55].forEach(function (hCorr) {
      var corr = cil(grupo, M.madeira, 0.04, 0.04, compCorrimao + 0.3,
        ESC_X1 + 0.03, MEZ / 2 + hCorr, (ESC_Z0 + ESC_Z1) / 2, 10);
      corr.rotation.x = Math.atan2(ESC_Z1 - ESC_Z0, MEZ);
    });
    // caixas e saco guardados ao pé da escada (lado do salão)
    caixaMadeira(grupo, 6.9, 0, 0.9, 0.72, 0.2);
    saco(grupo, 6.15, 1.8);
    colisores.push({ x: 6.9, z: 0.9, raio: 0.55, yMax: 1.6 });
    colisores.push({ x: 6.15, z: 1.8, raio: 0.5, yMax: 1.6 });

    // enfeites da parede alta do salão: janela redonda + estandartes
    torus(grupo, M.viga, 0.72, 0.09, -2, 5.35, -6.92);
    var vidroRedondo = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24),
      new THREE.MeshBasicMaterial({ map: texJanela }));
    vidroRedondo.position.set(-2, 5.35, -6.95);
    grupo.add(vidroRedondo);
    [-5.6, 1.6].forEach(function (ex2) {
      var estandarte = new THREE.Group();
      estandarte.position.set(ex2, 6.05, -6.82);
      grupo.add(estandarte);
      cil(estandarte, M.latao, 0.025, 0.025, 1.5, 0, 0, 0, 8).rotation.z = Math.PI / 2;
      caixa(estandarte, M.tecidoVermelho, 1.15, 2.1, 0.05, 0, -1.12, 0);
      caixa(estandarte, M.latao, 1.15, 0.12, 0.06, 0, -2.12, 0);
      esfera(estandarte, M.latao, 0.3, 0, -1.05, 0.05, 1, 1, 0.25);
      pendurados.push({ grupo: estandarte, fase: rnd() * 10, amp: 0.018 });
    });

    // ---------- Cozinha (leste) e adega (oeste), atrás da parede norte ----------
    planoChao(matChaoPedra, 9, 6.2, 4.5, 0.012, -10.4);       // piso cozinha
    planoChao(matChaoAdega, 9, 6.2, -4.5, 0.012, -10.4);      // piso adega
    [4.5, -4.5].forEach(function (cx2) {                       // tetos baixos + vigas
      var tetoC = new THREE.Mesh(new THREE.PlaneGeometry(9, 6.2), M.teto);
      tetoC.rotation.x = Math.PI / 2;
      tetoC.position.set(cx2, 3.6, -10.4);
      tetoC.castShadow = true;
      grupo.add(tetoC);
    });
    for (var vz2 = -12.8; vz2 <= -7.9; vz2 += 1.65) {
      caixa(grupo, M.viga, 18, 0.22, 0.26, 0, 3.46, vz2);
    }
    caixa(grupo, M.paredeLonga, 18.6, 3.6, 0.3, 0, 1.8, -13.65);            // parede norte
    caixa(grupo, M.paredeCurta, 6.5, 3.6, 0.3, -9.15, 1.8, -10.4, Math.PI / 2); // oeste
    caixa(grupo, M.paredeCurta, 2.9, 3.6, 0.3, 9.15, 1.8, -12.05, Math.PI / 2); // leste, trecho norte
    caixa(grupo, M.paredeCurta, 2.4, 3.6, 0.3, 9.15, 1.8, -8.2, Math.PI / 2);   // leste, trecho sul
    caixa(grupo, M.paredeCurta, 1.2, 1.2, 0.3, 9.15, 3.0, -10.0, Math.PI / 2);  // lintel porta quintal
    caixa(grupo, M.madeiraVertical, 0.3, 3.6, 4.4, 0, 1.8, -11.3);          // divisória adega/cozinha
    caixa(grupo, M.madeiraVertical, 0.3, 3.6, 0.6, 0, 1.8, -7.6);
    caixa(grupo, M.madeiraVertical, 0.3, 1.25, 1.2, 0, 2.98, -8.5);         // lintel porta adega
    // telhado externo sobre cozinha/adega (visto do quintal)
    var telhadoCoz = caixa(grupo, matTelha, 19.2, 0.14, 7.4, 0, 4.15, -10.4);
    telhadoCoz.rotation.x = 0.13;
    telhadoCoz.castShadow = false;
    // telhado do salão (duas águas, visto do quintal)
    [-1, 1].forEach(function (lado) {
      var agua = caixa(grupo, matTelha, 10.4, 0.14, 15.4, lado * 4.85, 7.15, 0);
      agua.rotation.z = -lado * 0.185;
      agua.castShadow = false;
    });
    caixa(grupo, M.viga, 0.3, 0.24, 15.4, 0, 8.12, 0);
    // folhas de porta abertas + soleiras de pedra
    caixa(grupo, M.madeiraEscura, 1.02, 2.3, 0.07, 5.62, 1.15, -7.62, 0.55);   // salão->cozinha
    caixa(grupo, M.pedra, 1.3, 0.07, 0.7, 4.6, 0.035, -7.15);
    var folhaQuintal = caixa(grupo, M.madeiraEscura, 0.07, 2.3, 1.1, 8.78, 1.15, -9.28, 0.5);
    caixa(grupo, M.pedra, 0.7, 0.07, 1.4, 9.15, 0.035, -10.0);
    caixa(grupo, M.madeiraEscura, 0.07, 2.25, 1.1, -0.5, 1.12, -9.42, -0.45);  // cozinha->adega
    caixa(grupo, M.pedra, 0.7, 0.07, 1.4, 0, 0.035, -8.5);
    caixa(grupo, M.pedra, 0.7, 0.07, 1.4, 9.15, 0.035, -5.6);                  // salão->quintal
    var folhaSalao = caixa(grupo, M.madeiraEscura, 0.07, 2.3, 1.12, 8.8, 1.15, -4.78, -0.55);
    esfera(grupo, M.ferro, 0.045, 8.62, 1.15, -5.15);

    // --- fogão de pedra aceso (parede norte da cozinha) ---
    caixa(grupo, M.pedra, 2.3, 1.05, 1.05, 6.6, 0.53, -12.88);
    caixa(grupo, M.pedra, 2.5, 0.1, 1.2, 6.6, 1.1, -12.85);
    caixa(grupo, M.carvao, 0.95, 0.62, 0.1, 6.6, 0.42, -12.33).castShadow = false;
    caixa(grupo, M.pedra, 0.85, 2.5, 0.85, 6.6, 2.35, -13.15);              // chaminé
    for (var cf = 0; cf < 3; cf++) {
      var fExt = new THREE.Mesh(geoChama, matChamaExterna);
      fExt.position.set(6.35 + cf * 0.25, 0.62, -12.36);
      fExt.scale.set(0.15, 0.55, 0.15);
      grupo.add(fExt);
      var fInt = new THREE.Mesh(geoChama, matChamaInterna);
      fInt.position.set(6.35 + cf * 0.25, 0.5, -12.36);
      fInt.scale.set(0.085, 0.36, 0.085);
      grupo.add(fInt);
      chamasLareira.push({
        externa: fExt, interna: fInt, fase: rnd() * 20,
        alt: 0.55, baseY: 0.35, yExt: 0.62, yInt: 0.5
      });
    }
    for (var br2 = 0; br2 < 7; br2++) {
      esfera(grupo, matBrasa, entre(0.03, 0.055), entre(6.3, 6.9), 0.16, -12.36, 1, 0.6, 1).castShadow = false;
    }
    [[5.95, 0.3], [7.25, 0.24]].forEach(function (p) {                      // panelas no fogão
      cil(grupo, M.ferro, p[1], p[1] * 0.88, 0.34, p[0], 1.32, -12.85, 14);
      cil(grupo, M.madeiraEscura, p[1] * 0.92, p[1] * 0.92, 0.05, p[0], 1.52, -12.85, 14);
      esfera(grupo, M.viga, 0.045, p[0], 1.58, -12.85);
    });
    var frigideira = cil(grupo, M.ferro, 0.2, 0.17, 0.05, 6.6, 1.18, -12.6, 14);
    caixa(grupo, M.ferro, 0.34, 0.03, 0.06, 6.95, 1.19, -12.42, 0.6);
    esfera(grupo, M.pao, 0.11, 6.6, 1.25, -12.6, 1.3, 0.55, 0.9);           // pão assando
    for (var pn = 0; pn < 4; pn++) {                                        // panelas penduradas
      var px3 = 4.6 + pn * 0.55;
      cil(grupo, M.couro, 0.008, 0.008, 0.34, px3, 2.5, -13.42, 6).castShadow = false;
      cil(grupo, pn % 2 ? M.latao : M.ferro, 0.17, 0.14, 0.2, px3, 2.22, -13.42, 12);
    }
    for (var ln = 0; ln < 6; ln++) {                                        // lenha do fogão
      var troncoF = cil(grupo, M.couro, 0.075, 0.085, 0.85, 5.05 + (ln % 3) * 0.17, 0.1 + Math.floor(ln / 3) * 0.16, -13.0, 9);
      troncoF.rotation.x = Math.PI / 2;
    }
    colisores.push({ x: 6.0, z: -12.85, raio: 0.62, yMax: 1.6 });
    colisores.push({ x: 7.2, z: -12.85, raio: 0.62, yMax: 1.6 });

    // --- mesa de preparo no centro da cozinha ---
    caixa(grupo, M.madeira, 3.1, 0.09, 1.15, 3.6, 0.92, -10.6);
    caixa(grupo, M.madeiraEscura, 2.9, 0.06, 0.95, 3.6, 0.3, -10.6);
    [[2.2, -11.05], [5.0, -11.05], [2.2, -10.15], [5.0, -10.15]].forEach(function (p) {
      caixa(grupo, M.viga, 0.12, 0.9, 0.12, p[0], 0.45, p[1]);
    });
    caixa(grupo, M.madeiraClara, 0.75, 0.04, 0.5, 3.0, 0.99, -10.55, 0.15); // tábua de corte
    esfera(grupo, M.pao, 0.14, 2.85, 1.06, -10.6, 1.4, 0.62, 0.95);
    caixa(grupo, util.mat(0xb9c2cc, { roughness: 0.3, metalness: 0.8 }), 0.3, 0.015, 0.06, 3.35, 1.0, -10.4, 0.5);
    var queijoCoz = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 12, 1, false, 0, 1.2), M.queijo);
    queijoCoz.position.set(4.15, 1.02, -10.85);
    queijoCoz.castShadow = true;
    grupo.add(queijoCoz);
    [[4.55, -10.35, 0xd8642a], [4.72, -10.5, 0x7a9a34], [4.45, -10.7, 0xa8281e], [2.45, -10.9, 0xe8b84e]].forEach(function (v) {
      esfera(grupo, util.mat(v[2], { roughness: 0.6 }), 0.065, v[0], 1.0, v[1]);
    });
    cil(grupo, M.ceramica, 0.17, 0.12, 0.12, 3.75, 1.03, -10.35, 14);       // tigela
    var rolo = cil(grupo, M.madeiraClara, 0.045, 0.045, 0.55, 4.9, 1.01, -10.85, 10);
    rolo.rotation.z = Math.PI / 2;
    garrafa(grupo, 2.35, 0.97, -10.3);
    caneca(grupo, 5.0, 0.97, -10.25);
    vela(grupo, 3.6, 0.97, -11.0, 0.13);
    saco(grupo, 1.85, -11.35);
    caixaMadeira(grupo, 5.55, 0, -10.15, 0.66, -0.2);
    colisores.push({ x: 2.7, z: -10.6, raio: 0.78, yMax: 1.6 });
    colisores.push({ x: 4.5, z: -10.6, raio: 0.78, yMax: 1.6 });
    colisores.push({ x: 5.55, z: -10.15, raio: 0.52, yMax: 1.6 });

    // --- despensa: prateleiras na parede leste + bancada sul ---
    [1.0, 1.58, 2.16].forEach(function (py) {
      caixa(grupo, M.madeiraEscura, 0.46, 0.06, 2.5, 8.72, py, -11.85);
      var zz = -12.95;
      while (zz < -10.85) {
        if (rnd() > 0.45) garrafa(grupo, 8.72, py + 0.03, zz);
        else cil(grupo, M.ceramica, 0.09, 0.1, 0.24, 8.72, py + 0.15, zz, 10);
        zz += entre(0.26, 0.42);
      }
    });
    saco(grupo, 8.45, -12.85);
    caixaMadeira(grupo, 8.35, 0, -11.15, 0.7, 0.1);
    colisores.push({ x: 8.5, z: -11.9, raio: 0.68, yMax: 1.6 });
    caixa(grupo, M.madeiraEscura, 2.7, 0.88, 0.8, 1.75, 0.44, -7.85);       // bancada
    caixa(grupo, M.madeira, 2.85, 0.07, 0.92, 1.75, 0.92, -7.85);
    for (var pr = 0; pr < 5; pr++) {
      cil(grupo, M.ceramica, 0.13, 0.1, 0.03, 0.85 + pr * 0.42, 0.97, -7.85, 12);
    }
    barril(grupo, 1.15, 0, -12.75);                                          // barril de água
    cil(grupo, matAgua, 0.27, 0.27, 0.03, 1.15, 0.9, -12.75, 16).castShadow = false;
    cil(grupo, M.madeira, 0.16, 0.13, 0.26, 1.75, 0.13, -12.55, 12);         // balde
    colisores.push({ x: 1.75, z: -7.85, raio: 0.85, yMax: 1.6 });
    colisores.push({ x: 1.15, z: -12.75, raio: 0.55, yMax: 1.6 });
    // ervas e alho pendurados + lanterna central da cozinha
    for (var ev2 = 0; ev2 < 5; ev2++) {
      var ex3 = 1.4 + ev2 * 0.5;
      cil(grupo, M.couro, 0.008, 0.008, 0.3, ex3, 2.72, -13.4, 6).castShadow = false;
      var molho2 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 9), M.folha);
      molho2.position.set(ex3, 2.38, -13.4);
      molho2.rotation.x = Math.PI;
      molho2.castShadow = true;
      grupo.add(molho2);
    }
    cil(grupo, M.ferro, 0.012, 0.012, 0.75, 4.5, 3.22, -10.4, 6).castShadow = false;
    cil(grupo, M.ferro, 0.05, 0.16, 0.1, 4.5, 2.9, -10.4, 10);
    cil(grupo, matVidroAceso, 0.105, 0.105, 0.26, 4.5, 2.72, -10.4, 10).castShadow = false;
    var luzCozinha = new THREE.PointLight(0xffa64e, 13, 11, 1.9);
    luzCozinha.position.set(4.5, 2.65, -10.4);
    grupo.add(luzCozinha);
    luzesTremulantes.push({ luz: luzCozinha, base: 13, amp: 0.09, vel: 6.5 });

    // --- adega: barris, garrafeira, queijos, mesa de prova ---
    barril(grupo, -5.85, 0, -12.8);
    barril(grupo, -4.95, 0, -12.85);
    barril(grupo, -4.05, 0, -12.8);
    barril(grupo, -5.4, 0.92, -12.82);
    barril(grupo, -2.6, 0.4, -12.9, true);
    barril(grupo, -8.35, 0, -7.95);
    colisores.push({ x: -6.8, z: -12.65, raio: 1.0, yMax: 1.6 });
    colisores.push({ x: -4.6, z: -12.8, raio: 0.95, yMax: 1.6 });
    colisores.push({ x: -2.6, z: -12.9, raio: 0.65, yMax: 1.6 });
    colisores.push({ x: -8.35, z: -7.95, raio: 0.58, yMax: 1.6 });
    [0.55, 1.25, 1.95].forEach(function (py) {                               // garrafeira oeste
      caixa(grupo, M.madeiraEscura, 0.44, 0.06, 3.4, -8.74, py, -10.1);
      var zz2 = -11.65;
      while (zz2 < -8.6) {
        garrafa(grupo, -8.74, py + 0.03, zz2);
        zz2 += entre(0.24, 0.38);
      }
    });
    caixa(grupo, M.viga, 0.5, 2.3, 0.1, -8.74, 1.15, -11.85);
    caixa(grupo, M.viga, 0.5, 2.3, 0.1, -8.74, 1.15, -8.35);
    colisores.push({ x: -8.55, z: -10.1, raio: 0.72, yMax: 1.6 });
    [1.05, 1.7].forEach(function (py) {                                     // prateleira de queijos
      caixa(grupo, M.madeiraEscura, 3.2, 0.06, 0.46, -5.6, py, -7.68);
      for (var qj = 0; qj < 4; qj++) {
        var roda = cil(grupo, M.queijo, 0.3, 0.3, 0.17, -6.85 + qj * 0.82, py + 0.33, -7.68, 16);
        roda.rotation.x = Math.PI / 2;
      }
    });
    caixaMadeira(grupo, -6.3, 0, -8.75, 0.8, 0.15);
    caixaMadeira(grupo, -6.2, 0.8, -8.8, 0.58, -0.1);
    saco(grupo, -5.35, -8.7);
    colisores.push({ x: -6.1, z: -8.75, raio: 0.78, yMax: 1.6 });
    cil(grupo, M.madeira, 0.78, 0.78, 0.07, -3.2, 0.8, -10.8, 20);          // mesa de prova
    cil(grupo, M.madeiraEscura, 0.11, 0.15, 0.76, -3.2, 0.4, -10.8, 12);
    garrafa(grupo, -3.45, 0.84, -10.95);
    garrafa(grupo, -2.95, 0.84, -10.6);
    caneca(grupo, -3.05, 0.84, -11.05);
    vela(grupo, -3.2, 0.84, -10.8, 0.16);
    banquinho(grupo, -4.15, -10.5, 0.6);
    banquinho(grupo, -2.3, -11.15, 2.4);
    colisores.push({ x: -3.2, z: -10.8, raio: 0.95, yMax: 1.6 });
    lanternaParede(-0.32, 2.35, -11.6, -Math.PI / 2);                       // só emissivo (sem luz nova)
    var teia = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({ color: 0xd8d8e0, transparent: true, opacity: 0.13, side: THREE.DoubleSide }));
    teia.position.set(-8.55, 3.05, -13.1);
    teia.rotation.y = 0.7;
    grupo.add(teia);

    // ---------- Quintal cercado (leste) ----------
    planoChao(matGrama, 11.5, 23.5, 14.75, 0.008, -1.75);
    planoChao(matChaoAdega, 6.2, 5.2, 17.5, 0.02, -11.0);                   // chão de terra do estábulo
    // caminho de pedras: porta do salão -> poço -> estábulo
    for (var cp = 0; cp < 9; cp++) {
      var pedraC = cil(grupo, M.pedra, entre(0.34, 0.46), entre(0.4, 0.52), 0.07,
        9.9 + cp * 0.85, 0.035, -5.6 + Math.sin(cp * 1.3) * 0.35, 9);
      pedraC.castShadow = false;
    }
    for (var cp2 = 0; cp2 < 7; cp2++) {
      var pedraC2 = cil(grupo, M.pedra, entre(0.32, 0.44), entre(0.38, 0.5), 0.07,
        13.4 + cp2 * 0.55, 0.035, -4.6 - cp2 * 0.62, 9);
      pedraC2.castShadow = false;
    }
    function cerca(x1, z1, x2, z2) {
      var comp = Math.hypot(x2 - x1, z2 - z1);
      var ang = -Math.atan2(z2 - z1, x2 - x1);
      var nPostes = Math.max(2, Math.round(comp / 2.3) + 1);
      for (var i = 0; i < nPostes; i++) {
        var t = i / (nPostes - 1);
        caixa(grupo, M.viga, 0.15, 1.3, 0.15, x1 + (x2 - x1) * t, 0.65, z1 + (z2 - z1) * t, rnd() * 0.06);
      }
      [0.55, 1.02].forEach(function (hy) {
        caixa(grupo, M.madeiraEscura, comp, 0.13, 0.05, (x1 + x2) / 2, hy, (z1 + z2) / 2, ang);
      });
    }
    cerca(20.5, -13.5, 20.5, 10);        // leste
    cerca(9, 10, 20.5, 10);              // sul
    cerca(9, -13.5, 20.5, -13.5);        // norte
    cerca(9, 7, 9, 10);                  // oeste, trecho sul do salão (com portão)
    caixa(grupo, M.madeira, 0.08, 1.05, 1.5, 9.02, 0.55, 8.5);       // portão fechado
    var diagPortao = caixa(grupo, M.viga, 0.06, 0.12, 1.65, 9.08, 0.55, 8.5);
    diagPortao.rotation.x = 0.6;
    // janelas acesas na parede leste do salão (quartos/corredor) e da cozinha
    [[1.8, 4.85], [5.6, 4.85], [-12.0, 2.25]].forEach(function (j) {
      var vidroExt = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.15), matVidroAceso);
      vidroExt.position.set(9.32, j[1], j[0]);
      vidroExt.rotation.y = Math.PI / 2;
      grupo.add(vidroExt);
      caixa(grupo, M.viga, 0.1, 1.32, 0.13, 9.3, j[1], j[0] - 0.56);
      caixa(grupo, M.viga, 0.1, 1.32, 0.13, 9.3, j[1], j[0] + 0.56);
      caixa(grupo, M.viga, 0.1, 0.13, 1.25, 9.3, j[1] + 0.64, j[0]);
      caixa(grupo, M.viga, 0.1, 0.13, 1.25, 9.3, j[1] - 0.64, j[0]);
    });
    lanternaParede(9.32, 2.5, -6.55, Math.PI / 2);               // lanterna da porta do quintal
    lanternaParede(9.32, 2.5, -8.85, Math.PI / 2);               // lanterna da porta da cozinha

    // --- estábulo (canto nordeste do quintal) ---
    caixa(grupo, M.madeiraVertical, 6.2, 2.7, 0.12, 17.5, 1.35, -13.38);   // fundo
    caixa(grupo, M.madeiraVertical, 0.12, 2.7, 5.0, 20.38, 1.35, -11.0);   // lateral leste
    caixa(grupo, M.madeiraVertical, 0.12, 2.7, 3.2, 14.55, 1.35, -11.9);   // divisória oeste
    [14.7, 17.6, 20.3].forEach(function (px) {
      caixa(grupo, M.viga, 0.18, 3.0, 0.18, px, 1.5, -8.6);
      colisores.push({ x: px, z: -8.6, raio: 0.3, yMax: 1.6 });
    });
    caixa(grupo, M.viga, 6.2, 0.2, 0.2, 17.5, 3.02, -8.6);
    var telhadoEst = caixa(grupo, matTelha, 6.8, 0.13, 5.9, 17.5, 3.42, -11.05);
    telhadoEst.rotation.x = -0.15;
    telhadoEst.castShadow = false;
    var placaEst = util.placa('Estábulo', {
      largura: 1.5, altura: 0.42, fundo: '#3d2415', corTexto: '#f3d9a4', icone: '🐴'
    });
    placaEst.position.set(17.6, 2.68, -8.48);
    grupo.add(placaEst);
    [[15.6, -12.6], [19.35, -12.7]].forEach(function (p) {                  // fardos de feno
      var fardo = cil(grupo, matPalha, 0.55, 0.55, 0.9, p[0], 0.55, p[1], 14);
      fardo.rotation.z = Math.PI / 2;
      torus(grupo, M.couro, 0.56, 0.02, p[0], 0.55, p[1], 0, Math.PI / 2);
      colisores.push({ x: p[0], z: p[1], raio: 0.7, yMax: 1.6 });
    });
    caixa(grupo, M.madeiraEscura, 1.9, 0.45, 0.58, 16.1, 0.28, -9.55);      // cocho
    planoChao(matAgua, 1.7, 0.42, 16.1, 0.48, -9.55);
    colisores.push({ x: 16.1, z: -9.55, raio: 0.72, yMax: 1.6 });
    caixa(grupo, M.viga, 0.12, 1.1, 0.12, 19.7, 0.55, -9.3);                // suporte de sela
    caixa(grupo, M.couro, 0.62, 0.18, 0.5, 19.7, 1.18, -9.3);
    cil(grupo, M.madeira, 0.17, 0.14, 0.3, 15.15, 0.15, -9.2, 12);          // balde
    lanternaParede(20.3, 2.3, -10.2, -Math.PI / 2);

    // --- cavalo (primitivas; cabeça, orelhas e cauda animadas) ---
    var cavalo = new THREE.Group();
    cavalo.position.set(17.75, 0, -11.35);
    cavalo.rotation.y = 2.72; // de frente para a saída do estábulo, meio de lado
    grupo.add(cavalo);
    var matCavalo = util.mat(0x6e4526, { roughness: 0.85 });
    var matCrina = util.mat(0x2e1c10, { roughness: 1 });
    esfera(cavalo, matCavalo, 0.62, 0, 1.38, 0, 0.8, 0.84, 1.58);           // corpo
    esfera(cavalo, matCavalo, 0.46, 0, 1.42, 0.78, 0.88, 0.95, 0.95);       // peito
    esfera(cavalo, matCavalo, 0.48, 0, 1.44, -0.78, 0.9, 0.96, 0.95);       // garupa
    [[-0.3, 0.66], [0.3, 0.66], [-0.3, -0.68], [0.3, -0.68]].forEach(function (p) {
      cil(cavalo, matCavalo, 0.1, 0.075, 1.18, p[0], 0.6, p[1], 10);
      caixa(cavalo, M.carvao, 0.17, 0.1, 0.2, p[0], 0.05, p[1] + 0.02);     // casco
    });
    caixa(cavalo, M.tecidoVermelho, 0.98, 0.09, 1.0, 0, 1.86, -0.05);       // manta
    caixa(cavalo, M.couro, 0.66, 0.16, 0.72, 0, 1.97, -0.05);               // sela
    torus(cavalo, M.couro, 0.52, 0.035, 0, 1.36, -0.05, 0, 0).rotation.y = 0;
    var pescoco = new THREE.Group();
    pescoco.position.set(0, 1.62, 0.92);
    pescoco.rotation.x = -0.72;
    cavalo.add(pescoco);
    cil(pescoco, matCavalo, 0.21, 0.3, 1.0, 0, 0.42, 0, 12);
    caixa(pescoco, matCrina, 0.1, 1.05, 0.3, 0, 0.45, -0.27);               // crina
    var cabecaCavalo = new THREE.Group();
    cabecaCavalo.position.set(0, 0.95, 0.1);
    cabecaCavalo.rotation.x = 0.62;
    pescoco.add(cabecaCavalo);
    caixa(cabecaCavalo, matCavalo, 0.36, 0.44, 0.62, 0, 0, 0.12);
    caixa(cabecaCavalo, util.mat(0x8a5f3a, { roughness: 0.85 }), 0.27, 0.3, 0.42, 0, -0.1, 0.55); // focinho
    esfera(cabecaCavalo, M.carvao, 0.04, -0.08, -0.14, 0.75);
    esfera(cabecaCavalo, M.carvao, 0.04, 0.08, -0.14, 0.75);
    esfera(cabecaCavalo, M.carvao, 0.045, -0.19, 0.1, 0.3);                 // olhos
    esfera(cabecaCavalo, M.carvao, 0.045, 0.19, 0.1, 0.3);
    caixa(cabecaCavalo, M.papel, 0.13, 0.3, 0.05, 0, 0.08, 0.44);           // estrela na testa
    var orelhasCavalo = [];
    [-0.13, 0.13].forEach(function (ex4) {
      var orelha = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.26, 8), matCavalo);
      orelha.position.set(ex4, 0.34, -0.08);
      orelha.rotation.z = ex4 < 0 ? 0.25 : -0.25;
      orelha.castShadow = true;
      cabecaCavalo.add(orelha);
      orelhasCavalo.push(orelha);
    });
    caixa(cabecaCavalo, matCrina, 0.2, 0.34, 0.12, 0, 0.3, 0.02);           // topete
    var caudaCavalo = new THREE.Group();
    caudaCavalo.position.set(0, 1.72, -1.18);
    cavalo.add(caudaCavalo);
    var cauda1 = cil(caudaCavalo, matCrina, 0.09, 0.13, 0.95, 0, -0.42, -0.12, 10);
    cauda1.rotation.x = 0.28;
    var cauda2 = cil(caudaCavalo, matCrina, 0.12, 0.05, 0.7, 0, -1.05, -0.28, 10);
    cauda2.rotation.x = 0.15;
    colisores.push({ x: 17.75, z: -11.35, raio: 0.95, yMax: 1.6 });

    // --- poço com telhadinho e balde ---
    cil(grupo, M.pedra, 0.85, 0.95, 0.85, 12.8, 0.43, -0.5, 16);
    cil(grupo, M.carvao, 0.68, 0.68, 0.1, 12.8, 0.82, -0.5, 16).castShadow = false;
    cil(grupo, matAgua, 0.64, 0.64, 0.04, 12.8, 0.62, -0.5, 16).castShadow = false;
    caixa(grupo, M.viga, 0.14, 2.1, 0.14, 12.05, 1.05, -0.5);
    caixa(grupo, M.viga, 0.14, 2.1, 0.14, 13.55, 1.05, -0.5);
    var eixoPoco = cil(grupo, M.madeira, 0.09, 0.09, 1.6, 12.8, 1.85, -0.5, 10);
    eixoPoco.rotation.z = Math.PI / 2;
    cil(grupo, M.couro, 0.015, 0.015, 0.85, 12.8, 1.42, -0.5, 6).castShadow = false;
    cil(grupo, M.madeira, 0.19, 0.15, 0.3, 12.8, 0.95, -0.5, 12);
    [-1, 1].forEach(function (lado) {
      var aguaPoco = caixa(grupo, matTelha, 2.1, 0.09, 1.15, 12.8, 2.42, -0.5 + lado * 0.48);
      aguaPoco.rotation.x = lado * 0.5;
      aguaPoco.castShadow = false;
    });
    colisores.push({ x: 12.8, z: -0.5, raio: 0.95, yMax: 1.6 });

    // --- carroça com feno ---
    var carroca = new THREE.Group();
    carroca.position.set(16.6, 0, 3.6);
    carroca.rotation.y = 0.55;
    grupo.add(carroca);
    caixa(carroca, M.madeira, 1.5, 0.1, 2.6, 0, 0.95, 0);
    [-0.72, 0.72].forEach(function (lx) {
      caixa(carroca, M.madeiraEscura, 0.07, 0.55, 2.6, lx, 1.28, 0);
      for (var ripa = 0; ripa < 5; ripa++) {
        caixa(carroca, M.viga, 0.09, 0.62, 0.09, lx, 1.3, -1.15 + ripa * 0.58);
      }
    });
    caixa(carroca, M.madeiraEscura, 1.5, 0.55, 0.07, 0, 1.28, -1.28);
    esfera(carroca, matPalha, 0.75, 0, 1.45, -0.3, 0.95, 0.62, 1.5);        // monte de feno
    barril(carroca, 0.3, 1.0, 0.95);
    [-0.85, 0.85].forEach(function (lx) {                                    // rodas grandes
      var rodaC = new THREE.Group();
      rodaC.position.set(lx, 0.78, -0.25);
      carroca.add(rodaC);
      torus(rodaC, M.madeiraEscura, 0.78, 0.06, 0, 0, 0, 0, Math.PI / 2);
      cil(rodaC, M.viga, 0.13, 0.13, 0.14, 0, 0, 0, 10).rotation.z = Math.PI / 2;
      for (var raioC = 0; raioC < 6; raioC++) {
        var aRC = raioC * Math.PI / 3;
        var raioM = cil(rodaC, M.viga, 0.03, 0.03, 1.48, 0, 0, 0, 8);
        raioM.rotation.x = aRC;
      }
    });
    [-0.45, 0.45].forEach(function (lx) {                                    // varais
      var varal = cil(carroca, M.viga, 0.04, 0.05, 1.9, lx, 0.62, 2.05, 8);
      varal.rotation.x = Math.PI / 2 - 0.28;
    });
    colisores.push({ x: 16.6, z: 3.6, raio: 1.25, yMax: 1.6 });
    colisores.push({ x: 15.7, z: 4.6, raio: 0.8, yMax: 1.6 });

    // --- lenha, barris, horta, varal, árvores ---
    for (var camada = 0; camada < 4; camada++) {
      for (var tl = 0; tl < 5 - camada; tl++) {
        var troncoQ = cil(grupo, M.couro, 0.09, 0.1, 1.1, 9.75, 0.12 + camada * 0.19, 0.9 + tl * 0.21 + camada * 0.1, 9);
        troncoQ.rotation.z = Math.PI / 2;
      }
    }
    colisores.push({ x: 9.8, z: 1.35, raio: 0.75, yMax: 1.6 });
    barril(grupo, 10.15, 0, -7.7);
    barril(grupo, 10.95, 0, -7.95);
    caixaMadeira(grupo, 10.5, 0, -6.85, 0.75, 0.25);
    colisores.push({ x: 10.5, z: -7.5, raio: 0.85, yMax: 1.6 });
    [11.5, 14.5, 17.5].forEach(function (hx) {                               // canteiros da horta
      caixa(grupo, util.mat(0x4a3420, { roughness: 1 }), 2.6, 0.22, 1.1, hx, 0.11, 8.3);
      for (var pl = 0; pl < 6; pl++) {
        esfera(grupo, M.folha, entre(0.16, 0.24), hx - 1.05 + pl * 0.42, 0.36, 8.3 + entre(-0.25, 0.25), 1, 0.75, 1);
      }
      colisores.push({ x: hx, z: 8.3, raio: 0.85, yMax: 1.6 });
    });
    caixa(grupo, M.viga, 0.12, 2.0, 0.12, 11.2, 1.0, 5.6);                  // varal
    caixa(grupo, M.viga, 0.12, 2.0, 0.12, 14.6, 1.0, 5.6);
    var cordaVaral = cil(grupo, M.tecidoBege, 0.012, 0.012, 3.4, 12.9, 1.95, 5.6, 6);
    cordaVaral.rotation.z = Math.PI / 2;
    cordaVaral.castShadow = false;
    var varalGrupo = new THREE.Group();
    varalGrupo.position.set(12.9, 1.95, 5.6);
    grupo.add(varalGrupo);
    [[-1.15, 0xe8dcc0], [-0.35, 0x7a2026], [0.45, 0x44582e], [1.2, 0xb49a72]].forEach(function (p) {
      caixa(varalGrupo, util.mat(p[1], { roughness: 1 }), 0.68, 0.85, 0.035, p[0], -0.46, 0);
    });
    pendurados.push({ grupo: varalGrupo, fase: 2.2, amp: 0.045 });
    [[19.2, 8.2], [11.0, -12.4]].forEach(function (p) {                      // árvores
      var troncoA = cil(grupo, M.couro, 0.17, 0.26, 2.6, p[0], 1.3, p[1], 10);
      troncoA.rotation.z = entre(-0.06, 0.06);
      esfera(grupo, util.mat(0x2e4a26, { roughness: 1 }), 1.55, p[0], 3.6, p[1], 1, 0.92, 1);
      esfera(grupo, util.mat(0x38582e, { roughness: 1 }), 1.1, p[0] - 0.95, 2.95, p[1] + 0.4);
      esfera(grupo, util.mat(0x2a4224, { roughness: 1 }), 1.0, p[0] + 0.9, 3.1, p[1] - 0.35);
      colisores.push({ x: p[0], z: p[1], raio: 0.5, yMax: 1.6 });
    });
    // poste de lanterna do quintal (única luz nova lá fora)
    caixa(grupo, M.viga, 0.14, 2.7, 0.14, 12.8, 1.35, 1.35);
    caixa(grupo, M.viga, 0.12, 0.12, 0.7, 12.8, 2.68, 1.05);
    cil(grupo, M.ferro, 0.05, 0.15, 0.1, 12.8, 2.62, 0.78, 10);
    cil(grupo, matVidroAceso, 0.1, 0.1, 0.26, 12.8, 2.44, 0.78, 10).castShadow = false;
    colisores.push({ x: 12.8, z: 1.35, raio: 0.32, yMax: 1.6 });
    var luzQuintal = new THREE.PointLight(0xffb45e, 14, 12, 1.9);
    luzQuintal.position.set(12.8, 2.5, 0.78);
    grupo.add(luzQuintal);
    luzesTremulantes.push({ luz: luzQuintal, base: 14, amp: 0.07, vel: 5.5 });
    var luzMezanino = new THREE.PointLight(0xffb45e, 9, 8, 1.9);
    luzMezanino.position.set(0, MEZ + 1.9, 4.2);
    grupo.add(luzMezanino);
    luzesTremulantes.push({ luz: luzMezanino, base: 9, amp: 0.06, vel: 5 });

    // céu noturno do quintal: lua + estrelas (paredes/teto escondem de dentro)
    var lua = new THREE.Mesh(new THREE.SphereGeometry(3.2, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xf2ecd8 }));
    lua.position.set(72, 42, -52);
    grupo.add(lua);
    var haloLua = new THREE.Mesh(new THREE.SphereGeometry(4.6, 20, 14),
      new THREE.MeshBasicMaterial({ color: 0xcfd8f0, transparent: true, opacity: 0.16 }));
    haloLua.position.copy(lua.position);
    grupo.add(haloLua);
    var N_ESTRELAS = 420;
    var posEstrelas = new Float32Array(N_ESTRELAS * 3);
    for (var es = 0; es < N_ESTRELAS; es++) {
      var angE = entre(-0.4, Math.PI * 0.95);
      var altE = entre(0.18, 1.35);
      posEstrelas[es * 3] = Math.cos(angE) * Math.cos(altE) * 110 + 8;
      posEstrelas[es * 3 + 1] = Math.sin(altE) * 110;
      posEstrelas[es * 3 + 2] = Math.sin(angE) * Math.cos(altE) * 110;
    }
    var geoEstrelas = new THREE.BufferGeometry();
    geoEstrelas.setAttribute('position', new THREE.BufferAttribute(posEstrelas, 3));
    grupo.add(new THREE.Points(geoEstrelas, new THREE.PointsMaterial({
      color: 0xf5efdc, size: 1.6, sizeAttenuation: false,
      transparent: true, opacity: 0.9, depthWrite: false
    })));

    pontosInteresse.push(
      { x: 4.5, z: -10.4, raio: 2.6, texto: 'Cozinha — o fogão crepita e cheira a pão assando' },
      { x: -4.5, z: -10.8, raio: 2.6, texto: 'Adega — barris, garrafas e rodas de queijo no escuro fresco' },
      { x: 0, z: 4.18, y: MEZ, raio: 2.6, texto: 'Mezanino — dá pra ver o salão inteiro daqui de cima' },
      { x: 6.75, z: 5.85, y: MEZ, raio: 1.9, texto: 'Quarto 4 — cama arrumada, vela acesa e silêncio' },
      { x: -6.75, z: 5.85, y: MEZ, raio: 1.9, texto: 'Quarto 1 — a janela mostra a lua sobre os telhados' },
      { x: 17.6, z: -9.9, raio: 2.6, texto: 'Estábulo — o cavalo balança o rabo e relincha baixinho' },
      { x: 12.8, z: -0.5, raio: 2.2, texto: 'Poço — a água lá embaixo reflete a lua' },
      { x: 14.8, z: 2.2, raio: 2.8, texto: 'Quintal — cerca de madeira, horta e cheiro de feno' }
    );

    // ---------- Área andável e altura do solo (contrato novo) ----------
    // Bordas recuadas ~0,35m da face visível (parede, cerca, corrimão).
    function dentroRet(x, z, x1, x2, z1, z2) {
      return x >= x1 && x <= x2 && z >= z1 && z <= z2;
    }
    function naEscada(x, z) {
      return dentroRet(x, z, ESC_X1, 8.65, ESC_Z0, 3.65);
    }
    function noMezanino(x, z) {
      if (dentroRet(x, z, -8.65, 8.65, 3.65, 4.56)) return true;      // corredor
      for (var i = 0; i < centrosQuartos.length; i++) {
        var cx = centrosQuartos[i];
        if (dentroRet(x, z, cx - 1.9, cx + 1.9, 5.26, 6.65)) return true;   // quarto
        if (dentroRet(x, z, cx - 0.3, cx + 0.3, 4.56, 5.26)) return true;   // vão da porta
      }
      return false;
    }
    function noTerreo(x, z) {
      if (dentroRet(x, z, -8.65, 8.65, -6.65, 6.65)) return true;    // salão
      if (dentroRet(x, z, 0.5, 8.65, -13.15, -7.65)) return true;     // cozinha
      if (dentroRet(x, z, -8.65, -0.5, -13.15, -7.65)) return true;   // adega
      if (dentroRet(x, z, 4.4, 4.8, -7.65, -6.65)) return true;       // porta salão-cozinha
      if (dentroRet(x, z, -0.5, 0.5, -8.75, -8.25)) return true;      // porta cozinha-adega
      if (dentroRet(x, z, 8.65, 9.35, -5.85, -5.35)) return true;     // porta salão-quintal
      if (dentroRet(x, z, 8.65, 9.35, -10.25, -9.75)) return true;    // porta cozinha-quintal
      if (dentroRet(x, z, 9.35, 20.15, -13.15, 9.65)) {               // quintal cercado
        if (dentroRet(x, z, 14.2, 14.9, -13.15, -10.3)) return false; // divisória do estábulo
        return true;
      }
      return false;
    }
    function contemTaberna(x, z, yRef) {
      var y = yRef || 0;
      if (naEscada(x, z)) return true;          // rampa vale em qualquer altura
      if (y >= 1.55) return noMezanino(x, z);   // andar de cima: só mezanino/quartos
      if (y > 0.55) return false;               // no meio da escada: corrimão segura
      return noTerreo(x, z);
    }
    function alturaTaberna(x, z, yRef) {
      if (naEscada(x, z)) {
        var k = (z - ESC_Z0) / (ESC_Z1 - ESC_Z0);
        return MEZ * Math.max(0, Math.min(1, k));
      }
      if ((yRef || 0) >= 1.55 && noMezanino(x, z)) return MEZ;
      return 0;
    }

    // ---------- Animação ----------
    function atualizar(t, dt, posJogador) {
      var passo = Math.min(dt || 0.016, 0.05);

      // chamas da lareira pulsando
      for (var i = 0; i < chamasLareira.length; i++) {
        var c = chamasLareira[i];
        var pulso = 1 + Math.sin(t * 11 + c.fase) * 0.16 + Math.sin(t * 23 + c.fase * 2.7) * 0.09;
        c.externa.scale.y = c.alt * pulso;
        c.externa.scale.x = c.externa.scale.z = 0.21 * (2 - pulso) * 0.92 + 0.02;
        c.externa.position.y = (c.baseY || 0.28) + (c.alt * pulso) / 2;
        c.externa.rotation.y = t * 1.4 + c.fase;
        c.externa.rotation.z = Math.sin(t * 6 + c.fase) * 0.07;
        c.interna.scale.y = c.alt * 0.64 * (1 + Math.sin(t * 14 + c.fase * 1.6) * 0.2);
        c.interna.position.y = (c.baseY || 0.28) + c.interna.scale.y / 2;
        c.interna.rotation.y = -t * 1.9 + c.fase;
      }
      matBrasa.emissiveIntensity = 1.45 + Math.sin(t * 3.2) * 0.35 + Math.sin(t * 8.7) * 0.15;

      // faíscas subindo e renascendo
      for (var f = 0; f < N_FAISCAS; f++) {
        var v = velFaiscas[f];
        posFaiscas[f * 3] += (v.x + Math.sin(t * 5 + v.fase) * 0.05) * passo;
        posFaiscas[f * 3 + 1] += v.y * passo;
        posFaiscas[f * 3 + 2] += (v.z + Math.cos(t * 4 + v.fase) * 0.04) * passo;
        if (posFaiscas[f * 3 + 1] > 1.95) renasceFaisca(f, false);
      }
      geoFaiscas.attributes.position.needsUpdate = true;

      // chamas de vela tremulando
      for (var k = 0; k < chamasVela.length; k++) {
        var velaAnim = chamasVela[k];
        var tremor = Math.sin(t * 13 + velaAnim.fase) * 0.14 + Math.sin(t * 29 + velaAnim.fase * 3.1) * 0.07;
        velaAnim.mesh.scale.set(0.75 * (1 - tremor * 0.5), 1.9 * (1 + tremor), 0.75 * (1 - tremor * 0.5));
        velaAnim.mesh.position.x = Math.sin(t * 7 + velaAnim.fase) * 0.004;
      }

      // luzes tremulando (suave, sem estroboscópio)
      for (var l = 0; l < luzesTremulantes.length; l++) {
        var lt = luzesTremulantes[l];
        var onda = Math.sin(t * lt.vel) * 0.55 + Math.sin(t * lt.vel * 2.37 + 1.3) * 0.3 + Math.sin(t * lt.vel * 5.1) * 0.15;
        lt.luz.intensity = lt.base * (1 + onda * lt.amp);
      }

      // lustre e lanternas balançando de leve
      for (var p = 0; p < pendurados.length; p++) {
        var pend = pendurados[p];
        pend.grupo.rotation.z = Math.sin(t * 0.9 + pend.fase) * pend.amp;
        pend.grupo.rotation.x = Math.cos(t * 0.73 + pend.fase) * pend.amp * 0.8;
      }

      // cavalo: cabeça balança, cauda espanta mosca, orelha treme (só de perto)
      var pertoCavalo = !posJogador ||
        Math.hypot(posJogador.x - 17.75, posJogador.z + 11.35) < 28;
      if (pertoCavalo) {
        pescoco.rotation.x = -0.72 + Math.sin(t * 0.65) * 0.07 +
          Math.max(0, Math.sin(t * 0.23 + 1.2)) * 0.16;
        cabecaCavalo.rotation.y = Math.sin(t * 0.45) * 0.14;
        caudaCavalo.rotation.z = Math.sin(t * 2.3) * 0.38 + Math.sin(t * 5.1) * 0.1;
        orelhasCavalo[0].rotation.x = Math.sin(t * 7.3) > 0.93 ? 0.5 : 0;
        orelhasCavalo[1].rotation.x = Math.sin(t * 6.1 + 2) > 0.94 ? 0.5 : 0;
      }

      // feixe de luar respirando
      feixe.material.opacity = 0.048 + Math.sin(t * 0.4) * 0.012;
    }

    // Performance: funde o estático por material; o que anima fica fora.
    chamasLareira.forEach(function (c) { util.marcarAnimado([c.externa, c.interna]); });
    chamasVela.forEach(function (c) { util.marcarAnimado(c.mesh); });
    pendurados.forEach(function (p) { util.marcarAnimado(p.grupo); });
    util.marcarAnimado([pescoco, cabecaCavalo, caudaCavalo, feixe]);
    // dentro dos grupos que balançam, as peças são rígidas: funde lá dentro
    pendurados.forEach(function (p) { util.fundirEstaticos(p.grupo); });
    util.fundirEstaticos(pescoco);
    util.fundirEstaticos(caudaCavalo);
    util.fundirEstaticos(grupo);

    return {
      grupo: grupo,
      spawn: { x: 0, z: 5.5, rotY: Math.PI },
      limites: { minX: -9.3, maxX: 20.5, minZ: -13.8, maxZ: 10 },
      colisores: colisores,
      pontosInteresse: pontosInteresse,
      ceu: 0x0d1428,
      neblina: { cor: 0x0d1428, perto: 34, longe: 95 },
      atualizar: atualizar,
      alturaEm: alturaTaberna,
      contem: contemTaberna
    };
  }
};
