import { DICIONARIO } from './dicionario';
import { gravarEscolhido, lerDoAparelho, lerEscolhido } from './escolhido';

/*
 * Idioma do app. A chave de cada texto é o próprio texto em português: `tr('Voltar')`.
 * Valores que mudam entram como {0}, {1}: `tr('Cor atual: {0}', cor)`.
 * As traduções ficam em ./dicionario, como [espanhol, inglês].
 * O idioma é lido na abertura (há textos em constantes); trocar de idioma recarrega o app.
 *
 * Sem escolha feita em Aparência, o app segue o idioma do aparelho (espanhol ou inglês);
 * qualquer outro abre em português.
 */

export type Idioma = 'pt' | 'es' | 'en';

export const IDIOMAS: { valor: Idioma; rotulo: string }[] = [
  { valor: 'pt', rotulo: 'Português' },
  { valor: 'es', rotulo: 'Español' },
  { valor: 'en', rotulo: 'English' },
];

/** A escolha da pessoa vale sempre; sem ela, o idioma do aparelho. */
export function escolherIdioma(escolhido: string | null, doAparelho: string | null): Idioma {
  const inicio = (escolhido ?? doAparelho)?.slice(0, 2).toLowerCase();
  return inicio === 'es' || inicio === 'en' ? inicio : 'pt';
}

export const IDIOMA: Idioma = escolherIdioma(lerEscolhido(), lerDoAparelho());

/** Para datas e números (`toLocaleDateString(LOCALE, …)`). */
export const LOCALE = { pt: 'pt-BR', es: 'es-419', en: 'en-US' }[IDIOMA];

export function traduzir(idioma: Idioma, texto: string, valores: unknown[]): string {
  const par = idioma === 'pt' ? undefined : DICIONARIO[texto];
  const modelo = par ? par[idioma === 'es' ? 0 : 1] : texto;
  // false, null e undefined somem, como no JSX.
  return modelo.replace(/\{(\d+)\}/g, (_, i) => {
    const v = valores[Number(i)];
    return v === false || v == null ? '' : String(v);
  });
}

export function tr(texto: string, ...valores: unknown[]): string {
  return traduzir(IDIOMA, texto, valores);
}

/** Guarda a escolha. Quem chama recarrega o app. */
export function guardarIdioma(idioma: Idioma): void {
  gravarEscolhido(idioma);
}
