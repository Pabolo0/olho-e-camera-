/* dnd-dados.js — camada de dados factuais D&D 5e + cálculo de ficha.
   Contrato: window.DND = { ATRIBUTOS, NOMES_ATRIBUTO, PERICIAS, RACAS,
   CLASSES, ANTECEDENTES, ALINHAMENTOS, ESTILOS_CABELO, APARENCIA,
   XP_NIVEIS, SUBCLASSES, CARACTERISTICAS, ESPACOS_MAGIA,
   TRUQUES_CONHECIDOS, modificador, bonusProficiencia, nivelPorXp,
   subclasseDe, calcularFicha, paletasDe, corMaisProxima,
   corrigirAparencia }.
   Nível/XP/subclasse/magia (só nomes e números, sem descrições):
   - XP_NIVEIS[nivel-1] = XP total mínimo daquele nível (1..20);
     nivelPorXp(xp) devolve o maior nível cujo limiar o XP alcança.
   - SUBCLASSES[classe] = { rotulo, nivel (marco da escolha),
     opcoes: [{chave, nome}] }; subclasseDe(classe, chave) devolve a
     opção {chave, nome} ou null se classe/chave não existir.
   - CARACTERISTICAS[classe] = [{nivel, nome}] em ordem de nível
     (inclui Incremento de Atributo e a característica genérica de
     subclasse nos níveis em que ela concede algo).
   - ESPACOS_MAGIA = { pleno: [20 linhas], metade: [20 linhas],
     pacto: [20 objetos {espacos, nivelEspaco}] }; cada linha de
     pleno/metade é a qtd. de espaços por círculo (1º..9º), sem zeros
     no fim ([] = ainda não conjura). TRUQUES_CONHECIDOS[classe] é um
     array de 20 (índice nivel-1) com a qtd. de truques ou null.
   - calcularFicha aceita p.nivel (clamp 1..20), p.xp (default: limiar
     do nível; clamp >= 0) e p.subclasse (chave ou null; inválida vira
     null) e devolve, além dos campos antigos: nivel, xp,
     xpNivelAtual, xpProximoNivel (null no 20), faltaXp (null no 20;
     0 se o XP já passou do próximo limiar), subclasse, nomeSubclasse,
     subclasseDisponivel (nivel >= marco), rotuloSubclasse,
     caracteristicas desbloqueadas até o nível e espacosMagia
     (null se não conjura no nível; senão {tipo, espacos, truques,
     nivelEspaco} — nivelEspaco só tem valor no pacto do bruxo, nos
     demais é null; no pacto, espacos tem zeros até o círculo do
     espaço, ex.: nv11 = [0,0,0,0,3]). O nível NÃO é derivado do XP:
     quem manda é p.nivel (use nivelPorXp na UI se quiser sincronizar).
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

  /* ---------------- nível, XP, subclasse e magia ----------------
     Só dados factuais (nomes, números, tabelas), sem descrição de livro. */

  /* limiar de XP total de cada nível; índice = nivel - 1 */
  DND.XP_NIVEIS = [
    0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000,
    85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000,
    305000, 355000
  ];

  /* maior nível (1..20) cujo limiar de XP foi alcançado */
  DND.nivelPorXp = function (xp) {
    var total = (typeof xp === 'number' && isFinite(xp)) ? Math.max(0, xp) : 0;
    var nivel = 1;
    for (var i = 0; i < DND.XP_NIVEIS.length; i++) {
      if (total >= DND.XP_NIVEIS[i]) { nivel = i + 1; }
    }
    return nivel;
  };

  /* subclasses do Livro do Jogador: só o marco e os nomes das opções */
  DND.SUBCLASSES = {
    'barbaro': {
      rotulo: 'Caminho Primordial', nivel: 3,
      opcoes: [
        { chave: 'berserker', nome: 'Berserker' },
        { chave: 'guerreiro-totemico', nome: 'Guerreiro Totêmico' }
      ]
    },
    'bardo': {
      rotulo: 'Colégio de Bardo', nivel: 3,
      opcoes: [
        { chave: 'conhecimento', nome: 'Colégio do Conhecimento' },
        { chave: 'bravura', nome: 'Colégio da Bravura' }
      ]
    },
    'bruxo': {
      rotulo: 'Patrono Transcendental', nivel: 1,
      opcoes: [
        { chave: 'arquifada', nome: 'A Arquifada' },
        { chave: 'corruptor', nome: 'O Corruptor' },
        { chave: 'grande-antigo', nome: 'O Grande Antigo' }
      ]
    },
    'clerigo': {
      rotulo: 'Domínio Divino', nivel: 1,
      opcoes: [
        { chave: 'conhecimento', nome: 'Conhecimento' },
        { chave: 'vida', nome: 'Vida' },
        { chave: 'luz', nome: 'Luz' },
        { chave: 'natureza', nome: 'Natureza' },
        { chave: 'tempestade', nome: 'Tempestade' },
        { chave: 'trapaca', nome: 'Trapaça' },
        { chave: 'guerra', nome: 'Guerra' }
      ]
    },
    'druida': {
      rotulo: 'Círculo Druídico', nivel: 2,
      opcoes: [
        { chave: 'terra', nome: 'Círculo da Terra' },
        { chave: 'lua', nome: 'Círculo da Lua' }
      ]
    },
    'feiticeiro': {
      rotulo: 'Origem de Feitiçaria', nivel: 1,
      opcoes: [
        { chave: 'linhagem-draconica', nome: 'Linhagem Dracônica' },
        { chave: 'magia-selvagem', nome: 'Magia Selvagem' }
      ]
    },
    'guerreiro': {
      rotulo: 'Arquétipo Marcial', nivel: 3,
      opcoes: [
        { chave: 'campeao', nome: 'Campeão' },
        { chave: 'mestre-de-batalha', nome: 'Mestre de Batalha' },
        { chave: 'cavaleiro-arcano', nome: 'Cavaleiro Arcano' }
      ]
    },
    'ladino': {
      rotulo: 'Arquétipo de Ladino', nivel: 3,
      opcoes: [
        { chave: 'ladrao', nome: 'Ladrão' },
        { chave: 'assassino', nome: 'Assassino' },
        { chave: 'trapaceiro-arcano', nome: 'Trapaceiro Arcano' }
      ]
    },
    'mago': {
      rotulo: 'Tradição Arcana', nivel: 2,
      opcoes: [
        { chave: 'abjuracao', nome: 'Abjuração' },
        { chave: 'adivinhacao', nome: 'Adivinhação' },
        { chave: 'conjuracao', nome: 'Conjuração' },
        { chave: 'encantamento', nome: 'Encantamento' },
        { chave: 'evocacao', nome: 'Evocação' },
        { chave: 'ilusao', nome: 'Ilusão' },
        { chave: 'necromancia', nome: 'Necromancia' },
        { chave: 'transmutacao', nome: 'Transmutação' }
      ]
    },
    'monge': {
      rotulo: 'Tradição Monástica', nivel: 3,
      opcoes: [
        { chave: 'mao-aberta', nome: 'Caminho da Mão Aberta' },
        { chave: 'sombra', nome: 'Caminho da Sombra' },
        { chave: 'quatro-elementos', nome: 'Caminho dos Quatro Elementos' }
      ]
    },
    'paladino': {
      rotulo: 'Juramento Sagrado', nivel: 3,
      opcoes: [
        { chave: 'devocao', nome: 'Juramento de Devoção' },
        { chave: 'anciaos', nome: 'Juramento dos Anciões' },
        { chave: 'vinganca', nome: 'Juramento de Vingança' }
      ]
    },
    'patrulheiro': {
      rotulo: 'Arquétipo de Patrulheiro', nivel: 3,
      opcoes: [
        { chave: 'cacador', nome: 'Caçador' },
        { chave: 'mestre-das-feras', nome: 'Mestre das Feras' }
      ]
    }
  };


  /* subclasses do Guia de Xanathar (só nomes; fonte marcada) */
  var SUBCLASSES_XANATHAR = {
    'barbaro': [
      { chave: 'guardiao-ancestral', nome: 'Caminho do Guardião Ancestral' },
      { chave: 'arauto-da-tempestade', nome: 'Caminho do Arauto da Tempestade' },
      { chave: 'fanatico', nome: 'Caminho do Fanático' }
    ],
    'bardo': [
      { chave: 'glamour', nome: 'Colégio do Glamour' },
      { chave: 'espadas', nome: 'Colégio das Espadas' },
      { chave: 'sussurros', nome: 'Colégio dos Sussurros' }
    ],
    'bruxo': [
      { chave: 'celestial', nome: 'O Celestial' },
      { chave: 'lamina-maldita', nome: 'O Lâmina Maldita' }
    ],
    'clerigo': [
      { chave: 'forja', nome: 'Domínio da Forja' },
      { chave: 'sepultura', nome: 'Domínio da Sepultura' }
    ],
    'druida': [
      { chave: 'sonhos', nome: 'Círculo dos Sonhos' },
      { chave: 'pastor', nome: 'Círculo do Pastor' }
    ],
    'feiticeiro': [
      { chave: 'alma-favorecida', nome: 'Alma Favorecida' },
      { chave: 'adepto-das-sombras', nome: 'Adepto das Sombras' },
      { chave: 'tempestade', nome: 'Feiticeiro da Tempestade' }
    ],
    'guerreiro': [
      { chave: 'arqueiro-arcano', nome: 'Arqueiro Arcano' },
      { chave: 'cavaleiro', nome: 'Cavaleiro' },
      { chave: 'samurai', nome: 'Samurai' }
    ],
    'ladino': [
      { chave: 'inquiridor', nome: 'Inquiridor' },
      { chave: 'mentor', nome: 'Mentor' },
      { chave: 'batedor', nome: 'Batedor' },
      { chave: 'espadachim', nome: 'Espadachim' }
    ],
    'mago': [
      { chave: 'mago-de-guerra', nome: 'Mago de Guerra' }
    ],
    'monge': [
      { chave: 'mestre-bebado', nome: 'Estilo do Mestre Bêbado' },
      { chave: 'kensei', nome: 'Estilo do Kensei' },
      { chave: 'alma-solar', nome: 'Estilo da Alma Solar' }
    ],
    'paladino': [
      { chave: 'conquista', nome: 'Juramento da Conquista' },
      { chave: 'redencao', nome: 'Juramento da Redenção' }
    ],
    'patrulheiro': [
      { chave: 'perseguidor-obscuro', nome: 'Perseguidor Obscuro' },
      { chave: 'andarilho-do-horizonte', nome: 'Andarilho do Horizonte' },
      { chave: 'exterminador-de-monstros', nome: 'Exterminador de Monstros' }
    ]
  };
  Object.keys(SUBCLASSES_XANATHAR).forEach(function (classe) {
    var grupo = DND.SUBCLASSES[classe];
    if (!grupo) return;
    SUBCLASSES_XANATHAR[classe].forEach(function (opcao) {
      grupo.opcoes.push({ chave: opcao.chave, nome: opcao.nome, fonte: 'Xanathar' });
    });
  });

  /* talentos raciais do Xanathar: pré-requisito por raça/sub-raça e
     opções de +1 em atributo (vazio = sem bônus de atributo) */
  DND.TALENTOS_RACIAIS = [
    { chave: 'agachamento-agil', beneficio: 'deslocamento +1,5 m, proficiência em Acrobacia ou Atletismo e vantagem para escapar de agarrão', nome: 'Agachamento Ágil', racas: ['anao', 'gnomo', 'halfling'], bonus: ['FOR', 'DES'] },
    { chave: 'alta-magia-drow', beneficio: 'detectar magia à vontade; levitação e dissipar magia 1x/dia cada', nome: 'Alta Magia Drow', racas: ['elfo'], subracas: ['drow'], bonus: [] },
    { chave: 'boa-sorte', beneficio: 'reação: aliado a até 9 m que rolou 1 rerrola', nome: 'Boa Sorte', racas: ['halfling'], bonus: [] },
    { chave: 'chamas-de-phlegethos', beneficio: 'rerrola 1 em dano de fogo de magia; chamas ao redor ao conjurar fogo', nome: 'Chamas de Phlegethos', racas: ['tiefling'], bonus: ['INT', 'CAR'] },
    { chave: 'constituicao-infernal', beneficio: 'resistência a frio e veneno; vantagem contra envenenamento', nome: 'Constituição Infernal', racas: ['tiefling'], bonus: ['CON'] },
    { chave: 'couro-de-dragao', beneficio: 'CA 13 + DES sem armadura; garras 1d4 + FOR cortante', nome: 'Couro de Dragão', racas: ['draconato'], bonus: ['FOR', 'CON', 'CAR'] },
    { chave: 'desvanecer', beneficio: 'reação ao sofrer dano: invisível até o fim do próximo turno (1x por descanso)', nome: 'Desvanecer', racas: ['gnomo'], bonus: ['DES', 'INT'] },
    { chave: 'fortitude-ana', beneficio: 'ao Esquivar, gasta Dado de Vida para se curar', nome: 'Fortitude Anã', racas: ['anao'], bonus: ['CON'] },
    { chave: 'furia-orc', beneficio: '1x por descanso, dado de dano extra da arma; reação de ataque após Resistência Implacável', nome: 'Fúria Orc', racas: ['meio-orc'], bonus: ['FOR', 'CON'] },
    { chave: 'magia-elfo-floresta', beneficio: '1 truque de druida; passos longos e passos sem pegadas 1x/dia cada', nome: 'Magia do Elfo da Floresta', racas: ['elfo'], subracas: ['floresta'], bonus: [] },
    { chave: 'precisao-elfica', beneficio: 'com vantagem em ataque de DES/INT/SAB/CAR, rerrola um dos dados', nome: 'Precisão Élfica', racas: ['elfo', 'meio-elfo'], bonus: ['DES', 'INT', 'SAB', 'CAR'] },
    { chave: 'prodigio', beneficio: '1 perícia, 1 ferramenta, 1 idioma e especialização em 1 perícia', nome: 'Prodígio', racas: ['humano', 'meio-elfo', 'meio-orc'], bonus: [] },
    { chave: 'segunda-chance', beneficio: 'reação: força quem te acertou a rerrolar (1x por combate/descanso)', nome: 'Segunda Chance', racas: ['halfling'], bonus: ['CON', 'CAR'] },
    { chave: 'teleporte-das-fadas', beneficio: 'passo nebuloso 1x por descanso; fala silvestre', nome: 'Teleporte das Fadas', racas: ['elfo'], subracas: ['alto'], bonus: ['INT', 'CAR'] },
    { chave: 'temor-draconico', beneficio: 'troca o sopro por rugido que amedronta a até 9 m', nome: 'Temor Dracônico', racas: ['draconato'], bonus: ['FOR', 'CON', 'CAR'] }
  ];

  /* talentos gerais do Livro do Jogador: só nomes (efeito fica no livro) */
  DND.TALENTOS_GERAIS = [
    'Adepto Elemental', 'Adepto Marcial', 'Alerta', 'Atirador de Elite',
    'Atleta', 'Ator', 'Azarado', 'Combatente Montado', 'Conjurador de Batalha',
    'Conjurador Ritualista', 'Curandeiro', 'Defensor Duelista', 'Duro na Queda',
    'Especialista em Armas Pesadas', 'Especialista em Besta', 'Especialista em Escudos',
    'Explorador de Masmorras', 'Habilidoso', 'Iniciado em Magia', 'Investida Poderosa',
    'Líder Inspirador', 'Linguista', 'Mente Afiada', 'Mobilidade', 'Observador',
    'Poliglota', 'Resiliente', 'Resistente', 'Sentinela', 'Sorte', 'Taverneiro',
    'Tocado pelas Sombras', 'Vigoroso', 'Mestre de Armas de Haste', 'Mestre em Armaduras Leves',
    'Mestre em Armaduras Médias', 'Mestre em Armaduras Pesadas', 'Atirador de Arco',
    'Especialista em Armas de Fogo', 'Mestre em Armas Improvisadas', 'Durável'
  ].map(function (nome) {
    return { chave: 'geral-' + nome.toLowerCase().normalize('NFD')
      .replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-'), nome: nome, bonus: [] };
  });

  /* talentos que o personagem pode pegar (raciais da raça + gerais) */
  DND.talentosPara = function (raca, subraca) {
    var raciais = DND.TALENTOS_RACIAIS.filter(function (t) {
      if (t.racas.indexOf(raca) < 0) return false;
      if (t.subracas && t.subracas.indexOf(subraca) < 0) return false;
      return true;
    }).map(function (t) {
      return { chave: t.chave, nome: t.nome, bonus: t.bonus.slice(), fonte: 'Xanathar' };
    });
    return raciais.concat(DND.TALENTOS_GERAIS.map(function (t) {
      return { chave: t.chave, nome: t.nome, bonus: [], fonte: 'Livro do Jogador' };
    }));
  };
  DND.talentoDe = function (chave) {
    var todos = DND.TALENTOS_RACIAIS.concat(DND.TALENTOS_GERAIS);
    for (var i = 0; i < todos.length; i++) {
      if (todos[i].chave === chave) return todos[i];
    }
    return null;
  };

  /* marcos de Incremento de Atributo por classe */
  DND.niveisIncremento = function (classe) {
    var base = [4, 8, 12, 16, 19];
    if (classe === 'guerreiro') return [4, 6, 8, 12, 14, 16, 19];
    if (classe === 'ladino') return [4, 8, 10, 12, 16, 19];
    return base;
  };

  /* magias do Xanathar por classe e círculo (só nomes, listas p.147-149) */
  DND.MAGIAS_XANATHAR = {
    'bardo': {
      0: ['Golpe Trovejante'],
      1: ['Tremor de Terra'],
      2: ['Escrita Celeste', 'Pirotecnia', 'Vento Protetor'],
      3: ['Infestar de Inimigos', 'Soneca'],
      4: ['Enfeitiçar Monstro'],
      5: ['Estática Sináptica', 'Fortalecimento de Perícia'],
      6: ['Dispersão', 'Gaiola da Alma', 'Manto de Chamas', 'Manto de Gelo', 'Manto de Pedra', 'Manto de Vento', 'Prisão Mental'],
      7: ['Coroa de Estrelas', 'Palavra de Poder: Dor'],
      8: ['Escuridão Enlouquecedora'],
      9: ['Grito Psíquico', 'Metamorfose em Massa']
    },
    'bruxo': {
      0: ['Criar Fogueira', 'Golpe Trovejante', 'Infestação', 'Pedra Encantada', 'Picada Congelante', 'Soar os Mortos'],
      1: ['Causar Medo'],
      2: ['Agarrão da Terra', 'Espinho Mental', 'Lâmina Sombria'],
      3: ['Infestar de Inimigos', 'Invocar Demônios Menores', 'Passo Trovejante'],
      4: ['Destruição Elemental', 'Enfeitiçar Monstro', 'Invocar Demônio Maior', 'Resplendor Enjoativo', 'Sombra de Transtorno'],
      5: ['Chamado Infernal', 'Dança Macabra', 'Enervação', 'Estática Sináptica', 'Inundação de Energia Negativa', 'Parede de Luz', 'Passo Distante']
    },
    'clerigo': {
      0: ['Palavra do Esplendor', 'Soar os Mortos'],
      1: ['Cerimônia'],
      3: ['Transferência de Vida'],
      5: ['Arma Sagrada', 'Aurora'],
      7: ['Templo dos Deuses']
    },
    'druida': {
      0: ['Controlar Chamas', 'Criar Fogueira', 'Golpe Trovejante', 'Infestação', 'Lufada', 'Moldar Água', 'Moldar Terra', 'Pedra Encantada', 'Picada Congelante', 'Selvageria Primitiva'],
      1: ['Absorver Elementos', 'Faca de Gelo', 'Laço', 'Tremor de Terra', 'Vínculo com a Besta'],
      2: ['Agarrão da Terra', 'Diabo da Poeira', 'Escrita Celeste', 'Espírito Curativo', 'Vento Protetor'],
      3: ['Erupção de Terra', 'Flechas Flamejantes', 'Maremoto', 'Muralha de Água'],
      4: ['Destruição Elemental', 'Enfeitiçar Monstro', 'Esfera Aquosa', 'Guardião da Natureza'],
      5: ['Controlar os Ventos', 'Ira da Natureza', 'Redemoinho', 'Transmutar Pedra'],
      6: ['Bosque de Druida', 'Manto de Chamas', 'Manto de Gelo', 'Manto de Pedra', 'Manto de Vento', 'Ossos da Terra', 'Proteção Primordial'],
      7: ['Vendaval']
    },
    'feiticeiro': {
      0: ['Controlar Chamas', 'Criar Fogueira', 'Golpe Trovejante', 'Infestação', 'Lufada', 'Moldar Água', 'Moldar Terra', 'Picada Congelante'],
      1: ['Absorver Elementos', 'Catapulta', 'Faca de Gelo', 'Raio de Caos', 'Tremor de Terra'],
      2: ['Abraço Terrestre de Maximilian', 'Agarrão da Terra', 'Bafo de Dragão', 'Chuva de Bolas de Neve de Snilloc', 'Diabo da Poeira', 'Espinho Mental', 'Lâmina Sombria', 'Pirotecnia', 'Queimadura de Aganazzar', 'Vento Protetor'],
      3: ['Erupção de Terra', 'Flechas Flamejantes', 'Infestar de Inimigos', 'Maremoto', 'Meteoros Momentâneos de Melf', 'Muralha de Água', 'Passo Trovejante', 'Soneca'],
      4: ['Enfeitiçar Monstro', 'Esfera Aquosa', 'Esfera Cáustica', 'Esfera Tempestuosa', 'Resplendor Enjoativo'],
      5: ['Controlar os Ventos', 'Enervação', 'Estática Sináptica', 'Fortalecimento de Perícia', 'Imolação', 'Parede de Luz', 'Passo Distante'],
      6: ['Dispersão', 'Manto de Chamas', 'Manto de Gelo', 'Manto de Pedra', 'Manto de Vento', 'Prisão Mental'],
      7: ['Coroa de Estrelas', 'Palavra de Poder: Dor', 'Vendaval'],
      8: ['Evaporação de Abi-Dalzim'],
      9: ['Grito Psíquico', 'Metamorfose em Massa']
    },
    'mago': {
      0: ['Controlar Chamas', 'Criar Fogueira', 'Golpe Trovejante', 'Infestação', 'Lufada', 'Moldar Água', 'Moldar Terra', 'Picada Congelante', 'Soar os Mortos'],
      1: ['Absorver Elementos', 'Catapulta', 'Causar Medo', 'Faca de Gelo', 'Laço', 'Tremor de Terra'],
      2: ['Abraço Terrestre de Maximilian', 'Agarrão da Terra', 'Bafo de Dragão', 'Chuva de Bolas de Neve de Snilloc', 'Diabo da Poeira', 'Escrita Celeste', 'Espinho Mental', 'Lâmina Sombria', 'Pirotecnia', 'Queimadura de Aganazzar', 'Vento Protetor'],
      3: ['Erupção de Terra', 'Flechas Flamejantes', 'Infestar de Inimigos', 'Invocar Demônios Menores', 'Maremoto', 'Meteoros Momentâneos de Melf', 'Muralha de Água', 'Muralha de Areia', 'Passo Trovejante', 'Pequeno Servo', 'Soneca', 'Transferência de Vida'],
      4: ['Destruição Elemental', 'Enfeitiçar Monstro', 'Esfera Aquosa', 'Esfera Cáustica', 'Esfera Tempestuosa', 'Invocar Demônio Maior', 'Resplendor Enjoativo'],
      5: ['Ataque do Vento de Aço', 'Aurora', 'Chamado Infernal', 'Controlar os Ventos', 'Dança Macabra', 'Enervação', 'Estática Sináptica', 'Fortalecimento de Perícia', 'Imolação', 'Inundação de Energia Negativa', 'Parede de Luz', 'Passo Distante', 'Transmutar Pedra'],
      6: ['Criar Homúnculo', 'Dispersão', 'Gaiola da Alma', 'Manto de Chamas', 'Manto de Gelo', 'Manto de Pedra', 'Manto de Vento', 'Prisão Mental', 'Transformação de Tenser'],
      7: ['Coroa de Estrelas', 'Palavra de Poder: Dor', 'Vendaval'],
      8: ['Dragão Ilusório', 'Escuridão Enlouquecedora', 'Evaporação de Abi-Dalzim', 'Fortaleza Poderosa'],
      9: ['Grito Psíquico', 'Invulnerabilidade', 'Metamorfose em Massa']
    },
    'paladino': {
      1: ['Cerimônia'],
      4: ['Encontrar Montaria Maior'],
      5: ['Arma Sagrada']
    },
    'patrulheiro': {
      1: ['Absorver Elementos', 'Golpe de Zephyr', 'Laço', 'Vínculo com a Besta'],
      2: ['Espírito Curativo'],
      3: ['Flechas Flamejantes'],
      4: ['Guardião da Natureza'],
      5: ['Ataque do Vento de Aço', 'Ira da Natureza']
    }
  };

  /* opção de subclasse {chave, nome} (cópia) ou null se não existir */
  DND.subclasseDe = function (classeChave, subclasseChave) {
    var grupo = DND.SUBCLASSES[classeChave];
    if (!grupo || !subclasseChave) return null;
    for (var i = 0; i < grupo.opcoes.length; i++) {
      if (grupo.opcoes[i].chave === subclasseChave) {
        return { chave: grupo.opcoes[i].chave, nome: grupo.opcoes[i].nome, fonte: grupo.opcoes[i].fonte || 'Livro do Jogador' };
      }
    }
    return null;
  };


  /* características das subclasses do Xanathar por nível: nome + benefício
     em uma linha, com palavras próprias (efeito completo fica no livro) */
  DND.CARACTERISTICAS_SUBCLASSE = {
    'guardiao-ancestral': [[3,'Protetor Ancestral','em fúria, o 1º alvo que você acerta tem desvantagem contra outros e causa metade do dano neles'],[6,'Escudo Espiritual','reação reduz dano em aliado próximo (2d8, cresce com o nível)'],[10,'Consultar os Espíritos','augúrio/clariaudiência com os ancestrais'],[14,'Ancestral Vingativo','o dano reduzido pelo escudo volta para o atacante']],
    'arauto-da-tempestade': [[3,'Aura da Tempestade','em fúria, aura de deserto/mar/tundra com efeito por turno'],[6,'Alma da Tempestade','resistência e utilidades do ambiente escolhido'],[10,'Tempestade Protetora','aliados na aura ganham a resistência do ambiente'],[14,'Fúria da Tempestade','reação pune quem te acerta de perto']],
    'fanatico': [[3,'Fúria Divina','dano extra radiante ou necrótico 1x por turno em fúria'],[3,'Foco Fanático','rerrola resistência falha em fúria (1x por fúria)'],[6,'Presença Zelosa','vantagem em ataques e resistências para aliados próximos'],[10,'Devoção Fanática','imune a amedrontado/enfeitiçado em fúria'],[14,'Fúria Além da Morte','em fúria, não cai com 0 PV até ela acabar']],
    'glamour': [[3,'Manto de Inspiração','gasta inspiração: PV temporários e movimento livre para aliados'],[3,'Performance Cativante','encanta plateia em apresentação de 1 minuto'],[6,'Manto de Majestade','comando como ação bônus sem gastar espaço'],[14,'Majestade Inquebrável','quem te ataca testa CAR ou desiste do ataque']],
    'espadas': [[3,'Proficiência Bônus','armadura média, cimitarra e foco de conjuração'],[3,'Estilo de Luta','duelismo ou combate com duas armas'],[3,'Floreio de Lâmina','gasta inspiração em floreios ofensivos/defensivos'],[6,'Ataque Extra','dois ataques com a ação Atacar'],[14,'Floreio de Mestre','floreio com d6 grátis quando não gasta inspiração']],
    'sussurros': [[3,'Lâminas Psíquicas','gasta inspiração para dano psíquico extra no acerto'],[3,'Palavras de Terror','conversa de 1 minuto deixa o alvo amedrontado de você'],[6,'Manto de Sussurros','captura a sombra de quem morre perto e assume a aparência'],[14,'Lore Sombrio','sussurro mágico encanta o alvo por horas']],
    'celestial': [[1,'Magias Expandida do Celestial','magias de cura e luz na lista do bruxo'],[1,'Truques Adicionais','luz e chama sagrada'],[1,'Luz Curativa','dados de cura à distância como ação bônus'],[6,'Alma Radiante','resistência a radiante; dano extra radiante/ígneo 1x por turno'],[10,'Resiliência Celestial','PV temporários para você e aliados em descanso'],[14,'Vingança Ardente','ao cair, levanta com metade dos PV e explode luz']],
    'lamina-maldita': [[1,'Magias Expandida da Lâmina Maldita','magias de maldição e escudo na lista'],[1,'Maldição da Lâmina Maldita','amaldiçoa um alvo: crítico em 19-20, dano extra e cura ao matar'],[1,'Guerreiro Amaldiçoado','armadura média, escudos e arma marcial com CAR'],[6,'Espectro Amaldiçoado','quem morre amaldiçoado vira espectro a seu serviço'],[10,'Armadura de Maldições','o alvo amaldiçoado pode errar você mesmo acertando'],[14,'Mestre das Maldições','transfere a maldição para outra criatura']],
    'forja': [[1,'Magias de Domínio','magias de forja e fogo sempre preparadas'],[1,'Proficiência Bônus','armadura pesada e ferramentas de ferreiro'],[1,'Bênção da Forja','arma ou armadura +1 após descanso longo'],[2,'Canalizar Divindade: Bênção do Artesão','cria item metálico simples'],[6,'Alma da Forja','resistência a fogo e +1 na CA de armadura pesada'],[8,'Golpe Divino','dano ígneo extra 1x por turno'],[17,'Santo da Forja e do Fogo','imune a fogo, resistência a dano físico sem magia']],
    'sepultura': [[1,'Magias de Domínio','magias de morte e proteção sempre preparadas'],[1,'Círculo da Mortalidade','cura máxima em quem está com 0 PV; truque poupar os moribundos à distância'],[1,'Olhos da Sepultura','sente mortos-vivos próximos'],[2,'Canalizar Divindade: Caminho da Sepultura','alvo fica vulnerável ao próximo dano'],[6,'Sentinela na Porta da Morte','reação cancela crítico contra aliado'],[8,'Conjuração Potente','SAB extra no dano de truques'],[17,'Guardião das Almas','cura aliado quando inimigo morre perto']],
    'sonhos': [[2,'Bálsamo da Corte de Verão','dados de cura à distância como ação bônus'],[6,'Lareira da Luz e da Sombra','descanso protegido e oculto'],[10,'Caminhos Ocultos','teleporte curto; leva aliado em distância maior'],[14,'Andarilho dos Sonhos','sonho, círculo de teleporte ou adivinhação sem espaço']],
    'pastor': [[2,'Voz da Natureza','fala com bestas e feéricos'],[2,'Espírito Totêmico','espírito de urso/falcão/unicórnio com aura'],[6,'Invocador Poderoso','invocações com mais PV e dano mágico'],[10,'Espírito Guardião','invocações recuperam PV no seu turno'],[14,'Invocações Fiéis','invoca bestas ao cair a 0 PV']],
    'alma-favorecida': [[1,'Magia Divina','magias de clérigo na lista do feiticeiro'],[1,'Favorecido pelos Deuses','+2d4 em ataque/resistência falha (1x por descanso)'],[6,'Cura Fortalecida','gasta feitiçaria para rerrolar dados de cura'],[14,'Asas Transcendentais','asas espectrais e voo'],[18,'Recuperação Sublime','recupera metade dos PV 1x por dia']],
    'adepto-das-sombras': [[1,'Olhos da Escuridão','visão no escuro 36 m; escuridão com feitiçaria e enxerga nela'],[1,'Força do Túmulo','teste de CAR para ficar com 1 PV ao cair'],[6,'Cão da Má Sorte','invoca cão sombrio que persegue um alvo'],[14,'Andarilho das Sombras','teleporte entre sombras como ação bônus'],[18,'Forma Umbral','forma sombria que atravessa objetos']],
    'tempestade': [[1,'Falar do Vento','primordial e dialetos elementais'],[1,'Magia Tempestuosa','voo curto após conjurar magia de 1º círculo ou mais'],[6,'Coração da Tempestade','resistência a elétrico/trovejante e dano ao redor ao conjurar'],[6,'Guardião da Tempestade','controla chuva e vento ao redor'],[14,'Fúria da Tempestade','reação a ataque de perto: dano elétrico e empurrão'],[18,'Alma do Vento','voo e imunidade a elétrico/trovejante']],
    'arqueiro-arcano': [[3,'Conhecimento do Arqueiro Arcano','perícia e truque de prestidigitação ou druidismo'],[3,'Tiro Arcano','flechas com efeitos mágicos (2 opções, usos por descanso)'],[7,'Flecha Mágica','munição não-mágica vira mágica'],[7,'Tiro Curvado','rerrola ataque à distância que errou'],[10,'Tiro Arcano Aprimorado','mais opções de tiro'],[15,'Tiro Sempre Pronto','recupera usos ao rolar iniciativa'],[18,'Tiro Arcano Aprimorado','efeitos de tiro mais fortes']],
    'cavaleiro': [[3,'Proficiência Bônus','perícia social ou idioma'],[3,'Nascido na Sela','montar rápido e cair sem se machucar'],[3,'Marca Inabalável','marca inimigos e pune quem ataca aliados'],[7,'Manobra de Proteção','reação protege aliado próximo'],[10,'Segurar a Linha','ataques de oportunidade mais fortes'],[15,'Movimento Feroz','derruba inimigos ao avançar'],[18,'Defensor Vigilante','reação a cada turno de inimigos próximos']],
    'samurai': [[3,'Proficiência Bônus','perícia social ou idioma'],[3,'Espírito Guerreiro','ação bônus: PV temporários e vantagem nos ataques do turno'],[7,'Cortesão Elegante','SAB em Persuasão e resistências de SAB'],[10,'Espírito Incansável','recupera uso ao rolar iniciativa'],[15,'Golpe Rápido','troca vantagem por ataque extra'],[18,'Força Antes da Morte','turno extra ao cair a 0 PV']],
    'inquiridor': [[3,'Ouvido para Enganação','mínimo no dado para detectar mentira'],[3,'Olho para Detalhes','ação bônus para investigar ou perceber'],[3,'Luta Perspicaz','estuda o alvo e usa ataque furtivo nele'],[9,'Olho Implacável','descobre fraquezas observando'],[13,'Olho Firme','vantagem em Percepção/Investigação sem se mover'],[17,'Fraqueza Revelada','dano extra no alvo estudado']],
    'mentor': [[3,'Proficiência Bônus','ferramentas de disfarce, falsificação e jogos'],[3,'Mestre de Táticas','Ajuda como ação bônus a até 9 m'],[3,'Manipulador','aprende perícias e idiomas de quem observa'],[9,'Perspicácia','lê intenções em conversa'],[13,'Desvio','reação redireciona ataque para outra criatura'],[17,'Alma da Enganação','mente ilegível e mentira indetectável por magia']],
    'batedor': [[3,'Escaramuça','reação move metade do deslocamento quando inimigo chega perto'],[3,'Sobrevivente','proficiência e especialização em Natureza e Sobrevivência'],[9,'Mobilidade Superior','deslocamento +3 m (escalada/natação também)'],[13,'Emboscador','vantagem em iniciativa e no 1º alvo atingido'],[17,'Golpe Súbito','ataque extra como ação bônus']],
    'espadachim': [[3,'Passo Elegante','quem você ataca não faz oportunidade contra você'],[3,'Audácia','ataque furtivo sozinho contra alvo isolado'],[9,'Charme Sedutor','vantagem social e leitura de emoções'],[13,'Manobra Elegante','vantagem em Acrobacia/Atletismo como ação bônus'],[17,'Mestre Duelista','rerrola ataque que errou com vantagem']],
    'mago-de-guerra': [[2,'Deflexão Arcana','reação +2 na CA ou +4 em resistência'],[2,'Astúcia Tática','INT na iniciativa'],[6,'Surto de Poder','armazena energia ao dissipar magia e gasta em dano'],[10,'Magia Duradoura','+2 na CA e resistências concentrando'],[14,'Blindagem Defletora','dano em inimigos próximos ao usar a deflexão']],
    'mestre-bebado': [[3,'Proficiência Bônus','Atuação e ferramentas de cervejeiro'],[3,'Técnica do Bêbado','Desengajar grátis e deslocamento extra ao usar Rajada'],[6,'Balanço Cambaleante','reação redireciona ataque que errou para outro'],[11,'Sorte do Bêbado','gasta ki para anular desvantagem'],[17,'Frenesi Intoxicado','ataques extras em alvos diferentes na Rajada']],
    'kensei': [[3,'Caminho do Kensei','armas kensei, defesa com arma e tiro focado'],[6,'Um com a Lâmina','armas kensei mágicas e dano extra com ki'],[11,'Afiar a Lâmina','gasta ki para bônus de ataque/dano na arma'],[17,'Precisão Inabalável','rerrola ataque que errou']],
    'alma-solar': [[3,'Rajada Radiante','ataques à distância de dano radiante com DES'],[6,'Golpe de Arco Ardente','gasta ki para rajada ígnea em cone'],[11,'Escudo Solar','reação com dano radiante em quem te acerta'],[17,'Corona Solar','luz intensa que cega e fere inimigos']],
    'conquista': [[3,'Magias de Juramento','magias de medo e comando sempre preparadas'],[3,'Canalizar Divindade','medo em área ou +10 em um ataque'],[7,'Aura da Conquista','amedrontados perto de você ficam lentos e sofrem dano'],[15,'Golpe Amedrontador','quem você acerta pode ficar amedrontado'],[20,'Conquistador Invencível','resistências, crítico em 19-20 e ataque extra']],
    'redencao': [[3,'Magias de Juramento','magias de proteção e calma sempre preparadas'],[3,'Canalizar Divindade','bônus social ou reflete dano em quem fere aliado'],[7,'Aura do Guardião','absorve dano de aliado próximo'],[15,'Espírito Protetor','recupera PV no fim do turno abaixo da metade'],[20,'Emissário da Redenção','resistência a dano e reflete dano de quem te ataca']],
    'perseguidor-obscuro': [[3,'Magias do Perseguidor','magias de escuridão e disfarce extras'],[3,'Emboscador Terrível','bônus de iniciativa e ataque extra no 1º turno'],[3,'Visão Umbral','visão no escuro e invisível para visão no escuro'],[7,'Mente de Ferro','proficiência em resistências de SAB'],[11,'Fúria do Perseguidor','rerrola um ataque que errou por turno'],[15,'Esquiva Sombria','reação impõe desvantagem em ataque contra você']],
    'andarilho-do-horizonte': [[3,'Magias do Andarilho','magias de teleporte e detecção extras'],[3,'Detectar Portal','sente portais planares próximos'],[3,'Golpe Planar','teleporte curto e dano de força extra'],[7,'Passo Etéreo','entra no Plano Etéreo por um turno'],[11,'Ataque Distante','teleporta entre ataques'],[15,'Defesa Espectral','reação reduz dano recebido']],
    'exterminador-de-monstros': [[3,'Magias do Exterminador','magias de proteção e banimento extras'],[3,'Olho do Caçador','revela imunidades, resistências e vulnerabilidades'],[3,'Presa do Caçador','dano extra 1x por turno no alvo marcado'],[7,'Defesa Supernatural','bônus em resistências contra a presa e contra agarrão'],[11,'Contra-Ataque Mágico','reação tenta anular magia da presa'],[15,'Contra-Ataque do Caçador','reação ataca a presa quando ela erra você']]
  };

  /* regras opcionais do Xanathar que a mesa usa como referência */
  DND.REGRAS_XANATHAR = [
    'Queda: 1d6 por 3 m (máx. 20d6); de muito alto, cai 150 m por turno',
    'Sono: dano, ação de acordar ou ruído alto acorda; sussurro só com Percepção passiva 20+ a até 3 m',
    'Dormir de armadura média/pesada: recupera só 1/4 dos Dados de Vida e não reduz exaustão',
    'Sem descanso longo: a cada 24 h, teste de CON CD 10 (+5 por dia) ou ganha exaustão',
    'Ferramenta + perícia juntas: vantagem no teste e benefício extra no sucesso',
    'Identificar magia: ação (ou reação ao ver conjurar) com Arcanismo CD 15 + círculo',
    'Armas de adamante: +500 po; acerto em objeto vira crítico'
  ];

  /* características de classe por nível, só nomes. Inclui Incremento de
     Atributo (4, 8, 12, 16, 19; guerreiro +6 e +14; ladino +10) e a
     característica genérica de subclasse nos níveis em que ela concede
     algo. Escalas de dado/uso aparecem só quando a tabela da classe
     nomeia a característica de novo naquele nível. */
  function listaCarac(pares) {
    return pares.map(function (par) {
      return { nivel: par[0], nome: par[1] };
    });
  }

  DND.CARACTERISTICAS = {
    'barbaro': listaCarac([
      [1, 'Fúria'], [1, 'Defesa sem Armadura'],
      [2, 'Ataque Imprudente'], [2, 'Sentido de Perigo'],
      [3, 'Característica de Caminho Primordial'],
      [4, 'Incremento de Atributo'],
      [5, 'Ataque Extra'], [5, 'Movimento Rápido'],
      [6, 'Característica de Caminho Primordial'],
      [7, 'Instinto Selvagem'],
      [8, 'Incremento de Atributo'],
      [9, 'Crítico Brutal'],
      [10, 'Característica de Caminho Primordial'],
      [11, 'Fúria Implacável'],
      [12, 'Incremento de Atributo'],
      [13, 'Crítico Brutal (2 dados)'],
      [14, 'Característica de Caminho Primordial'],
      [15, 'Fúria Persistente'],
      [16, 'Incremento de Atributo'],
      [17, 'Crítico Brutal (3 dados)'],
      [18, 'Força Indomável'],
      [19, 'Incremento de Atributo'],
      [20, 'Campeão Primitivo']
    ]),
    'bardo': listaCarac([
      [1, 'Conjuração'], [1, 'Inspiração de Bardo'],
      [2, 'Faz-Tudo'], [2, 'Canção de Descanso'],
      [3, 'Especialização'], [3, 'Característica de Colégio de Bardo'],
      [4, 'Incremento de Atributo'],
      [5, 'Fonte de Inspiração'],
      [6, 'Contra-Encanto'], [6, 'Característica de Colégio de Bardo'],
      [8, 'Incremento de Atributo'],
      [10, 'Especialização'], [10, 'Segredos Mágicos'],
      [12, 'Incremento de Atributo'],
      [14, 'Característica de Colégio de Bardo'], [14, 'Segredos Mágicos'],
      [16, 'Incremento de Atributo'],
      [18, 'Segredos Mágicos'],
      [19, 'Incremento de Atributo'],
      [20, 'Inspiração Superior']
    ]),
    'bruxo': listaCarac([
      [1, 'Característica de Patrono Transcendental'], [1, 'Magia de Pacto'],
      [2, 'Invocações Místicas'],
      [3, 'Dádiva do Pacto'],
      [4, 'Incremento de Atributo'],
      [6, 'Característica de Patrono Transcendental'],
      [8, 'Incremento de Atributo'],
      [10, 'Característica de Patrono Transcendental'],
      [11, 'Arcano Místico (6º círculo)'],
      [12, 'Incremento de Atributo'],
      [13, 'Arcano Místico (7º círculo)'],
      [14, 'Característica de Patrono Transcendental'],
      [15, 'Arcano Místico (8º círculo)'],
      [16, 'Incremento de Atributo'],
      [17, 'Arcano Místico (9º círculo)'],
      [19, 'Incremento de Atributo'],
      [20, 'Mestre Místico']
    ]),
    'clerigo': listaCarac([
      [1, 'Conjuração'], [1, 'Característica de Domínio Divino'],
      [2, 'Canalizar Divindade'],
      [4, 'Incremento de Atributo'],
      [5, 'Destruir Mortos-Vivos'],
      [6, 'Característica de Domínio Divino'],
      [8, 'Incremento de Atributo'], [8, 'Característica de Domínio Divino'],
      [10, 'Intervenção Divina'],
      [12, 'Incremento de Atributo'],
      [16, 'Incremento de Atributo'],
      [17, 'Característica de Domínio Divino'],
      [19, 'Incremento de Atributo'],
      [20, 'Intervenção Divina Aprimorada']
    ]),
    'druida': listaCarac([
      [1, 'Druídico'], [1, 'Conjuração'],
      [2, 'Forma Selvagem'], [2, 'Característica de Círculo Druídico'],
      [4, 'Incremento de Atributo'],
      [6, 'Característica de Círculo Druídico'],
      [8, 'Incremento de Atributo'],
      [10, 'Característica de Círculo Druídico'],
      [12, 'Incremento de Atributo'],
      [14, 'Característica de Círculo Druídico'],
      [16, 'Incremento de Atributo'],
      [18, 'Corpo Atemporal'], [18, 'Conjuração Bestial'],
      [19, 'Incremento de Atributo'],
      [20, 'Arquidruida']
    ]),
    'feiticeiro': listaCarac([
      [1, 'Conjuração'], [1, 'Característica de Origem de Feitiçaria'],
      [2, 'Fonte de Magia'],
      [3, 'Metamagia'],
      [4, 'Incremento de Atributo'],
      [6, 'Característica de Origem de Feitiçaria'],
      [8, 'Incremento de Atributo'],
      [10, 'Metamagia (nova opção)'],
      [12, 'Incremento de Atributo'],
      [14, 'Característica de Origem de Feitiçaria'],
      [16, 'Incremento de Atributo'],
      [17, 'Metamagia (nova opção)'],
      [18, 'Característica de Origem de Feitiçaria'],
      [19, 'Incremento de Atributo'],
      [20, 'Restauração de Feitiçaria']
    ]),
    'guerreiro': listaCarac([
      [1, 'Estilo de Luta'], [1, 'Retomar Fôlego'],
      [2, 'Surto de Ação'],
      [3, 'Característica de Arquétipo Marcial'],
      [4, 'Incremento de Atributo'],
      [5, 'Ataque Extra'],
      [6, 'Incremento de Atributo'],
      [7, 'Característica de Arquétipo Marcial'],
      [8, 'Incremento de Atributo'],
      [9, 'Indomável'],
      [10, 'Característica de Arquétipo Marcial'],
      [11, 'Ataque Extra (2)'],
      [12, 'Incremento de Atributo'],
      [13, 'Indomável (2 usos)'],
      [14, 'Incremento de Atributo'],
      [15, 'Característica de Arquétipo Marcial'],
      [16, 'Incremento de Atributo'],
      [17, 'Surto de Ação (2 usos)'], [17, 'Indomável (3 usos)'],
      [18, 'Característica de Arquétipo Marcial'],
      [19, 'Incremento de Atributo'],
      [20, 'Ataque Extra (3)']
    ]),
    'ladino': listaCarac([
      [1, 'Especialização'], [1, 'Ataque Furtivo'], [1, 'Jargão dos Ladrões'],
      [2, 'Ação Astuta'],
      [3, 'Característica de Arquétipo de Ladino'],
      [4, 'Incremento de Atributo'],
      [5, 'Esquiva Sobrenatural'],
      [6, 'Especialização'],
      [7, 'Evasão'],
      [8, 'Incremento de Atributo'],
      [9, 'Característica de Arquétipo de Ladino'],
      [10, 'Incremento de Atributo'],
      [11, 'Talento Confiável'],
      [12, 'Incremento de Atributo'],
      [13, 'Característica de Arquétipo de Ladino'],
      [14, 'Sentido Cego'],
      [15, 'Mente Escorregadia'],
      [16, 'Incremento de Atributo'],
      [17, 'Característica de Arquétipo de Ladino'],
      [18, 'Elusivo'],
      [19, 'Incremento de Atributo'],
      [20, 'Golpe de Sorte']
    ]),
    'mago': listaCarac([
      [1, 'Conjuração'], [1, 'Recuperação Arcana'],
      [2, 'Característica de Tradição Arcana'],
      [4, 'Incremento de Atributo'],
      [6, 'Característica de Tradição Arcana'],
      [8, 'Incremento de Atributo'],
      [10, 'Característica de Tradição Arcana'],
      [12, 'Incremento de Atributo'],
      [14, 'Característica de Tradição Arcana'],
      [16, 'Incremento de Atributo'],
      [18, 'Maestria de Magias'],
      [19, 'Incremento de Atributo'],
      [20, 'Magias Assinatura']
    ]),
    'monge': listaCarac([
      [1, 'Defesa sem Armadura'], [1, 'Artes Marciais'],
      [2, 'Ki'], [2, 'Movimento sem Armadura'],
      [3, 'Desviar Projéteis'], [3, 'Característica de Tradição Monástica'],
      [4, 'Queda Lenta'], [4, 'Incremento de Atributo'],
      [5, 'Ataque Extra'], [5, 'Golpe Atordoante'],
      [6, 'Golpes Potencializados por Ki'],
      [6, 'Característica de Tradição Monástica'],
      [7, 'Evasão'], [7, 'Mente Tranquila'],
      [8, 'Incremento de Atributo'],
      [9, 'Movimento sem Armadura (aprimorado)'],
      [10, 'Pureza Corporal'],
      [11, 'Característica de Tradição Monástica'],
      [12, 'Incremento de Atributo'],
      [13, 'Língua do Sol e da Lua'],
      [14, 'Alma de Diamante'],
      [15, 'Corpo Atemporal'],
      [16, 'Incremento de Atributo'],
      [17, 'Característica de Tradição Monástica'],
      [18, 'Corpo Vazio'],
      [19, 'Incremento de Atributo'],
      [20, 'Eu Perfeito']
    ]),
    'paladino': listaCarac([
      [1, 'Sentido Divino'], [1, 'Cura pelas Mãos'],
      [2, 'Estilo de Luta'], [2, 'Conjuração'], [2, 'Destruição Divina'],
      [3, 'Saúde Divina'], [3, 'Característica de Juramento Sagrado'],
      [4, 'Incremento de Atributo'],
      [5, 'Ataque Extra'],
      [6, 'Aura de Proteção'],
      [7, 'Característica de Juramento Sagrado'],
      [8, 'Incremento de Atributo'],
      [10, 'Aura de Coragem'],
      [11, 'Destruição Divina Aprimorada'],
      [12, 'Incremento de Atributo'],
      [14, 'Toque Purificador'],
      [15, 'Característica de Juramento Sagrado'],
      [16, 'Incremento de Atributo'],
      [18, 'Auras Aprimoradas'],
      [19, 'Incremento de Atributo'],
      [20, 'Característica de Juramento Sagrado']
    ]),
    'patrulheiro': listaCarac([
      [1, 'Inimigo Favorito'], [1, 'Explorador Natural'],
      [2, 'Estilo de Luta'], [2, 'Conjuração'],
      [3, 'Característica de Arquétipo de Patrulheiro'],
      [3, 'Consciência Primitiva'],
      [4, 'Incremento de Atributo'],
      [5, 'Ataque Extra'],
      [6, 'Inimigo Favorito (aprimorado)'],
      [6, 'Explorador Natural (aprimorado)'],
      [7, 'Característica de Arquétipo de Patrulheiro'],
      [8, 'Passo da Terra'], [8, 'Incremento de Atributo'],
      [10, 'Esconder-se à Vista Plena'],
      [10, 'Explorador Natural (aprimorado)'],
      [11, 'Característica de Arquétipo de Patrulheiro'],
      [12, 'Incremento de Atributo'],
      [14, 'Desaparecer'], [14, 'Inimigo Favorito (aprimorado)'],
      [15, 'Característica de Arquétipo de Patrulheiro'],
      [16, 'Incremento de Atributo'],
      [18, 'Sentidos Selvagens'],
      [19, 'Incremento de Atributo'],
      [20, 'Matador de Inimigos']
    ])
  };

  /* espaços de magia por nível (índice = nivel - 1); cada linha é a
     qtd. por círculo, do 1º ao 9º, sem zeros no fim.
     pleno: bardo, clérigo, druida, feiticeiro, mago.
     metade: paladino e patrulheiro (nível 1 = [] , conjura do 2º).
     pacto: bruxo — qtd. de espaços, todos no mesmo círculo. */
  DND.ESPACOS_MAGIA = {
    pleno: [
      [2],
      [3],
      [4, 2],
      [4, 3],
      [4, 3, 2],
      [4, 3, 3],
      [4, 3, 3, 1],
      [4, 3, 3, 2],
      [4, 3, 3, 3, 1],
      [4, 3, 3, 3, 2],
      [4, 3, 3, 3, 2, 1],
      [4, 3, 3, 3, 2, 1],
      [4, 3, 3, 3, 2, 1, 1],
      [4, 3, 3, 3, 2, 1, 1],
      [4, 3, 3, 3, 2, 1, 1, 1],
      [4, 3, 3, 3, 2, 1, 1, 1],
      [4, 3, 3, 3, 2, 1, 1, 1, 1],
      [4, 3, 3, 3, 3, 1, 1, 1, 1],
      [4, 3, 3, 3, 3, 2, 1, 1, 1],
      [4, 3, 3, 3, 3, 2, 2, 1, 1]
    ],
    metade: [
      [],
      [2],
      [3],
      [3],
      [4, 2],
      [4, 2],
      [4, 3],
      [4, 3],
      [4, 3, 2],
      [4, 3, 2],
      [4, 3, 3],
      [4, 3, 3],
      [4, 3, 3, 1],
      [4, 3, 3, 1],
      [4, 3, 3, 2],
      [4, 3, 3, 2],
      [4, 3, 3, 3, 1],
      [4, 3, 3, 3, 1],
      [4, 3, 3, 3, 2],
      [4, 3, 3, 3, 2]
    ],
    pacto: [
      { espacos: 1, nivelEspaco: 1 },
      { espacos: 2, nivelEspaco: 1 },
      { espacos: 2, nivelEspaco: 2 },
      { espacos: 2, nivelEspaco: 2 },
      { espacos: 2, nivelEspaco: 3 },
      { espacos: 2, nivelEspaco: 3 },
      { espacos: 2, nivelEspaco: 4 },
      { espacos: 2, nivelEspaco: 4 },
      { espacos: 2, nivelEspaco: 5 },
      { espacos: 2, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 3, nivelEspaco: 5 },
      { espacos: 4, nivelEspaco: 5 },
      { espacos: 4, nivelEspaco: 5 },
      { espacos: 4, nivelEspaco: 5 },
      { espacos: 4, nivelEspaco: 5 }
    ]
  };

  /* tipo de conjuração de cada classe (null = não conjura por si;
     Cavaleiro Arcano/Trapaceiro Arcano ficam de fora por ora) */
  var TIPO_CONJURACAO = {
    'barbaro': null, 'bardo': 'pleno', 'bruxo': 'pacto',
    'clerigo': 'pleno', 'druida': 'pleno', 'feiticeiro': 'pleno',
    'guerreiro': null, 'ladino': null, 'mago': 'pleno',
    'monge': null, 'paladino': 'metade', 'patrulheiro': 'metade'
  };

  /* truques conhecidos por nível (índice = nivel - 1); null = sem truques */
  function truquesPorLimiar(limiares) {
    var tabela = [];
    for (var nivel = 1; nivel <= 20; nivel++) {
      var qtd = null;
      for (var i = 0; i < limiares.length; i++) {
        if (nivel >= limiares[i][0]) { qtd = limiares[i][1]; }
      }
      tabela.push(qtd);
    }
    return tabela;
  }

  DND.TRUQUES_CONHECIDOS = {
    'barbaro': truquesPorLimiar([]),
    'bardo': truquesPorLimiar([[1, 2], [4, 3], [10, 4]]),
    'bruxo': truquesPorLimiar([[1, 2], [4, 3], [10, 4]]),
    'clerigo': truquesPorLimiar([[1, 3], [4, 4], [10, 5]]),
    'druida': truquesPorLimiar([[1, 2], [4, 3], [10, 4]]),
    'feiticeiro': truquesPorLimiar([[1, 4], [4, 5], [10, 6]]),
    'guerreiro': truquesPorLimiar([]),
    'ladino': truquesPorLimiar([]),
    'mago': truquesPorLimiar([[1, 3], [4, 4], [10, 5]]),
    'monge': truquesPorLimiar([]),
    'paladino': truquesPorLimiar([]),
    'patrulheiro': truquesPorLimiar([])
  };

  /* círculo máximo de magia que a classe alcança no nível, derivado da
     tabela de espaços: pleno sobe a cada 2 níveis (1º nv1 ... 9º nv17),
     pacto até o 5º (nv1/3/5/7/9), metade do nv2 até o 5º (nv17).
     -1 = ainda não conjura (paladino/patrulheiro nv1, não-conjurador).
     Truque (círculo 0) só para quem tem truques conhecidos no nível. */
  DND.circuloMaximo = function (classeChave, nivel) {
    var tipo = TIPO_CONJURACAO[classeChave] || null;
    var nv = Math.max(1, Math.min(20, Math.round(Number(nivel) || 1)));
    if (!tipo) return -1;
    if (tipo === 'pacto') return DND.ESPACOS_MAGIA.pacto[nv - 1].nivelEspaco;
    return DND.ESPACOS_MAGIA[tipo][nv - 1].length;
  };
  /* nível em que o círculo libera para a classe (null = nunca) */
  DND.nivelParaCirculo = function (classeChave, circulo) {
    var c = Number(circulo);
    if (c === 0) {
      var truques = DND.TRUQUES_CONHECIDOS[classeChave] || [];
      for (var nv = 1; nv <= 20; nv++) {
        if (truques[nv - 1]) return nv;
      }
      return null;
    }
    for (var n = 1; n <= 20; n++) {
      if (DND.circuloMaximo(classeChave, n) >= c) return n;
    }
    return null;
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
       alinhamento, nivel, xp, subclasse, altura, peso, corPele,
       corCabelo, atributosBase: {FOR,DES,CON,INT,SAB,CAR},
       bonusEscolha: {DES:1, CON:1} (só meio-elfo, pode faltar),
       periciasClasse: [...], periciasExtras: [...] (pode faltar) }
       nivel: clamp 1..20 (default 1). xp: default = limiar do nível,
       clamp >= 0; não muda o nível. subclasse: chave válida da classe
       ou null (inválida vira null; válida antes do marco é mantida,
       com subclasseDisponivel = false).
     Saída: atributos finais, mods., proficiência, PV, CA, iniciativa,
     deslocamento, percepção passiva, perícias, resistências, magia,
     nomes de raça/classe e os campos de nível/XP/subclasse/
     características/espaços descritos no cabeçalho do arquivo.
     Campos de aparência (altura, peso, cores) não entram na conta —
     são do boneco. */
  DND.calcularFicha = function (p) {
    var raca = DND.RACAS[p.raca];
    var classe = DND.CLASSES[p.classe];
    var antecedente = p.antecedente ? DND.ANTECEDENTES[p.antecedente] : null;
    var subraca = (raca && raca.subracas && p.subraca) ? raca.subracas[p.subraca] : null;
    var nivel = (typeof p.nivel === 'number' && isFinite(p.nivel))
      ? Math.max(1, Math.min(20, Math.floor(p.nivel))) : 1;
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
    }
    /* incrementos de atributo / talentos escolhidos nos marcos:
       p.incrementos = [{nivel, tipo:'atributo', bonus:{FOR:2}} ou
       {nivel, tipo:'talento', talento:chave, bonusAtributo:'DES'}].
       Só valem marcos da classe até o nível atual, um por marco, soma
       de pontos <= 2 por marco e teto 20 no atributo final. */
    var marcos = DND.niveisIncremento(p.classe);
    var incrementosValidos = [];
    var talentosEscolhidos = [];
    var marcosUsados = {};
    (Array.isArray(p.incrementos) ? p.incrementos : []).forEach(function (inc) {
      if (!inc || marcos.indexOf(inc.nivel) < 0 || inc.nivel > nivel) return;
      if (marcosUsados[inc.nivel]) return;
      if (inc.tipo === 'talento') {
        var talento = DND.talentoDe(inc.talento);
        if (!talento) return;
        var permitidos = DND.talentosPara(p.raca, p.subraca)
          .map(function (t) { return t.chave; });
        if (permitidos.indexOf(inc.talento) < 0) return;
        marcosUsados[inc.nivel] = true;
        var bonusTalento = null;
        if (talento.bonus && talento.bonus.length &&
            talento.bonus.indexOf(inc.bonusAtributo) >= 0) {
          bonusTalento = inc.bonusAtributo;
          atributosFinais[bonusTalento] = Math.min(20, atributosFinais[bonusTalento] + 1);
        }
        talentosEscolhidos.push({ nivel: inc.nivel, chave: talento.chave,
          nome: talento.nome, beneficio: talento.beneficio || null,
          bonusAtributo: bonusTalento });
        incrementosValidos.push({ nivel: inc.nivel, tipo: 'talento',
          talento: talento.chave, bonusAtributo: bonusTalento });
      } else {
        var bonus = inc.bonus || {};
        var soma = 0;
        DND.ATRIBUTOS.forEach(function (a) {
          var v = Math.max(0, Math.min(2, Math.floor(Number(bonus[a]) || 0)));
          soma += v;
        });
        if (soma < 1 || soma > 2) return;
        marcosUsados[inc.nivel] = true;
        var aplicado = {};
        DND.ATRIBUTOS.forEach(function (a) {
          var v = Math.max(0, Math.min(2, Math.floor(Number(bonus[a]) || 0)));
          if (v) {
            aplicado[a] = v;
            atributosFinais[a] = Math.min(20, atributosFinais[a] + v);
          }
        });
        incrementosValidos.push({ nivel: inc.nivel, tipo: 'atributo', bonus: aplicado });
      }
    });
    var marcosPendentes = marcos.filter(function (m) {
      return m <= nivel && !marcosUsados[m];
    });
    for (i = 0; i < DND.ATRIBUTOS.length; i++) {
      atr = DND.ATRIBUTOS[i];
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

    /* XP: limiares do nível atual e do próximo (null no 20) */
    var xpNivelAtual = DND.XP_NIVEIS[nivel - 1];
    var xpProximoNivel = nivel < 20 ? DND.XP_NIVEIS[nivel] : null;
    var xp = (typeof p.xp === 'number' && isFinite(p.xp))
      ? Math.max(0, Math.floor(p.xp)) : xpNivelAtual;
    var faltaXp = xpProximoNivel == null
      ? null : Math.max(0, xpProximoNivel - xp);

    /* subclasse: só vale chave existente na classe; antes do marco ela
       fica registrada, mas subclasseDisponivel = false */
    var grupoSubclasse = DND.SUBCLASSES[p.classe] || null;
    var opcaoSubclasse = DND.subclasseDe(p.classe, p.subclasse);

    /* características desbloqueadas até o nível, em ordem (cópias) */
    var caracteristicas = (DND.CARACTERISTICAS[p.classe] || [])
      .filter(function (carac) { return carac.nivel <= nivel; })
      .map(function (carac) {
        return { nivel: carac.nivel, nome: carac.nome };
      });

    /* características da subclasse desbloqueadas (Xanathar; as do Livro
       do Jogador seguem genéricas em CARACTERISTICAS) */
    var caracteristicasSubclasse = [];
    if (opcaoSubclasse && DND.CARACTERISTICAS_SUBCLASSE[opcaoSubclasse.chave]) {
      caracteristicasSubclasse = DND.CARACTERISTICAS_SUBCLASSE[opcaoSubclasse.chave]
        .filter(function (c) { return c[0] <= nivel; })
        .map(function (c) { return { nivel: c[0], nome: c[1], beneficio: c[2] }; });
    }

    /* magias conhecidas/preparadas: nomes escolhidos da lista do
       Xanathar da classe (p.magiasConhecidas / p.magiasPreparadas);
       preparada só vale se estiver entre as conhecidas. Círculo acima
       do que o nível alcança não vale (salvo antigo / nível baixado),
       e truques conhecidos respeitam o limite da classe no nível. */
    var listaMagias = DND.MAGIAS_XANATHAR[p.classe] || {};
    var circuloMax = DND.circuloMaximo(p.classe, nivel);
    var limiteTruques = DND.TRUQUES_CONHECIDOS[p.classe]
      ? DND.TRUQUES_CONHECIDOS[p.classe][nivel - 1] : null;
    var magiasValidas = {};
    Object.keys(listaMagias).forEach(function (circulo) {
      var c = Number(circulo);
      if (c === 0 ? !limiteTruques : c > circuloMax) return;
      listaMagias[circulo].forEach(function (nome) {
        magiasValidas[nome] = c;
      });
    });
    function filtrarMagias(nomes, base) {
      var saida = [];
      var truquesUsados = 0;
      (Array.isArray(nomes) ? nomes : []).forEach(function (nome) {
        if (magiasValidas[nome] == null) return;
        if (base && base.indexOf(nome) < 0) return;
        if (saida.indexOf(nome) >= 0) return;
        if (!base && magiasValidas[nome] === 0) {
          if (truquesUsados >= limiteTruques) return;
          truquesUsados++;
        }
        saida.push(nome);
      });
      return saida.sort(function (a, b) {
        return magiasValidas[a] - magiasValidas[b] || a.localeCompare(b);
      }).map(function (nome) {
        return { nome: nome, circulo: magiasValidas[nome] };
      });
    }
    var magiasConhecidas = filtrarMagias(p.magiasConhecidas, null);
    var magiasPreparadas = filtrarMagias(p.magiasPreparadas,
      magiasConhecidas.map(function (m) { return m.nome; }));

    /* espaços de magia do nível; null se a classe não conjura (ainda) */
    var espacosMagia = null;
    var tipoConjuracao = TIPO_CONJURACAO[p.classe] || null;
    if (tipoConjuracao && classe.conjurador && nivel >= classe.conjurador.desde) {
      var truques = DND.TRUQUES_CONHECIDOS[p.classe][nivel - 1];
      if (tipoConjuracao === 'pacto') {
        var pacto = DND.ESPACOS_MAGIA.pacto[nivel - 1];
        var espacosPacto = [];
        for (i = 1; i < pacto.nivelEspaco; i++) { espacosPacto.push(0); }
        espacosPacto.push(pacto.espacos);
        espacosMagia = {
          tipo: 'pacto',
          espacos: espacosPacto,
          truques: truques,
          nivelEspaco: pacto.nivelEspaco
        };
      } else {
        espacosMagia = {
          tipo: tipoConjuracao,
          espacos: DND.ESPACOS_MAGIA[tipoConjuracao][nivel - 1].slice(),
          truques: truques,
          nivelEspaco: null
        };
      }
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
      nomeClasse: classe.nome,
      nivel: nivel,
      xp: xp,
      xpNivelAtual: xpNivelAtual,
      xpProximoNivel: xpProximoNivel,
      faltaXp: faltaXp,
      subclasse: opcaoSubclasse ? opcaoSubclasse.chave : null,
      nomeSubclasse: opcaoSubclasse ? opcaoSubclasse.nome : null,
      subclasseDisponivel: grupoSubclasse ? nivel >= grupoSubclasse.nivel : false,
      rotuloSubclasse: grupoSubclasse ? grupoSubclasse.rotulo : null,
      caracteristicas: caracteristicas,
      caracteristicasSubclasse: caracteristicasSubclasse,
      incrementos: incrementosValidos,
      marcosPendentes: marcosPendentes,
      talentos: talentosEscolhidos,
      magiasConhecidas: magiasConhecidas,
      magiasPreparadas: magiasPreparadas,
      espacosMagia: espacosMagia
    };
  };

  window.DND = DND;
})();
