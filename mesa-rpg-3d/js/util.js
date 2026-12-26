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

  /* Marca um objeto (mesh ou grupo) como animado: ele e os descendentes
     ficam fora da fusão de estáticos. Aceita objeto único ou array;
     ignora null/undefined (refs condicionais dos cenários). */
  function marcarAnimado(obj) {
    if (!obj) return;
    if (Array.isArray(obj)) { obj.forEach(marcarAnimado); return; }
    if (!obj.isObject3D) return; // entrada {mesh}/{grupo} não é marcável
    if (!obj.userData) obj.userData = {};
    obj.userData.animado = true;
  }

  /* Funde meshes estáticos descendentes de `raiz` em poucos meshes,
     agrupando por material (mesma referência) + castShadow + receiveShadow
     (+ célula espacial opcional, para o frustum culling continuar útil em
     cenário grande). As geometrias são transformadas para o espaço local
     de `raiz`, então fundir dentro de um grupo que se move (ex.: o navio
     balançando) continua acompanhando o grupo.
     Ficam fora, intactos: marcados com marcarAnimado (ou descendentes de
     marcados), InstancedMesh, material em array (placas), transparentes
     sem depthWrite (halos/chamas/água — a ordem de desenho importa),
     renderOrder != 0, invisíveis, com filhos, morph/skinning e grupos de
     1 mesh só (fundir não ganharia nada e mexeria no objeto à toa).
     Animação só de material (emissive/opacity/offset pulsando) continua
     funcionando: o mesh fundido usa a mesma referência de material.
     Props miúdos (maior dimensão <= opcoes.tamanhoPequeno, padrão 0,55m)
     param de projetar sombra, salvo quando há muitos do mesmo material
     (> opcoes.maxPequenosPorMaterial, padrão 60: aí é peça estrutural
     repetida — tijolo/telha/calçamento — e a sombra do conjunto importa).
     Devolve estatísticas e guarda em raiz.userData.fusao. */
  function fundirEstaticos(raiz, opcoes) {
    opcoes = opcoes || {};
    var celula = opcoes.celula || 0;
    var tamanhoPequeno = opcoes.tamanhoPequeno != null ? opcoes.tamanhoPequeno : 0.55;
    var maxPequenos = opcoes.maxPequenosPorMaterial != null ? opcoes.maxPequenosPorMaterial : 60;
    var stats = { candidatos: 0, fundidos: 0, grupos: 0, excluidos: 0,
      pequenosSemSombra: 0, motivos: {} };
    if (!raiz) return stats;

    raiz.updateMatrixWorld(true);
    var inversaRaiz = new THREE.Matrix4().copy(raiz.matrixWorld).invert();

    // coleta candidatos respeitando a marca de animado herdada
    var candidatos = [];
    (function visitar(obj, dentroAnimado) {
      // a marca na própria raiz não exclui o interior (ex.: fundir dentro
      // do grupo do navio, que balança como um todo)
      var animado = dentroAnimado ||
        (obj !== raiz && !!(obj.userData && obj.userData.animado));
      if (obj !== raiz && obj.isMesh) {
        var motivo = animado ? 'animado' : motivoExclusao(obj);
        if (motivo) {
          stats.excluidos++;
          stats.motivos[motivo] = (stats.motivos[motivo] || 0) + 1;
        } else candidatos.push(obj);
      }
      for (var i = 0; i < obj.children.length; i++) visitar(obj.children[i], animado);
    })(raiz, false);
    stats.candidatos = candidatos.length;

    function motivoExclusao(mesh) {
      if (mesh.isInstancedMesh) return 'instanciado';
      if (mesh.isSkinnedMesh) return 'skinned';
      if (!mesh.visible) return 'invisivel';
      if (mesh.renderOrder !== 0) return 'renderOrder';
      if (mesh.children.length > 0) return 'comFilhos';
      if (Array.isArray(mesh.material) || !mesh.material) return 'materialArray';
      if (mesh.material.transparent && mesh.material.depthWrite === false) return 'transparente';
      var geo = mesh.geometry;
      if (!geo || !geo.attributes || !geo.attributes.position) return 'semGeometria';
      if (geo.morphAttributes && Object.keys(geo.morphAttributes).length) return 'morph';
      if (geo.drawRange && geo.drawRange.count !== Infinity) return 'drawRange';
      var nomes = Object.keys(geo.attributes);
      for (var i = 0; i < nomes.length; i++) {
        if (geo.attributes[nomes[i]].isInstancedBufferAttribute) return 'atributoInstanciado';
      }
      return null;
    }

    // caixa de mundo de cada candidato (p/ prop miúdo e célula)
    var caixa = new THREE.Box3(), tamanho = new THREE.Vector3(), centro = new THREE.Vector3();
    candidatos.forEach(function (mesh) {
      mesh.geometry.computeBoundingBox();
      caixa.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld);
      caixa.getSize(tamanho);
      caixa.getCenter(centro);
      mesh.userData._fusao = {
        maiorDim: Math.max(tamanho.x, tamanho.y, tamanho.z),
        cx: centro.x, cz: centro.z
      };
    });

    // prop miúdo não projeta sombra (com a trava anti-estrutural)
    var pequenosPorMaterial = {};
    candidatos.forEach(function (mesh) {
      if (mesh.castShadow && mesh.userData._fusao.maiorDim <= tamanhoPequeno) {
        var k = mesh.material.uuid;
        pequenosPorMaterial[k] = (pequenosPorMaterial[k] || 0) + 1;
      }
    });
    candidatos.forEach(function (mesh) {
      if (mesh.castShadow && mesh.userData._fusao.maiorDim <= tamanhoPequeno &&
          pequenosPorMaterial[mesh.material.uuid] <= maxPequenos) {
        mesh.castShadow = false;
        stats.pequenosSemSombra++;
      }
    });

    // agrupa por material + sombras + assinatura de atributos (+ célula)
    var grupos = {};
    candidatos.forEach(function (mesh) {
      var assinatura = Object.keys(mesh.geometry.attributes).sort().map(function (nome) {
        return nome + ':' + mesh.geometry.attributes[nome].itemSize;
      }).join(',');
      var chave = mesh.material.uuid + '|' + (mesh.castShadow ? 1 : 0) +
        (mesh.receiveShadow ? 1 : 0) + '|' + assinatura;
      if (celula > 0) {
        chave += '|' + Math.floor(mesh.userData._fusao.cx / celula) +
          ',' + Math.floor(mesh.userData._fusao.cz / celula);
      }
      if (!grupos[chave]) grupos[chave] = [];
      grupos[chave].push(mesh);
    });

    Object.keys(grupos).forEach(function (chave) {
      var lista = grupos[chave];
      lista.forEach(function (mesh) { delete mesh.userData._fusao; });
      if (lista.length < 2) return; // 1 só: deixa o objeto como está
      var fundido = fundirLista(lista, inversaRaiz);
      if (!fundido) return;
      lista.forEach(function (mesh) {
        if (mesh.parent) mesh.parent.remove(mesh);
      });
      raiz.add(fundido);
      stats.fundidos += lista.length;
      stats.grupos++;
    });

    raiz.userData.fusao = stats;
    return stats;
  }

  /* Merge manual de BufferGeometries (sem BufferGeometryUtils no CDN):
     converte para não-indexada, aplica a transformação local de cada mesh
     em position/normal e concatena todos os atributos existentes. */
  function fundirLista(lista, inversaRaiz) {
    var partes = [];
    var totalVertices = 0;
    var matriz = new THREE.Matrix4();
    var matrizNormal = new THREE.Matrix3();
    var v = new THREE.Vector3();

    for (var i = 0; i < lista.length; i++) {
      var mesh = lista[i];
      var geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
      var qtd = geo.attributes.position.count;
      if (qtd % 3 !== 0) return null; // não é malha de triângulos: não mexe
      matriz.multiplyMatrices(inversaRaiz, mesh.matrixWorld);
      matrizNormal.getNormalMatrix(matriz);
      var espelhado = matriz.determinant() < 0;

      var atributos = {};
      var e = matriz.elements, en = matrizNormal.elements;
      Object.keys(geo.attributes).forEach(function (nome) {
        var attr = geo.attributes[nome];
        var itemSize = attr.itemSize;
        var saida = new Float32Array(qtd * itemSize);
        // caminho rápido: array tipado comum (sem interleaved/normalizado)
        var direto = attr.array && !attr.isInterleavedBufferAttribute && !attr.normalized;
        if (direto && nome !== 'position' && nome !== 'normal' && !espelhado) {
          saida.set(attr.array.subarray(0, qtd * itemSize));
        } else {
          for (var vert = 0; vert < qtd; vert++) {
            // escala negativa inverte o enrolamento: troca a ordem do triângulo
            var origem = espelhado
              ? Math.floor(vert / 3) * 3 + (2 - (vert % 3))
              : vert;
            if (nome === 'position' && direto) {
              var x = attr.array[origem * 3], y = attr.array[origem * 3 + 1],
                z = attr.array[origem * 3 + 2];
              saida[vert * 3] = e[0] * x + e[4] * y + e[8] * z + e[12];
              saida[vert * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
              saida[vert * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
            } else if (nome === 'normal' && direto) {
              var nx = attr.array[origem * 3], ny = attr.array[origem * 3 + 1],
                nz = attr.array[origem * 3 + 2];
              var tx = en[0] * nx + en[3] * ny + en[6] * nz;
              var ty = en[1] * nx + en[4] * ny + en[7] * nz;
              var tz = en[2] * nx + en[5] * ny + en[8] * nz;
              var inv = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1);
              saida[vert * 3] = tx * inv;
              saida[vert * 3 + 1] = ty * inv;
              saida[vert * 3 + 2] = tz * inv;
            } else if (nome === 'position') {
              v.fromBufferAttribute(attr, origem).applyMatrix4(matriz);
              saida[vert * 3] = v.x; saida[vert * 3 + 1] = v.y; saida[vert * 3 + 2] = v.z;
            } else if (nome === 'normal') {
              v.fromBufferAttribute(attr, origem).applyMatrix3(matrizNormal).normalize();
              saida[vert * 3] = v.x; saida[vert * 3 + 1] = v.y; saida[vert * 3 + 2] = v.z;
            } else {
              for (var c = 0; c < itemSize; c++) {
                saida[vert * itemSize + c] = attr.getComponent(origem, c);
              }
            }
          }
        }
        atributos[nome] = { itemSize: itemSize, dados: saida };
      });
      partes.push(atributos);
      totalVertices += qtd;
    }

    var geometria = new THREE.BufferGeometry();
    Object.keys(partes[0]).forEach(function (nome) {
      var itemSize = partes[0][nome].itemSize;
      var dados = new Float32Array(totalVertices * itemSize);
      var desloc = 0;
      partes.forEach(function (parte) {
        dados.set(parte[nome].dados, desloc);
        desloc += parte[nome].dados.length;
      });
      geometria.setAttribute(nome, new THREE.BufferAttribute(dados, itemSize));
    });
    geometria.computeBoundingBox();
    geometria.computeBoundingSphere();

    var fundido = new THREE.Mesh(geometria, lista[0].material);
    fundido.castShadow = lista[0].castShadow;
    fundido.receiveShadow = lista[0].receiveShadow;
    fundido.name = 'fundido';
    fundido.matrixAutoUpdate = false; // já está no espaço local da raiz
    return fundido;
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
    escolher: escolher,
    marcarAnimado: marcarAnimado,
    fundirEstaticos: fundirEstaticos
  };
})();
