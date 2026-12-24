import { tr } from '@/lib/idioma';
import type { VersaoMusica } from '@mgb/contratos';
import { semitons } from '../tom';
import { duracaoTexto, simples } from './dados';

/** O que muda de uma versão para a principal, para quem já sabe tocar a principal. Só compara o que as duas têm escrito. */

type Versao = Pick<VersaoMusica, 'tom' | 'bpm' | 'compasso' | 'duracaoSegundos' | 'mapa'>;

/** Diferença de tempo menor que esta é a mesma música com final mais longo ou mais curto. */
const SEGUNDOS = 15;

/** Quantas vezes cada parte é tocada, somando as repetições. */
function vezes(mapa: Versao['mapa']): Map<string, { nome: string; total: number }> {
  const partes = new Map<string, { nome: string; total: number }>();
  for (const p of mapa) {
    const chave = simples(p.parte);
    partes.set(chave, { nome: partes.get(chave)?.nome ?? p.parte, total: (partes.get(chave)?.total ?? 0) + p.vezes });
  }
  return partes;
}

const lista = (t: string[]) => (t.length < 2 ? t.join('') : `${t.slice(0, -1).join(', ')}${tr(' e ')}${t[t.length - 1]}`);

function noMapa(principal: Versao['mapa'], outra: Versao['mapa']): string[] {
  if (principal.length === 0 || outra.length === 0) return [];
  const antes = vezes(principal);
  const agora = vezes(outra);
  const frases: string[] = [];
  const tem = [...agora].filter(([c]) => !antes.has(c)).map(([, p]) => p.nome);
  const falta = [...antes].filter(([c]) => !agora.has(c)).map(([, p]) => p.nome);
  if (tem.length > 0) frases.push(tr('Tem {0}, que a principal não tem', lista(tem)));
  if (falta.length > 0) frases.push(tr('Não tem {0}', lista(falta)));
  for (const [c, p] of agora) {
    const a = antes.get(c);
    if (a && a.total !== p.total) frases.push(tr('{0}: {1}x no total, em vez de {2}x', p.nome, p.total, a.total));
  }
  // Parte a mais, a menos ou repetida já explica a ordem diferente.
  if (frases.length === 0) {
    const ordem = (m: Versao['mapa']) => m.flatMap((p) => Array<string>(p.vezes).fill(simples(p.parte))).join('|');
    if (ordem(principal) !== ordem(outra)) frases.push(tr('As mesmas partes, em outra ordem'));
  }
  return frases;
}

export function diferencasDaPrincipal(principal: Versao, outra: Versao): string[] {
  const frases: string[] = [];
  if (principal.tom && outra.tom && semitons(principal.tom, outra.tom) !== 0) {
    frases.push(tr('Em {0}; a principal é em {1}', outra.tom, principal.tom));
  }
  if (principal.bpm && outra.bpm && principal.bpm !== outra.bpm) {
    frases.push(tr('Mais {0}: {1} BPM, em vez de {2}', outra.bpm > principal.bpm ? tr('rápida') : tr('lenta'), outra.bpm, principal.bpm));
  }
  if (principal.compasso && outra.compasso && principal.compasso !== outra.compasso) {
    frases.push(tr('Compasso {0}, em vez de {1}', outra.compasso, principal.compasso));
  }
  if (principal.duracaoSegundos && outra.duracaoSegundos) {
    const dif = outra.duracaoSegundos - principal.duracaoSegundos;
    if (Math.abs(dif) >= SEGUNDOS) frases.push(`${duracaoTexto(Math.abs(dif))} mais ${dif > 0 ? 'longa' : 'curta'}`);
  }
  return [...frases, ...noMapa(principal.mapa, outra.mapa)];
}
