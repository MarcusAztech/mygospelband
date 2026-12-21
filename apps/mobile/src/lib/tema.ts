import { Platform } from 'react-native';

/**
 * Identidade visual do protótipo (theme-v2): "minimalista, quase infantil, mas profissional".
 * Papel quente no fundo, índigo da marca, âmbar de destaque, cartões sem borda e botões com "degrau".
 * Azul/laranja em vez de verde/vermelho por causa de daltonismo.
 */
export const cores = {
  fundo: '#FBF8F3',
  cartao: '#FFFFFF',
  texto: '#17162B',
  textoSuave: '#5E5B70',
  primaria: '#4B42DB',
  primariaDegrau: '#2E27A8',
  primariaClara: '#E9E6FF',
  ambar: '#F2B544',
  ambarDegrau: '#C98A12',
  ambarClaro: '#FFF3D6',
  alerta: '#C2410C',
  alertaClaro: '#FDEBE1',
  sucesso: '#3B34C4',
  campoBorda: '#ECE7F7',
  linha: '#EFEAE2',
  rosto: '#FF9DB0',
};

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
