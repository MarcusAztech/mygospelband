import type { InstrumentoEnsino, TreinoFeito } from '@mgb/contratos';
import { Cartao, Texto } from '../componentes';
import { BarrasDeNotas } from './barras-de-notas';
import { evolucao } from './evolucao';

/** As últimas notas da pessoa nesta música. Não aparece enquanto não há treino guardado. */
export function Evolucao({ feitos, instrumento, inteira }: { feitos: TreinoFeito[] | undefined; instrumento: InstrumentoEnsino; inteira: boolean }) {
  const e = evolucao(feitos ?? [], instrumento, inteira);
  if (!e) return null;
  return (
    <Cartao titulo={inteira ? 'Sua evolução na música inteira' : 'Sua evolução nos exercícios'}>
      {e.notas.length > 1 && <BarrasDeNotas notas={e.notas} />}
      <Texto>{e.frase}</Texto>
      {e.parteFraca && <Texto>{`Nas últimas passadas, a parte que mais pediu atenção foi ${e.parteFraca}.`}</Texto>}
      <Texto suave>Só você vê estas notas.</Texto>
    </Cartao>
  );
}
