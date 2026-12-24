import { tr } from '@/lib/idioma';
/** Como falar o dia de devolver um equipamento emprestado: atrasado, hoje, amanhã ou o dia. */
export function textoDaDevolucao(dia: string, hoje: Date): { texto: string; atrasado: boolean } {
  const h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const curto = `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
  if (dia < h) return { texto: tr('Devia ter voltado em {0}', curto), atrasado: true };
  if (dia === h) return { texto: tr('Volta hoje'), atrasado: false };
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const a = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, '0')}-${String(amanha.getDate()).padStart(2, '0')}`;
  return { texto: dia === a ? tr('Volta amanhã') : tr('Volta até {0}', curto), atrasado: false };
}

/** Como falar a próxima revisão de um equipamento: vencida, hoje ou o dia (com o intervalo). */
export function textoDaRevisao(dia: string, cadaMeses: number, hoje: Date): { texto: string; vencida: boolean } {
  const h = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  const curto = `${dia.slice(8, 10)}/${dia.slice(5, 7)}/${dia.slice(0, 4)}`;
  const intervalo = cadaMeses === 1 ? tr('todo mês') : tr('a cada {0} meses', cadaMeses);
  if (dia < h) return { texto: tr('Revisão vencida desde {0} ({1})', curto, intervalo), vencida: true };
  if (dia === h) return { texto: tr('Revisão vence hoje ({0})', intervalo), vencida: true };
  return { texto: tr('Próxima revisão em {0} ({1})', curto, intervalo), vencida: false };
}
