import { tr } from '@/lib/idioma';
import { type Clave, midiEscrito, nomeEscrito, type NotaEscrita } from '@mgb/contratos';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import type { Quadro } from './aula-no-instrumento';
import { nomeNaAula } from './avaliacao';
import type { Posicao } from './braco';
import { comAMaoParada, umaTeclaPorVez, umLugarPorVez } from './frase-no-instrumento';
import type { OndeVer } from './onde-ver';

/** Da pauta para o instrumento: onde se toca o que está escrito. Sem React, para poder testar. */

export type OndeSeLe = Exclude<OndeVer, 'nome'>;
/** O violão lê na clave de sol e o contrabaixo na de fá. O teclado lê nas duas. */
const DA_CLAVE: Record<Clave, OndeSeLe[]> = { sol: ['teclado', 'violao'], fa: ['teclado', 'baixo'] };
export const instrumentosDaClave = (clave: Clave) => DA_CLAVE[clave];

/** O instrumento da pessoa, quando ele usa esta clave. Senão, o teclado. */
export const ondeSeLe = (clave: Clave, daPessoa: OndeVer): OndeSeLe => DA_CLAVE[clave].find((o) => o === daPessoa) ?? 'teclado';

/** Violão e contrabaixo soam uma oitava abaixo do que está escrito. */
const OITAVA = 12;
export const SOA_ABAIXO: Record<OndeSeLe, string | null> = {
  teclado: null,
  violao: tr('O violão soa uma oitava abaixo do que está escrito. É assim em toda partitura de violão.'),
  baixo: tr('O contrabaixo soa uma oitava abaixo do que está escrito. É assim em toda partitura de contrabaixo.'),
};

/** O lugar mais perto da ponta do braço. */
export const maisPertoDaPonta = (nota: number, afinacao: number[]): Posicao =>
  afinacao.map((solta, i) => ({ corda: afinacao.length - i, casa: nota - solta })).filter((p) => p.casa >= 0).sort((a, b) => a.casa - b.casa)[0]!;

export function quadroDaLeitura(escritas: NotaEscrita[], onde: OndeSeLe): Quadro {
  const rotulo = escritas.length > 1 ? tr('As notas') : tr('A nota');
  const notas = escritas.map(midiEscrito);
  if (onde === 'teclado') return umaTeclaPorVez(rotulo, notas);
  const afinacao = onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const soam = notas.map((n) => n - OITAVA);
  return umLugarPorVez(rotulo, afinacao, comAMaoParada(soam, afinacao)?.lugares ?? soam.map((n) => maisPertoDaPonta(n, afinacao)));
}

/** O nome como está na pauta: o Ré♭ escrito não vira Dó# no desenho. */
export function nomeDoQueSeLeu(escritas: NotaEscrita[]): (nota: number) => string {
  return (nota) => [...new Set(escritas.filter((e) => midiEscrito(e) % 12 === nota % 12).map(nomeEscrito))].join(' ou ') || nomeNaAula(nota);
}
