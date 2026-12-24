import { tr } from '@/lib/idioma';
import { pascoa, type Tema } from '@mgb/contratos';

/** Datas do calendário cristão que pedem músicas próprias. Sem React, para poder testar. */

export interface Epoca {
  tema: Tema;
  /** "a Páscoa", para completar "Este culto é perto d…". */
  nome: string;
  /** A semana da data, e não só a época em volta dela. */
  naSemana: boolean;
}

/** Dias do calendário desde "AAAA-MM-DD", sem a hora atrapalhar. */
const diasDesde = (dia: string, data: Date) => Math.round((Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()) - Date.parse(`${dia}T00:00:00Z`)) / 86_400_000);

/** A época em que a data cai, ou nulo na maior parte do ano. */
export function epocaDe(data: Date): Epoca | null {
  if (data.getMonth() === 11 && data.getDate() <= 26) return { tema: 'natal', nome: tr('o Natal'), naSemana: data.getDate() >= 18 };
  // Do domingo antes do de Ramos até uma semana depois da Páscoa.
  const daPascoa = diasDesde(pascoa(data.getFullYear()), data);
  // Na sexta o assunto é a cruz; as músicas da ressurreição esperam o domingo.
  if (daPascoa === -2) return { tema: 'cruz', nome: tr('a Sexta-feira Santa'), naSemana: true };
  if (daPascoa >= -14 && daPascoa <= 7) return { tema: 'pascoa', nome: tr('a Páscoa'), naSemana: daPascoa >= -7 && daPascoa <= 0 };
  // Pentecostes é o quinquagésimo dia, contando o domingo de Páscoa.
  if (daPascoa >= 43 && daPascoa <= 49) return { tema: 'espirito_santo', nome: tr('o Pentecostes'), naSemana: true };
  // Dia 31 e o domingo antes dele. Só uma ajuda: nem toda igreja comemora.
  if (data.getMonth() === 9 && data.getDate() >= 25) return { tema: 'hino', nome: tr('o Dia da Reforma'), naSemana: false };
  return null;
}
