import type { Letra } from '@mgb/contratos';
import { api, ErroApi } from '../api';

/** Sem letra ainda não é erro: vem nulo. */
export const buscarLetra = (token: string, igrejaId: string, musicaId: string, versaoId: string): Promise<Letra | null> =>
  api.letra(token, igrejaId, musicaId, versaoId).catch((e: unknown) => {
    if (e instanceof ErroApi && e.status === 404) return null;
    throw e;
  });
