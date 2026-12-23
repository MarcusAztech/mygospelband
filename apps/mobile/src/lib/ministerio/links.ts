import type { LinkMinisterio } from '@mgb/contratos';

/**
 * Prepara o link que a liderança digitou: põe https:// se faltar e recusa o que não for https
 * (a API só aceita https). Devolve null quando não dá para usar.
 */
export function prepararLink(titulo: string, url: string): LinkMinisterio | null {
  const t = titulo.replace(/\s+/g, ' ').trim();
  let u = url.trim();
  if (t.length < 2 || t.length > 60 || !u || u.length > 500) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = `https://${u.replace(/^\/+/, '')}`;
  try {
    const l = new URL(u);
    if (l.protocol !== 'https:' || !l.hostname.includes('.')) return null;
    return { titulo: t, url: l.toString() };
  } catch {
    return null;
  }
}

/** Ícone pelo endereço: WhatsApp, música, vídeo, pasta ou link comum. */
export function iconeDoLink(url: string): string {
  const h = (() => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } })();
  if (/(^|\.)(whatsapp\.com|wa\.me)$/.test(h)) return '💬';
  if (/(^|\.)(spotify\.com|deezer\.com|music\.apple\.com|music\.youtube\.com)$/.test(h)) return '🎧';
  if (/(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/.test(h)) return '▶️';
  if (/(^|\.)(drive\.google\.com|docs\.google\.com|dropbox\.com|onedrive\.live\.com)$/.test(h)) return '📁';
  if (/(^|\.)cifraclub\.com\.br$/.test(h)) return '🎸';
  return '🔗';
}
