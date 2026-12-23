import { type CorDoDisco, type Tipo } from './artnet.js';
import ofl from './modelos/ofl.json' with { type: 'json' };

/** Lista de aparelhos da tela de cadastro: os genéricos, escritos aqui, e os de marca, da Open Fixture Library (MIT). */

export interface Modo { nome: string; canais: string; trechos?: number; disco?: number }
export interface Modelo { id: string; marca: string; nome: string; tipo: Tipo; modos: Modo[]; discos?: CorDoDisco[][] }

const GENERICO = 'Genérico';
const generico = (id: string, nome: string, tipo: Tipo, ...modos: [string, string, number?][]): Modelo =>
  ({ id: `generico/${id}`, marca: GENERICO, nome, tipo, modos: modos.map(([n, canais, trechos]) => ({ nome: n, canais, ...(trechos && { trechos }) })) });

/**
 * As ordens de canal mais comuns nos aparelhos sem marca. Não há norma: se a cor sair trocada no teste,
 * a pessoa monta os canais na ordem do manual.
 */
const GENERICOS: Modelo[] = [
  generico('par-rgb', 'PAR de LED RGB', 'par',
    ['4 canais: brilho, vermelho, verde, azul', 'drgb'], ['3 canais: vermelho, verde, azul', 'rgb'],
    ['7 canais: brilho, cores, estrobo, programa, velocidade', 'drgb---'], ['7 canais: cores antes do brilho', 'rgbd---']),
  generico('par-rgbw', 'PAR de LED RGBW', 'par',
    ['8 canais: brilho, cores, estrobo, programa, velocidade', 'drgbw---'], ['5 canais: brilho e cores', 'drgbw'], ['4 canais: só as cores', 'rgbw']),
  generico('par-rgbwa-uv', 'PAR de LED RGBWA+UV', 'par',
    ['10 canais: brilho, cores, estrobo, programa, velocidade', 'drgbwau---'], ['7 canais: brilho e cores', 'drgbwau'], ['6 canais: só as cores', 'rgbwau']),
  generico('barra-rgb', 'Barra de LED RGB', 'barra',
    ['4 canais: a barra inteira de uma cor', 'drgb'], ['24 canais: 8 partes', 'rgb', 8], ['36 canais: 12 partes', 'rgb', 12], ['48 canais: 16 partes', 'rgb', 16]),
  generico('moving-wash', 'Moving wash RGBW', 'moving',
    ['14 canais: giro, inclinação, velocidade, brilho, estrobo, cores e programas', 'pPtT[0v]d-rgbw---'],
    ['9 canais: giro, inclinação, brilho, estrobo, cores e velocidade', 'ptd-rgbw[0v]'], ['8 canais: giro, inclinação e cores, sem estrobo', 'pPtTrgbw']),
  generico('moving-spot', 'Moving spot ou beam, em luz branca', 'moving',
    ['11 canais: giro, inclinação, cor, desenho, estrobo, brilho', 'pPtT[0c][0g]-d[0v]--'], ['9 canais: sem ajuste fino', 'pt[0c][0g]-d[0v]--']),
  generico('dimmer', 'Luz branca ou canhão no dimmer', 'dimmer', ['1 canal: brilho', 'd'], ['4 canais: 4 luzes no mesmo dimmer', 'd', 4], ['2 canais: brilho e estrobo', 'd-']),
  generico('fita-rgb', 'Fita de LED com decodificador DMX', 'fita', ['3 canais: vermelho, verde, azul', 'rgb'], ['4 canais: vermelho, verde, azul, branco', 'rgbw']),
];

export const MODELOS: Modelo[] = [...GENERICOS, ...(ofl.modelos as Modelo[])];
export const ORIGEM = { nome: ofl.origem, licenca: ofl.licenca };
const porId = new Map(MODELOS.map((m) => [m.id, m]));
export const acharModelo = (id: string) => porId.get(id);

const simples = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const textos = MODELOS.map((m) => simples(`${m.marca} ${m.nome} ${m.tipo}`));

/** Todas as palavras precisam aparecer, em qualquer ordem. Sem busca, vêm os genéricos. */
export function buscarModelos(busca: string, tipo?: string, maximo = 40) {
  const palavras = simples(busca).split(/\s+/).filter(Boolean);
  const achados = MODELOS.filter((m, i) => (!tipo || m.tipo === tipo) && palavras.every((p) => textos[i]!.includes(p)));
  const lista = palavras.length || tipo ? achados : GENERICOS;
  return { total: lista.length, modelos: lista.slice(0, maximo).map(({ id, marca, nome, tipo: t, modos }) => ({ id, marca, nome, tipo: t, modos: modos.length })) };
}
