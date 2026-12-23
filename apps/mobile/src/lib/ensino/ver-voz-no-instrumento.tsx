import { useMemo } from 'react';
import { Cartao, Texto } from '../componentes';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { EscolherOndeVer, ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { nomeNota } from './avaliacao';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { CABEM, quadroDaMelodia } from './melodia-cantada';
import { LugaresNoBraco, TrechoNoInstrumento } from './no-instrumento';
import type { OndeVer } from './onde-ver';
import { Tecladinho } from './tecladinho';
import { CASAS_DA_VOZ, vozNoBraco } from './voz-no-instrumento';

const nada = () => undefined;

/** Onde se toca a nota cantada. Fica acesa a última, para dar tempo de achar no instrumento. `aoTocar` cuida de o microfone não ouvir o app. */
export function VerVozNoInstrumento({ nota, aoTocar }: { nota: number | null; aoTocar: (nota: number) => void }) {
  const [onde, escolher] = useOndeVer();
  return (
    <>
      <EscolherOndeVer titulo="Ver a nota no instrumento" sem="Só a linha" valor={onde} aoEscolher={escolher} />
      {onde !== 'nome' && (nota === null ? <Texto suave>Segure uma nota: ela acende aqui.</Texto> : <Desenhado nota={nota} onde={onde} aoTocar={aoTocar} />)}
    </>
  );
}

function Desenhado({ nota, onde, aoTocar }: { nota: number; onde: Exclude<OndeVer, 'nome'>; aoTocar: (nota: number) => void }) {
  const teclas = useMemo(() => [nota], [nota]);
  if (onde === 'teclado') {
    return (
      <Teclado3D notas={teclas} pose={poseNoTeclado(teclas, null)} nome={nomeNota} aoTocar={aoTocar}>
        <Tecladinho notas={teclas} alvo={teclas} acertadas={[]} errada={null} aoTocar={aoTocar} aoSoltar={nada} nome={nomeNota} acesa="a nota que você cantou" />
      </Teclado3D>
    );
  }
  const { lugar, oitavas } = vozNoBraco(nota, onde);
  return (
    <>
      <LugaresNoBraco instrumento={onde} afinacao={onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO} posicoes={[lugar]} dedos={undefined} soou={0} casas={CASAS_DA_VOZ} aoTocar={aoTocar} nome={nomeNota} />
      <Texto>{`${nomeNota(nota)}: corda ${lugar.corda}, ${lugar.casa ? `casa ${lugar.casa}` : 'solta'}${oitavas ? `, ${Math.abs(oitavas) === 1 ? 'uma oitava' : `${Math.abs(oitavas)} oitavas`} ${oitavas < 0 ? 'abaixo' : 'acima'} da sua voz` : ''}.`}</Texto>
    </>
  );
}

/** O que se cantou, nota por nota, para tocar no instrumento da pessoa. */
export function MelodiaNoInstrumento({ notas, aoTirarUltima }: { notas: number[]; aoTirarUltima: () => void }) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = daPessoa === 'nome' ? 'teclado' : daPessoa;
  const quadro = useMemo(() => quadroDaMelodia(notas, onde), [notas, onde]);
  return (
    <Cartao titulo="A melodia que você cantou">
      <Texto forte>{notas.map(nomeNota).join('  ')}</Texto>
      <Texto suave>{`São as notas em que a sua voz parou, sem o ritmo.${notas.length >= CABEM ? ` Cabem ${CABEM}: cante um pedaço de cada vez.` : ''}`}</Texto>
      <Fila><Acao titulo="Tirar a última" aoTocar={aoTirarUltima} /></Fila>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={(['violao', 'baixo', 'teclado'] as const).map((o) => ({ valor: o, rotulo: ROTULO_DE_ONDE[o] }))} />
      {quadro ? <TrechoNoInstrumento key={`${onde} ${notas.join()}`} quadro={quadro} nome={nomeNota} titulo="Ouvir a melodia" /> : <Texto>Essa melodia vai do muito grave ao muito agudo e não cabe neste instrumento.</Texto>}
    </Cartao>
  );
}
