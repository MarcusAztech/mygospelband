import { tr } from '@/lib/idioma';
import type { Batida, InstrumentoBatida } from '@mgb/contratos';
import { useCallback, useMemo, useState } from 'react';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Aviso } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import type { ParteEscrita } from './acordes-da-musica';
import { batidaNosAcordes, sonsComABanda } from './batida-nos-acordes';
import { COMO_DIVIDIR } from './compassos-escritos';
import { useSequencia } from './escrever-sequencia';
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
  { valor: 'exemplo', rotulo: tr('O app toca junto') }, { valor: 'revezar', rotulo: tr('Uma vez cada um') }, { valor: 'pulso', rotulo: tr('Só o tempo') },
];

/** Repete a batida até a pessoa parar, sem nota, para ela tocar por cima no próprio instrumento. */
export function TocarJunto({ batida, instrumento, bpm: inicial, outra = tr('Escolher outra batida'), daMusica = [], ouvidos, aoVoltar }: { batida: Batida; instrumento: InstrumentoBatida; bpm: number; outra?: string; /** As partes da música de onde a pessoa veio. */ daMusica?: ParteEscrita[]; /** `daMusica` veio de uma gravação, com cada acorde no seu compasso. */ ouvidos?: boolean; aoVoltar: () => void }) {
  const partes = useMemo(() => partesDaBatida(batida), [batida]);
  const [parte, setParte] = useState(Math.max(0, partes.length - 1));
  const [modo, setModo] = useState<ModoDeTocar>('exemplo');
  const [bpm, setBpm] = useState(inicial);
  const [sobe, setSobe] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [meus, setMeus] = useState(daMusica.length > 0);
  const [banda, setBanda] = useState(false);
  const { texto, setTexto, compassos, naoEntendi } = useSequencia(daMusica[0]?.acordes);
  const escrita = partes[parte]?.batida ?? batida;
  const nosMeus = useMemo(() => (meus && instrumento !== 'bateria' ? batidaNosAcordes(escrita, compassos, instrumento) : null), [meus, instrumento, escrita, compassos]);
  const b = nosMeus?.batida ?? escrita;
  const deFora = [...naoEntendi, ...(nosMeus?.semPosicao ?? [])];
  const ex = useMemo(() => exercicioDaBatida(b, bpm), [b, bpm]);
  const sons = useCallback((n: number, agora: number) => (banda && nosMeus?.batida && instrumento !== 'bateria' ? sonsComABanda(nosMeus, instrumento, agora, n, modo) : sonsDoCompassoDaBatida(b, instrumento, agora, n, modo)), [b, instrumento, modo, banda, nosMeus]);
  const plano = { bpm, sobe, porVolta: POR_VOLTA, tempos: TEMPOS_DO_COMPASSO[b.compasso], ate: batida.bpmAte };
  const vez = useVoltas(plano, contagemDe(b.compasso), tocando, sons, medidaDoExercicio(ex).passosPorCompasso);
  const soa = vez && vez.compasso >= 0 ? vez : null;
  const compasso = soa ? soa.compasso % (ultimoCompasso(b) + 1) : nosMeus?.batida ? 0 : ultimoCompasso(b);

  const tocar = () => {
    const pode = tocando || !!audio();
    setSemSom(!pode);
    if (pode) setTocando(!tocando);
  };
  return (
    <Cartao titulo={batida.nome}>
      <Texto>{tr('Toque no seu instrumento, junto com o app. Repete até você parar e não tem nota.')}</Texto>
      {partes.length > 1 && <Pilulas opcoes={partes.map((p, i) => ({ valor: String(i), rotulo: p.rotulo }))} valor={String(parte)} aoEscolher={(i) => setParte(Number(i))} />}
      <Texto suave>{b.quando}</Texto>
      {instrumento !== 'bateria' && (
        <Pilulas valor={meus ? 'meus' : 'um'} aoEscolher={(v) => { setTocando(false); setMeus(v === 'meus'); }}
          opcoes={[{ valor: 'um', rotulo: instrumento === 'baixo' ? tr('Uma nota só') : tr('Um acorde só') }, { valor: 'meus', rotulo: tr('Nos meus acordes') }]} />
      )}
      {nosMeus && (
        <>
          {daMusica.length > 0 && (
            <>
              <Pilulas valor={texto} aoEscolher={(t) => { setTocando(false); setTexto(t); }} opcoes={daMusica.map((p) => ({ valor: p.acordes, rotulo: p.nome }))} />
              <Texto suave>{ouvidos ? tr('São os acordes que o app ouviu. Confira de ouvido e ajuste aqui.') : tr('O app não sabe em que compasso cada acorde cai. Confira de ouvido e ajuste aqui.')}</Texto>
            </>
          )}
          <Campo value={texto} onChangeText={(t) => { setTocando(false); setTexto(t); }} placeholder={tr('Ex.: G D Em C')} accessibilityLabel={tr('Sequência de acordes')} autoCorrect={false} autoCapitalize="none" />
          <Texto suave>{tr('Cada acorde vale um compasso. {0}', COMO_DIVIDIR)}</Texto>
          {deFora.length > 0 && <Aviso>{tr('Ficou de fora: {0}.', deFora.join(', '))}</Aviso>}
          {!nosMeus.batida && <Texto>{tr('Sem nenhum acorde escrito, a batida fica em Sol.')}</Texto>}
          {nosMeus.batida && <Pilulas valor={banda ? 'banda' : 'so'} aoEscolher={(v) => setBanda(v === 'banda')} opcoes={[{ valor: 'so', rotulo: tr('Só a batida') }, { valor: 'banda', rotulo: tr('Com a banda') }]} />}
          {instrumento === 'guitarra' && nosMeus.batida && <Texto suave>{tr('Na guitarra, cada acorde vira um power chord: a fundamental e a quinta.')}</Texto>}
        </>
      )}
      {ex.tipo === 'levada' && <Bateria3D ex={ex} compasso={compasso} passo={soa?.passo ?? null}><BateriaDesenhada ex={ex} compasso={compasso} passo={soa?.passo ?? null} /></Bateria3D>}
      {instrumento !== 'bateria' && <MaoDaBatidaNoBraco batida={b} instrumento={instrumento} soa={soa} />}
      <Grade ex={ex} compasso={compasso} passo={soa?.passo ?? null} />
      {vez && <Texto forte>{soa ? tr('{0}, em {1} BPM.', suaVez(b, modo, soa.compasso) ? tr('Agora é você') : modo === 'revezar' ? tr('Ouça') : tr('Junto com o app'), soa.bpm) : fraseDaContagem(b.compasso)}</Texto>}
      <Botao variante="ambar" titulo={tocando ? tr('Parar') : tr('Começar')} onPress={tocar} />
      {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
      <Pilulas valor={modo} aoEscolher={setModo} opcoes={MODOS.map((m) => (m.valor === 'pulso' && banda && nosMeus?.batida ? { ...m, rotulo: tr('Só a banda') } : m))} />
      <ControleBpm bpm={bpm} aoMudar={setBpm} />
      <EscolherSubida sobe={sobe} aoEscolher={setSobe} titulo={tr('Velocidade a cada {0} compassos', POR_VOLTA)} />
      {sobe > 0 && <Texto suave>{tr('Sobe até {0} BPM, onde esta batida ainda funciona.', batida.bpmAte)}</Texto>}
      <Botao secundario titulo={outra} onPress={aoVoltar} />
    </Cartao>
  );
}
