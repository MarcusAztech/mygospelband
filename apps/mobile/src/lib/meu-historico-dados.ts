import { tr } from '@/lib/idioma';
import type { MeuHistoricoEscala } from '@mgb/contratos';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "2026-12" → "dez"; com o ano: "dez de 2026". */
export function mesCurto(mes: string, comAno = false): string {
  const [ano, m] = mes.split('-');
  const nome = MESES[Number(m) - 1] ?? mes;
  return comAno ? `${nome} de ${ano}` : nome;
}

const vezes = (n: number) => (n === 1 ? '1 vez' : `${n} vezes`);

/** O que o Tico diz do histórico. Sem React Native, para poder testar. */
export function fraseDoHistorico(h: Pick<MeuHistoricoEscala, 'vezes' | 'recusou' | 'veio' | 'faltou' | 'funcoes' | 'porMes'>, periodo: string): string {
  if (h.vezes === 0 && h.recusou === 0) return tr('Você ainda não tocou nos últimos {0}. Quando a liderança te escalar, aparece aqui.', periodo);
  const partes = [tr('Você tocou {0} nos últimos {1}', vezes(h.vezes), periodo)];
  if (h.funcoes.length > 1) partes[0] += tr(', mais como {0}', h.funcoes[0]!.funcao);
  else if (h.funcoes.length === 1) partes[0] += `, como ${h.funcoes[0]!.funcao}`;
  partes[0] += '.';
  const mais = h.porMes.reduce((m, x) => (x.vezes > m.vezes ? x : m), { mes: '', vezes: 0 });
  if (mais.vezes >= 2) partes.push(tr('O mês mais puxado foi {0}, com {1}.', mesCurto(mais.mes), vezes(mais.vezes)));
  if (h.faltou > 0) partes.push(tr('Faltou {0} na chamada.', vezes(h.faltou)));
  else if (h.veio > 0) partes.push(tr('Veio em todas as chamadas. 👏'));
  return partes.join(' ');
}
