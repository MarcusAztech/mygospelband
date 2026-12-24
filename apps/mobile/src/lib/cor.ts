import { tr } from './idioma';
/*
 * Paletas e conta de cor do tema, sem React Native (dá para testar no Node).
 */

export type Modo = 'claro' | 'escuro';

/** Cores de destaque que a pessoa pode escolher (a da igreja entra como mais uma). */
export const DESTAQUES = [
  { id: 'indigo', nome: tr('Índigo'), cor: '#4B42DB' },
  { id: 'azul', nome: tr('Azul'), cor: '#1F6FD1' },
  { id: 'verde', nome: tr('Verde'), cor: '#17845A' },
  { id: 'vinho', nome: tr('Vinho'), cor: '#A3264B' },
  { id: 'laranja', nome: tr('Laranja'), cor: '#C2550B' },
  { id: 'roxo', nome: tr('Roxo'), cor: '#7A3FC4' },
] as const;

const BASE = {
  claro: {
    fundo: '#FBF8F3', cartao: '#FFFFFF', texto: '#17162B', textoSuave: '#5E5B70',
    ambar: '#F2B544', ambarDegrau: '#C98A12', ambarClaro: '#FFF3D6', ambarTexto: '#8A5A00', sobreAmbar: '#17162B',
    alerta: '#C2410C', alertaClaro: '#FDEBE1', sobreAlerta: '#FFFFFF',
    certo: '#217A46', certoClaro: '#DDF3E4', sobreCerto: '#FFFFFF',
    campoBorda: '#ECE7F7', linha: '#EFEAE2', neutroSuave: '#F3F0EA', rosto: '#FF9DB0',
    barra: '#FFFFFF',
  },
  escuro: {
    fundo: '#14131D', cartao: '#211F2E', texto: '#F2F0FA', textoSuave: '#ABA8BF',
    ambar: '#F2B544', ambarDegrau: '#B07A0E', ambarClaro: '#3A3020', ambarTexto: '#F6CF7A', sobreAmbar: '#17162B',
    alerta: '#FF8A4C', alertaClaro: '#3D2620', sobreAlerta: '#17162B',
    certo: '#4CC584', certoClaro: '#1F3A2C', sobreCerto: '#17162B',
    campoBorda: '#3A3750', linha: '#2E2C3E', neutroSuave: '#2A2838', rosto: '#FF9DB0',
    barra: '#1A1926',
  },
};

// ---------- conta de cor ----------

const hexParaRgb = (h: string) => {
  const n = parseInt(h.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};
const rgbParaHex = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase()}`;
/** Mistura `a` com `b`: p = 0 dá `a`, p = 1 dá `b`. */
export const misturar = (a: string, b: string, p: number) => {
  const [r1, g1, b1] = hexParaRgb(a), [r2, g2, b2] = hexParaRgb(b);
  return rgbParaHex(r1 + (r2 - r1) * p, g1 + (g2 - g1) * p, b1 + (b2 - b1) * p);
};
const luminancia = (h: string) => {
  const [r, g, b] = hexParaRgb(h).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** Contraste WCAG entre duas cores (1 a 21). */
export const contraste = (a: string, b: string) => {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
};

/**
 * Ajusta a cor de destaque para o texto branco ler bem em cima dela (contraste 4,5)
 * e devolve as variações usadas nos componentes.
 */
export function variacoesDestaque(cor: string, modo: Modo) {
  let primaria = cor.toUpperCase();
  for (let i = 0; i < 12 && contraste(primaria, '#FFFFFF') < 4.5; i++) primaria = misturar(primaria, '#000000', 0.12);
  const base = BASE[modo];
  return {
    primaria,
    primariaDegrau: misturar(primaria, '#000000', 0.32),
    primariaClara: modo === 'claro' ? misturar(primaria, '#FFFFFF', 0.86) : misturar(primaria, base.cartao, 0.7),
    primariaFundo: modo === 'claro' ? misturar(primaria, '#FFFFFF', 0.95) : misturar(primaria, base.cartao, 0.85),
    /** Texto de destaque sobre o fundo (no escuro, clareia para ler). */
    primariaTexto: modo === 'claro' ? primaria : misturar(primaria, '#FFFFFF', 0.45),
    sobrePrimaria: '#FFFFFF',
    sobrePrimariaSuave: misturar(primaria, '#FFFFFF', 0.82),
  };
}

export function paleta(modo: Modo, destaque: string) {
  return { ...BASE[modo], ...variacoesDestaque(destaque, modo) };
}
export type Paleta = ReturnType<typeof paleta>;
export const FUNDO_ESCURO = BASE.escuro.fundo;
