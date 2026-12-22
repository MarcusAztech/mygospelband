/** Os treinos rápidos podem começar por uma música do culto. Vai no endereço o que foi dito; o resto fica de fora. */
export function consulta(campos: Record<string, string | number | undefined>): string {
  const ditos = Object.entries(campos).filter(([, v]) => v !== undefined);
  return ditos.length ? `?${ditos.map(([k, v]) => `${k}=${encodeURIComponent(v!)}`).join('&')}` : '';
}
