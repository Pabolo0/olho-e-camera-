// worker-mesa.js — servidor multiplayer da Mesa de RPG 3D (Cloudflare Worker + Durable Objects).
//
// Rotas:
//   /api/sala/<CODIGO>/ws  -> WebSocket da sala <CODIGO> (6 chars [A-Z0-9]), um Durable Object por sala.
//   qualquer outra rota     -> assets estáticos (env.ASSETS.fetch).
//
// Estado da sala é efêmero, só em memória do Durable Object: nada é gravado em
// storage e sala vazia volta ao estado inicial (cenário 'taberna', sem mestre,
// sem props).
//
// MODO MESTRE DEUS (só o mestre; jogador recebe {type:'erro'} não-fatal):
//   entrada : {tipo:'modo', espectador} | {tipo:'prop-colocar', prop} |
//             {tipo:'prop-apagar', id} | {tipo:'props-limpar'} |
//             {tipo:'acao-jogador', alvo, acao, valor?, pos?}
//   saída   : {tipo:'modo', id, nome, espectador} (só pros outros),
//             {tipo:'props', props} (ao entrar e ao ser promovido a mestre),
//             {tipo:'prop-colocado', prop} | {tipo:'prop-apagado', id} |
//             {tipo:'props-limpos'} (pra todos, mestre incluso),
//             {tipo:'acao', acao, valor?, pos?, de, alvo} (só pro alvo;
//             'teleportar-todos' vai pra todos menos o mestre).
// Compatibilidade: o protocolo antigo usa `type`; o novo usa `tipo`. Na
// entrada os dois são aceitos (se vierem os dois, vale `tipo`) e nas
// mensagens novas de saída os dois campos vão com o mesmo valor. Props do
// tipo 'armadilha' NUNCA são enviadas a quem não é o mestre atual.
// WebSocket clássico (accept() + addEventListener), sem Hibernation API: a
// presença vive em memória e a sala é pequena/curta, então hibernar só
// adicionaria reconstrução de estado via attachments sem ganho real aqui.

const CENARIOS = ['taberna', 'floresta', 'ilha', 'navio', 'caverna', 'cidade'];
const EXPRESSOES = ['neutro', 'feliz', 'surpresa', 'bravo', 'piscar'];
const ESTADOS = ['parado', 'andar', 'correr', 'pular'];
const ATRIBUTOS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];
const TIPOS_PROP = [
  'bau', 'barril', 'caixa', 'tocha', 'fogueira', 'placa', 'pedra', 'arvore',
  'tenda', 'mesa', 'cadeira', 'portal', 'armadilha', 'tesouro', 'monstro',
];
const TAMANHOS_MONSTRO = ['Miúdo', 'Pequeno', 'Médio', 'Grande', 'Enorme', 'Imenso'];
const TIPOS_CRIATURA = [
  'Aberração', 'Besta', 'Celestial', 'Constructo', 'Corruptor', 'Dragão',
  'Elemental', 'Fada', 'Gigante', 'Humanoide', 'Limo', 'Monstruosidade',
  'Morto-vivo', 'Planta',
];
const ACOES_JOGADOR = ['curar-tudo', 'dano', 'cura', 'xp', 'teleportar', 'teleportar-todos'];
const MAX_PROPS = 200; // props por sala (substituir id existente não conta de novo)
const ID_PROP = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/; // id curto do prop (1..64 chars)

const MAX_JOGADORES = 12; // conexões identificadas (que já mandaram 'entrar')
const MAX_CONEXOES = 64; // teto anti-flood incluindo pendentes ainda sem 'entrar'
const MAX_MENSAGEM = 16 * 1024; // bytes/chars por mensagem; acima disso fecha
const TEMPO_ENTRAR_MS = 15_000; // prazo para mandar 'entrar' depois de conectar
const CODIGO_SALA = /^[A-Z0-9]{6}$/;
const FORMULA_DADO = /^([1-9]\d{0,1})d(4|6|8|10|12|20|100)([+-]\d{1,2})?$/;

// ---------------------------------------------------------------------------
// Sanitização (tudo que vem do cliente passa por aqui antes de virar broadcast)
// ---------------------------------------------------------------------------

function ehObjeto(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// Nome/texto curto: sem caracteres de controle (incl. bidi/invisíveis), truncado.
function textoLimpo(valor, max) {
  if (typeof valor !== 'string') return '';
  return valor
    .replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060\uFEFF]/g, '')
    .trim()
    .slice(0, max);
}

// Chave curta (raça, classe, perícia...): letras (com acento), dígitos e hífen.
function chaveLimpa(valor, max = 40) {
  if (typeof valor !== 'string') return null;
  const v = valor.trim();
  if (v.length === 0 || v.length > max) return null;
  return /^[\p{L}\p{N}-]+$/u.test(v) ? v : null;
}

function numeroLimitado(valor, min, max, padrao, inteiro = false) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return padrao;
  const limitado = Math.min(max, Math.max(min, valor));
  return inteiro ? Math.round(limitado) : limitado;
}

// Cor '#rrggbb' (aceita também inteiro 0xrrggbb e converte, por robustez).
function corLimpa(valor, padrao) {
  if (typeof valor === 'string' && /^#[0-9a-fA-F]{6}$/.test(valor)) {
    return valor.toLowerCase();
  }
  if (Number.isInteger(valor) && valor >= 0 && valor <= 0xffffff) {
    return '#' + valor.toString(16).padStart(6, '0');
  }
  return padrao;
}

function listaDeChaves(valor, maxItens = 20) {
  if (!Array.isArray(valor)) return [];
  const vistas = new Set();
  const saida = [];
  for (const item of valor) {
    const chave = chaveLimpa(item);
    if (chave && !vistas.has(chave)) {
      vistas.add(chave);
      saida.push(chave);
      if (saida.length >= maxItens) break;
    }
  }
  return saida;
}

// Personagem: whitelist estrita de campos, tipos e tamanhos conferidos.
// Campo fora da lista é descartado; campo inválido cai no padrão/null.
function sanitizarPersonagem(bruto) {
  const cfg = ehObjeto(bruto) ? bruto : {};

  const atributosBase = {};
  const baseBruta = ehObjeto(cfg.atributosBase) ? cfg.atributosBase : {};
  for (const atributo of ATRIBUTOS) {
    const v = baseBruta[atributo];
    atributosBase[atributo] =
      typeof v === 'number' && Number.isFinite(v)
        ? Math.round(Math.min(30, Math.max(1, v)))
        : null;
  }

  // bonusEscolha: objeto { FOR: 1, DES: 1 } (aceita lista ['FOR','DES'] também).
  const bonusEscolha = {};
  if (Array.isArray(cfg.bonusEscolha)) {
    for (const atributo of cfg.bonusEscolha) {
      if (ATRIBUTOS.includes(atributo)) bonusEscolha[atributo] = 1;
    }
  } else if (ehObjeto(cfg.bonusEscolha)) {
    for (const atributo of ATRIBUTOS) {
      const v = cfg.bonusEscolha[atributo];
      if (typeof v === 'number' && Number.isFinite(v)) {
        const bonus = Math.round(Math.min(5, Math.max(0, v)));
        if (bonus > 0) bonusEscolha[atributo] = bonus;
      }
    }
  }

  const alinhamentoBruto = textoLimpo(cfg.alinhamento, 40);
  const alinhamento = /^[\p{L}\p{N} -]+$/u.test(alinhamentoBruto)
    ? alinhamentoBruto
    : 'Neutro';

  return {
    nome: textoLimpo(cfg.nome, 40),
    raca: chaveLimpa(cfg.raca) || 'humano',
    subraca: chaveLimpa(cfg.subraca),
    ancestral: chaveLimpa(cfg.ancestral),
    classe: chaveLimpa(cfg.classe) || 'guerreiro',
    subclasse: chaveLimpa(cfg.subclasse),
    antecedente: chaveLimpa(cfg.antecedente),
    alinhamento,
    nivel: numeroLimitado(cfg.nivel, 1, 20, 1, true),
    xp: numeroLimitado(cfg.xp, 0, 10_000_000, 0, true),
    altura: Math.round(numeroLimitado(cfg.altura, 0.3, 3, 1.75) * 100) / 100,
    peso: numeroLimitado(cfg.peso, 1, 500, 75, true),
    corPele: corLimpa(cfg.corPele, '#f0c297'),
    corCabelo: corLimpa(cfg.corCabelo, '#3a2417'),
    corOlhos: corLimpa(cfg.corOlhos, '#4a2c14'),
    estiloCabelo:
      cfg.estiloCabelo === null ? null : chaveLimpa(cfg.estiloCabelo) || 'curto',
    barba: cfg.barba === true,
    atributosBase,
    bonusEscolha,
    periciasClasse: listaDeChaves(cfg.periciasClasse),
    periciasExtras: listaDeChaves(cfg.periciasExtras),
  };
}

function normalizarRot(rot) {
  const volta = Math.PI * 2;
  return ((((rot + Math.PI) % volta) + volta) % volta) - Math.PI;
}

// Posição: números finitos e clampados; campo inválido mantém o valor anterior
// (base) ou o padrão. cenario/estado fora da lista também mantêm o anterior.
function sanitizarPos(bruta, base, cenarioDaSala) {
  const pos = ehObjeto(bruta) ? bruta : {};
  const anterior = base || {};
  return {
    x: numeroLimitado(pos.x, -500, 500, anterior.x ?? 0),
    y: numeroLimitado(pos.y, -50, 100, anterior.y ?? 0),
    z: numeroLimitado(pos.z, -500, 500, anterior.z ?? 0),
    rot:
      typeof pos.rot === 'number' && Number.isFinite(pos.rot)
        ? normalizarRot(pos.rot)
        : (anterior.rot ?? 0),
    cenario: CENARIOS.includes(pos.cenario)
      ? pos.cenario
      : (anterior.cenario ?? cenarioDaSala),
    estado: ESTADOS.includes(pos.estado) ? pos.estado : (anterior.estado ?? 'parado'),
    armaGuardada:
      typeof pos.armaGuardada === 'boolean'
        ? pos.armaGuardada
        : (anterior.armaGuardada ?? false),
  };
}

function sanitizarPv(bruto, base) {
  const pv = ehObjeto(bruto) ? bruto : {};
  const anterior = base || {};
  const max = numeroLimitado(pv.max, 1, 9999, anterior.max ?? 10, true);
  const atual = numeroLimitado(pv.atual, 0, 9999, anterior.atual ?? max, true);
  return { atual, max };
}

// detalhe do dado: string curta, número, ou lista curta de números.
function sanitizarDetalhe(valor) {
  if (typeof valor === 'string') return textoLimpo(valor, 200);
  if (typeof valor === 'number' && Number.isFinite(valor)) return valor;
  if (Array.isArray(valor)) {
    return valor
      .filter((v) => typeof v === 'number' && Number.isFinite(v))
      .slice(0, 20)
      .map((v) => Math.round(v));
  }
  return '';
}

// -- modo mestre deus: props e teleporte ------------------------------------

function coordenada(valor, min, max) {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) return null;
  return Math.round(Math.min(max, Math.max(min, valor)) * 1000) / 1000;
}

// Prop do mestre: whitelist estrita. x/z clampados a ±200, y a -20..60, rot
// normalizada p/ [-pi, pi] (ausente = 0). texto só existe em 'placa' (≤80
// chars, sem controle; vazio é omitido). cenario é opcional: se o cliente
// mandar um válido, é guardado e ecoado (o cliente pode filtrar por cenário);
// sem cenario o prop vale pra sala inteira. Retorna null se inválido.
// ID duplicado SUBSTITUI o prop existente (serve pra mover/editar o prop).
function sanitizarProp(bruto) {
  if (!ehObjeto(bruto)) return null;
  if (typeof bruto.id !== 'string' || !ID_PROP.test(bruto.id)) return null;
  const tipo = typeof bruto.tipo === 'string' ? bruto.tipo : bruto.type;
  if (!TIPOS_PROP.includes(tipo)) return null;
  const x = coordenada(bruto.x, -200, 200);
  const y = coordenada(bruto.y, -20, 60);
  const z = coordenada(bruto.z, -200, 200);
  if (x === null || y === null || z === null) return null;
  if (bruto.rot !== undefined &&
      (typeof bruto.rot !== 'number' || !Number.isFinite(bruto.rot))) return null;
  const prop = {
    id: bruto.id,
    tipo,
    type: tipo, // alias p/ cliente que lê `type`
    x, y, z,
    rot: bruto.rot === undefined ? 0 : normalizarRot(bruto.rot),
  };
  if (tipo === 'placa') {
    const texto = textoLimpo(bruto.texto, 80);
    if (texto) prop.texto = texto;
  }
  if (tipo === 'monstro') {
    // Token da biblioteca: nome curto, PV limitado, tamanho/tipo da
    // whitelist (visual genérico no cliente), ND curto.
    prop.nome = textoLimpo(bruto.nome, 60) || 'Monstro';
    const pvMaxBruto = typeof bruto.pvMax === 'number' && Number.isFinite(bruto.pvMax)
      ? Math.round(bruto.pvMax) : 1;
    prop.pvMax = Math.min(9999, Math.max(1, pvMaxBruto));
    const pvBruto = typeof bruto.pv === 'number' && Number.isFinite(bruto.pv)
      ? Math.round(bruto.pv) : prop.pvMax;
    prop.pv = Math.min(prop.pvMax, Math.max(0, pvBruto));
    prop.tamanho = TAMANHOS_MONSTRO.includes(bruto.tamanho)
      ? bruto.tamanho : 'Médio';
    prop.tipoCriatura = TIPOS_CRIATURA.includes(bruto.tipoCriatura)
      ? bruto.tipoCriatura : 'Monstruosidade';
    prop.nd = textoLimpo(bruto.nd, 8);
  }
  if (CENARIOS.includes(bruto.cenario)) prop.cenario = bruto.cenario;
  return prop;
}

// Pos de teleporte: x/z ±200, y -20..60 (obrigatórios e finitos), rot
// opcional normalizada (ausente = 0), cenario opcional da whitelist (ausente
// = cenário atual da sala; presente e inválido rejeita). Null se inválida.
function sanitizarPosTeleporte(bruta, cenarioDaSala) {
  if (!ehObjeto(bruta)) return null;
  const x = coordenada(bruta.x, -200, 200);
  const y = coordenada(bruta.y, -20, 60);
  const z = coordenada(bruta.z, -200, 200);
  if (x === null || y === null || z === null) return null;
  if (bruta.rot !== undefined &&
      (typeof bruta.rot !== 'number' || !Number.isFinite(bruta.rot))) return null;
  if (bruta.cenario !== undefined && !CENARIOS.includes(bruta.cenario)) return null;
  return {
    x, y, z,
    rot: bruta.rot === undefined ? 0 : normalizarRot(bruta.rot),
    cenario: bruta.cenario ?? cenarioDaSala,
  };
}

// ---------------------------------------------------------------------------
// Worker (entry): roteia /api/sala/<CODIGO>/ws para o Durable Object da sala
// ---------------------------------------------------------------------------

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const rota = url.pathname.match(/^\/api\/sala\/([^/]+)\/ws$/);

    if (rota) {
      const codigo = rota[1];
      if (!CODIGO_SALA.test(codigo)) {
        return new Response('código de sala inválido', { status: 400 });
      }
      const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
      if (upgrade !== 'websocket') {
        return new Response('esperado upgrade para WebSocket', { status: 426 });
      }
      if (!env.SALAS) {
        return new Response('salas indisponíveis', { status: 500 });
      }
      const id = env.SALAS.idFromName(codigo);
      return env.SALAS.get(id).fetch(request);
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response('não encontrado', { status: 404 });
  },
};

// ---------------------------------------------------------------------------
// SalaMesa: um Durable Object por código de sala, estado só em memória.
// Papéis: o primeiro a reivindicar 'mestre' no 'entrar' vira mestre; quem
// reivindicar depois (com mestre presente) entra como jogador — o papel real
// vai no 'bemvindo'. Sem reivindicação, a sala fica sem mestre até um novo
// 'entrar' reivindicar. Se o mestre desconectar, o jogador mais antigo é
// promovido e todos recebem {type:'mestre', id, nome}.
// ---------------------------------------------------------------------------

export class SalaMesa {
  constructor(state, env) {
    this.state = state;
    this.env = env;
    this.conexoes = new Map(); // id -> conexão (pendentes e identificadas)
    this.cenario = 'taberna';
    this.mestreId = null;
    this.props = new Map(); // id -> prop colocado pelo mestre (sala vazia apaga)
    this.sequencia = 0; // ordem de entrada (para promover o mais antigo)
  }

  async fetch(request) {
    const upgrade = (request.headers.get('Upgrade') || '').toLowerCase();
    if (upgrade !== 'websocket') {
      return new Response('esperado upgrade para WebSocket', { status: 426 });
    }
    if (this.conexoes.size >= MAX_CONEXOES) {
      return new Response('sala cheia', { status: 503 });
    }

    const par = new WebSocketPair();
    const cliente = par[0];
    const servidor = par[1];
    servidor.accept();

    const conexao = {
      id: `${(++this.sequencia).toString(36)}-${crypto.randomUUID().slice(0, 8)}`,
      ws: servidor,
      entrou: false,
      removida: false,
      ordem: 0,
      nome: '',
      papel: 'jogador',
      espectador: false, // modo mestre deus: boneco do mestre some pros outros
      personagem: null,
      pos: null,
      pv: null,
      limites: {
        mover: [], chat: [], dado: [], expressao: [], pv: [], personagem: [],
        cenario: [], modo: [], prop: [], acao: [],
      },
      timerEntrar: setTimeout(() => {
        if (!conexao.entrou) {
          this.enviar(conexao, {
            type: 'erro',
            mensagem: 'tempo para entrar esgotado',
            fatal: true,
          });
          this.fechar(conexao, 1008, 'sem entrar');
        }
      }, TEMPO_ENTRAR_MS),
    };
    this.conexoes.set(conexao.id, conexao);

    servidor.addEventListener('message', (evento) => {
      try {
        this.aoReceber(conexao, evento.data);
      } catch {
        // Mensagem que quebra o handler é ignorada; a conexão segue viva.
      }
    });
    servidor.addEventListener('close', () => this.aoSair(conexao));
    servidor.addEventListener('error', () => this.aoSair(conexao));

    return new Response(null, { status: 101, webSocket: cliente });
  }

  // -- utilidades de envio ---------------------------------------------------

  enviar(conexao, mensagem) {
    try {
      conexao.ws.send(JSON.stringify(mensagem));
    } catch {
      this.aoSair(conexao);
    }
  }

  // Broadcast para os identificados; incluirRemetente=false pula quem mandou.
  transmitir(mensagem, remetente = null, incluirRemetente = false) {
    const texto = JSON.stringify(mensagem);
    for (const conexao of [...this.conexoes.values()]) {
      if (!conexao.entrou) continue;
      if (remetente && conexao.id === remetente.id && !incluirRemetente) continue;
      try {
        conexao.ws.send(texto);
      } catch {
        this.aoSair(conexao);
      }
    }
  }

  fechar(conexao, codigo, motivo) {
    try {
      conexao.ws.close(codigo, motivo);
    } catch {
      // já fechada
    }
    this.aoSair(conexao);
  }

  jogadores() {
    return [...this.conexoes.values()]
      .filter((c) => c.entrou)
      .sort((a, b) => a.ordem - b.ordem);
  }

  retrato(conexao) {
    return {
      id: conexao.id,
      nome: conexao.nome,
      papel: conexao.papel,
      espectador: conexao.espectador === true,
      personagem: conexao.personagem,
      pos: conexao.pos,
      pv: conexao.pv,
    };
  }

  // Erro não-fatal das mensagens novas (type + tipo, p/ os dois clientes).
  erro(conexao, mensagem) {
    this.enviar(conexao, { type: 'erro', tipo: 'erro', mensagem });
  }

  // Props que esta conexão pode ver: 'armadilha' só o mestre atual recebe.
  propsVisiveis(conexao) {
    const ehMestre = conexao.papel === 'mestre' && this.mestreId === conexao.id;
    return [...this.props.values()].filter(
      (prop) => ehMestre || prop.tipo !== 'armadilha',
    );
  }

  enviarProps(conexao) {
    this.enviar(conexao, {
      type: 'props',
      tipo: 'props',
      props: this.propsVisiveis(conexao),
    });
  }

  // Broadcast p/ todos os identificados; soMestre=true entrega só ao mestre
  // (mudanças em armadilha). Inclui quem mandou: é a confirmação autoritativa.
  transmitirProp(mensagem, soMestre = false) {
    for (const conexao of this.jogadores()) {
      if (soMestre && conexao.id !== this.mestreId) continue;
      this.enviar(conexao, mensagem);
    }
  }

  // Anúncio de sistema no chat da sala (XP dado, teleporte em massa).
  anunciar(texto) {
    this.transmitir(
      { type: 'chat', tipo: 'chat', id: null, nome: 'Sistema', sistema: true, texto },
      null,
      true,
    );
  }

  // Rate limit por janela deslizante; excesso é ignorado, sem derrubar.
  permitir(conexao, tipo, maximo, janelaMs) {
    const agora = Date.now();
    const marcas = conexao.limites[tipo].filter((t) => agora - t < janelaMs);
    if (marcas.length >= maximo) {
      conexao.limites[tipo] = marcas;
      return false;
    }
    marcas.push(agora);
    conexao.limites[tipo] = marcas;
    return true;
  }

  // -- entrada/saída ---------------------------------------------------------

  aoEntrar(conexao, msg) {
    if (conexao.entrou) return; // duplo 'entrar' é ignorado

    if (this.jogadores().length >= MAX_JOGADORES) {
      this.enviar(conexao, {
        type: 'erro',
        mensagem: `sala cheia (máximo de ${MAX_JOGADORES} jogadores)`,
        fatal: true,
      });
      this.fechar(conexao, 1013, 'sala cheia');
      return;
    }

    conexao.personagem = sanitizarPersonagem(msg.personagem);
    conexao.nome =
      textoLimpo(msg.nome, 32) || conexao.personagem.nome.slice(0, 32) || 'Jogador';
    // Pos inicial guardada como veio (mesmo se pos.cenario difere do da sala);
    // o bemvindo.cenario é quem manda o cliente ir para o cenário da sala.
    conexao.pos = sanitizarPos(msg.pos, null, this.cenario);
    conexao.pv = sanitizarPv(msg.pv, null);

    const mestrePresente =
      this.mestreId !== null && this.conexoes.get(this.mestreId)?.entrou;
    if (msg.papel === 'mestre' && !mestrePresente) {
      conexao.papel = 'mestre';
      this.mestreId = conexao.id;
      // Reconexão do mestre já em modo espectador (opcional no 'entrar').
      conexao.espectador = msg.espectador === true;
    } else {
      conexao.papel = 'jogador';
      conexao.espectador = false;
    }

    conexao.entrou = true;
    conexao.ordem = ++this.sequencia;
    clearTimeout(conexao.timerEntrar);

    this.enviar(conexao, {
      type: 'bemvindo',
      id: conexao.id,
      papel: conexao.papel,
      espectador: conexao.espectador,
      cenario: this.cenario,
      jogadores: this.jogadores().map((c) => this.retrato(c)),
    });
    // Logo após o bemvindo: props da sala (armadilha só se for o mestre).
    this.enviarProps(conexao);
    this.transmitir({ type: 'entrou', jogador: this.retrato(conexao) }, conexao);
  }

  aoSair(conexao) {
    if (conexao.removida) return;
    conexao.removida = true;
    clearTimeout(conexao.timerEntrar);
    this.conexoes.delete(conexao.id);
    if (!conexao.entrou) return;

    const eraMestre = this.mestreId === conexao.id;
    if (eraMestre) this.mestreId = null;

    this.transmitir({ type: 'saiu', id: conexao.id, nome: conexao.nome });

    const restantes = this.jogadores();
    if (restantes.length === 0) {
      // Sala vazia se apaga: próximo uso do código começa do zero.
      this.cenario = 'taberna';
      this.mestreId = null;
      this.props.clear();
      return;
    }
    if (eraMestre) {
      const promovido = restantes[0]; // jogador mais antigo
      promovido.papel = 'mestre';
      promovido.espectador = false;
      this.mestreId = promovido.id;
      this.transmitir({
        type: 'mestre', id: promovido.id, nome: promovido.nome, espectador: false,
      });
      // O novo mestre ainda não tinha as armadilhas: lista completa p/ ele.
      this.enviarProps(promovido);
    }
  }

  // -- mensagens -------------------------------------------------------------

  aoReceber(conexao, dados) {
    if (typeof dados !== 'string') return; // binário é ignorado
    if (dados.length > MAX_MENSAGEM) {
      this.enviar(conexao, {
        type: 'erro',
        mensagem: 'mensagem grande demais',
        fatal: true,
      });
      this.fechar(conexao, 1009, 'mensagem grande demais');
      return;
    }

    let msg;
    try {
      msg = JSON.parse(dados);
    } catch {
      return; // JSON inválido é ignorado
    }
    if (!ehObjeto(msg)) return;
    // Protocolo antigo usa `type`, o do mestre deus usa `tipo`: aceita os dois.
    const tipoMsg = typeof msg.tipo === 'string' ? msg.tipo : msg.type;
    if (typeof tipoMsg !== 'string') return;

    if (tipoMsg === 'ping') {
      this.enviar(conexao, { type: 'pong' });
      return;
    }
    if (tipoMsg === 'entrar') {
      this.aoEntrar(conexao, msg);
      return;
    }
    if (!conexao.entrou) return; // resto só depois de entrar

    switch (tipoMsg) {
      case 'mover': {
        if (!this.permitir(conexao, 'mover', 25, 1000)) return;
        conexao.pos = sanitizarPos(msg, conexao.pos, this.cenario);
        this.transmitir(
          {
            type: 'moveu',
            id: conexao.id,
            x: conexao.pos.x,
            y: conexao.pos.y,
            z: conexao.pos.z,
            rot: conexao.pos.rot,
            cenario: conexao.pos.cenario,
            estado: conexao.pos.estado,
            armaGuardada: conexao.pos.armaGuardada,
          },
          conexao,
        );
        break;
      }

      case 'chat': {
        if (!this.permitir(conexao, 'chat', 6, 10_000)) return;
        const texto = textoLimpo(msg.texto, 300);
        if (!texto) return;
        // Inclui o remetente: o cliente exibe a partir do broadcast.
        this.transmitir(
          { type: 'chat', id: conexao.id, nome: conexao.nome, texto },
          conexao,
          true,
        );
        break;
      }

      case 'dado': {
        if (!this.permitir(conexao, 'dado', 10, 10_000)) return;
        const formula = typeof msg.formula === 'string' ? msg.formula : '';
        const partes = formula.match(FORMULA_DADO);
        if (!partes || !Number.isInteger(msg.resultado)) return;
        const quantidade = Number(partes[1]);
        const faces = Number(partes[2]);
        const modificador = partes[3] ? Number(partes[3]) : 0;
        const minimo = quantidade + modificador;
        const maximo = quantidade * faces + modificador;
        if (msg.resultado < minimo || msg.resultado > maximo) return;
        this.transmitir(
          {
            type: 'dado',
            id: conexao.id,
            nome: conexao.nome,
            formula,
            resultado: msg.resultado,
            detalhe: sanitizarDetalhe(msg.detalhe),
          },
          conexao,
          true,
        );
        break;
      }

      case 'cenario': {
        if (!this.permitir(conexao, 'cenario', 20, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.enviar(conexao, {
            type: 'erro',
            mensagem: 'só o mestre pode trocar o cenário',
          });
          return;
        }
        if (!CENARIOS.includes(msg.cenario)) {
          this.enviar(conexao, { type: 'erro', mensagem: 'cenário inválido' });
          return;
        }
        this.cenario = msg.cenario;
        // Todos foram para o cenário novo; a presença guardada acompanha.
        for (const jogador of this.jogadores()) jogador.pos.cenario = msg.cenario;
        this.transmitir(
          { type: 'cenario', cenario: msg.cenario, por: conexao.nome },
          conexao,
          true,
        );
        break;
      }

      case 'expressao': {
        if (!this.permitir(conexao, 'expressao', 20, 10_000)) return;
        if (!EXPRESSOES.includes(msg.expressao)) return;
        this.transmitir(
          { type: 'expressao', id: conexao.id, expressao: msg.expressao },
          conexao,
        );
        break;
      }

      case 'pv': {
        if (!this.permitir(conexao, 'pv', 50, 10_000)) return;
        conexao.pv = sanitizarPv(msg, conexao.pv);
        this.transmitir(
          { type: 'pv', id: conexao.id, atual: conexao.pv.atual, max: conexao.pv.max },
          conexao,
        );
        break;
      }

      case 'personagem': {
        if (!this.permitir(conexao, 'personagem', 20, 10_000)) return;
        conexao.personagem = sanitizarPersonagem(msg.personagem);
        const novoNome = textoLimpo(msg.nome, 32);
        if (novoNome) conexao.nome = novoNome;
        this.transmitir(
          {
            type: 'personagem',
            id: conexao.id,
            nome: conexao.nome,
            personagem: conexao.personagem,
          },
          conexao,
        );
        break;
      }

      // -- modo mestre deus (tudo abaixo é só do mestre) ---------------------

      case 'modo': {
        if (!this.permitir(conexao, 'modo', 20, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.erro(conexao, 'só o mestre pode usar o modo espectador');
          return;
        }
        if (typeof msg.espectador !== 'boolean') {
          this.erro(conexao, 'espectador deve ser true ou false');
          return;
        }
        if (conexao.espectador === msg.espectador) return; // sem mudança, sem broadcast
        conexao.espectador = msg.espectador;
        // Só pros outros: o boneco do mestre some/aparece na tela deles.
        this.transmitir(
          {
            type: 'modo', tipo: 'modo',
            id: conexao.id, nome: conexao.nome, espectador: conexao.espectador,
          },
          conexao,
        );
        break;
      }

      case 'prop-colocar': {
        // Teto alto p/ carregar uma cena salva de uma vez (até 200 props).
        if (!this.permitir(conexao, 'prop', 300, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.erro(conexao, 'só o mestre pode colocar props');
          return;
        }
        const prop = sanitizarProp(msg.prop);
        if (!prop) {
          this.erro(conexao, 'prop inválido');
          return;
        }
        const anterior = this.props.get(prop.id);
        if (!anterior && this.props.size >= MAX_PROPS) {
          this.erro(conexao, `limite de ${MAX_PROPS} props por sala`);
          return;
        }
        this.props.set(prop.id, prop); // id duplicado substitui (mover/editar)
        if (prop.tipo === 'armadilha') {
          // Jogadores nunca recebem armadilha; se o prop era visível e virou
          // armadilha, eles recebem o apagado p/ sumir da tela deles.
          if (anterior && anterior.tipo !== 'armadilha') {
            for (const jogador of this.jogadores()) {
              if (jogador.id !== this.mestreId) {
                this.enviar(jogador, {
                  type: 'prop-apagado', tipo: 'prop-apagado', id: prop.id,
                });
              }
            }
          }
          this.transmitirProp(
            { type: 'prop-colocado', tipo: 'prop-colocado', prop }, true,
          );
        } else {
          this.transmitirProp({ type: 'prop-colocado', tipo: 'prop-colocado', prop });
        }
        break;
      }

      case 'prop-apagar': {
        if (!this.permitir(conexao, 'prop', 300, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.erro(conexao, 'só o mestre pode apagar props');
          return;
        }
        if (typeof msg.id !== 'string' || !ID_PROP.test(msg.id)) {
          this.erro(conexao, 'id de prop inválido');
          return;
        }
        const prop = this.props.get(msg.id);
        if (!prop) return; // já não existe: nada a apagar nem a anunciar
        this.props.delete(msg.id);
        this.transmitirProp(
          { type: 'prop-apagado', tipo: 'prop-apagado', id: msg.id },
          prop.tipo === 'armadilha',
        );
        break;
      }

      case 'props-limpar': {
        if (!this.permitir(conexao, 'prop', 300, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.erro(conexao, 'só o mestre pode limpar os props');
          return;
        }
        this.props.clear();
        this.transmitirProp({ type: 'props-limpos', tipo: 'props-limpos' });
        break;
      }

      case 'acao-jogador': {
        if (!this.permitir(conexao, 'acao', 60, 10_000)) return;
        if (conexao.papel !== 'mestre') {
          this.erro(conexao, 'só o mestre pode aplicar ações em jogadores');
          return;
        }
        if (!ACOES_JOGADOR.includes(msg.acao)) {
          this.erro(conexao, 'ação inválida');
          return;
        }
        const acao = msg.acao;

        // Valor: obrigatório e finito p/ dano/cura/xp, clampado à faixa.
        let valor;
        if (acao === 'dano' || acao === 'cura' || acao === 'xp') {
          if (typeof msg.valor !== 'number' || !Number.isFinite(msg.valor)) {
            this.erro(conexao, 'valor inválido');
            return;
          }
          valor = numeroLimitado(msg.valor, 1, acao === 'xp' ? 100_000 : 999, 1, true);
        }

        // Pos: obrigatória p/ teleportes, clampada e com cenário da whitelist.
        let pos;
        if (acao === 'teleportar' || acao === 'teleportar-todos') {
          pos = sanitizarPosTeleporte(msg.pos, this.cenario);
          if (!pos) {
            this.erro(conexao, 'posição de teleporte inválida');
            return;
          }
        }

        const montarAcao = (alvoId) => {
          const mensagem = {
            type: 'acao', tipo: 'acao', acao, de: conexao.nome, alvo: alvoId,
          };
          if (valor !== undefined) mensagem.valor = valor;
          if (pos !== undefined) mensagem.pos = pos;
          return mensagem;
        };

        if (acao === 'teleportar-todos') {
          // Alvo é ignorado; vai pra todos menos o mestre. O cenário da sala
          // acompanha (quem entrar depois já cai no cenário do grupo).
          this.cenario = pos.cenario;
          for (const jogador of this.jogadores()) {
            jogador.pos.cenario = pos.cenario;
            if (jogador.id === conexao.id) continue;
            jogador.pos.x = pos.x;
            jogador.pos.y = pos.y;
            jogador.pos.z = pos.z;
            jogador.pos.rot = pos.rot;
            this.enviar(jogador, montarAcao(jogador.id));
          }
          this.anunciar(`🌀 O mestre ${conexao.nome} teleportou o grupo para ${pos.cenario}.`);
          break;
        }

        const alvo = typeof msg.alvo === 'string'
          ? this.conexoes.get(msg.alvo)
          : undefined;
        if (!alvo || !alvo.entrou) {
          this.erro(conexao, 'jogador alvo não encontrado');
          return;
        }
        if (acao === 'teleportar') {
          alvo.pos.x = pos.x;
          alvo.pos.y = pos.y;
          alvo.pos.z = pos.z;
          alvo.pos.rot = pos.rot;
          alvo.pos.cenario = pos.cenario;
        }
        this.enviar(alvo, montarAcao(alvo.id));
        // Anúncio só onde faz sentido; dano/cura/curar-tudo não viram spam.
        if (acao === 'xp') {
          this.anunciar(`⭐ ${alvo.nome} recebeu ${valor} XP do mestre ${conexao.nome}.`);
        }
        break;
      }

      default:
        break; // tipo desconhecido é ignorado
    }
  }
}
