import type { FastifyInstance } from 'fastify';
import { MENSAGENS } from './mensagens.js';

/* A API escreve em português; na saída, troca a mensagem pela do idioma que o app pede no `Accept-Language`. */

const COLUNA: Record<string, 0 | 1> = { es: 0, en: 1 };

/** Mensagens com parte que muda, da mais específica para a mais geral. */
const MODELOS = Object.keys(MENSAGENS)
  .filter((t) => /\{\d\}/.test(t))
  .sort((a, b) => b.length - a.length)
  .map((chave) => ({
    chave,
    padrao: new RegExp(`^${chave.split(/\{\d\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`),
  }));

/** Sem tradução, ou pedindo outro idioma, fica o texto em português. */
export function traduzir(texto: string, idioma: string | undefined): string {
  const coluna = COLUNA[idioma?.slice(0, 2).toLowerCase() ?? ''];
  if (coluna === undefined) return texto;
  const exata = Object.hasOwn(MENSAGENS, texto) ? MENSAGENS[texto] : undefined;
  if (exata) return exata[coluna];
  for (const { chave, padrao } of MODELOS) {
    const partes = padrao.exec(texto);
    if (partes) return MENSAGENS[chave]![coluna].replace(/\{(\d)\}/g, (_, i: string) => partes[Number(i) + 1] ?? '');
  }
  return texto;
}

/** Só as frases que a própria API escreve: a `mensagem` de um erro e o `motivo` de não poder contar como foi. */
export function traduzirRespostas(app: FastifyInstance): void {
  app.addHook('preSerialization', async (req, _res, corpo: unknown) => {
    const idioma = req.headers['accept-language'];
    if (!idioma || !corpo || typeof corpo !== 'object') return corpo;
    const c = corpo as Record<string, unknown>;
    const campo = 'erro' in c ? 'mensagem' : 'podeContar' in c ? 'motivo' : null;
    const texto = campo && c[campo];
    return campo && typeof texto === 'string' ? { ...c, [campo]: traduzir(texto, idioma) } : corpo;
  });
}
