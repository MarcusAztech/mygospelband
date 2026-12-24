import { tr } from '@/lib/idioma';
import { AFINACOES, type Analise, type Clave, escreverPartitura, notaDaPeca, type NotaOuvida, type OuvirComo, type Partitura, type PedidoDePartitura } from '@mgb/escuta';
import type { Faixas } from './ouvinte';
import { noTom } from './outro-tom';

/** A partitura do que o app ouviu na gravação. Sem React nem navegador, para poder testar. */

export const INSTRUMENTOS_DA_PARTITURA: { valor: OuvirComo; rotulo: string }[] = [
  { valor: 'piano', rotulo: tr('Piano ou teclado') }, { valor: 'violao', rotulo: tr('Violão ou guitarra') }, { valor: 'voz', rotulo: 'Voz' },
  { valor: 'solo', rotulo: 'Solo' }, { valor: 'baixo', rotulo: 'Baixo' }, { valor: 'bateria', rotulo: 'Bateria' },
];

/** Quem vai ler a melodia. O sax e o trompete leem uma nota e soa outra: a partitura já sai para eles. */
export const QUEM_LE = ['soa', 'sib', 'tenor', 'mib', 'trompa', 'grave', 'guitarra'] as const;
export type QuemLe = (typeof QUEM_LE)[number];
/** `sobe`: semitons entre o que soa e o que está escrito. */
export const LEITORES: Record<QuemLe, { rotulo: string; sobe: number }> = {
  soa: { rotulo: tr('Voz, flauta ou violino'), sobe: 0 }, sib: { rotulo: tr('Trompete ou clarinete'), sobe: 2 }, tenor: { rotulo: tr('Sax tenor'), sobe: 14 },
  mib: { rotulo: tr('Sax alto'), sobe: 9 }, trompa: { rotulo: tr('Trompa'), sobe: 7 }, grave: { rotulo: tr('Trombone ou violoncelo'), sobe: 0 }, guitarra: { rotulo: tr('Guitarra, com tablatura'), sobe: 0 },
};
export const ehMelodia = (como: OuvirComo) => como === 'voz' || como === 'solo';

/** As notas que a escuta já tem, ou que som ainda precisa ser ouvido para achar. */
export type Fonte = { notas: NotaOuvida[] } | { som: Blob };
export function deOndeVem(a: Analise, como: OuvirComo, gravacao: Blob, faixas: Faixas | null): Fonte {
  if (como === 'voz' && a.voz) return { notas: a.voz };
  if (como === 'baixo' && a.baixo) return { notas: a.baixo };
  if (como === 'solo' && a.solos) return { notas: a.solos.flatMap((s) => s.notas) };
  if (como === 'bateria' && a.bateria) return { notas: a.bateria.map((t) => ({ nota: notaDaPeca(t), em: t.em, dura: 0.1 })) };
  if (!faixas) return { som: gravacao };
  return { som: faixaDe(como, faixas) };
}
export const faixaDe = (como: OuvirComo, faixas: Faixas): Blob => (como === 'voz' || como === 'baixo' || como === 'bateria' ? faixas[como] : faixas.outros);

/** O instrumento em que o app desenha a partitura. Nulo para o sopro, que lê uma nota e soa outra, e para a bateria, que tem as levadas em "Tocar esta música". */
export function ondeEstudar(como: OuvirComo, quem: QuemLe): 'teclado' | 'violao' | 'baixo' | null {
  if (como === 'violao' || como === 'baixo') return como;
  if (como === 'piano') return 'teclado';
  return !ehMelodia(como) ? null : quem === 'guitarra' ? 'violao' : quem === 'soa' ? 'teclado' : null;
}

const JEITO: Record<OuvirComo, PedidoDePartitura['jeito']> = { piano: 'duas-maos', violao: 'acordes', voz: 'linha', solo: 'linha', baixo: 'linha', bateria: 'bateria' };

/** Quantas oitavas andar para a melodia ficar perto das linhas da pauta. Nenhuma quando ela já está. */
function oitavasParaCaber(notas: number[], de: number, ate: number): number {
  const meio = [...notas].sort((a, b) => a - b)[Math.floor(notas.length / 2)]!;
  return meio < de ? Math.ceil((de - meio) / 12) : meio > ate ? -Math.ceil((meio - ate) / 12) : 0;
}

export interface ParaLer { partitura: Partitura; /** Quantas a melodia andou para caber na pauta. */ oitavas: number }
/** `a` e `notas` no tom da gravação. `subir` é o da tela. Nulo quando não há compassos ou notas. */
export function partituraDe(a: Analise, como: OuvirComo, notas: readonly NotaOuvida[], { subir, quem }: { subir: number; quem: QuemLe }): ParaLer | null {
  if (!notas.length || !a.compassos.length) return null;
  const sobe = como === 'bateria' ? 0 : subir + (ehMelodia(como) ? LEITORES[quem].sobe : 0);
  const { tom, compassos, partes, tempos, bpm } = noTom(a, sobe % 12);
  let escritas = notas.map(({ nota, em, dura }) => ({ nota: nota + sobe, em, dura }));
  let clave: Clave = 'sol';
  let oitavas = 0;
  const comTablatura = como === 'violao' || como === 'baixo' || (ehMelodia(como) && quem === 'guitarra');
  if (como === 'violao') clave = 'sol8';
  else if (como === 'baixo') clave = 'fa8';
  else if (ehMelodia(como)) {
    const alturas = escritas.map((n) => n.nota);
    // A voz de homem se lê na clave de sol com o 8 embaixo, sem mudar nada do que soa.
    const meio = [...alturas].sort((x, y) => x - y)[Math.floor(alturas.length / 2)]!;
    if (quem === 'soa') clave = meio < 60 ? 'sol8' : 'sol';
    else if (quem === 'guitarra') { clave = 'sol8'; oitavas = oitavasParaCaber(alturas, 48, 76); }
    else if (quem === 'grave') { clave = 'fa'; oitavas = oitavasParaCaber(alturas, 43, 60); }
    else oitavas = oitavasParaCaber(alturas, 62, 81);
    if (quem === 'soa' && meio > 86) oitavas = oitavasParaCaber(alturas, 62, 84);
  }
  if (oitavas) escritas = escritas.map((n) => ({ ...n, nota: n.nota + oitavas * 12 }));
  const partitura = escreverPartitura({
    notas: escritas, tom, tempos, bpm, partes: partes.map(({ nome, em }) => ({ nome, em })), jeito: JEITO[como], solta: como === 'voz', clave: como === 'bateria' ? 'bateria' : clave,
    compassos: como === 'bateria' ? compassos.map((c) => ({ ...c, acordes: [] })) : compassos,
    ...(comTablatura && { afinacao: como === 'baixo' ? AFINACOES.baixo : AFINACOES.violao }),
  });
  return partitura && { partitura, oitavas };
}
