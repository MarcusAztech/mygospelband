import { z } from 'zod';
import { Tom } from './musicas.js';

/**
 * Letra com cifra que a própria igreja escreveu ou colou. Fica só no banco dela: não vai para a comunidade,
 * não aparece para outra igreja e pode ser retirada a pedido de quem tem o direito.
 */

export const OrigemLetra = z.enum(['composicao_propria', 'dominio_publico', 'autorizada', 'licenca']);
export type OrigemLetra = z.infer<typeof OrigemLetra>;

export const SalvarLetra = z.object({
  conteudo: z.string().max(20_000).transform((t) => t.replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').replace(/^\n+|\n+$/g, ''))
    .refine((t) => t.length > 0, { message: 'Escreva a letra.' }),
  /** Tom em que a cifra foi escrita. Sem ele, o app mostra os acordes como estão. */
  tom: Tom.nullable().default(null),
  origem: OrigemLetra,
  /** Quem compôs, quem autorizou ou qual licença a igreja tem. */
  detalheOrigem: z.string().trim().min(3).max(300),
  /** Quem salva declara que a igreja pode usar esta letra. */
  declaro: z.literal(true),
});
export type SalvarLetra = z.input<typeof SalvarLetra>;

export const Letra = z.object({
  versaoId: z.uuid(),
  musicaId: z.uuid(),
  /** Nulo quando foi retirada. */
  conteudo: z.string().nullable(),
  tom: z.string().nullable(),
  origem: OrigemLetra,
  detalheOrigem: z.string(),
  /** Retirada a pedido de quem tem o direito: a igreja não consegue salvar de novo nesta versão. */
  retirada: z.object({ em: z.string(), motivo: z.string() }).nullable(),
  /** Só nas letras do culto: partes que o mapa da versão não conhece, e por isso a letra não seguiu o arranjo do encontro. */
  foraDoArranjo: z.array(z.string()).optional(),
});
export type Letra = z.infer<typeof Letra>;
export const ListaLetras = z.object({ itens: z.array(Letra) });
export type ListaLetras = z.infer<typeof ListaLetras>;
/** Versões que já têm letra, cifra ou partitura, mesmo a que foi retirada: essa não volta. Sem o texto. */
export const VersoesComLetra = z.object({
  versoes: z.array(z.uuid()),
  /** Destas, as que têm só a letra: falta a cifra, e não há partitura. */
  semAcordes: z.array(z.uuid()),
});
export type VersoesComLetra = z.infer<typeof VersoesComLetra>;
/** Todas as letras da igreja, em páginas. `depois` vai no próximo pedido; nulo = acabou. */
export const PaginaLetras = ListaLetras.extend({ depois: z.uuid().nullable() });
export type PaginaLetras = z.infer<typeof PaginaLetras>;

/** Como a letra estava antes de uma mudança. */
export const LetraAnterior = z.object({ id: z.uuid(), conteudo: z.string(), tom: z.string().nullable(), salvaEm: z.string(), por: z.string().nullable() });
export type LetraAnterior = z.infer<typeof LetraAnterior>;
export const ListaLetrasAnteriores = z.object({ itens: z.array(LetraAnterior) });

/** Música achada por um pedaço da letra: `trecho` é a linha em que ele começa, sem os acordes. */
export const AchadaNaLetra = z.object({ musicaId: z.uuid(), versaoId: z.uuid(), trecho: z.string() });
export type AchadaNaLetra = z.infer<typeof AchadaNaLetra>;
export const ListaAchadasNaLetra = z.object({ itens: z.array(AchadaNaLetra) });
/** Menos letras que isso acharia quase todas as músicas. */
export const MINIMO_TRECHO_LETRA = 4;

// ---------- Pedido de retirada (quem tem o direito não precisa de conta) ----------

export const PedirRetirada = z.object({
  nome: z.string().trim().min(3).max(160),
  email: z.email().max(200),
  vinculo: z.enum(['titular', 'representante']),
  obra: z.string().trim().min(2).max(160),
  autores: z.string().trim().min(2).max(300),
  descricao: z.string().trim().min(10).max(2000),
  /** Declara que as informações são verdadeiras. */
  declaro: z.literal(true),
});
export type PedirRetirada = z.infer<typeof PedirRetirada>;

export const PedidoRetirada = PedirRetirada.omit({ declaro: true }).extend({ id: z.uuid(), criadoEm: z.string() });
export type PedidoRetirada = z.infer<typeof PedidoRetirada>;
export const ListaPedidosRetirada = z.object({ itens: z.array(PedidoRetirada) });

/** O que o revisor vê para decidir. O texto da letra e o arquivo da partitura nunca aparecem para ele. */
export const LetraEncontrada = z.object({
  versaoId: z.uuid(), titulo: z.string(), autores: z.array(z.string()), versao: z.string(), interprete: z.string().nullable(),
  igreja: z.string(), letra: z.boolean(), partituras: z.number().int(), detalheOrigem: z.string(),
});
export type LetraEncontrada = z.infer<typeof LetraEncontrada>;
export const ListaLetrasEncontradas = z.object({ itens: z.array(LetraEncontrada) });

export const DecidirRetirada = z.object({
  /** Versões que perdem a letra e as partituras. Vazio = o pedido foi conferido e nada saiu. */
  versoes: z.array(z.uuid()).max(500),
  /** Por que decidiu assim; a igreja vê isto na letra retirada. */
  motivo: z.string().trim().min(3).max(300),
});
export type DecidirRetirada = z.infer<typeof DecidirRetirada>;

// ---------- Leitura da cifra ----------

const ACORDE = /^\(?([A-G](?:#|b)?)((?:maj|min|dim|aug|sus|add|m|M|[0-9]|#|b|\+|-|º|°|ø|[(),])*)(?:\/([A-G](?:#|b)?))?\)?$/;
/** Sinais que aparecem na linha dos acordes sem ser acorde: compasso, repetição, "2x". */
const SINAL = /^(?:\||\|\||%|-|\d+x|x\d+|\.\.\.|\(\d+x\))$/i;

export const ehAcorde = (t: string) => ACORDE.test(t);

export interface Trecho { acorde: string | null; texto: string }
export type LinhaLetra =
  | { tipo: 'secao'; nome: string }
  | { tipo: 'vazia' }
  /** Cada palavra não se quebra no meio; pode ter mais de um acorde. */
  | { tipo: 'verso'; palavras: Trecho[][] };

export function ehLinhaDeAcordes(linha: string): boolean {
  const partes = linha.trim().split(/\s+/);
  return partes.some(ehAcorde) && partes.every((p) => ehAcorde(p) || SINAL.test(p));
}

/** Junta os trechos em palavras, para a tela quebrar a linha entre elas com o acorde no lugar certo. */
function emPalavras(trechos: Trecho[]): Trecho[][] {
  const palavras: Trecho[][] = [];
  let aberta = false;
  for (const t of trechos) {
    // Cada pedaço leva junto o espaço que vem depois dele.
    const pedacos = t.texto.match(/\s*\S+\s*|\s+/g) ?? [''];
    pedacos.forEach((texto, i) => {
      const novo = { acorde: i === 0 ? t.acorde : null, texto };
      if (aberta && !/^\s/.test(texto)) palavras.at(-1)!.push(novo);
      else palavras.push([novo]);
      aberta = texto !== '' && !/\s$/.test(texto);
    });
  }
  return palavras;
}

/** Acordes numa linha e letra na de baixo: a coluna do acorde diz em que sílaba ele cai. */
function juntar(acordes: string, letra: string): Trecho[] {
  const marcas = [...acordes.matchAll(/\S+/g)].map((m) => ({ em: m.index, acorde: m[0] }));
  const trechos: Trecho[] = [];
  if (marcas[0]!.em > 0 && letra.slice(0, marcas[0]!.em)) trechos.push({ acorde: null, texto: letra.slice(0, marcas[0]!.em) });
  marcas.forEach((m, i) => {
    const texto = letra.slice(m.em, marcas[i + 1]?.em);
    trechos.push({ acorde: m.acorde, texto: texto || ' ' });
  });
  return trechos;
}

/** "Quão [G]grande" → trechos com o acorde antes da sílaba. */
function comColchetes(linha: string): Trecho[] {
  const trechos: Trecho[] = [];
  let acorde: string | null = null;
  let texto = '';
  for (const p of linha.split(/(\[[^\]]+\])/)) {
    const dentro = /^\[([^\]]+)\]$/.exec(p)?.[1]?.trim();
    if (dentro && ehAcorde(dentro)) {
      if (acorde || texto) trechos.push({ acorde, texto: texto || ' ' });
      acorde = dentro;
      texto = '';
    } else texto += p;
  }
  trechos.push({ acorde, texto: texto || ' ' });
  return trechos;
}

/** Entende os dois jeitos comuns: acordes na linha de cima ou entre colchetes. "[Refrão]" sozinho é o nome da parte. */
export function lerLetra(conteudo: string): LinhaLetra[] {
  const linhas = conteudo.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const saida: LinhaLetra[] = [];
  for (let i = 0; i < linhas.length; i += 1) {
    const linha = linhas[i]!;
    const nome = /^\s*\[([^\]]+)\]\s*$/.exec(linha)?.[1]?.trim();
    if (!linha.trim()) saida.push({ tipo: 'vazia' });
    else if (nome && !ehAcorde(nome)) saida.push({ tipo: 'secao', nome });
    else if (ehLinhaDeAcordes(linha)) {
      const abaixo = linhas[i + 1] ?? '';
      const temLetra = abaixo.trim() !== '' && !ehLinhaDeAcordes(abaixo) && !/\[[^\]]+\]/.test(abaixo);
      saida.push({ tipo: 'verso', palavras: emPalavras(juntar(linha, temLetra ? abaixo : '')) });
      if (temLetra) i += 1;
    } else saida.push({ tipo: 'verso', palavras: emPalavras(comColchetes(linha)) });
  }
  return saida;
}

/** A letra tem algum acorde? A que veio do programa de projeção não tem. */
export const temAcordes = (conteudo: string): boolean =>
  lerLetra(conteudo).some((l) => l.tipo === 'verso' && l.palavras.some((p) => p.some((t) => !!t.acorde && ehAcorde(t.acorde))));

const SUSTENIDOS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const BEMOIS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Tons que se escrevem com bemol. */
const TONS_COM_BEMOL = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

/** Move o acorde e o baixo, escrevendo as notas do jeito do tom de chegada. O que não é acorde volta igual. */
export function transporAcorde(acorde: string, semitons: number, tomDeChegada: string | null): string {
  if (!semitons || !ehAcorde(acorde)) return acorde;
  const nomes = TONS_COM_BEMOL.has(tomDeChegada ?? '') ? BEMOIS : SUSTENIDOS;
  const mover = (nota: string) => {
    const i = nota.endsWith('b') ? BEMOIS.indexOf(nota) : SUSTENIDOS.indexOf(nota);
    // Cb, Fb, E# e B#: raros, mas existem.
    const base = i >= 0 ? i : { Cb: 11, Fb: 4, 'E#': 5, 'B#': 0 }[nota]!;
    return nomes[(((base + semitons) % 12) + 12) % 12]!;
  };
  const [, raiz, tipo, baixo] = ACORDE.exec(acorde)!;
  const abre = acorde.startsWith('(') ? '(' : '';
  const fecha = abre && acorde.endsWith(')') ? ')' : '';
  const resto = fecha && !baixo && tipo!.endsWith(')') && !tipo!.includes('(') ? tipo!.slice(0, -1) : tipo;
  return `${abre}${mover(raiz!)}${resto}${baixo ? `/${mover(baixo)}` : ''}${fecha}`;
}

const TOM = /^([A-G][#b]?)(m?)$/;

/** Semitons para ir de um tom ao outro. Nulo quando falta um, ou se um é maior e o outro menor. */
export function semitonsEntre(de: string | null, para: string | null): number | null {
  const [a, b] = [TOM.exec(de ?? ''), TOM.exec(para ?? '')];
  if (!a || !b || a[2] !== b[2]) return null;
  const altura = (nota: string) => SUSTENIDOS.indexOf(nota.endsWith('b') ? SUSTENIDOS[BEMOIS.indexOf(nota)]! : nota);
  const [x, y] = [altura(a[1]!), altura(b[1]!)];
  return x < 0 || y < 0 ? null : (y - x + 12) % 12;
}

/** O tom de chegada, com o nome que se usa: Bb e não A#, F# e não Gb. */
export function subirTom(tom: string | null, semitons: number): string | null {
  if (!tom || !TOM.test(tom)) return null;
  const comBemol = transporAcorde(tom, semitons, 'F');
  return TONS_COM_BEMOL.has(comBemol) && comBemol !== 'Db' && comBemol !== 'Gb' ? comBemol : transporAcorde(tom, semitons, null);
}

/** Move os acordes de um trecho da cifra, nos dois jeitos de escrever. O acorde continua em cima da mesma sílaba. */
export function transporTexto(texto: string, semitons: number, tomDeChegada: string | null = null): string {
  // Sem mudança, o texto fica igual ao que a pessoa escreveu, inclusive Bb no lugar de A#.
  if (!semitons) return texto;
  return texto.split('\n').map((linha) => {
    if (!ehLinhaDeAcordes(linha)) return linha.replace(/\[([^\]]+)\]/g, (tudo, dentro: string) => (ehAcorde(dentro.trim()) ? `[${transporAcorde(dentro.trim(), semitons, tomDeChegada)}]` : tudo));
    let nova = '';
    for (const m of linha.matchAll(/\S+/g)) {
      const falta = m.index - nova.length;
      // O acorde de antes cresceu e chegou neste: um espaço basta.
      nova += ' '.repeat(Math.max(nova ? 1 : 0, falta)) + transporAcorde(m[0], semitons, tomDeChegada);
    }
    return nova;
  }).join('\n');
}

/** Acordes de cada parte da cifra, na ordem e com as repetições, no tom em que ela foi escrita. Antes da primeira "[Parte]", o nome é nulo. */
export function acordesPorParte(conteudo: string): { parte: string | null; acordes: string[] }[] {
  const partes: { parte: string | null; acordes: string[] }[] = [];
  for (const l of lerLetra(conteudo)) {
    if (l.tipo === 'secao') partes.push({ parte: l.nome, acordes: [] });
    if (l.tipo !== 'verso') continue;
    if (partes.length === 0) partes.push({ parte: null, acordes: [] });
    partes.at(-1)!.acordes.push(...l.palavras.flat().flatMap((t) => (t.acorde && ehAcorde(t.acorde) ? [t.acorde] : [])));
  }
  return partes.filter((p) => p.acordes.length > 0);
}

// ---------- Busca por um pedaço da letra ----------

/** Só letras e números, sem acento, com um espaço entre as palavras. */
export const chaveDaLetra = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/** A linha da letra em que o trecho começa, sem os acordes. O trecho pode continuar na linha de baixo. Nulo = não tem. */
export function acharNaLetra(conteudo: string, trecho: string): string | null {
  const procurado = chaveDaLetra(trecho);
  if (!procurado) return null;
  const versos: { em: number; texto: string }[] = [];
  let tudo = '';
  for (const linha of conteudo.split('\n')) {
    if (ehLinhaDeAcordes(linha)) continue;
    const nome = /^\s*\[([^\]]+)\]\s*$/.exec(linha);
    if (nome) continue;
    // Entre colchetes no meio da palavra só há acorde: "a[D]qui" é "aqui".
    const texto = linha.replace(/\[([^\]]+)\]/g, (tudoIsso, dentro: string) => (ehAcorde(dentro.trim()) ? '' : tudoIsso)).replace(/\s+/g, ' ').trim();
    const chave = chaveDaLetra(texto);
    if (!chave) continue;
    versos.push({ em: tudo.length, texto });
    tudo += `${chave} `;
  }
  const onde = tudo.indexOf(procurado);
  return onde < 0 ? null : versos.findLast((v) => v.em <= onde)!.texto;
}
