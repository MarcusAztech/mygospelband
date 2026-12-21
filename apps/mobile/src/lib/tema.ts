import { Platform } from 'react-native';

/**
 * Identidade visual do protótipo (theme-v2): "minimalista, quase infantil, mas profissional".
 * Papel quente no fundo, cor de destaque da marca (ou da igreja), âmbar, cartões sem borda e botões com "degrau".
 * Azul/laranja em vez de verde/vermelho para o que é erro, por causa de daltonismo.
 *
 * O tema muda na hora: no navegador, `cores` guarda variáveis CSS (var(--mgb-…)) e `aplicarTema`
 * troca os valores. Os StyleSheet continuam estáticos. No celular, o tema é lido da preferência
 * guardada antes da primeira tela; quando muda, o app recarrega (ver tema-contexto).
 */

import { FUNDO_ESCURO, paleta, type Paleta } from './cor';
import { corResolvida, escuroNoAparelho, lerPreferencia, modoResolvido } from './preferencia-tema';

export { contraste, DESTAQUES, misturar, paleta, variacoesDestaque } from './cor';
export type { Modo, Paleta } from './cor';

type Chave = keyof Paleta;

const PREF_INICIAL = lerPreferencia();
/** Modo e cor com que o app abriu (no celular, os estilos ficam com eles até recarregar). */
export const TEMA_INICIAL = {
  modo: modoResolvido(PREF_INICIAL, escuroNoAparelho()),
  cor: corResolvida(PREF_INICIAL, PREF_INICIAL.corIgreja),
};
const PADRAO = paleta(TEMA_INICIAL.modo, TEMA_INICIAL.cor);
const naWeb = Platform.OS === 'web' && typeof document !== 'undefined';
const nomeVar = (k: string) => `--mgb-${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;

/** Use sempre estas cores nos estilos: no navegador são variáveis CSS que mudam com o tema. */
export const cores: Record<Chave, string> = naWeb
  ? (Object.fromEntries(Object.keys(PADRAO).map((k) => [k, `var(${nomeVar(k)})`])) as Record<Chave, string>)
  : PADRAO;

/** Valores reais do tema atual (para o que não aceita variável CSS, como a barra de status). */
export let paletaAtual: Paleta = PADRAO;

export function aplicarTema(p: Paleta) {
  paletaAtual = p;
  if (!naWeb) return;
  const raiz = document.documentElement.style;
  for (const [k, v] of Object.entries(p)) raiz.setProperty(nomeVar(k), v);
  raiz.setProperty('color-scheme', p.fundo === FUNDO_ESCURO ? 'dark' : 'light');
  document.body?.style.setProperty('background-color', p.fundo);
}

// Aplica já ao carregar o módulo, antes da primeira tela, para não piscar.
aplicarTema(PADRAO);

export const espaco = { pp: 4, p: 8, m: 16, g: 24, gg: 32 };

export const raio = { campo: 16, cartao: 24, destaque: 28, pilula: 999 };

/** Fontes carregadas no _layout (Fredoka nos títulos, Nunito no texto). */
export const fontes = {
  titulo: 'Fredoka_600SemiBold',
  tituloForte: 'Fredoka_700Bold',
  texto: 'Nunito_400Regular',
  textoMedio: 'Nunito_600SemiBold',
  textoForte: 'Nunito_800ExtraBold',
};

/** Sombra macia com deslocamento, igual aos cartões do protótipo. */
export const sombraCartao = Platform.select({
  web: { boxShadow: '0 1px 0 rgba(30,27,58,.04), 0 10px 24px -14px rgba(30,27,58,.22)' },
  default: {
    shadowColor: '#1E1B3A',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
}) as object;
