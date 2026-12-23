const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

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
  if (dias < 0) return { texto: 'passou do prazo', atrasada: true };
  if (dias === 0) return { texto: 'o prazo é hoje', atrasada: false };
  if (dias === 1) return { texto: 'o prazo é amanhã', atrasada: false };
  if (dias <= 7) return { texto: `faltam ${dias} dias`, atrasada: false };
  return { texto: `até ${d} de ${MESES[m - 1]}${a !== ha ? ` de ${a}` : ''}`, atrasada: false };
}

/** Prazo em dias a partir de hoje, para os atalhos da tela (ex.: 30 → daqui a 30 dias). */
export function prazoDaquiA(dias: number, hoje: Date): string {
  const d = new Date(hoje);
  d.setDate(d.getDate() + dias);
  return diaLocal(d);
}
