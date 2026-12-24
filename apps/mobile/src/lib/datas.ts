import { LOCALE } from '@/lib/idioma';
/** "27/12/2026" + "19:30" no fuso do aparelho -> ISO 8601 com horário UTC. Devolve null se inválido. */
export function paraIso(data: string, hora: string): string | null {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data.trim());
  const h = /^(\d{1,2}):(\d{2})$/.exec(hora.trim());
  if (!d || !h) return null;
  const [dia, mes, ano] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const [hh, mm] = [Number(h[1]), Number(h[2])];
  const data_ = new Date(ano, mes - 1, dia, hh, mm);
  if (data_.getDate() !== dia || data_.getMonth() !== mes - 1 || hh > 23 || mm > 59) return null;
  return data_.toISOString();
}

/** Próximo domingo, para sugerir no formulário. */
export function proximoDomingo(): string {
  const d = new Date();
  d.setDate(d.getDate() + ((7 - d.getDay()) % 7 || 7));
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

export function dataBonita(iso: string) {
  return new Date(iso).toLocaleString(LOCALE, { weekday: 'long', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
}
