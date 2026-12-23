import type { Batida, InstrumentoBatida } from '@mgb/contratos';
import { useCallback, useMemo, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { EscolherSubida, fraseDaContagem, useVoltas } from './acompanhamento';
import { BateriaDesenhada } from './bateria-desenhada';
import { Bateria3D } from './em-3d/bateria-3d';
import { exercicioDaBatida, type ModoDeTocar, partesDaBatida, sonsDoCompassoDaBatida, suaVez, TEMPOS_DO_COMPASSO, ultimoCompasso } from './batidas';
import { MaoDaBatidaNoBraco } from './mao-da-batida';
import { medidaDoExercicio } from './compasso';
import { ControleBpm } from './controle-bpm';
import { Grade } from './exercicios-golpes';
import { contagemDe } from './improviso';
import { audio } from './som';

/** Compassos antes de subir a velocidade. Todo desenho da biblioteca tem um ou quatro. */
const POR_VOLTA = 4;
const MODOS: { valor: ModoDeTocar; rotulo: string }[] = [
  { valor: 'exemplo', rotulo: 'O app toca junto' }, { valor: 'revezar', rotulo: 'Uma vez cada um' }, { valor: 'pulso', rotulo: 'Só o tempo' },
];

/** Repete a batida até a pessoa parar, sem nota, para ela tocar por cima no próprio instrumento. */
export function TocarJunto({ batida, instrumento, bpm: inicial, outra = 'Escolher outra batida', aoVoltar }: { batida: Batida; instrumento: InstrumentoBatida; bpm: number; outra?: string; aoVoltar: () => void }) {
  const partes = useMemo(() => partesDaBatida(batida), [batida]);
  const [parte, setParte] = useState(Math.max(0, partes.length - 1));
  const [modo, setModo] = useState<ModoDeTocar>('exemplo');
  const [bpm, setBpm] = useState(inicial);
  const [sobe, setSobe] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const b = partes[parte]?.batida ?? batida;
  const ex = useMemo(() => exercicioDaBatida(b, bpm), [b, bpm]);
  const sons = useCallback((n: number, agora: number) => sonsDoCompassoDaBatida(b, instrumento, agora, n, modo), [b, instrumento, modo]);
  const plano = { bpm, sobe, porVolta: POR_VOLTA, tempos: TEMPOS_DO_COMPASSO[b.compasso], ate: batida.bpmAte };
  const vez = useVoltas(plano, contagemDe(b.compasso), tocando, sons, medidaDoExercicio(ex).passosPorCompasso);
  const soa = vez && vez.compasso >= 0 ? vez : null;
  const compasso = soa ? soa.compasso % (ultimoCompasso(b) + 1) : ultimoCompasso(b);

  const tocar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Cartao titulo={batida.nome}>
      <Texto>Toque no seu instrumento, junto com o app. Repete até você parar e não tem nota.</Texto>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.rotulo }))} valor={String(parte)} aoEscolher={(i) => setParte(Number(i))} />}
      <Texto suave>{b.quando}</Texto>
      {ex.tipo === 'levada' && <Bateria3D ex={ex} compasso={compasso} passo={soa?.passo ?? null}><BateriaDesenhada ex={ex} compasso={compasso} passo={soa?.passo ?? null} /></Bateria3D>}
      {instrumento !== 'bateria' && <MaoDaBatidaNoBraco batida={b} instrumento={instrumento} soa={soa} />}
      <Grade ex={ex} compasso={compasso} passo={soa?.passo ?? null} />
      {vez && <Texto forte>{soa ? `${suaVez(b, modo, soa.compasso) ? 'Agora é você' : modo === 'revezar' ? 'Ouça' : 'Junto com o app'}, em ${soa.bpm} BPM.` : fraseDaContagem(b.compasso)}</Texto>}
      <Botao variante="ambar" titulo={tocando ? 'Parar' : 'Começar'} onPress={tocar} />
      {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
      <Pilulas valor={modo} aoEscolher={setModo} opcoes={MODOS} />
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      <EscolherSubida sobe={sobe} aoEscolher={setSobe} titulo={`Velocidade a cada ${POR_VOLTA} compassos`} />
      {sobe > 0 && <Texto suave>{`Sobe até ${batida.bpmAte} BPM, onde esta batida ainda funciona.`}</Texto>}
      <Botao secundario titulo={outra} onPress={aoVoltar} />
    </Cartao>
  );
}
