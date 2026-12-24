import { tr } from '@/lib/idioma';
const MESES = [tr('jan'), tr('fev'), tr('mar'), tr('abr'), tr('mai'), tr('jun'), tr('jul'), tr('ago'), tr('set'), tr('out'), tr('nov'), tr('dez')];

/** Dia local (AAAA-MM-DD) de uma data. */
export function diaLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Texto do prazo de uma meta em andamento: "até 31 de mar", "faltam 3 dias", "é hoje" ou "passou do prazo". */
export function textoDoPrazo(prazo: string, hoje: Date): { texto: string; atrasada: boolean } {
  const [a, m, d] = prazo.split('-').map(Number) as [number, number, number];
  const alvo = Date.UTC(a, m - 1, d);
  const [ha, hm, hd] = diaLocal(hoje).split('-').map(Number) as [number, number, number];
  const dias = Math.round((alvo - Date.UTC(ha, hm - 1, hd)) / 86_400_000);
  if (dias < 0) return { texto: tr('passou do prazo'), atrasada: true };
  if (dias === 0) return { texto: tr('o prazo é hoje'), atrasada: false };
  if (dias === 1) return { texto: tr('o prazo é amanhã'), atrasada: false };
  if (dias <= 7) return { texto: tr('faltam {0} dias', dias), atrasada: false };
  return { texto: a !== ha ? tr('até {0} de {1} de {2}', d, tr(MESES[m - 1]!), a) : tr('até {0} de {1}', d, tr(MESES[m - 1]!)), atrasada: false };
}

/** Prazo em dias a partir de hoje, para os atalhos da tela (ex.: 30 → daqui a 30 dias). */
export function prazoDaquiA(dias: number, hoje: Date): string {
  const d = new Date(hoje);
  d.setDate(d.getDate() + dias);
  return diaLocal(d);
}
