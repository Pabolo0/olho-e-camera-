/* util.js — utilidades compartilhadas entre o núcleo e os cenários.
   Contrato: window.util com mat, texturaCanvas, placa, aleatorio, escolher. */
(function () {
  'use strict';

  var cacheMateriais = {};

  function chaveCache(cor, opcoes) {
    var partes = [String(cor)];
    if (opcoes) {
      Object.keys(opcoes).sort().forEach(function (k) {
        var v = opcoes[k];
        if (v && typeof v === 'object') {
          // texturas e afins: usa o uuid para não colidir materiais diferentes
          partes.push(k + '=' + (v.uuid || 'obj'));
        } else {
          partes.push(k + '=' + String(v));
        }
      });
    }
    return partes.join('|');
  }

  /* Material padrão fosco com flat shading, cacheado por cor + opções. */
  function mat(cor, opcoes) {
    var chave = chaveCache(cor, opcoes);
    if (cacheMateriais[chave]) return cacheMateriais[chave];
    var params = {
      color: cor,
      roughness: 0.85,
      metalness: 0,
      flatShading: true
    };
    if (opcoes) {
      Object.keys(opcoes).forEach(function (k) { params[k] = opcoes[k]; });
    }
    var material = new THREE.MeshStandardMaterial(params);
    cacheMateriais[chave] = material;
    return material;
  }

  /* Cria uma textura a partir de um desenho em canvas 2D. */
  function texturaCanvas(largura, altura, desenhar) {
    var canvas = document.createElement('canvas');
    canvas.width = largura;
    canvas.height = altura;
    var ctx = canvas.getContext('2d');
    desenhar(ctx, largura, altura);
    var textura = new THREE.CanvasTexture(canvas);
    textura.colorSpace = THREE.SRGBColorSpace;
    textura.anisotropy = 4;
    return textura;
  }

  /* Placa de madeira com texto (frente e verso legíveis).
     opcoes: fundo, corTexto, largura, altura, icone (emoji acima do texto). */
  function placa(texto, opcoes) {
    opcoes = opcoes || {};
    var largura = opcoes.largura || 2.2;
    var altura = opcoes.altura || 0.55;
    var fundo = opcoes.fundo || '#3a2417';
    var corTexto = opcoes.corTexto || '#f5e6c8';
    var icone = opcoes.icone || null;

    var px = 512;
    var py = Math.max(96, Math.round(512 * altura / largura));
    var textura = texturaCanvas(px, py, function (ctx, w, h) {
      // fundo de madeira: base + veios horizontais
      ctx.fillStyle = fundo;
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = '#000000';
      for (var i = 0; i < 9; i++) {
        var y = (h / 9) * i + Math.sin(i * 7.3) * 3;
        ctx.lineWidth = 1.5 + (i % 3);
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (var x = 0; x <= w; x += 32) {
          ctx.lineTo(x, y + Math.sin(x * 0.02 + i * 2.1) * 2.5);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.10;
      ctx.strokeStyle = '#ffffff';
      for (var j = 0; j < 5; j++) {
        var y2 = (h / 5) * j + 6;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, y2); ctx.lineTo(w, y2 + 3); ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // moldura entalhada
      ctx.strokeStyle = 'rgba(0,0,0,0.55)';
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, w - 10, h - 10);
      ctx.strokeStyle = 'rgba(245,230,200,0.35)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(13, 13, w - 26, h - 26);

      // pregos nos cantos
      ctx.fillStyle = 'rgba(20,14,10,0.9)';
      [[24, 24], [w - 24, 24], [24, h - 24], [w - 24, h - 24]].forEach(function (p) {
        ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,240,210,0.5)';
        ctx.beginPath(); ctx.arc(p[0] - 1.5, p[1] - 1.5, 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(20,14,10,0.9)';
      });

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      var centroY = h / 2;
      if (icone) {
        ctx.font = Math.round(h * 0.34) + 'px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
        ctx.fillText(icone, w / 2, h * 0.30);
        centroY = h * 0.70;
      }

      // texto com quebra em até 2 linhas e fonte que encolhe para caber
      var palavras = String(texto).split(/\s+/);
      var linhas = [String(texto)];
      if (palavras.length > 1 && String(texto).length > 16) {
        var meio = Math.ceil(palavras.length / 2);
        linhas = [palavras.slice(0, meio).join(' '), palavras.slice(meio).join(' ')];
      }
      var areaTexto = icone ? h * 0.52 : h * 0.78;
      var tamanho = Math.min(h * 0.42, areaTexto / linhas.length * 1.25);
      function fonte(t) { return '700 ' + t + 'px Georgia, "Times New Roman", serif'; }
      ctx.font = fonte(tamanho);
      var maisLarga = Math.max.apply(null, linhas.map(function (l) { return ctx.measureText(l).width; }));
      if (maisLarga > w - 64) {
        tamanho = tamanho * (w - 64) / maisLarga;
        ctx.font = fonte(tamanho);
      }
      var passo = tamanho * 1.18;
      var inicioY = centroY - passo * (linhas.length - 1) / 2;
      linhas.forEach(function (linha, idx) {
        var ly = inicioY + passo * idx;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillText(linha, w / 2 + 2, ly + 2.5);
        ctx.fillStyle = corTexto;
        ctx.fillText(linha, w / 2, ly);
      });
    });

    var materialFace = new THREE.MeshStandardMaterial({
      map: textura, roughness: 0.9, metalness: 0
    });
    materialFace.userData.descartavel = true;
    var materialBorda = mat(0x2c1a0f, { roughness: 0.95 });

    // caixa fina: frente (+z) e verso (-z) com a textura, laterais de madeira
    var geometria = new THREE.BoxGeometry(largura, altura, 0.07);
    var mesh = new THREE.Mesh(geometria, [
      materialBorda, materialBorda,
      materialBorda, materialBorda,
      materialFace, materialFace
    ]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function aleatorio(min, max) {
    return min + Math.random() * (max - min);
  }

  function escolher(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  window.util = {
    mat: mat,
    texturaCanvas: texturaCanvas,
    placa: placa,
    aleatorio: aleatorio,
    escolher: escolher
  };
})();
