import type { PraticaLivre, TreinosRapidos } from '@mgb/contratos';
import { api } from '../api';
import { vozAguda } from './voz';

/** O primeiro pedido de cada treino rápido, igual ao que a tela dele faz ao abrir. */
export const PEDIDO_DO_RAPIDO: Record<PraticaLivre, (token: string) => Promise<unknown>> = {
  ouvido: (t) => api.rodadaOuvido(t),
  intervalos: (t) => api.rodadaIntervalos(t),
  tonica: (t) => api.rodadaTonica(t),
  cifra: (t) => api.rodadaCifra(t),
  frases: (t) => api.rodadaFrases(t),
  ritmo: (t) => api.rodadaRitmo(t),
  eco: (t) => api.rodadaEco(t),
  pulso: (t) => api.pulso(t),
  puxar: (t) => api.rodadaPuxar(t),
  compasso: (t) => api.rodadaCompasso(t),
  leitura: (t) => api.rodadaLeitura(t),
  tom: (t) => api.rodadaTom(t),
  escalas: (t) => api.escala(t, { tipo: 'completa' }),
  batidas: (t) => api.batidas(t, {}),
  trocas: (t) => api.trocasDeAcordes(t),
  dedilhado: (t) => api.dedilhado(t),
  inversoes: (t) => api.rodadaInversoes(t),
  ligar: (t) => api.rodadaLigar(t),
  decorar: (t) => api.rodadaDecorar(t),
  graus: (t) => api.graus(t),
  vozes: (t) => api.cantarEmVozes(t),
  numeros: (t) => api.rodadaNumeros(t),
  aquecer: (t) => api.aquecimento(t, vozAguda() ? 'aguda' : 'grave'),
  palavras: (t) => api.rodadaPalavras(t),
};

/** Só os do instrumento da pessoa: os outros ela abre quando tiver internet. */
export const rapidosParaAdiantar = (itens: TreinosRapidos['itens']) => itens.filter((i) => i.paraMim).map((i) => PEDIDO_DO_RAPIDO[i.tipo]);
