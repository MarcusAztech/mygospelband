import type { Recado } from '@mgb/contratos';

const DIA = 86_400_000;

/** Para a tela Hoje: os fixados e os da última semana, no máximo dois. */
export function recadosDoHoje(itens: Recado[], agora: Date): Recado[] {
  return itens.filter((r) => r.fixado || agora.getTime() - new Date(r.criadoEm).getTime() < 7 * DIA).slice(0, 2);
}

/** "agora há pouco", "há 3 h", "ontem", "há 4 dias" ou "12/12". */
export function quandoFoi(iso: string, agora: Date): string {
  const d = new Date(iso);
  const ms = agora.getTime() - d.getTime();
  if (ms < 60 * 60_000) return 'agora há pouco';
  if (ms < DIA && d.getDate() === agora.getDate()) return `há ${Math.floor(ms / 3_600_000)} h`;
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const dias = Math.ceil((meiaNoite - d.getTime()) / DIA);
  if (dias <= 1) return 'ontem';
  if (dias < 7) return `há ${dias} dias`;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}
