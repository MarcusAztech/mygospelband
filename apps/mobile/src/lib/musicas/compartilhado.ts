import { servicoDoLink } from '@mgb/contratos';

/** O que o celular manda pelo botão Compartilhar. Os nomes são os do `share_target` em public/app.webmanifest. */
export type Compartilhado = { nomeCompartilhado?: string; textoCompartilhado?: string; linkCompartilhado?: string };

/** O link que veio de Compartilhar. O Android quase sempre manda dentro do texto: "Ouça esta música: https://…". */
export function linkCompartilhado({ nomeCompartilhado, textoCompartilhado, linkCompartilhado: link }: Compartilhado): string | null {
  for (const t of [link, textoCompartilhado, nomeCompartilhado]) {
    const url = /https:\/\/[^\s"'<>]+/.exec(t ?? '')?.[0].replace(/[).,;!]+$/, '');
    if (url && servicoDoLink(url)) return url;
  }
  return null;
}
