import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Onde fica o site de apresentação (apps/web, que usa o mesmo endereço em src/html.ts). */
export const SITE = '/site';

/**
 * O que fazer com um endereço do site que não é um arquivo: levar à pasta (/site/planos → /site/planos/) ou mostrar a 404 do site.
 * Nulo quando o endereço não é do site ou quando ele não foi construído.
 */
export function enderecoDoSite(pastaWeb: string, url: string): { pasta?: string; arquivo: string } | null {
  const caminho = url.split(/[?#]/)[0]!;
  if (!caminho.startsWith(`${SITE}/`) || !existsSync(join(pastaWeb, SITE, '404.html'))) return null;
  const nome = caminho.slice(SITE.length + 1);
  const ePagina = /^[a-z0-9-]+$/.test(nome) && existsSync(join(pastaWeb, SITE, nome, 'index.html'));
  return { pasta: ePagina ? `${SITE}/${nome}/` : undefined, arquivo: `${SITE.slice(1)}/404.html` };
}
