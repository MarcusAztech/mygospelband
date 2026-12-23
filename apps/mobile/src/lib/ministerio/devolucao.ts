/** Como falar o dia de devolver um equipamento emprestado: atrasado, hoje, amanhã ou o dia. */
export function textoDaDevolucao(dia: string, hoje: Date): { texto: string; atrasado: boolean } {
  const h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const curto = `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  if (dia < h) return { texto: `Devia ter voltado em ${curto}`, atrasado: true };
  if (dia === h) return { texto: 'Volta hoje', atrasado: false };
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const a = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, '0')}-${String(amanha.getDate()).padStart(2, '0')}`;
  return { texto: dia === a ? 'Volta amanhã' : `Volta até ${curto}`, atrasado: false };
}

/** Como falar a próxima revisão de um equipamento: vencida, hoje ou o dia (com o intervalo). */
export function textoDaRevisao(dia: string, cadaMeses: number, hoje: Date): { texto: string; vencida: boolean } {
  const h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const curto = `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
  const intervalo = cadaMeses === 1 ? 'todo mês' : `a cada ${cadaMeses} meses`;
  if (dia < h) return { texto: `Revisão vencida desde ${curto} (${intervalo})`, vencida: true };
  if (dia === h) return { texto: `Revisão vence hoje (${intervalo})`, vencida: true };
  return { texto: `Próxima revisão em ${curto} (${intervalo})`, vencida: false };
}
