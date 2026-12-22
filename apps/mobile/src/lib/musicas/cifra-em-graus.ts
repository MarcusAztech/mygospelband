import { ehAcorde } from '@mgb/contratos';
import { lerTom, NOTAS } from '../tom';

/** Um nome para cada semitom a partir da tônica: o algarismo do acorde e o número da nota do baixo. */
const MAIOR = {
  acorde: ['I', 'bII', 'II', 'bIII', 'III', 'IV', '#IV', 'V', 'bVI', 'VI', 'bVII', 'VII'],
  baixo: ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7'],
};
/** No tom menor, os graus contam pela escala dele: em Am, o C é o III. */
const MENOR = {
  acorde: ['I', 'bII', 'II', 'III', '#III', 'IV', '#IV', 'V', 'VI', '#VI', 'VII', '#VII'],
  baixo: ['1', 'b2', '2', '3', '#3', '4', '#4', '5', '6', '#6', '7', '#7'],
};

const ACORDE = /^(\(?)([A-G][#b]?)([^/]*?)(?:\/([A-G][#b]?))?(\)?)$/;
/** Raras, mas existem na cifra; `lerTom` não conhece. */
const RARAS: Record<string, string> = { Cb: 'B', Fb: 'E', 'E#': 'F', 'B#': 'C' };
const classe = (nota: string) => (NOTAS as readonly string[]).indexOf(RARAS[nota] ?? lerTom(nota)?.nota ?? '');

/**
 * O acorde como grau do tom: em G, "D7/F#" vira "V7/7" e "Em7" vira "vi7". Minúsculo é menor.
 * O que não é acorde, ou tom que não se conhece, volta igual.
 */
export function acordeEmGrau(acorde: string, tom: string | null): string {
  const t = lerTom(tom ?? '');
  const m = ehAcorde(acorde) ? ACORDE.exec(acorde) : null;
  if (!t || !m) return acorde;
  const nomes = t.menor ? MENOR : MAIOR;
  const [, abre, raiz, tipo, baixo, fecha] = m;
  const grau = (nota: string) => (classe(nota) - classe(t.nota) + 12) % 12;
  const romano = nomes.acorde[grau(raiz!)]!;
  const minusculo = romano.replace(/[IV]+/, (r) => r.toLowerCase());
  const menor = /^(?:m(?!aj)|min|-)/.test(tipo!);
  const resto = tipo!.replace(/^(?:min|m(?!aj)|-)/, '');
  let nome = menor ? minusculo + resto : romano + tipo!;
  if (/^(?:dim|º|°)/.test(tipo!)) nome = minusculo + tipo!.replace(/^(?:dim|º|°)/, '°');
  else if (/^ø/.test(tipo!)) nome = minusculo + tipo!;
  return `${abre}${nome}${baixo ? `/${nomes.baixo[grau(baixo)]}` : ''}${fecha}`;
}
