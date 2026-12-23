import { armazenamento } from '../armazenamento';
import { paraGuardar, type Parada } from './aula-no-meio';

const CHAVE = 'mgb.aula-no-meio';

/** Uma aula por vez: a última em que a pessoa parou. O navegador pode recusar a gravação, e a aula segue igual. */
export const aulaNoMeio = {
  ler: () => armazenamento.ler(CHAVE).catch(() => null),
  gravar: (parada: Parada & { aulaId: string }) => armazenamento.gravar(CHAVE, paraGuardar(parada, Date.now())).catch(() => undefined),
  apagar: () => armazenamento.apagar(CHAVE).catch(() => undefined),
};
