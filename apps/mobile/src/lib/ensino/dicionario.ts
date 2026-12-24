import { tr } from '@/lib/idioma';
import type { InstrumentoEnsino, TemaDoDicionario, TermoDoDicionario } from '@mgb/contratos';
import { simples } from '../musicas/dados';

/** Contas do dicionário do músico, sem React, para poder testar. */

export const TEMAS: { valor: TemaDoDicionario; rotulo: string }[] = [
  { valor: 'notas', rotulo: tr('Notas e tom') },
  { valor: 'acordes', rotulo: tr('Acordes') },
  { valor: 'ritmo', rotulo: tr('Ritmo') },
  { valor: 'instrumentos', rotulo: tr('Instrumentos') },
  { valor: 'voz', rotulo: 'Voz' },
  { valor: 'banda', rotulo: tr('Banda e culto') },
];

const NA_AULA = 6;

/** Quem tem a palavra no nome vem antes de quem só a cita. A busca olha o dicionário inteiro; o tema vale sem busca. */
export function buscarTermos(itens: TermoDoDicionario[], busca: string, tema: TemaDoDicionario | null): TermoDoDicionario[] {
  const emOrdem = [...itens].sort((a, b) => simples(a.termo).localeCompare(simples(b.termo)));
  const b = simples(busca);
  if (!b) return emOrdem.filter((t) => !tema || t.tema === tema);
  const noNome = emOrdem.filter((t) => [t.termo, ...t.outros].some((n) => simples(n).includes(b)));
  return [...noNome, ...emOrdem.filter((t) => !noNome.includes(t) && simples(t.texto).includes(b))];
}

/** As palavras de uma aula. As que aparecem em menos aulas vêm primeiro: são as que mais pedem explicação. */
export function termosDaAula(itens: TermoDoDicionario[], aulaId: string, limite = NA_AULA): TermoDoDicionario[] {
  return itens.filter((t) => t.aulas.some((a) => a.id === aulaId)).sort((a, b) => a.aulas.length - b.aulas.length).slice(0, limite);
}

export function aulasDoTermo(termo: TermoDoDicionario, meus: InstrumentoEnsino[], limite = 3): TermoDoDicionario['aulas'] {
  const meu = (a: TermoDoDicionario['aulas'][number]) => meus.includes(a.instrumento);
  return [...termo.aulas.filter(meu), ...termo.aulas.filter((a) => !meu(a))].slice(0, limite);
}

const NOTA_DURA = 0.55;
const ACORDE_DURA = 1.3;

/** Os passos do exemplo em horários, um depois do outro. */
export function passosParaTocar(passos: number[][]): { notas: number[]; em: number; dura: number }[] {
  let em = 0;
  return passos.map((notas) => {
    const passo = { notas, em, dura: notas.length > 1 ? ACORDE_DURA : NOTA_DURA };
    em += passo.dura;
    return passo;
  });
}
