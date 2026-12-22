import { lerLetra, type ParteMapa } from '@mgb/contratos';
import { simples } from './dados';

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
const REPETE = /\s*[([]?\s*(?:(\d{1,2})\s*(?:x|vezes)|x\s*(\d{1,2}))\s*[)\]]?\s*$/i;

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

/** Mapa da canção pelas partes escritas na cifra, na ordem. Partes iguais seguidas viram repetição. O que não parece parte volta em `fora`. */
export function mapaDaCifra(conteudo: string): { mapa: ParteMapa[]; fora: string[] } {
  const mapa: ParteMapa[] = [];
  const fora: string[] = [];
  for (const l of lerLetra(conteudo)) {
    if (l.tipo !== 'secao') continue;
    const lida = lerNomeDaParte(l.nome);
    if (!lida) { if (!fora.includes(l.nome)) fora.push(l.nome); continue; }
    const { parte, vezes } = lida;
    const ultima = mapa.at(-1);
    if (ultima?.parte === parte && ultima.vezes + vezes <= 16) ultima.vezes += vezes;
    else if (mapa.length < 40) mapa.push({ parte, vezes });
  }
  return { mapa, fora };
}

export const mapaEscrito = (mapa: ParteMapa[]) => mapa.map((p) => `${p.parte}${p.vezes > 1 ? ` ${p.vezes}x` : ''}`).join(' · ');
