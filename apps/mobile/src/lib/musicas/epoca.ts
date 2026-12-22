import type { Tema } from '@mgb/contratos';

/** Datas do calendário cristão que pedem músicas próprias. Sem React, para poder testar. */

export interface Epoca {
  tema: Tema;
  /** "a Páscoa", para completar "Este culto é perto d…". */
  nome: string;
  /** A semana da data, e não só a época em volta dela. */
  naSemana: boolean;
}

/** Domingo de Páscoa pelo calendário gregoriano (conta de Meeus, Jones e Butcher). */
export function domingoDePascoa(ano: number): Date {
  const a = ano % 19;
  const b = Math.floor(ano / 100);
  const c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const soma = h + l - 7 * m + 114;
  return new Date(ano, Math.floor(soma / 31) - 1, (soma % 31) + 1);
}

/** Dias do calendário entre as duas datas, sem a hora atrapalhar. */
const dias = (de: Date, ate: Date) => Math.round((Date.UTC(ate.getFullYear(), ate.getMonth(), ate.getDate()) - Date.UTC(de.getFullYear(), de.getMonth(), de.getDate())) / 86_400_000);

/** A época em que a data cai, ou nulo na maior parte do ano. */
export function epocaDe(data: Date): Epoca | null {
  if (data.getMonth() === 11 && data.getDate() <= 26) return { tema: 'natal', nome: 'o Natal', naSemana: data.getDate() >= 18 };
  // Do domingo antes do de Ramos até uma semana depois da Páscoa.
  const daPascoa = dias(domingoDePascoa(data.getFullYear()), data);
  if (daPascoa >= -14 && daPascoa <= 7) return { tema: 'pascoa', nome: 'a Páscoa', naSemana: daPascoa >= -7 && daPascoa <= 0 };
  // Pentecostes é o quinquagésimo dia, contando o domingo de Páscoa.
  if (daPascoa >= 43 && daPascoa <= 49) return { tema: 'espirito_santo', nome: 'o Pentecostes', naSemana: true };
  return null;
}
