import { msDoCompassoDe, msDoPulsoDe, ondeEsta, type Andamento, type ParteAndamento } from './banda-ao-vivo.js';
import { pulsosDoCompasso } from './musicas.js';

/*
 * As partes da música pelo nome: entender o que a pessoa escreveu na cifra, no mapa ou nos slides, e achar qual
 * pedaço da letra vale agora. O telão, as luzes e o Holyrics usam a mesma conta.
 */

const simples = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** Nomes de parte que as pessoas escrevem nas cifras, e como o app chama. Nulo = o nome fica como foi escrito. */
const CONHECIDAS: [RegExp, string | null][] = [
  [/^(?:pre[- ]?refrao|pre[- ]?coro|pre[- ]?chorus)\b/, 'Pré-refrão'],
  [/^(?:refrao|coro|chorus)\b/, 'Refrão'],
  [/^(?:intro|introducao|introduction)\b/, 'Introdução'],
  [/^(?:verso|verse|estrofe)\b/, 'Verso'],
  [/^(?:ponte|bridge)\b/, 'Ponte'],
  [/^(?:instrumental|solo|interludio|interlude)\b/, 'Instrumental'],
  [/^ministracao\b/, 'Ministração'],
  [/^(?:final|fim|outro|ending|coda)\b/, 'Final'],
  [/^(?:primeira|segunda|terceira|quarta) parte\b/, null],
  [/^(?:parte|tag|vamp)\b/, null],
];

/** "Refrão (2x)", "Refrão x2" e "Refrão 2 vezes" → 2. "Verso 2" é o segundo verso, não uma repetição. */
export const REPETE = /\s*[([]?\s*(?:(\d{1,2})\s*(?:x|vezes)|x\s*(\d{1,2}))\s*[)\]]?\s*$/i;

/** O pedaço inteiro é só a repetição: "2x". */
export const REPETE_SO = /^(?:\d{1,2}\s*(?:x|vezes)|x\s*\d{1,2})$/i;

/** O nome da parte como o app chama e quantas vezes ela vai. Nulo se não parece uma parte. */
export function lerNomeDaParte(escrito: string): { parte: string; vezes: number } | null {
  const r = REPETE.exec(escrito);
  const nome = (r ? escrito.slice(0, r.index) : escrito).replace(/:$/, '').trim();
  const s = simples(nome);
  const achada = CONHECIDAS.find(([padrao]) => padrao.test(s));
  if (!achada) return null;
  const resto = achada[1] ? s.replace(achada[0], '').trim() : '';
  // Só o número ou a letra continua ("Verso 2", "Ponte B"); "Refrão final" fica como a pessoa escreveu.
  const parte = (achada[1] === null || (resto && !/^[\da-z]$/.test(resto)) ? nome : `${achada[1]}${resto ? ` ${resto.toUpperCase()}` : ''}`).slice(0, 30);
  return { parte, vezes: Math.min(16, Math.max(1, Number(r?.[1] ?? r?.[2] ?? 1))) };
}

const chaveDaParte = (nome: string) => simples(lerNomeDaParte(nome)?.parte ?? nome);
/** "Verso 2" → "verso". */
const semNumero = (nome: string) => chaveDaParte(nome).replace(/\s+[\da-z]$/, '');

/**
 * Quais dos `nomes` (os blocos da letra, na ordem) podem ser a parte que a banda está tocando, do primeiro ao desta vez:
 * o segundo "Refrão" do mapa é o segundo da letra. O nome igual vale mais; sem ele, "Verso" aceita "Verso 1" e "Verso 2".
 */
export function blocosDaParte(nomes: string[], partes: ParteAndamento[], atual: number): number[] {
  if (!partes[atual]) return [];
  for (const chave of [chaveDaParte, semNumero]) {
    const nome = chave(partes[atual].nome);
    const iguais = nomes.flatMap((n, i) => (chave(n) === nome ? [i] : []));
    if (iguais.length === 0) continue;
    // As passadas seguidas ("Refrão 2x") são um lugar só no mapa.
    const vez = partes.slice(0, atual + 1).filter((p) => chave(p.nome) === nome && (p.vez ?? 1) === 1).length;
    return iguais.slice(0, Math.max(1, vez));
  }
  return [];
}

/** Um slide ou uma tela da letra. `parte` nula = a mesma de antes. */
export interface PedacoDaLetra { parte: string | null; texto: string }

/** Os pedaços da letra que são da parte `atual`, na ordem. Vazio quando a letra não tem essa parte. */
export function pedacosDaParte(pedacos: PedacoDaLetra[], partes: ParteAndamento[], atual: number): number[] {
  const blocos: { nome: string; itens: number[] }[] = [];
  pedacos.forEach((p, i) => {
    const aberto = blocos.at(-1);
    const nome = p.parte ?? aberto?.nome;
    if (!nome) return;
    if (aberto?.nome === nome) aberto.itens.push(i);
    else blocos.push({ nome, itens: [i] });
  });
  const itens = blocos[blocosDaParte(blocos.map((b) => b.nome), partes, atual).at(-1) ?? -1]?.itens ?? [];
  // O refrão escrito duas vezes seguidas são duas passadas, e não uma parte com o dobro de letra.
  const textos = itens.map((i) => simples(pedacos[i]!.texto));
  for (let passo = 1; passo <= itens.length / 2; passo += 1) {
    if (itens.length % passo || !textos.every((t, k) => t === textos[k % passo])) continue;
    const vez = Math.min(partes[atual]!.vez ?? 1, itens.length / passo);
    return itens.slice((vez - 1) * passo, vez * passo);
  }
  return itens;
}

/** Quem canta precisa ler antes: a letra troca um tempo antes, mas nunca mais do que isto. */
const ADIANTE_MAXIMO_MS = 800;

/**
 * Qual pedaço da letra deve estar na tela agora. `pedaco` nulo = a parte não tem letra (introdução, solo).
 * Com mais de um pedaço na parte, cada um fica o tempo das suas linhas, trocando no começo do compasso quando dá.
 * Nulo = a música acabou.
 */
export function pedacoDaVez(pedacos: PedacoDaLetra[], a: Andamento, agora: number): { parte: number; pedaco: number | null } | null {
  const hora = agora + Math.min(msDoPulsoDe(a), ADIANTE_MAXIMO_MS);
  const l = ondeEsta(a, hora);
  // No último tempo da música a letra ainda fica.
  if (l.fase === 'fim') return null;
  const itens = pedacosDaParte(pedacos, a.partes, l.parte);
  // Na contagem, ou sem saber quanto a parte dura, fica no começo dela: dali em diante quem passa é a pessoa.
  if (itens.length < 2 || l.fase === 'contagem' || l.compassos === null) return { parte: l.parte, pedaco: itens[0] ?? null };
  const linhas = itens.map((i) => Math.max(1, pedacos[i]!.texto.split('\n').filter((x) => x.trim()).length));
  const total = linhas.reduce((s, n) => s + n, 0);
  let soma = 0;
  const cortes = linhas.map((n) => { const c = (soma / total) * l.compassos!; soma += n; return c; });
  const redondos = cortes.map(Math.round);
  const cabem = redondos.every((c, i) => c < l.compassos! && (i === 0 || c > redondos[i - 1]!));
  const compasso = (hora - l.comeco + 0.001) / msDoCompassoDe(a);
  const pulsos = pulsosDoCompasso(a.compasso);
  const valem = cabem ? redondos : cortes.map((c) => Math.round(c * pulsos) / pulsos);
  return { parte: l.parte, pedaco: itens[valem.findLastIndex((c) => compasso >= c)] ?? itens[0]! };
}
