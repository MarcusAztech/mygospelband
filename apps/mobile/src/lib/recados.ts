import type { Recado } from '@mgb/contratos';

const DIA = 86_400_000;

/**
 * Para a tela Hoje: os não lidos das últimas duas semanas vêm primeiro (até três);
 * completa com os fixados e os da última semana, no máximo dois no total quando tudo já foi lido.
 */
export function recadosDoHoje(itens: Recado[], agora: Date): Recado[] {
  const idade = (r: Recado) => agora.getTime() - new Date(r.criadoEm).getTime();
  const naoLidos = itens.filter((r) => r.lido === false && (r.fixado || idade(r) < 14 * DIA)).slice(0, 3);
  const resto = itens.filter((r) => !naoLidos.includes(r) && (r.fixado || idade(r) < 7 * DIA));
  return [...naoLidos, ...resto].slice(0, Math.max(2, naoLidos.length));
}

/** Quantos recados ainda não foram abertos (a conta só sabe isso quando a API diz `lido`). */
export function recadosNaoLidos(itens: Recado[]): number {
  return itens.filter((r) => r.lido === false).length;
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
