/** Os treinos rápidos podem começar por uma música do culto. Vai no endereço o que foi dito; o resto fica de fora. */
export function consulta(campos: Record<string, string | number | undefined>): string {
  const ditos = Object.entries(campos).filter(([, v]) => v !== undefined);
  return ditos.length ? `?${ditos.map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&')}` : '';
}

/** De onde a pessoa veio, quando o treino rápido foi aberto pelo treino de uma música. */
export type MusicaDeOrigem = { musicaId?: string; cultoId?: string; igrejaId?: string; instrumento?: string; titulo?: string };

/** O caminho de volta para a música que ela estava treinando. Nulo quando não veio de uma. */
export function voltaParaMusica({ musicaId, cultoId, igrejaId, instrumento, titulo }: MusicaDeOrigem) {
  if (!musicaId || !cultoId || !igrejaId || !titulo) return null;
  return { titulo, rota: { pathname: '/treino/[id]' as const, params: { id: musicaId, cultoId, igrejaId, ...(instrumento ? { instrumento } : {}) } } };
}
