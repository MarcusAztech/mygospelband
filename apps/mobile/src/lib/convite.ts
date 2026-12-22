/** Endereço do convite que abre o app já com o código (a API serve o app web em qualquer caminho). */
export function linkDoConvite(base: string, codigo: string, ministerioId?: string): string {
  const link = `${base.replace(/\/+$/, '')}/convite/${encodeURIComponent(codigo.trim().toUpperCase())}`;
  return ministerioId ? `${link}?ministerio=${encodeURIComponent(ministerioId)}` : link;
}

/** Mensagem do "chamar gente para este ministério": quem toca no link entra na igreja e cai no pedido para entrar. */
export function mensagemDoChamado(igrejaNome: string, ministerio: string, link: string, expiraEm: string): string {
  const vence = new Date(expiraEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  return [
    `🎶 O ${ministerio} da ${igrejaNome} está chamando gente para tocar e cantar!`,
    '',
    `Quer servir com a gente? Toque no link, diga o que você toca e a liderança responde pelo app: ${link}`,
    '',
    `O link vale até ${vence}.`,
  ].join('\n');
}

/** Mensagem pronta para o grupo do WhatsApp do ministério. */
export function mensagemDoConvite(igrejaNome: string, codigo: string, link: string, expiraEm: string): string {
  const vence = new Date(expiraEm).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
  return [
    `🎶 Bora tocar junto no ministério da ${igrejaNome}!`,
    '',
    `Toque no link para entrar no MyGospelBand: ${link}`,
    `(ou use o código ${codigo} no Perfil do app)`,
    '',
    `O convite vale até ${vence}.`,
  ].join('\n');
}
