/* dnd-dados.js — camada de dados factuais D&D 5e + cálculo de ficha.
   Contrato: window.DND = { ATRIBUTOS, NOMES_ATRIBUTO, PERICIAS, RACAS,
   CLASSES, ANTECEDENTES, ALINHAMENTOS, modificador, bonusProficiencia,
   calcularFicha }.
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
