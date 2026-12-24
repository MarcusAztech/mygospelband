import { tr, LOCALE } from '@/lib/idioma';
/** Endereço do convite que abre o app já com o código (a API serve o app web em qualquer caminho). */
export function linkDoConvite(base: string, codigo: string, ministerioId?: string): string {
  const link = `${base.replace(/\/+$/, '')}/convite/${encodeURIComponent(codigo.trim().toUpperCase())}`;
  return ministerioId ? `${link}?ministerio=${encodeURIComponent(ministerioId)}` : link;
}

/** Mensagem do "chamar gente para este ministério": quem toca no link entra na igreja e cai no pedido para entrar. */
export function mensagemDoChamado(igrejaNome: string, ministerio: string, link: string, expiraEm: string): string {
  const vence = new Date(expiraEm).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  return [
    tr('🎶 O {0} da {1} está chamando gente para tocar e cantar!', ministerio, igrejaNome),
    '',
    tr('Quer servir com a gente? Toque no link, diga o que você toca e a liderança responde pelo app: {0}', link),
    '',
    tr('O link vale até {0}.', vence),
  ].join('\n');
}

/** Mensagem pronta para o grupo do WhatsApp do ministério. */
export function mensagemDoConvite(igrejaNome: string, codigo: string, link: string, expiraEm: string): string {
  const vence = new Date(expiraEm).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  return [
    tr('🎶 Bora tocar junto no ministério da {0}!', igrejaNome),
    '',
    tr('Toque no link para entrar no MyGospelBand: {0}', link),
    tr('(ou use o código {0} no Perfil do app)', codigo),
    '',
    tr('O convite vale até {0}.', vence),
  ].join('\n');
}
