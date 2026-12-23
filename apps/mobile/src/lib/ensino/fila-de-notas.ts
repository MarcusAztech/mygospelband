import type { EnviarResultado, RegistrarPraticaLivre, RegistrarTreino, RegistrarTrocas } from '@mgb/contratos';
import { api } from '../api';
import { armazenamento } from '../armazenamento';
import { criarFila, type Nota } from './por-enviar';

const NOTAS = 'mgb.notas';
const DONO = 'mgb.notas.dono';

/** `corpo` saiu daqui mesmo, com o tipo certo, e o servidor confere de novo. */
function enviar(token: string, { tipo, ids: [a, b], corpo }: Nota): Promise<unknown> {
  switch (tipo) {
    case 'aula': return api.enviarResultado(token, a!, corpo as unknown as EnviarResultado);
    case 'treino': return api.registrarTreino(token, a!, b!, corpo as unknown as RegistrarTreino);
    case 'livre': return api.registrarPraticaLivre(token, corpo as unknown as RegistrarPraticaLivre);
    case 'trocas': return api.registrarTrocas(token, corpo as unknown as RegistrarTrocas);
  }
}

export const filaDeNotas = criarFila({
  ler: () => armazenamento.ler(NOTAS), gravar: (v) => armazenamento.gravar(NOTAS, v),
  lerDono: () => armazenamento.ler(DONO), gravarDono: (v) => armazenamento.gravar(DONO, v),
  enviar,
});
