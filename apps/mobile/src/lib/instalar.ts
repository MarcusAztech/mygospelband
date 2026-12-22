/** Como pôr o app na tela inicial deste aparelho. Nulo: já está lá, ou não vale a pena oferecer. */
export type Caminho = 'convite' | 'iphone' | 'menu' | null;

/** `convite`: o navegador deixou o app abrir a janela de instalação dele. */
export function caminhoDeInstalar(userAgent: string, instalado: boolean, convite: boolean): Caminho {
  if (instalado) return null;
  if (convite) return 'convite';
  if (/iPhone|iPad|iPod/.test(userAgent)) return 'iphone';
  return /Android/.test(userAgent) ? 'menu' : null;
}
