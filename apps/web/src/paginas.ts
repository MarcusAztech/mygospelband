import type { Pagina } from './html.js';
import { api } from './paginas/api.js';
import { equipamentos } from './paginas/equipamentos.js';
import { inicio } from './paginas/inicio.js';
import { naoEncontrada } from './paginas/nao-encontrada.js';
import { planos } from './paginas/planos.js';

export const PAGINAS: readonly Pagina[] = [inicio, planos, equipamentos, api, naoEncontrada];
