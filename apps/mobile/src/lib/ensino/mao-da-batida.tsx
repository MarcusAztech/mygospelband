import { AFINACAO_BAIXO } from '../musicas/acorde';
import { Texto } from '../componentes';
import { NoViolao } from '../musicas/ver-acorde';
import { compassosDe, type EscritoEmGolpes, golpeDoPasso, SOL_NO_BAIXO, SOL_NO_VIOLAO, toquesDaBatida } from './batida-no-braco';
import { nomeNaAula } from './avaliacao';
import { alternaNaLinha } from './em-3d/alterna';
import { batidaDaVez } from './em-3d/batida-na-mao';
import { LugaresNoBraco } from './no-instrumento';
import { tocarNota } from './som';

const tocar = (nota: number) => { tocarNota(nota, 1); };

/** O que o app toca na batida, no braço, com a mão do golpe da vez. `soa` é nulo parado e na contagem; o compasso conta do começo. */
export function MaoDaBatidaNoBraco({ batida, instrumento, soa }: { batida: EscritoEmGolpes; instrumento: 'violao' | 'guitarra' | 'baixo'; soa: { compasso: number; passo: number } | null }) {
  const compassos = compassosDe(batida);
  const volta = soa ? Math.floor(soa.compasso / compassos) : 0;
  const qual = soa && golpeDoPasso(batida, soa.compasso % compassos, soa.passo);
  const soou = qual === null ? 0 : 1 + volta * batida.golpes.length + qual;
  if (instrumento === 'baixo') {
    return (
      <>
        <Texto suave>O app toca a nota Sol. O ritmo é o mesmo em qualquer nota.</Texto>
        <LugaresNoBraco instrumento="baixo" afinacao={AFINACAO_BAIXO} posicoes={[SOL_NO_BAIXO]} dedos={undefined} soou={soou} nome={nomeNaAula}
          outraMao={alternaNaLinha([batida.golpes.map(() => SOL_NO_BAIXO)], qual === null ? null : { acorde: 0, nota: qual, volta })} />
      </>
    );
  }
  return (
    <>
      <Texto suave>O app toca o acorde de Sol (G). A batida é a mesma em qualquer acorde.</Texto>
      <NoViolao instrumento={instrumento} forma={SOL_NO_VIOLAO.forma} aoTocar={tocar} nome={nomeNaAula} soou={soou || ''}
        outraMao={batidaDaVez(SOL_NO_VIOLAO.forma, SOL_NO_VIOLAO.notas, toquesDaBatida(batida), qual)} />
    </>
  );
}
