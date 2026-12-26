/* dnd-dados.js — camada de dados factuais D&D 5e + cálculo de ficha.
   Contrato: window.DND = { ATRIBUTOS, NOMES_ATRIBUTO, PERICIAS, RACAS,
   CLASSES, ANTECEDENTES, ALINHAMENTOS, ESTILOS_CABELO, APARENCIA,
   modificador, bonusProficiencia, calcularFicha, paletasDe,
   corMaisProxima, corrigirAparencia }.
   Aparência: paletas RESTRITAS por raça/sub-raça (pele/escama, cabelo,
   olhos) — nenhuma cor fora da paleta da raça é válida; corrigirAparencia
   troca cor inválida pela válida mais próxima (distância RGB). Draconato
   não tem cabelo nem barba e a escama é travada na cor do ancestral.
   Fonte: docs/analise-dnd5e.md, Parte I (seções 1–4). Só dados factuais
   (nomes, números, listas); descrições curtas com palavras próprias.
   Sem build: script clássico, estilo ES5/var como o resto do projeto.

   Notas de estimativa (altura/peso):
   - alturaMin/alturaMax: faixa resultante da tabela de altura/peso
     aleatórios (seção 1.2 do doc); nas raças com sub-raças, é a união
     das faixas das sub-raças (ex.: anão 1,18–1,46 = colina + montanha).
   - alturaPadrao: escalaBase * 1,70, arredondado a 2 casas.
   - pesoMin/pesoMax: estimados da fórmula do doc — peso base da tabela
     mais a rolagem de altura (mínima/máxima, em cm) vezes o modificador
     de peso MÉDIO dividido por 5, arredondado ao kg (ex.: humano
     55 + 6..60 cm * 1 = 61–115 kg). Nas raças com sub-raças, união das
     estimativas. É faixa de slider, não o extremo teórico dos dados.
   - pesoPadrao: peso típico citado no texto de cada raça (seção 1.1);
     onde o texto não dá número (elfo, humano, tiefling), valor típico
     dentro da faixa estimada. */
(function () {
  'use strict';

  var DND = {

    /* ---------------- atributos e perícias ---------------- */

    ATRIBUTOS: ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'],

    NOMES_ATRIBUTO: {
      FOR: 'Força',
      DES: 'Destreza',
      CON: 'Constituição',
      INT: 'Inteligência',
      SAB: 'Sabedoria',
      CAR: 'Carisma'
    },

    /* as 18 perícias: nome -> atributo */
    PERICIAS: {
      'Acrobacia': 'DES',
      'Adestrar Animais': 'SAB',
      'Arcanismo': 'INT',
      'Atletismo': 'FOR',
      'Atuação': 'CAR',
      'Enganação': 'CAR',
      'Furtividade': 'DES',
      'História': 'INT',
      'Intimidação': 'CAR',
      'Intuição': 'SAB',
      'Investigação': 'INT',
      'Medicina': 'SAB',
      'Natureza': 'INT',
      'Percepção': 'SAB',
      'Persuasão': 'CAR',
      'Prestidigitação': 'DES',
      'Religião': 'INT',
      'Sobrevivência': 'SAB'
    },

    /* ---------------- raças ----------------
       bonusEscolha: só meio-elfo (2 atributos à escolha, +1 cada, sem CAR).
       ancestrais: só draconato (os 10 tipos de dragão); null nas demais.
       corCabeloPadrao do draconato: ele não tem cabelo; a cor serve para
       crista/chifres do boneco. A cor da escama vem do ancestral. */

    RACAS: {

      'anao': {
        nome: 'Anão',
        icone: '🪓',
        descricao: 'Povo baixo, largo e resistente, de barba longa e vida longa sob a montanha.',
        deslocamento: 7.5,
        tamanho: 'Médio',
        bonus: { CON: 2 },
        bonusEscolha: null,
        alturaMin: 1.18, alturaMax: 1.46, alturaPadrao: 1.34,
        pesoMin: 65, pesoMax: 99, pesoPadrao: 75,
        escalaBase: 0.79,
        largura: 1.25,
        corPelePadrao: 0xc68642,
        corCabeloPadrao: 0x5a3421,
        subracas: {
          'colina': {
            nome: 'Anão da Colina',
            bonus: { SAB: 1 },
            corPelePadrao: 0xb87333,
            corCabeloPadrao: 0x6b3a1f,
            descricao: 'Anão robusto das colinas: Sabedoria +1 e +1 PV por nível.'
          },
          'montanha': {
            nome: 'Anão da Montanha',
            bonus: { FOR: 2 },
            corPelePadrao: 0xd9a066,
            corCabeloPadrao: 0x3a2417,
            descricao: 'Anão forte das montanhas: Força +2 e proficiência em armaduras leves e médias.'
          }
        },
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Vantagem contra veneno e resistência a dano de veneno',
          'Proficiência com machados e martelos de guerra',
          'Deslocamento não reduzido por armadura pesada'
        ],
        idiomas: ['Comum', 'Anão']
      },

      'elfo': {
        nome: 'Elfo',
        icone: '🧝',
        descricao: 'Povo alto, esguio e longevo, de orelhas longas e sentidos aguçados.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { DES: 2 },
        bonusEscolha: null,
        alturaMin: 1.38, alturaMax: 1.97, alturaPadrao: 1.65,
        pesoMin: 48, pesoMax: 80, pesoPadrao: 60,
        escalaBase: 0.97,
        largura: 0.88,
        corPelePadrao: 0xf0c8a0,
        corCabeloPadrao: 0xd8c690,
        subracas: {
          'alto': {
            nome: 'Alto Elfo',
            bonus: { INT: 1 },
            corPelePadrao: 0xe8b88a,
            corCabeloPadrao: 0xb87333,
            descricao: 'Elfo estudioso: Inteligência +1, um truque de mago e um idioma extra.'
          },
          'floresta': {
            nome: 'Elfo da Floresta',
            bonus: { SAB: 1 },
            deslocamento: 10.5,
            corPelePadrao: 0xc98a5a,
            corCabeloPadrao: 0x3a2417,
            descricao: 'Elfo veloz da mata: Sabedoria +1, deslocamento 10,5 m e se esconde com pouca cobertura natural.'
          },
          'drow': {
            nome: 'Elfo Drow',
            bonus: { CAR: 1 },
            corPelePadrao: 0x2b2b33,
            corCabeloPadrao: 0xf2f2f2,
            descricao: 'Elfo do subterrâneo: Carisma +1, visão no escuro de 36 m, magias inatas e desvantagem sob sol direto.'
          }
        },
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Proficiência em Percepção',
          'Vantagem contra encantamento; magia não o faz dormir',
          'Transe: medita 4 horas em vez de dormir'
        ],
        idiomas: ['Comum', 'Élfico']
      },

      'halfling': {
        nome: 'Halfling',
        icone: '🦶',
        descricao: 'Povo miúdo, ágil e sortudo, de pés grandes e gosto por conforto.',
        deslocamento: 7.5,
        tamanho: 'Pequeno',
        bonus: { DES: 2 },
        bonusEscolha: null,
        alturaMin: 0.84, alturaMax: 1.02, alturaPadrao: 0.90,
        pesoMin: 19, pesoMax: 23, pesoPadrao: 20,
        escalaBase: 0.53,
        largura: 1.0,
        corPelePadrao: 0xf0c297,
        corCabeloPadrao: 0x6b4423,
        subracas: {
          'pes-leves': {
            nome: 'Halfling Pés-Leves',
            bonus: { CAR: 1 },
            descricao: 'Halfling sociável: Carisma +1 e pode se esconder atrás de criatura maior.'
          },
          'robusto': {
            nome: 'Halfling Robusto',
            bonus: { CON: 1 },
            descricao: 'Halfling resistente: Constituição +1, vantagem contra veneno e resistência a dano de veneno.'
          }
        },
        ancestrais: null,
        tracos: [
          'Sortudo: rerrola 1 natural em ataque, teste ou resistência',
          'Vantagem contra ficar amedrontado',
          'Atravessa o espaço de criatura maior'
        ],
        idiomas: ['Comum', 'Halfling']
      },

      'humano': {
        nome: 'Humano',
        icone: '🧑',
        descricao: 'Povo versátil e adaptável, presente em todo lugar.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { FOR: 1, DES: 1, CON: 1, INT: 1, SAB: 1, CAR: 1 },
        bonusEscolha: null,
        alturaMin: 1.48, alturaMax: 2.02, alturaPadrao: 1.70,
        pesoMin: 61, pesoMax: 115, pesoPadrao: 80,
        escalaBase: 1.00,
        largura: 1.0,
        corPelePadrao: 0xf0c297,
        corCabeloPadrao: 0x3a2417,
        subracas: null,
        ancestrais: null,
        tracos: [
          '+1 em todos os atributos',
          'Um idioma extra à escolha'
        ],
        idiomas: ['Comum', 'Um idioma à escolha']
      },

      'draconato': {
        nome: 'Draconato',
        icone: '🐉',
        descricao: 'Humanoide alto e musculoso de cabeça de dragão e pele de escamas.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { FOR: 2, CAR: 1 },
        bonusEscolha: null,
        alturaMin: 1.73, alturaMax: 2.15, alturaPadrao: 1.90,
        pesoMin: 95, pesoMax: 154, pesoPadrao: 125,
        escalaBase: 1.12,
        largura: 1.2,
        corPelePadrao: 0xb03030,
        corCabeloPadrao: 0x7a1f1f,
        subracas: null,
        ancestrais: {
          'azul':     { nome: 'Azul',     dano: 'elétrico', cor: 0x2a5faa },
          'bronze':   { nome: 'Bronze',   dano: 'elétrico', cor: 0xa87a3a },
          'branco':   { nome: 'Branco',   dano: 'frio',     cor: 0xe8ecec },
          'prata':    { nome: 'Prata',    dano: 'frio',     cor: 0xc0c8cc },
          'cobre':    { nome: 'Cobre',    dano: 'ácido',    cor: 0xb87333 },
          'negro':    { nome: 'Negro',    dano: 'ácido',    cor: 0x222226 },
          'latao':    { nome: 'Latão',    dano: 'fogo',     cor: 0xc9a24b },
          'vermelho': { nome: 'Vermelho', dano: 'fogo',     cor: 0xb03030 },
          'ouro':     { nome: 'Ouro',     dano: 'fogo',     cor: 0xd8a820 },
          'verde':    { nome: 'Verde',    dano: 'veneno',   cor: 0x3a7a3a }
        },
        tracos: [
          'Arma de sopro do ancestral dracônico (1 uso por descanso curto ou longo)',
          'Resistência ao tipo de dano do ancestral'
        ],
        idiomas: ['Comum', 'Dracônico']
      },

      'gnomo': {
        nome: 'Gnomo',
        icone: '🍄',
        descricao: 'Povo pequeno, curioso e inventivo, de orelhas pontudas e nariz grande.',
        deslocamento: 7.5,
        tamanho: 'Pequeno',
        bonus: { INT: 2 },
        bonusEscolha: null,
        alturaMin: 0.94, alturaMax: 1.12, alturaPadrao: 1.00,
        pesoMin: 19, pesoMax: 23, pesoPadrao: 20,
        escalaBase: 0.59,
        largura: 0.88,
        corPelePadrao: 0xc98a5a,
        corCabeloPadrao: 0x8a5a2b,
        subracas: {
          'floresta': {
            nome: 'Gnomo da Floresta',
            bonus: { DES: 1 },
            corCabeloPadrao: 0x5a7a3a,
            descricao: 'Gnomo da mata: Destreza +1, truque de ilusão menor e conversa simples com bestas pequenas.'
          },
          'rochas': {
            nome: 'Gnomo das Rochas',
            bonus: { CON: 1 },
            corPelePadrao: 0xb87a4a,
            corCabeloPadrao: 0xd8d0c0,
            descricao: 'Gnomo inventor: Constituição +1, ferramentas de engenhoqueiro e mecanismos miúdos.'
          }
        },
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Vantagem em resistências de INT, SAB e CAR contra magia'
        ],
        idiomas: ['Comum', 'Gnômico']
      },

      'meio-elfo': {
        nome: 'Meio-Elfo',
        icone: '🌿',
        descricao: 'Entre humanos e elfos: esguio, carismático e de orelhas pontudas curtas.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { CAR: 2 },
        bonusEscolha: { quantidade: 2, valor: 1, excluir: ['CAR'] },
        alturaMin: 1.51, alturaMax: 1.93, alturaPadrao: 1.65,
        pesoMin: 61, pesoMax: 103, pesoPadrao: 70,
        escalaBase: 0.97,
        largura: 0.88,
        corPelePadrao: 0xeec39a,
        corCabeloPadrao: 0x4a2f1d,
        subracas: null,
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Vantagem contra encantamento; magia não o faz dormir',
          'Proficiência em 2 perícias à escolha'
        ],
        idiomas: ['Comum', 'Élfico', 'Um idioma à escolha']
      },

      'meio-orc': {
        nome: 'Meio-Orc',
        icone: '💪',
        descricao: 'Humanoide alto e muito musculoso, de pele acinzentada e presas inferiores.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { FOR: 2, CON: 1 },
        bonusEscolha: null,
        alturaMin: 1.53, alturaMax: 2.07, alturaPadrao: 1.96,
        pesoMin: 78, pesoMax: 154, pesoPadrao: 105,
        escalaBase: 1.15,
        largura: 1.3,
        corPelePadrao: 0x7a8a6a,
        corCabeloPadrao: 0x1a1a1a,
        subracas: null,
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Proficiência em Intimidação',
          'Ao cair a 0 PV sem morrer, volta a 1 PV (1x por descanso longo)',
          'Crítico corpo a corpo rola um dado de dano da arma a mais'
        ],
        idiomas: ['Comum', 'Orc']
      },

      'tiefling': {
        nome: 'Tiefling',
        icone: '😈',
        descricao: 'Humanoide de chifres, cauda longa e marcas de herança infernal.',
        deslocamento: 9,
        tamanho: 'Médio',
        bonus: { INT: 1, CAR: 2 },
        bonusEscolha: null,
        alturaMin: 1.51, alturaMax: 1.93, alturaPadrao: 1.70,
        pesoMin: 61, pesoMax: 103, pesoPadrao: 80,
        escalaBase: 1.00,
        largura: 1.0,
        corPelePadrao: 0xb0503c,
        corCabeloPadrao: 0x1f1420,
        subracas: null,
        ancestrais: null,
        tracos: [
          'Visão no escuro (18 m)',
          'Resistência a dano de fogo',
          'Magias inatas infernais (Carisma)'
        ],
        idiomas: ['Comum', 'Infernal']
      }
    },

    /* ---------------- classes ----------------
       armadura/escudo/ca descrevem o EQUIPAMENTO INICIAL típico (visual do
       boneco e CA de partida), não a proficiência máxima da classe.
       ca: {tipo:'fixa', valor}          -> valor (pesada, sem DES)
           {tipo:'leve', valor}          -> valor + mod. DES
           {tipo:'media', valor}         -> valor + mod. DES (máx. +2)
           {tipo:'sem', soma:[...]}      -> 10 + mods. dos atributos listados
       Escudo soma +2 à CA quando escudo:true.
       conjurador: null ou {atributo, desde} (nível em que começa a conjurar). */

    CLASSES: {

      'barbaro': {
        nome: 'Bárbaro',
        icone: '🪓',
        descricao: 'Guerreiro feroz que luta na base da fúria e do corpo.',
        dadoVida: 12,
        atributoPrincipal: 'FOR',
        resistencias: ['FOR', 'CON'],
        pericias: { quantidade: 2, opcoes: ['Adestrar Animais', 'Atletismo', 'Intimidação', 'Natureza', 'Percepção', 'Sobrevivência'] },
        armadura: 'nenhuma',
        escudo: false,
        ca: { tipo: 'sem', soma: ['DES', 'CON'] },
        conjurador: null,
        equipamento: ['Machado grande', '2 machadinhas', '4 azagaias', 'Pacote de aventureiro']
      },

      'bardo': {
        nome: 'Bardo',
        icone: '🪕',
        descricao: 'Artista e contador de histórias cuja música carrega magia.',
        dadoVida: 8,
        atributoPrincipal: 'CAR',
        resistencias: ['DES', 'CAR'],
        pericias: { quantidade: 3, opcoes: 'qualquer' },
        armadura: 'leve',
        escudo: false,
        ca: { tipo: 'leve', valor: 11 },
        conjurador: { atributo: 'CAR', desde: 1 },
        equipamento: ['Rapieira', 'Armadura de couro', 'Adaga', 'Alaúde', 'Pacote de artista']
      },

      'bruxo': {
        nome: 'Bruxo',
        icone: '🌙',
        descricao: 'Conjurador que ganhou poder de um pacto com uma entidade poderosa.',
        dadoVida: 8,
        atributoPrincipal: 'CAR',
        resistencias: ['SAB', 'CAR'],
        pericias: { quantidade: 2, opcoes: ['Arcanismo', 'Enganação', 'História', 'Intimidação', 'Investigação', 'Natureza', 'Religião'] },
        armadura: 'leve',
        escudo: false,
        ca: { tipo: 'leve', valor: 11 },
        conjurador: { atributo: 'CAR', desde: 1 },
        equipamento: ['Armadura de couro', 'Arma simples', '2 adagas', 'Foco arcano', 'Pacote de estudioso']
      },

      'clerigo': {
        nome: 'Clérigo',
        icone: '🙏',
        descricao: 'Servo de uma divindade, canaliza magia divina para curar e proteger.',
        dadoVida: 8,
        atributoPrincipal: 'SAB',
        resistencias: ['SAB', 'CAR'],
        pericias: { quantidade: 2, opcoes: ['História', 'Intuição', 'Medicina', 'Persuasão', 'Religião'] },
        armadura: 'media',
        escudo: true,
        ca: { tipo: 'media', valor: 14 },
        conjurador: { atributo: 'SAB', desde: 1 },
        equipamento: ['Maça', 'Brunea', 'Escudo', 'Símbolo sagrado', 'Pacote de sacerdote']
      },

      'druida': {
        nome: 'Druida',
        icone: '🌿',
        descricao: 'Guardião da natureza, conjura magia primal sem usar metal.',
        dadoVida: 8,
        atributoPrincipal: 'SAB',
        resistencias: ['INT', 'SAB'],
        pericias: { quantidade: 2, opcoes: ['Arcanismo', 'Adestrar Animais', 'Intuição', 'Medicina', 'Natureza', 'Percepção', 'Religião', 'Sobrevivência'] },
        armadura: 'leve',
        escudo: true,
        ca: { tipo: 'leve', valor: 11 },
        conjurador: { atributo: 'SAB', desde: 1 },
        equipamento: ['Armadura de couro', 'Escudo de madeira', 'Cimitarra', 'Foco druídico', 'Pacote de explorador']
      },

      'feiticeiro': {
        nome: 'Feiticeiro',
        icone: '🔥',
        descricao: 'Magia no sangue: poder arcano inato, sem estudo nem grimório.',
        dadoVida: 6,
        atributoPrincipal: 'CAR',
        resistencias: ['CON', 'CAR'],
        pericias: { quantidade: 2, opcoes: ['Arcanismo', 'Enganação', 'Intuição', 'Intimidação', 'Persuasão', 'Religião'] },
        armadura: 'nenhuma',
        escudo: false,
        ca: { tipo: 'sem', soma: ['DES'] },
        conjurador: { atributo: 'CAR', desde: 1 },
        equipamento: ['Besta leve e 20 virotes', 'Foco arcano', 'Pacote de explorador']
      },

      'guerreiro': {
        nome: 'Guerreiro',
        icone: '⚔️',
        descricao: 'Mestre de armas e armaduras, o combatente mais versátil.',
        dadoVida: 10,
        atributoPrincipal: 'FOR ou DES',
        resistencias: ['FOR', 'CON'],
        pericias: { quantidade: 2, opcoes: ['Acrobacia', 'Adestrar Animais', 'Atletismo', 'História', 'Intuição', 'Intimidação', 'Percepção', 'Sobrevivência'] },
        armadura: 'pesada',
        escudo: true,
        ca: { tipo: 'fixa', valor: 16 },
        conjurador: null,
        equipamento: ['Cota de malha', 'Arma marcial', 'Escudo', 'Besta leve e 20 virotes', 'Pacote de aventureiro']
      },

      'ladino': {
        nome: 'Ladino',
        icone: '🗡️',
        descricao: 'Furtivo e preciso, resolve no golpe certeiro e na lábia.',
        dadoVida: 8,
        atributoPrincipal: 'DES',
        resistencias: ['DES', 'INT'],
        pericias: { quantidade: 4, opcoes: ['Acrobacia', 'Atletismo', 'Atuação', 'Enganação', 'Furtividade', 'Intimidação', 'Intuição', 'Investigação', 'Percepção', 'Persuasão', 'Prestidigitação'] },
        armadura: 'leve',
        escudo: false,
        ca: { tipo: 'leve', valor: 11 },
        conjurador: null,
        equipamento: ['Rapieira', 'Arco curto e 20 flechas', 'Armadura de couro', '2 adagas', 'Ferramentas de ladrão']
      },

      'mago': {
        nome: 'Mago',
        icone: '🧙',
        descricao: 'Estudioso da magia arcana, prepara magias do próprio grimório.',
        dadoVida: 6,
        atributoPrincipal: 'INT',
        resistencias: ['INT', 'SAB'],
        pericias: { quantidade: 2, opcoes: ['Arcanismo', 'História', 'Intuição', 'Investigação', 'Medicina', 'Religião'] },
        armadura: 'nenhuma',
        escudo: false,
        ca: { tipo: 'sem', soma: ['DES'] },
        conjurador: { atributo: 'INT', desde: 1 },
        equipamento: ['Bordão', 'Foco arcano', 'Grimório', 'Pacote de estudioso']
      },

      'monge': {
        nome: 'Monge',
        icone: '👊',
        descricao: 'Artista marcial disciplinado, luta de mãos livres e sem armadura.',
        dadoVida: 8,
        atributoPrincipal: 'DES e SAB',
        resistencias: ['FOR', 'DES'],
        pericias: { quantidade: 2, opcoes: ['Acrobacia', 'Atletismo', 'Furtividade', 'História', 'Intuição', 'Religião'] },
        armadura: 'nenhuma',
        escudo: false,
        ca: { tipo: 'sem', soma: ['DES', 'SAB'] },
        conjurador: null,
        equipamento: ['Espada curta', '10 dardos', 'Pacote de explorador']
      },

      'paladino': {
        nome: 'Paladino',
        icone: '🛡️',
        descricao: 'Campeão de um juramento sagrado, de armadura pesada e magia divina.',
        dadoVida: 10,
        atributoPrincipal: 'FOR e CAR',
        resistencias: ['SAB', 'CAR'],
        pericias: { quantidade: 2, opcoes: ['Atletismo', 'Intuição', 'Intimidação', 'Medicina', 'Persuasão', 'Religião'] },
        armadura: 'pesada',
        escudo: true,
        ca: { tipo: 'fixa', valor: 16 },
        conjurador: { atributo: 'CAR', desde: 2 },
        equipamento: ['Cota de malha', 'Arma marcial', 'Escudo', '5 azagaias', 'Símbolo sagrado']
      },

      'patrulheiro': {
        nome: 'Patrulheiro',
        icone: '🏹',
        descricao: 'Caçador e rastreador das terras selvagens, bom de arco e de mata.',
        dadoVida: 10,
        atributoPrincipal: 'DES e SAB',
        resistencias: ['FOR', 'DES'],
        pericias: { quantidade: 3, opcoes: ['Adestrar Animais', 'Atletismo', 'Furtividade', 'Intuição', 'Investigação', 'Natureza', 'Percepção', 'Sobrevivência'] },
        armadura: 'media',
        escudo: true,
        ca: { tipo: 'media', valor: 14 },
        conjurador: { atributo: 'SAB', desde: 2 },
        equipamento: ['Brunea', '2 espadas curtas', 'Arco longo e 20 flechas', 'Pacote de explorador']
      }
    },

    /* ---------------- antecedentes ----------------
       Cada um concede 2 perícias; ferramentas é texto curto ou null. */

    ANTECEDENTES: {
      'acolito': {
        nome: 'Acólito', icone: '🕯️',
        pericias: ['Intuição', 'Religião'],
        ferramentas: null, idiomasExtras: 2
      },
      'artesao-de-guilda': {
        nome: 'Artesão de Guilda', icone: '🔨',
        pericias: ['Intuição', 'Persuasão'],
        ferramentas: 'Ferramenta de artesão', idiomasExtras: 1
      },
      'artista': {
        nome: 'Artista', icone: '🎭',
        pericias: ['Acrobacia', 'Atuação'],
        ferramentas: 'Kit de disfarce e instrumento musical', idiomasExtras: 0
      },
      'charlatao': {
        nome: 'Charlatão', icone: '🎩',
        pericias: ['Enganação', 'Prestidigitação'],
        ferramentas: 'Kit de disfarce e kit de falsificação', idiomasExtras: 0
      },
      'criminoso': {
        nome: 'Criminoso', icone: '🔓',
        pericias: ['Enganação', 'Furtividade'],
        ferramentas: 'Kit de jogo e ferramentas de ladrão', idiomasExtras: 0
      },
      'eremita': {
        nome: 'Eremita', icone: '🏔️',
        pericias: ['Medicina', 'Religião'],
        ferramentas: 'Kit de herbalismo', idiomasExtras: 1
      },
      'forasteiro': {
        nome: 'Forasteiro', icone: '🧭',
        pericias: ['Atletismo', 'Sobrevivência'],
        ferramentas: 'Instrumento musical', idiomasExtras: 1
      },
      'heroi-do-povo': {
        nome: 'Herói do Povo', icone: '🌾',
        pericias: ['Adestrar Animais', 'Sobrevivência'],
        ferramentas: 'Ferramenta de artesão e veículos terrestres', idiomasExtras: 0
      },
      'marinheiro': {
        nome: 'Marinheiro', icone: '⚓',
        pericias: ['Atletismo', 'Percepção'],
        ferramentas: 'Ferramentas de navegador e veículo aquático', idiomasExtras: 0
      },
      'nobre': {
        nome: 'Nobre', icone: '👑',
        pericias: ['História', 'Persuasão'],
        ferramentas: 'Kit de jogo', idiomasExtras: 1
      },
      'orfao': {
        nome: 'Órfão', icone: '🏚️',
        pericias: ['Furtividade', 'Prestidigitação'],
        ferramentas: 'Kit de disfarce e ferramentas de ladrão', idiomasExtras: 0
      },
      'sabio': {
        nome: 'Sábio', icone: '📚',
        pericias: ['Arcanismo', 'História'],
        ferramentas: null, idiomasExtras: 2
      },
      'soldado': {
        nome: 'Soldado', icone: '🎖️',
        pericias: ['Atletismo', 'Intimidação'],
        ferramentas: 'Kit de jogo e veículo terrestre', idiomasExtras: 0
      }
    },

    /* grade 3x3: leal/neutro/caótico x bom/neutro/mau */
    ALINHAMENTOS: [
      ['Leal e Bom', 'Neutro e Bom', 'Caótico e Bom'],
      ['Leal e Neutro', 'Neutro', 'Caótico e Neutro'],
      ['Leal e Mau', 'Neutro e Mau', 'Caótico e Mau']
    ],

    /* ---------------- fórmulas básicas ---------------- */

    modificador: function (valor) {
      return Math.floor((valor - 10) / 2);
    },

    bonusProficiencia: function (nivel) {
      return 2 + Math.floor((nivel - 1) / 4);
    }
  };

  /* ---------------- aparência: paletas restritas por raça ----------------
     Cada raça (e sub-raça, quando difere) define SÓ as cores que ela pode
     ter no D&D: pele/escama, cabelo e olhos, mais estilos de cabelo e se
     pode ter barba. Sub-raça sobrescreve campo a campo o da raça.
     Draconato: pele/cabelo/olhos vêm do ancestral (ver paletasDe). */
  DND.ESTILOS_CABELO = {
    'curto': 'Curto',
    'longo': 'Longo',
    'moicano': 'Moicano',
    'preso': 'Preso',
    'cacheado': 'Cacheado',
    'tranca': 'Trança'
  };

  DND.APARENCIA = {
    'humano': {
      pele: ['#f6d7b8', '#f0c297', '#e0ac7e', '#c68863', '#9c6644', '#6f4428', '#4a2c1a'],
      cabelo: ['#1a120b', '#3a2417', '#6b4423', '#a9742f', '#d9b45b', '#b03a2e', '#8e8e93', '#e8e3d8'],
      olhos: ['#4a2c14', '#6b4423', '#2e5e3a', '#3a6ea5', '#7a8a99', '#1a1a1a'],
      corOlhosPadrao: '#4a2c14',
      estilosCabelo: ['curto', 'longo', 'moicano', 'preso', 'cacheado', 'tranca'],
      estiloCabeloPadrao: 'curto',
      podeBarba: true, barbaPadrao: false
    },
    'anao': {
      pele: ['#f0c297', '#e8b88a', '#d9a066', '#c68642', '#b87333', '#9c6644'],
      cabelo: ['#3a2417', '#5a3421', '#6b3a1f', '#1a120b', '#b03a2e', '#c65a2e', '#a9742f', '#8e8e93', '#d8d0c0'],
      olhos: ['#4a2c14', '#2e5e3a', '#3a6ea5', '#7a8a99'],
      corOlhosPadrao: '#4a2c14',
      estilosCabelo: ['longo', 'tranca', 'preso', 'curto'],
      estiloCabeloPadrao: 'longo',
      podeBarba: true, barbaPadrao: true,
      subracas: {
        'colina': {
          pele: ['#e8b88a', '#d9a066', '#c68642', '#b87333', '#9c6644']
        },
        'montanha': {
          pele: ['#f6d7b8', '#f0c297', '#e8b88a', '#d9a066', '#c68642']
        }
      }
    },
    'elfo': {
      pele: ['#f6e3c8', '#f0c8a0', '#e8b88a', '#d9a878', '#c9a06a'],
      cabelo: ['#1a120b', '#3a2417', '#6b4423', '#b87333', '#d9b45b', '#c0c8cc', '#e8e3d8'],
      olhos: ['#2e7a4a', '#3a6ea5', '#c9a24b', '#7a8a99'],
      corOlhosPadrao: '#2e7a4a',
      estilosCabelo: ['longo', 'preso', 'tranca', 'curto'],
      estiloCabeloPadrao: 'longo',
      podeBarba: false, barbaPadrao: false,
      subracas: {
        'alto': {
          pele: ['#f6e3c8', '#f0e6da', '#f0c8a0', '#e8b88a', '#d9a878', '#c9a06a'],
          cabelo: ['#1a120b', '#3a2417', '#6b4423', '#b87333', '#d9b45b', '#c0c8cc', '#e8e3d8'],
          olhos: ['#2e7a4a', '#3a6ea5', '#c9a24b', '#7a8a99']
        },
        'floresta': {
          pele: ['#e8b88a', '#d9a066', '#c98a5a', '#b87a4a', '#a06a3a'],
          cabelo: ['#1a120b', '#3a2417', '#6b4423', '#a9742f', '#d9b45b'],
          olhos: ['#2e7a4a', '#3a6ea5', '#c9a24b']
        },
        'drow': {
          /* travado: pele negra/obsidiana ou cinza-escura, cabelo branco/prateado */
          pele: ['#1a1a20', '#2b2b33', '#3a3a44', '#4a4a55'],
          cabelo: ['#f2f2f2', '#e8e3d8', '#d8d8e0', '#c0c8cc'],
          olhos: ['#b02020', '#d03030', '#8a4aa0', '#6a2a7a'],
          corOlhosPadrao: '#b02020'
        }
      }
    },
    'halfling': {
      pele: ['#f6d7b8', '#f0c297', '#e0ac7e', '#c68863', '#a9744f'],
      cabelo: ['#3a2417', '#6b4423', '#1a120b', '#b03a2e', '#c65a2e', '#a9742f'],
      olhos: ['#4a2c14', '#2e5e3a', '#3a6ea5'],
      corOlhosPadrao: '#4a2c14',
      estilosCabelo: ['cacheado', 'curto', 'preso'],
      estiloCabeloPadrao: 'cacheado',
      podeBarba: false, barbaPadrao: false
    },
    'gnomo': {
      pele: ['#e0ac7e', '#c98a5a', '#b87a4a', '#9c6644', '#7a4a2a'],
      cabelo: ['#8a5a2b', '#d9b45b', '#d8d0c0', '#e8e3d8', '#8e8e93', '#5a7a3a', '#3a6ea5', '#b03a2e'],
      olhos: ['#3a6ea5', '#2e7a4a', '#4a2c14', '#c9a24b'],
      corOlhosPadrao: '#3a6ea5',
      estilosCabelo: ['cacheado', 'moicano', 'curto', 'longo', 'preso'],
      estiloCabeloPadrao: 'cacheado',
      podeBarba: true, barbaPadrao: true,
      subracas: {
        'floresta': {
          cabelo: ['#5a7a3a', '#3a6ea5', '#d9b45b', '#d8d0c0', '#e8e3d8', '#8a5a2b', '#b03a2e']
        },
        'rochas': {
          pele: ['#e0ac7e', '#c98a5a', '#b87a4a', '#9c6644', '#7a4a2a'],
          cabelo: ['#d8d0c0', '#e8e3d8', '#8e8e93', '#d9b45b', '#8a5a2b', '#3a6ea5']
        }
      }
    },
    'meio-elfo': {
      pele: ['#f6d7b8', '#f0c297', '#eec39a', '#e0ac7e', '#c68863', '#9c6644'],
      cabelo: ['#1a120b', '#3a2417', '#4a2f1d', '#6b4423', '#a9742f', '#d9b45b', '#c0c8cc'],
      olhos: ['#4a2c14', '#2e7a4a', '#3a6ea5', '#c9a24b', '#7a8a99'],
      corOlhosPadrao: '#2e7a4a',
      estilosCabelo: ['longo', 'curto', 'preso', 'tranca', 'cacheado'],
      estiloCabeloPadrao: 'longo',
      podeBarba: true, barbaPadrao: false
    },
    'meio-orc': {
      /* só esverdeada / cinza-esverdeada — nada de pele humana ou rosada */
      pele: ['#8a9a5b', '#7a8a6a', '#6f7a6a', '#6a7a5a', '#5f6f5f', '#5a6a4a'],
      cabelo: ['#1a1a1a', '#1a120b', '#3a2417'],
      olhos: ['#1a1a1a', '#4a2c14', '#b02020'],
      corOlhosPadrao: '#1a1a1a',
      estilosCabelo: ['preso', 'curto', 'moicano', 'tranca'],
      estiloCabeloPadrao: 'preso',
      podeBarba: true, barbaPadrao: false
    },
    'draconato': {
      /* sem cabelo/barba; escama e olhos derivados do ancestral em paletasDe */
      pele: [], cabelo: [], olhos: [],
      corOlhosPadrao: null,
      estilosCabelo: [],
      estiloCabeloPadrao: null,
      podeBarba: false, barbaPadrao: false,
      semCabelo: true
    },
    'tiefling': {
      pele: ['#d98a6a', '#c96a4a', '#b0503c', '#9c3a2e', '#7a2a22', '#f0c297', '#e0ac7e'],
      cabelo: ['#1f1420', '#1a120b', '#2a1a3a', '#1a2a4a', '#4a1a2a'],
      olhos: ['#c02020', '#c9a24b', '#e07a20'],
      corOlhosPadrao: '#c02020',
      estilosCabelo: ['longo', 'curto', 'preso', 'moicano', 'tranca'],
      estiloCabeloPadrao: 'longo',
      podeBarba: false, barbaPadrao: false
    }
  };

  /* '#rrggbb' minúsculo a partir de número, '#rgb' ou '#rrggbb'; senão null */
  function normalizarCor(cor) {
    if (typeof cor === 'number' && isFinite(cor)) {
      var hexNum = Math.max(0, Math.min(0xffffff, Math.round(cor))).toString(16);
      while (hexNum.length < 6) hexNum = '0' + hexNum;
      return '#' + hexNum;
    }
    if (typeof cor !== 'string') return null;
    var texto = cor.trim().toLowerCase();
    if (/^#[0-9a-f]{3}$/.test(texto)) {
      return '#' + texto.charAt(1) + texto.charAt(1) +
        texto.charAt(2) + texto.charAt(2) + texto.charAt(3) + texto.charAt(3);
    }
    return /^#[0-9a-f]{6}$/.test(texto) ? texto : null;
  }

  function rgbDe(cor) {
    var hex = normalizarCor(cor);
    if (!hex) return null;
    return [
      parseInt(hex.slice(1, 3), 16),
      parseInt(hex.slice(3, 5), 16),
      parseInt(hex.slice(5, 7), 16)
    ];
  }

  /* mistura cor com alvo (0 = cor, 1 = alvo) — tons da escama p/ os olhos */
  function misturarCor(cor, alvo, fator) {
    var a = rgbDe(cor);
    var b = rgbDe(alvo);
    if (!a || !b) return normalizarCor(cor);
    var partes = a.map(function (canal, i) {
      var valor = Math.round(canal + (b[i] - canal) * fator).toString(16);
      return valor.length < 2 ? '0' + valor : valor;
    });
    return '#' + partes.join('');
  }

  /* Cor válida mais próxima (distância RGB). Cor já na paleta fica como
     está; cor ausente/inválida cai no padrão (ou na 1ª da paleta). */
  DND.corMaisProxima = function (cor, paleta, padrao) {
    var lista = (paleta || []).map(normalizarCor).filter(Boolean);
    var padraoNorm = normalizarCor(padrao);
    if (!lista.length) return padraoNorm;
    var alvo = normalizarCor(cor);
    if (!alvo) return lista.indexOf(padraoNorm) >= 0 ? padraoNorm : lista[0];
    if (lista.indexOf(alvo) >= 0) return alvo;
    var rgbAlvo = rgbDe(alvo);
    var melhor = lista[0];
    var melhorDistancia = Infinity;
    lista.forEach(function (candidata) {
      var rgb = rgbDe(candidata);
      var distancia = Math.pow(rgb[0] - rgbAlvo[0], 2) +
        Math.pow(rgb[1] - rgbAlvo[1], 2) + Math.pow(rgb[2] - rgbAlvo[2], 2);
      if (distancia < melhorDistancia) {
        melhorDistancia = distancia;
        melhor = candidata;
      }
    });
    return melhor;
  };

  /* Paletas efetivas de raça/sub-raça/ancestral, com padrões resolvidos.
     Draconato: escama travada na cor exata do ancestral, sem cabelo, e
     olhos em tons (claro/base/escuro) dessa mesma cor metálica/cromática. */
  DND.paletasDe = function (racaChave, subracaChave, ancestralChave) {
    var raca = DND.RACAS[racaChave];
    if (!raca) return null;
    var base = DND.APARENCIA[racaChave] || {};
    var sub = (base.subracas && subracaChave && base.subracas[subracaChave]) || {};
    var dadosSub = (raca.subracas && subracaChave && raca.subracas[subracaChave]) || null;

    function campo(nome, reserva) {
      if (sub[nome] != null) return sub[nome];
      if (base[nome] != null) return base[nome];
      return reserva;
    }

    var paletas = {
      pele: (campo('pele', []) || []).slice(),
      cabelo: (campo('cabelo', []) || []).slice(),
      olhos: (campo('olhos', []) || []).slice(),
      estilosCabelo: (campo('estilosCabelo', ['curto']) || []).slice(),
      estiloCabeloPadrao: campo('estiloCabeloPadrao', 'curto'),
      podeBarba: !!campo('podeBarba', false),
      barbaPadrao: !!campo('barbaPadrao', false),
      semCabelo: !!campo('semCabelo', false),
      corPelePadrao: normalizarCor(
        (dadosSub && dadosSub.corPelePadrao != null)
          ? dadosSub.corPelePadrao : raca.corPelePadrao),
      corCabeloPadrao: normalizarCor(
        (dadosSub && dadosSub.corCabeloPadrao != null)
          ? dadosSub.corCabeloPadrao : raca.corCabeloPadrao),
      corOlhosPadrao: normalizarCor(campo('corOlhosPadrao', null))
    };

    if (racaChave === 'draconato' && raca.ancestrais) {
      var chaveAncestral = (ancestralChave && raca.ancestrais[ancestralChave])
        ? ancestralChave : Object.keys(raca.ancestrais)[0];
      var corAncestral = normalizarCor(raca.ancestrais[chaveAncestral].cor);
      paletas.pele = [corAncestral];
      paletas.cabelo = [];
      paletas.olhos = [
        misturarCor(corAncestral, '#ffffff', 0.45),
        corAncestral,
        misturarCor(corAncestral, '#000000', 0.35)
      ];
      paletas.corPelePadrao = corAncestral;
      paletas.corOlhosPadrao = paletas.olhos[0];
      paletas.semCabelo = true;
      paletas.estilosCabelo = [];
      paletas.estiloCabeloPadrao = null;
      paletas.podeBarba = false;
      paletas.barbaPadrao = false;
    }

    /* padrão sempre dentro da própria paleta */
    paletas.corPelePadrao = DND.corMaisProxima(
      paletas.corPelePadrao, paletas.pele, paletas.pele[0]);
    if (paletas.cabelo.length) {
      paletas.corCabeloPadrao = DND.corMaisProxima(
        paletas.corCabeloPadrao, paletas.cabelo, paletas.cabelo[0]);
    }
    if (paletas.olhos.length && !paletas.corOlhosPadrao) {
      paletas.corOlhosPadrao = paletas.olhos[0];
    }
    return paletas;
  };

  /* Corrige a aparência de um personagem (rascunho ou save antigo) para
     as paletas da raça dele, sem mexer no resto. Devolve cópia rasa;
     raça desconhecida devolve o personagem como veio. */
  DND.corrigirAparencia = function (personagem) {
    if (!personagem || !DND.RACAS[personagem.raca]) return personagem;
    var paletas = DND.paletasDe(
      personagem.raca, personagem.subraca, personagem.ancestral);
    if (!paletas) return personagem;
    var corrigido = {};
    Object.keys(personagem).forEach(function (chave) {
      corrigido[chave] = personagem[chave];
    });
    corrigido.corPele = DND.corMaisProxima(
      personagem.corPele, paletas.pele, paletas.corPelePadrao);
    corrigido.corOlhos = personagem.corOlhos
      ? DND.corMaisProxima(personagem.corOlhos, paletas.olhos, paletas.corOlhosPadrao)
      : paletas.corOlhosPadrao;
    if (paletas.semCabelo) {
      /* crista/chifres usam corCabelo no boneco: mantém uma cor válida */
      corrigido.corCabelo = normalizarCor(personagem.corCabelo) ||
        paletas.corCabeloPadrao;
      corrigido.estiloCabelo = null;
      corrigido.barba = false;
    } else {
      corrigido.corCabelo = DND.corMaisProxima(
        personagem.corCabelo, paletas.cabelo, paletas.corCabeloPadrao);
      corrigido.estiloCabelo =
        paletas.estilosCabelo.indexOf(personagem.estiloCabelo) >= 0
          ? personagem.estiloCabelo : paletas.estiloCabeloPadrao;
      corrigido.barba = paletas.podeBarba
        ? (typeof personagem.barba === 'boolean'
          ? personagem.barba : paletas.barbaPadrao)
        : false;
    }
    return corrigido;
  };

  /* ---------------- cálculo da ficha ----------------
     Entrada p: { nome, raca, subraca, ancestral, classe, antecedente,
       alinhamento, nivel, altura, peso, corPele, corCabelo,
       atributosBase: {FOR,DES,CON,INT,SAB,CAR},
       bonusEscolha: {DES:1, CON:1} (só meio-elfo, pode faltar),
       periciasClasse: [...], periciasExtras: [...] (pode faltar) }
     Saída: atributos finais, mods., proficiência, PV, CA, iniciativa,
     deslocamento, percepção passiva, perícias, resistências, magia e
     nomes de raça/classe. Campos de aparência (altura, peso, cores) não
     entram na conta — são do boneco. */
  DND.calcularFicha = function (p) {
    var raca = DND.RACAS[p.raca];
    var classe = DND.CLASSES[p.classe];
    var antecedente = p.antecedente ? DND.ANTECEDENTES[p.antecedente] : null;
    var subraca = (raca && raca.subracas && p.subraca) ? raca.subracas[p.subraca] : null;
    var nivel = p.nivel || 1;
    var i, atr, nomePericia;

    if (!raca) { throw new Error('Raça desconhecida: ' + p.raca); }
    if (!classe) { throw new Error('Classe desconhecida: ' + p.classe); }
    if (p.antecedente && !antecedente) {
      throw new Error('Antecedente desconhecido: ' + p.antecedente);
    }
    if (p.subraca && !subraca) {
      throw new Error('Sub-raça desconhecida: ' + p.subraca + ' (' + p.raca + ')');
    }

    /* atributos finais = base + bônus da raça + sub-raça + escolha */
    var atributosFinais = {};
    var mods = {};
    for (i = 0; i < DND.ATRIBUTOS.length; i++) {
      atr = DND.ATRIBUTOS[i];
      atributosFinais[atr] = (p.atributosBase && p.atributosBase[atr] != null)
        ? p.atributosBase[atr] : 10;
      if (raca.bonus[atr]) { atributosFinais[atr] += raca.bonus[atr]; }
      if (subraca && subraca.bonus[atr]) { atributosFinais[atr] += subraca.bonus[atr]; }
      if (p.bonusEscolha && p.bonusEscolha[atr]) {
        atributosFinais[atr] += p.bonusEscolha[atr];
      }
      mods[atr] = DND.modificador(atributosFinais[atr]);
    }

    var proficiencia = DND.bonusProficiencia(nivel);

    /* PV: 1º nível = dado de vida cheio + mod. CON; níveis seguintes usam
       o valor fixo médio do dado (d6->4, d8->5, d10->6, d12->7) + mod. CON.
       Anão da colina soma +1 PV por nível. Mínimo 1. */
    var mediaDado = Math.floor(classe.dadoVida / 2) + 1;
    var pvMax = classe.dadoVida + mods.CON
      + (nivel - 1) * (mediaDado + mods.CON);
    if (p.raca === 'anao' && p.subraca === 'colina') { pvMax += nivel; }
    if (pvMax < 1) { pvMax = 1; }

    /* CA pelo equipamento inicial da classe; escudo soma +2 */
    var ca;
    if (classe.ca.tipo === 'fixa') {
      ca = classe.ca.valor;
    } else if (classe.ca.tipo === 'leve') {
      ca = classe.ca.valor + mods.DES;
    } else if (classe.ca.tipo === 'media') {
      ca = classe.ca.valor + Math.min(mods.DES, 2);
    } else { /* 'sem': 10 + mods. listados (bárbaro/monge/mago/feiticeiro) */
      ca = 10;
      for (i = 0; i < classe.ca.soma.length; i++) {
        ca += mods[classe.ca.soma[i]];
      }
    }
    if (classe.escudo) { ca += 2; }

    /* perícias proficientes, sem repetir, nesta ordem:
       classe + antecedente + extras (meio-elfo) + raça */
    var periciasProficientes = [];
    function adicionarPericia(nome) {
      if (DND.PERICIAS[nome] && periciasProficientes.indexOf(nome) === -1) {
        periciasProficientes.push(nome);
      }
    }
    var escolhidas = p.periciasClasse || [];
    for (i = 0; i < escolhidas.length; i++) { adicionarPericia(escolhidas[i]); }
    if (antecedente) {
      for (i = 0; i < antecedente.pericias.length; i++) {
        adicionarPericia(antecedente.pericias[i]);
      }
    }
    var extras = p.periciasExtras || [];
    for (i = 0; i < extras.length; i++) { adicionarPericia(extras[i]); }
    if (p.raca === 'elfo') { adicionarPericia('Percepção'); }
    if (p.raca === 'meio-orc') { adicionarPericia('Intimidação'); }

    /* bônus total de cada uma das 18 perícias */
    var bonusPericia = {};
    for (nomePericia in DND.PERICIAS) {
      if (Object.prototype.hasOwnProperty.call(DND.PERICIAS, nomePericia)) {
        bonusPericia[nomePericia] = mods[DND.PERICIAS[nomePericia]]
          + (periciasProficientes.indexOf(nomePericia) !== -1 ? proficiencia : 0);
      }
    }

    /* testes de resistência: mod. + proficiência nas da classe */
    var resistencias = {};
    for (i = 0; i < DND.ATRIBUTOS.length; i++) {
      atr = DND.ATRIBUTOS[i];
      resistencias[atr] = mods[atr]
        + (classe.resistencias.indexOf(atr) !== -1 ? proficiencia : 0);
    }

    /* magia: só se a classe conjura e o nível já alcançou o início
       (paladino/patrulheiro só a partir do 2º nível) */
    var cdMagia = null;
    var ataqueMagia = null;
    if (classe.conjurador && nivel >= classe.conjurador.desde) {
      var modMagia = mods[classe.conjurador.atributo];
      cdMagia = 8 + proficiencia + modMagia;
      ataqueMagia = proficiencia + modMagia;
    }

    return {
      atributosFinais: atributosFinais,
      mods: mods,
      proficiencia: proficiencia,
      pvMax: pvMax,
      ca: ca,
      iniciativa: mods.DES,
      deslocamento: (subraca && subraca.deslocamento)
        ? subraca.deslocamento : raca.deslocamento,
      percepcaoPassiva: 10 + bonusPericia['Percepção'],
      periciasProficientes: periciasProficientes,
      bonusPericia: bonusPericia,
      resistencias: resistencias,
      cdMagia: cdMagia,
      ataqueMagia: ataqueMagia,
      nomeRaca: subraca ? subraca.nome : raca.nome,
      nomeClasse: classe.nome
    };
  };

  window.DND = DND;
})();
