import { tr, LOCALE } from '@/lib/idioma';
/** Contas do pedido de disponibilidade do mês. Sem React, para testar. */
import { mesDe, nomeDoMes } from '@mgb/contratos';

/** Os próximos meses que a liderança costuma pedir (o seguinte primeiro). */
export function mesesParaPedir(hoje = new Date(), quantos = 3): string[] {
  return Array.from({ length: quantos }, (_, i) => mesDe(new Date(hoje.getFullYear(), hoje.getMonth() + 1 + i, 15)));
}

/** Prazo às 23h de Brasília, daqui a N dias. */
export function prazoEmDias(dias: number, hoje = new Date()): string {
  const br = new Date(hoje.getTime() + dias * 86_400_000 - 3 * 3_600_000);
  return new Date(Date.UTC(br.getUTCFullYear(), br.getUTCMonth(), br.getUTCDate(), 23 + 3)).toISOString();
}

/** "28/12" */
export function diaEMes(iso: string): string {
  return new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
}

/** Texto para o grupo do WhatsApp lembrando quem falta. */
export function lembreteDoGrupo(mes: string, prazo: string, faltam: string[], link: string): string {
  const nomes = faltam.map((n) => n.split(' ')[0]).join(', ');
  return tr('Pessoal, estou montando a escala de {0}. Marquem até {1} os dias em que não podem tocar', nomeDoMes(mes), diaEMes(prazo))
    + tr('{0}. Leva um minuto: {1}', faltam.length ? ` (falta: ${nomes})` : '', link);
}
