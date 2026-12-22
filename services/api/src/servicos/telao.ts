import type { ComandarTelao, EstadoTelao } from '@mgb/contratos';
import { Canal } from './canal.js';

/** O que está em cada telão. A letra passa por aqui e não fica guardada. */
export class Teloes extends Canal<EstadoTelao> {
  constructor(esperaMs?: number) { super({ versao: '0', ativo: false, tela: null }, esperaMs); }

  comandar(cultoId: string, c: ComandarTelao): EstadoTelao {
    return this.mudar(cultoId, (versao) => ({ versao, ativo: c.ativo, tela: c.ativo ? c.tela : null }));
  }
}
