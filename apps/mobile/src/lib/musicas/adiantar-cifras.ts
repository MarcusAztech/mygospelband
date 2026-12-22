import type { Musica } from '@mgb/contratos';
import { nossa, versaoPrincipal } from './dados';
import { ordenarMusicas } from './ordenar';

/** Quantas cifras ficam no aparelho para quando pedem uma música fora da lista. */
export const QUANTAS_CIFRAS = 20;

/** As versões cujas cifras vale ter no aparelho antes do culto: as mais tocadas da igreja, sem as que ela guardou. */
export function cifrasParaAdiantar(musicas: Musica[], quantas = QUANTAS_CIFRAS): { musicaId: string; versaoId: string }[] {
  const candidatas = musicas.filter((m) => nossa(m) && m.situacao !== 'guardada');
  return ordenarMusicas(candidatas, 'tocadas').flatMap((m) => {
    const v = versaoPrincipal(m);
    return v?.daIgreja ? [{ musicaId: m.id, versaoId: v.id }] : [];
  }).slice(0, quantas);
}
