import { tr } from '@/lib/idioma';
import { useMemo, useState } from 'react';
import { Cartao, Texto } from '../componentes';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { EscolherOndeVer, ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { nomeNota } from './avaliacao';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { CABEM, comORitmo, type Melodia, type NoTempo, quadroDaMelodia } from './melodia-cantada';
import { LugaresNoBraco, TrechoNoInstrumento } from './no-instrumento';
import type { OndeVer } from './onde-ver';
import { Tecladinho } from './tecladinho';
import { CASAS_DA_VOZ, vozNoBraco } from './voz-no-instrumento';

const nada = () => undefined;

/** Onde se toca a nota cantada. Fica acesa a última, para dar tempo de achar no instrumento. `aoTocar` cuida de o microfone não ouvir o app. */
export function VerVozNoInstrumento({ nota, aoTocar, nome = nomeNota, sem = tr('Só a linha') }: { nota: number | null; aoTocar: (nota: number) => void; nome?: (nota: number) => string; sem?: string }) {
  const [onde, escolher] = useOndeVer();
  return (
    <>
      <EscolherOndeVer titulo={tr('Ver a nota no instrumento')} sem={sem} valor={onde} aoEscolher={escolher} />
      {onde !== 'nome' && (nota === null ? <Texto suave>{tr('Segure uma nota: ela acende aqui.')}</Texto> : <Desenhado nota={nota} onde={onde} aoTocar={aoTocar} nome={nome} />)}
    </>
  );
}

function Desenhado({ nota, onde, aoTocar, nome }: { nota: number; onde: Exclude<OndeVer, 'nome'>; aoTocar: (nota: number) => void; nome: (nota: number) => string }) {
  const teclas = useMemo(() => [nota], [nota]);
  if (onde === 'teclado') {
    return (
      <Teclado3D notas={teclas} pose={poseNoTeclado(teclas, null)} nome={nome} aoTocar={aoTocar}>
        <Tecladinho notas={teclas} alvo={teclas} acertadas={[]} errada={null} aoTocar={aoTocar} aoSoltar={nada} nome={nome} acesa={tr('a nota da voz')} />
      </Teclado3D>
    );
  }
  const { lugar, oitavas } = vozNoBraco(nota, onde);
  return (
    <>
      <LugaresNoBraco instrumento={onde} afinacao={onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO} posicoes={[lugar]} dedos={undefined} soou={0} casas={CASAS_DA_VOZ} aoTocar={aoTocar} nome={nome} />
      <Texto>{tr('{0}: corda {1}, {2}{3}.', nome(nota), lugar.corda, lugar.casa ? tr('casa {0}', lugar.casa) : tr('solta'), oitavas ? tr(', {0} {1} da sua voz', Math.abs(oitavas) === 1 ? tr('uma oitava') : tr('{0} oitavas', Math.abs(oitavas)), oitavas < 0 ? tr('abaixo') : tr('acima')) : '')}</Texto>
    </>
  );
}

/** Notas de cantar, uma de cada vez, no instrumento que a pessoa escolher. Sem `ritmo`, todas duram o mesmo. */
export function CantoNoInstrumento({ notas, ritmo, titulo, nome = nomeNota }: { notas: number[]; ritmo?: NoTempo[]; titulo: string; nome?: (nota: number) => string }) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = daPessoa === 'nome' ? 'teclado' : daPessoa;
  const quadro = useMemo(() => {
    const q = quadroDaMelodia(notas, onde);
    return q && ritmo ? comORitmo(q, ritmo) : q;
  }, [notas, ritmo, onde]);
  return (
    <>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={(['violao', 'baixo', 'teclado'] as const).map((o) => ({ valor: o, rotulo: ROTULO_DE_ONDE[o] }))} />
      {quadro ? <TrechoNoInstrumento key={`${onde} ${notas.join()} ${!!ritmo}`} quadro={quadro} nome={nome} titulo={titulo} /> : <Texto>{tr('Essa melodia vai do muito grave ao muito agudo e não cabe neste instrumento.')}</Texto>}
    </>
  );
}

/** O que se cantou, nota por nota, para tocar no instrumento da pessoa. */
export function MelodiaNoInstrumento({ melodia: { notas, ritmo }, nome, aoTirarUltima }: { melodia: Melodia; nome: (nota: number) => string; aoTirarUltima: () => void }) {
  const [noRitmo, setNoRitmo] = useState(true);
  return (
    <Cartao titulo={tr('A melodia que você cantou')}>
      <Texto forte>{notas.map(nome).join('  ')}</Texto>
      <Texto suave>{tr('São as notas em que a sua voz parou. As muito rápidas ficam de fora.{0}', notas.length >= CABEM ? tr(' Cabem {0}: cante um pedaço de cada vez.', CABEM) : '')}</Texto>
      <Fila><Acao titulo={tr('Tirar a última')} aoTocar={aoTirarUltima} /></Fila>
      <Pilulas valor={noRitmo ? 'ritmo' : 'iguais'} aoEscolher={(v) => setNoRitmo(v === 'ritmo')} opcoes={[{ valor: 'ritmo', rotulo: tr('No ritmo que cantei') }, { valor: 'iguais', rotulo: tr('Uma nota por vez') }]} />
      <CantoNoInstrumento notas={notas} ritmo={noRitmo ? ritmo : undefined} nome={nome} titulo={tr('Ouvir a melodia')} />
    </Cartao>
  );
}
