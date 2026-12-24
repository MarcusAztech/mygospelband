import { traduzirDaLideranca } from './lideranca.js';
import type { RodadaPalavras } from '@mgb/contratos';
import type { FastifyInstance } from 'fastify';
import { DICIONARIO } from '../conteudo/dicionario.js';
import { AULAS } from './aulas.js';
import { MENSAGENS } from './mensagens.js';
import { TREINOS } from './treinos.js';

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
const MODELOS_DE_TREINO = modelos({ ...TREINOS, ...AULAS });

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

/** Rotas de treino e prática: perguntas, explicações e motivos saem daqui. */
const DE_TREINO = new Set([
  '/v1/treino-do-dia', '/v1/conquistas', '/v1/praticas/pontos', '/v1/praticas-livres', '/v1/praticas-livres/evolucao', '/v1/graus', '/v1/batidas',
  '/v1/escalas', '/v1/trocas-de-acordes', '/v1/dedilhado', '/v1/aquecimento', '/v1/vozes', '/v1/pulso',
  ...['ouvido', 'ritmo', 'eco', 'puxar', 'compasso', 'palavras', 'leitura', 'frases', 'intervalos', 'tonica', 'decorar', 'numeros', 'cifra', 'tom', 'inversoes', 'ligar-acordes']
    .map((r) => `/v1/${r}/rodada`),
  '/v1/igrejas/:igrejaId/cultos/:cultoId/musicas/:musicaId/treino', '/v1/igrejas/:igrejaId/musicas/:musicaId/batidas',
]);

/** Uma frase de treino. A parte que muda também é traduzida, menos a que vai entre aspas (nome de música). */
export function traduzirFrase(texto: string, coluna: 0 | 1): string {
  const exata = (t: string) => (Object.hasOwn(TREINOS, t) ? TREINOS[t]![coluna] : Object.hasOwn(AULAS, t) ? AULAS[t]![coluna] : undefined);
  const direta = exata(texto);
  if (direta !== undefined) return direta;
  // "meio tom" no meio da frase é o mesmo "Meio tom" da lista.
  const maiuscula = texto[0]?.toUpperCase() === texto[0] ? undefined : exata(texto[0]!.toUpperCase() + texto.slice(1));
  if (maiuscula !== undefined) return maiuscula[0]!.toLowerCase() + maiuscula.slice(1);
  for (const { chave, padrao } of MODELOS_DE_TREINO) {
    const partes = padrao.exec(texto);
    if (!partes) continue;
    const vaos = [...chave.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1]));
    return exata(chave)!.replace(/\{(\d)\}/g, (_, n: string) => {
      const parte = partes[vaos.indexOf(Number(n)) + 1] ?? '';
      if (!chave.includes(`"{${n}}"`)) return traduzirFrase(parte, coluna);
      return Object.hasOwn(AULAS, parte) ? AULAS[parte]![coluna] : parte;
    });
  }
  return texto;
}

/** A lacuna das palavras tem de esconder a palavra no idioma em que a explicação sai. */
export function traduzirPalavras(rodada: RodadaPalavras, coluna: 0 | 1): RodadaPalavras {
  const em = (t: string) => traduzirFrase(t, coluna);
  return {
    ...rodada,
    perguntas: rodada.perguntas.map((p) => {
      const verbete = DICIONARIO.find((t) => t.id === p.termoId);
      if (!verbete) return p;
      const nomes = [verbete.termo, ...verbete.outros].map((n) => em(n).replace(/ \(.*\)$/, '')).sort((a, b) => b.length - a.length)
        .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const palavra = new RegExp(`(?<![\\p{L}\\p{N}])(?:${nomes.join('|')})(?:es|s)?(?![\\p{L}\\p{N}])`, 'giu');
      return {
        ...p, texto: em(verbete.texto).replace(palavra, '___'),
        opcoes: p.opcoes.map((o) => ({ ...o, rotulo: em(o.rotulo) })), explicacao: `${em(verbete.termo)}. ${em(verbete.texto)}`,
      };
    }),
  };
}

/** Traduz uma cópia da resposta de treino. Ficam de fora o nome da música e o que a pessoa escreveu. */
export function traduzirTreino(valor: unknown, coluna: 0 | 1): unknown {
  // Uma palavra só, em minúscula, é código ("ouvido", "bumbo"): o app compara com ela.
  if (typeof valor === 'string') return /\s/.test(valor) || valor.charAt(0) !== valor.charAt(0).toLowerCase() ? traduzirFrase(valor, coluna) : valor;
  if (Array.isArray(valor)) return valor.map((v) => traduzirTreino(v, coluna));
  if (!valor || typeof valor !== 'object' || valor instanceof Date) return valor;
  const deMusica = 'musicaId' in valor;
  return Object.fromEntries(Object.entries(valor).map(([chave, v]) =>
    [chave, chave === 'musica' || (deMusica && chave === 'titulo') ? v : traduzirTreino(v, coluna)]));
}

/** Listas da liderança montadas pela API: cuidado, cobertura, indicadores e sugestão de escala. */
const DE_LIDERANCA = new Set([
  '/v1/igrejas/:igrejaId/ministerios/:ministerioId/cuidado', '/v1/igrejas/:igrejaId/ministerios/:ministerioId/cobertura',
  '/v1/igrejas/:igrejaId/ministerios/:ministerioId/indicadores', '/v1/igrejas/:igrejaId/cultos/:cultoId/sugestao',
  '/v1/igrejas/:igrejaId/cultos/:cultoId/substitutos',
]);

/** Só as frases (`frase`, `motivo`, `destaques`); nomes e o resto ficam como estão. */
export function traduzirLideranca(valor: unknown, coluna: 0 | 1): unknown {
  if (Array.isArray(valor)) return valor.map((v) => traduzirLideranca(v, coluna));
  if (!valor || typeof valor !== 'object' || valor instanceof Date) return valor;
  return Object.fromEntries(Object.entries(valor).map(([chave, v]) => {
    if ((chave === 'frase' || chave === 'motivo') && typeof v === 'string') return [chave, traduzirDaLideranca(v, coluna)];
    if (chave === 'destaques' && Array.isArray(v)) return [chave, v.map((x) => traduzirDaLideranca(String(x), coluna))];
    return [chave, traduzirLideranca(v, coluna)];
  }));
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
    const rota = req.routeOptions.url ?? '';
    if (!campo && rota === '/v1/palavras/rodada') return traduzirPalavras(corpo as RodadaPalavras, coluna);
    if (!campo && DE_LIDERANCA.has(rota)) return traduzirLideranca(corpo, coluna);
    if (!campo) return DE_TREINO.has(rota) ? traduzirTreino(corpo, coluna) : traduzirAulas(corpo, coluna, SO_AULA.has(rota));
    const texto = c[campo];
    return typeof texto === 'string' ? { ...c, [campo]: traduzir(texto, idioma) } : corpo;
  });
}
