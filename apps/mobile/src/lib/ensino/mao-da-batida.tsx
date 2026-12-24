import { tr } from '@/lib/idioma';
import { AFINACAO_BAIXO } from '../musicas/acorde';
import { Texto } from '../componentes';
import { NoViolao } from '../musicas/ver-acorde';
import { acordeDepois, compassosDe, dizerAcordes, type EscritoEmGolpes, golpeDoPasso, notaDoBaixo, toquesDaBatida } from './batida-no-braco';
import { nomeNaAula } from './avaliacao';
import { cordasDoGolpe, notasDasCasas } from './batidas';
import { temposDoCompasso } from './compassos-do-exercicio';
import { alternaNaLinha } from './em-3d/alterna';
import { batidaDaVez } from './em-3d/batida-na-mao';
import { LugaresNoBraco } from './no-instrumento';
import { tocarNota } from './som';

const tocar = (nota: number) => { tocarNota(nota, 1); };

/** O que o app toca na batida, no braço, com a mão do golpe da vez. `soa` é nulo parado e na contagem; o compasso conta do começo. `mostra` é o compasso à vista com o som parado. */
export function MaoDaBatidaNoBraco({ batida, instrumento, soa, mostra = 0 }: { batida: EscritoEmGolpes; instrumento: 'violao' | 'guitarra' | 'baixo'; soa: { compasso: number; passo: number } | null; mostra?: number }) {
  const compassos = compassosDe(batida);
  const volta = soa ? Math.floor(soa.compasso / compassos) : 0;
  const qual = soa && golpeDoPasso(batida, soa.compasso % compassos, soa.passo);
  const soou = qual === null ? 0 : 1 + volta * batida.golpes.length + qual;
  // Parado, vale o primeiro golpe do compasso à vista.
  const parado = Math.max(0, batida.golpes.findIndex((g) => g.tempo >= mostra * temposDoCompasso(batida) - 0.01));
  const depois = acordeDepois(batida.acordes, batida.golpes[qual ?? parado]!.tempo);
  if (instrumento === 'baixo') {
    const { nome, lugar } = notaDoBaixo(batida, batida.golpes[qual ?? parado]!.tempo);
    return (
      <>
        <Texto suave>{new Set(batida.acordes?.map((a) => a.nome)).size > 1 ? dizerAcordes(batida) : tr('O app toca a nota {0}. O ritmo é o mesmo em qualquer nota.', nome)}</Texto>
        {(batida.acordes?.length ?? 0) > 1 && <Texto forte>{nome}</Texto>}
        {depois && <Texto suave>{tr('Depois: {0}', depois)}</Texto>}
        <LugaresNoBraco instrumento="baixo" afinacao={AFINACAO_BAIXO} posicoes={[lugar]} dedos={undefined} soou={soou} nome={nomeNaAula}
          outraMao={alternaNaLinha([batida.golpes.map(() => lugar)], qual === null ? null : { acorde: 0, nota: qual, volta })} />
      </>
    );
  }
  const { acorde } = toquesDaBatida(batida)[qual ?? parado]!;
  const notas = notasDasCasas(acorde);
  return (
    <>
      <Texto suave>{dizerAcordes(batida)}</Texto>
      {(batida.acordes?.length ?? 0) > 1 && <Texto forte>{acorde.nome}</Texto>}
      {depois && <Texto suave>{tr('Depois: {0}', depois)}</Texto>}
      <NoViolao instrumento={instrumento} forma={acorde.casas} aoTocar={tocar} nome={nomeNaAula} soou={soou || ''}
        outraMao={batidaDaVez(acorde.casas, notas, batida.golpes.map(({ sentido }) => ({ sentido, notas: cordasDoGolpe(notas, sentido) })), qual)} />
    </>
  );
}
