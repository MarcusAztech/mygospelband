import type { FastifyInstance } from 'fastify';
import { AULAS } from './aulas.js';
import { MENSAGENS } from './mensagens.js';

/* A API escreve em português; na saída, troca a mensagem pela do idioma que o app pede no `Accept-Language`. */

const COLUNA: Record<string, 0 | 1> = { es: 0, en: 1 };

/** Mensagens com parte que muda, da mais específica para a mais geral. */
const modelos = (frases: Record<string, unknown>) => Object.keys(frases)
  .filter((t) => /\{\d\}/.test(t))
  .sort((a, b) => b.length - a.length)
  .map((chave) => ({
    chave,
    padrao: new RegExp(`^${chave.split(/\{\d\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`),
  }));
const MODELOS = modelos(MENSAGENS);
const MODELOS_DE_AULA = modelos(AULAS);

const colunaDe = (idioma: string | undefined) => COLUNA[idioma?.slice(0, 2).toLowerCase() ?? ''];

/** Sem tradução, ou pedindo outro idioma, fica o texto em português. */
export function traduzir(texto: string, idioma: string | undefined): string {
  const coluna = colunaDe(idioma);
  if (coluna === undefined) return texto;
  const exata = Object.hasOwn(MENSAGENS, texto) ? MENSAGENS[texto] : undefined;
  if (exata) return exata[coluna];
  for (const { chave, padrao } of MODELOS) {
    const partes = padrao.exec(texto);
    if (partes) return MENSAGENS[chave]![coluna].replace(/\{(\d)\}/g, (_, i: string) => partes[Number(i) + 1] ?? '');
  }
  return texto;
}

/** Rotas em que tudo o que vem escrito é conteúdo de aula ou do dicionário. */
const SO_AULA = new Set(['/v1/trilhas', '/v1/aulas/:aulaId', '/v1/nivelamentos/prova/:instrumento', '/v1/revisao-rapida', '/v1/dicionario']);
const CAMPOS_DA_AULA = new Set(['titulo', 'descricao', 'teoria', 'dica', 'instrucao', 'motivo', 'nome', 'termo', 'outros', 'texto', 'legenda']);

/**
 * Traduz o texto das aulas numa cópia da resposta. Fora das rotas de aula, só o título e o motivo de um
 * item que aponta para uma aula (`aulaId`): o resto pode ser texto que alguém da igreja escreveu.
 */
export function traduzirAulas(valor: unknown, coluna: 0 | 1, tudo: boolean): unknown {
  if (Array.isArray(valor)) return valor.map((v) => traduzirAulas(v, coluna, tudo));
  if (!valor || typeof valor !== 'object' || valor instanceof Date) return valor;
  const deAula = tudo || 'aulaId' in valor;
  const frase = (texto: string) => (Object.hasOwn(AULAS, texto) ? AULAS[texto]![coluna] : texto);
  return Object.fromEntries(Object.entries(valor).map(([chave, v]) => {
    if (!deAula || !CAMPOS_DA_AULA.has(chave)) return [chave, traduzirAulas(v, coluna, tudo)];
    if (typeof v === 'string') return [chave, Object.hasOwn(AULAS, v) ? frase(v) : traduzirModelo(v, coluna)];
    return [chave, Array.isArray(v) ? v.map((x) => (typeof x === 'string' ? frase(x) : traduzirAulas(x, coluna, tudo))) : traduzirAulas(v, coluna, tudo)];
  }));
}

/** "Esta música tem {0}.": o motivo montado com dados da música. */
function traduzirModelo(texto: string, coluna: 0 | 1): string {
  for (const { chave, padrao } of MODELOS_DE_AULA) {
    const partes = padrao.exec(texto);
    if (partes) return AULAS[chave]![coluna].replace('{0}', partes[1]!.replace(/ e (?=[^ ]+$)/, coluna === 0 ? ' y ' : ' and '));
  }
  return texto;
}

/**
 * Só o que a própria API escreve: a `mensagem` de um erro, o `motivo` de não poder contar como foi e o texto
 * das aulas.
 */
export function traduzirRespostas(app: FastifyInstance): void {
  app.addHook('preSerialization', async (req, _res, corpo: unknown) => {
    const idioma = req.headers['accept-language'];
    const coluna = colunaDe(idioma);
    if (coluna === undefined || !corpo || typeof corpo !== 'object') return corpo;
    const c = corpo as Record<string, unknown>;
    const campo = 'erro' in c ? 'mensagem' : 'podeContar' in c ? 'motivo' : null;
    if (!campo) return traduzirAulas(corpo, coluna, SO_AULA.has(req.routeOptions.url ?? ''));
    const texto = c[campo];
    return typeof texto === 'string' ? { ...c, [campo]: traduzir(texto, idioma) } : corpo;
  });
}
