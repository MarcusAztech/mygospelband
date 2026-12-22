import { COMANDOS, VERSAO, type Alvo, type Comando, type Mensagem, type NomeComando, type Origem } from './mensagens.js';

/** MIDI 1.0. Canais contados de 1 a 16, como nos manuais. */
const CANAL_CORDAS = 1;
const CANAL_TECLADO = 8;
const CANAL_BATERIA = 10;
const CANAL_DO_ALVO: Record<Alvo, number> = { 'mao-direita': 11, 'mao-esquerda': 12, caixinha: 13 };
const CORDAS = 6;
/** Alcance do bend em cada corda, o padrão do MPE. */
const BEND_SEMITONS = 48;
const CENTRO = 8192;

/**
 * SysEx: F0 · 7D · "MGB" · versão · código · dados em JSON · F7.
 * O 7D é o id livre para protótipos e não pode ir em produto vendido. Como qualquer um pode usá-lo, "MGB" confirma que é nosso.
 */
const CABECALHO = [0xf0, 0x7d, 0x4d, 0x47, 0x42];
const CODIGO: Record<NomeComando, number> = {
  ola: 0x01, placas: 0x02, estado: 0x03, vida: 0x04, relogio: 0x05,
  'calibrar-tecla': 0x10, 'calibrar-batida': 0x11, 'calibrar-corda': 0x12,
  andamento: 0x20, roteiro: 0x21,
};
const ACAO = { pulso: 0xf8, inicio: 0xfa, continua: 0xfb, parada: 0xfc } as const;

const canalDaOrigem = (o: Origem) => o.instrumento === 'corda' ? CANAL_CORDAS + o.corda : o.instrumento === 'teclado' ? CANAL_TECLADO : CANAL_BATERIA;
const origemDoCanal = (canal: number): Origem | null =>
  canal > CANAL_CORDAS && canal <= CANAL_CORDAS + CORDAS ? { instrumento: 'corda', corda: canal - CANAL_CORDAS }
    : canal === CANAL_TECLADO ? { instrumento: 'teclado' }
      : canal === CANAL_BATERIA ? { instrumento: 'bateria' } : null;
const alvoDoCanal = (canal: number) => (Object.keys(CANAL_DO_ALVO) as Alvo[]).find((a) => CANAL_DO_ALVO[a] === canal) ?? null;

const msg = (status: number, canal: number, a: number, b: number) => [status | (canal - 1), a & 0x7f, b & 0x7f];

/** Avisa que há um canal por corda (MPE Configuration Message). O módulo manda ao ligar. */
export const configurarCordas = (cordas = CORDAS): Uint8Array[] =>
  [[101, 0], [100, 6], [6, cordas]].map(([controle, valor]) => Uint8Array.from(msg(0xb0, CANAL_CORDAS, controle!, valor!)));

function sysex({ nome, dados }: Comando): number[] {
  // SysEx só leva 7 bits por byte: acento vira \u00e1, que o JSON já entende.
  const texto = JSON.stringify(dados).replace(/[\u007f-\uffff]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
  return [...CABECALHO, VERSAO, CODIGO[nome], ...[...texto].map((c) => c.charCodeAt(0)), 0xf7];
}

/** Bytes de uma mensagem MIDI completa. */
export function escrever(m: Mensagem): Uint8Array {
  const bytes = (): number[] => {
    switch (m.tipo) {
      case 'toca': return msg(0x90, canalDaOrigem(m.origem), m.nota, m.forca);
      case 'solta': return msg(0x80, canalDaOrigem(m.origem), m.nota, 0);
      case 'acende': return msg(0x90, CANAL_DO_ALVO[m.alvo], m.nota, m.forca);
      case 'apaga': return msg(0x80, CANAL_DO_ALVO[m.alvo], m.nota, 0);
      case 'apaga-tudo': return msg(0xb0, CANAL_DO_ALVO[m.alvo], 123, 0);
      case 'bend': {
        const v = Math.min(16383, Math.max(0, CENTRO + Math.round((m.semitons / BEND_SEMITONS) * CENTRO)));
        return msg(0xe0, CANAL_CORDAS + m.corda, v & 0x7f, v >> 7);
      }
      case 'relogio': return [ACAO[m.acao]];
      case 'posicao': return [0xf2, m.semicolcheias & 0x7f, (m.semicolcheias >> 7) & 0x7f];
      case 'comando': return sysex(m);
    }
  };
  return Uint8Array.from(bytes());
}

function lerSysex(b: ArrayLike<number>): Mensagem | null {
  if (CABECALHO.some((x, i) => b[i] !== x) || b[b.length - 1] !== 0xf7) return null;
  // A versão não barra: quem não conhece um comando o ignora, e campo novo é descartado.
  const nome = (Object.keys(CODIGO) as NomeComando[]).find((n) => CODIGO[n] === b[CABECALHO.length + 1]);
  if (!nome) return null;
  try {
    const texto = Array.from(b).slice(CABECALHO.length + 2, -1).map((x) => String.fromCharCode(x)).join('');
    const lido = COMANDOS[nome].safeParse(JSON.parse(texto));
    return lido.success ? { tipo: 'comando', nome, dados: lido.data } as Comando : null;
  } catch { return null; }
}

/** Lê uma mensagem MIDI completa. Devolve null para o que o protocolo não usa. */
export function ler(b: ArrayLike<number>): Mensagem | null {
  const [status = 0, a = 0, c = 0] = [b[0], b[1], b[2]];
  if (status === 0xf0) return lerSysex(b);
  if (status === 0xf2) return b.length < 3 ? null : { tipo: 'posicao', semicolcheias: a | (c << 7) };
  const acao = (Object.keys(ACAO) as (keyof typeof ACAO)[]).find((x) => ACAO[x] === status);
  if (acao) return { tipo: 'relogio', acao };
  if (status < 0x80 || status >= 0xf0 || b.length < 3) return null;

  const comando = status & 0xf0;
  const canal = (status & 0x0f) + 1;
  const origem = origemDoCanal(canal);
  const alvo = alvoDoCanal(canal);
  // Note On com força zero é o jeito antigo de soltar a nota.
  if (comando === 0x90 && c > 0) return origem ? { tipo: 'toca', origem, nota: a, forca: c } : alvo && { tipo: 'acende', alvo, nota: a, forca: c };
  if (comando === 0x80 || comando === 0x90) return origem ? { tipo: 'solta', origem, nota: a } : alvo && { tipo: 'apaga', alvo, nota: a };
  if (comando === 0xe0 && origem?.instrumento === 'corda') return { tipo: 'bend', corda: origem.corda, semitons: (((a | (c << 7)) - CENTRO) / CENTRO) * BEND_SEMITONS };
  if (comando === 0xb0 && a === 123 && alvo) return { tipo: 'apaga-tudo', alvo };
  return null;
}
