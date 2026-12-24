import { tr } from '@/lib/idioma';
/** webcal:// faz o celular abrir o calendário dele; o Google Agenda assina pelo parâmetro cid. */
export const webcal = (url: string) => url.replace(/^https?:\/\//, 'webcal://');
export const google = (url: string) => `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal(url))}`;

/** Texto para mandar no grupo: quem abrir o link no celular assina a agenda da igreja. */
export function mensagemDaAgenda(igreja: string, url: string): string {
  return tr('📅 Agenda da {0}: todos os cultos e ensaios, com quem toca, no seu calendário.\n\n', igreja)
    + tr('iPhone ou Outlook: {0}\nGoogle Agenda: {1}\n\nMudou a escala, o calendário muda junto.', webcal(url), google(url));
}

/** O mesmo link da igreja, só com os encontros de um ministério. */
export const doMinisterio = (url: string, ministerio: string) => `${url}${url.includes('?') ? '&' : '?'}ministerio=${encodeURIComponent(ministerio)}`;

/** Texto para o grupo de um ministério só. */
export function mensagemDaAgendaMinisterio(ministerio: string, url: string): string {
  return tr('📅 Agenda do {0}: os cultos e ensaios, com quem toca, no seu calendário.\n\n', ministerio)
    + tr('iPhone ou Outlook: {0}\nGoogle Agenda: {1}\n\nMudou a escala, o calendário muda junto.', webcal(url), google(url));
}
