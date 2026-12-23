import type { EstadoSinal, MandarSinal } from '@mgb/contratos';
import { Canal } from './canal.js';

type Guardado = { versao: string; sinal: (Omit<NonNullable<EstadoSinal['sinal']>, 'haMs'> & { em: number }) | null };

/** O último recado rápido de cada culto. */
export class Sinais extends Canal<Guardado> {
  constructor(esperaMs?: number) { super({ versao: '0', sinal: null }, esperaMs); }

  mandar(cultoId: string, s: MandarSinal, por: NonNullable<EstadoSinal['sinal']>['por']): EstadoSinal {
    return paraEstado(this.mudar(cultoId, (versao) => ({ versao, sinal: { ...s, por, em: Date.now() } })));
  }
}

export function paraEstado({ versao, sinal }: Guardado): EstadoSinal {
  if (!sinal) return { versao, sinal: null };
  const { em, ...s } = sinal;
  return { versao, sinal: { ...s, haMs: Math.max(0, Date.now() - em) } };
}
