// worker-mesa.js — servidor multiplayer da Mesa de RPG 3D (Cloudflare Worker + Durable Objects).
//
// Rotas:
//   /api/sala/<CODIGO>/ws  -> WebSocket da sala <CODIGO> (6 chars [A-Z0-9]), um Durable Object por sala.
//   qualquer outra rota     -> assets estáticos (env.ASSETS.fetch).
//
// Estado da sala é efêmero, só em memória do Durable Object: nada é gravado em
// storage e sala vazia volta ao estado inicial (cenário 'taberna', sem mestre).
// WebSocket clássico (accept() + addEventListener), sem Hibernation API: a
// presença vive em memória e a sala é pequena/curta, então hibernar só
// adicionaria reconstrução de estado via attachments sem ganho real aqui.

const CENARIOS = ['taberna', 'floresta', 'ilha', 'navio', 'caverna', 'cidade'];
const EXPRESSOES = ['neutro', 'feliz', 'surpresa', 'bravo', 'piscar'];
const ESTADOS = ['parado', 'andar', 'correr', 'pular'];
const ATRIBUTOS = ['FOR', 'DES', 'CON', 'INT', 'SAB', 'CAR'];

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
      personagem: null,
      pos: null,
      pv: null,
      limites: { mover: [], chat: [], dado: [], expressao: [], pv: [], personagem: [], cenario: [] },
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
      personagem: conexao.personagem,
      pos: conexao.pos,
      pv: conexao.pv,
    };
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
    } else {
      conexao.papel = 'jogador';
    }

    conexao.entrou = true;
    conexao.ordem = ++this.sequencia;
    clearTimeout(conexao.timerEntrar);

    this.enviar(conexao, {
      type: 'bemvindo',
      id: conexao.id,
      papel: conexao.papel,
      cenario: this.cenario,
      jogadores: this.jogadores().map((c) => this.retrato(c)),
    });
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
      return;
    }
    if (eraMestre) {
      const promovido = restantes[0]; // jogador mais antigo
      promovido.papel = 'mestre';
      this.mestreId = promovido.id;
      this.transmitir({ type: 'mestre', id: promovido.id, nome: promovido.nome });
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
    if (!ehObjeto(msg) || typeof msg.type !== 'string') return;

    if (msg.type === 'ping') {
      this.enviar(conexao, { type: 'pong' });
      return;
    }
    if (msg.type === 'entrar') {
      this.aoEntrar(conexao, msg);
      return;
    }
    if (!conexao.entrou) return; // resto só depois de entrar

    switch (msg.type) {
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

      default:
        break; // tipo desconhecido é ignorado
    }
  }
}
