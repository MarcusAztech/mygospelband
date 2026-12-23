import type { Exercicio } from '@mgb/contratos';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { AFINACAO_VIOLAO } from '../musicas/acorde';
import { Aviso } from '../musicas/campos-musica';
import { O_QUE_E_O_NUMERO } from '../musicas/desenho-acorde';
import { NoViolao } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { atrasoDoSom } from './atraso-do-som';
import { type Momento, momentosDe, paraTocar, quadrosDaAula, type Quadro } from './aula-no-instrumento';
import { nomeNaAula, notaDaCorda } from './avaliacao';
import { Braco, casasPara, type Posicao } from './braco';
import { Instrumento3D } from './em-3d/instrumento-3d';
import { casaDoIndicador, dedoEm, poseDasNotas } from './em-3d/pose';
import { useInstrumentoDaTela } from './em-3d/qual-instrumento';
import { Grade } from './exercicios-golpes';
import { tocarNota } from './som';
import { Tecladinho } from './tecladinho';
import { ANTES_DA_BATIDA, tocarBatida } from './tocar-batida';
import { VirarBraco } from './virar-braco';

const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };

/** Antes de praticar: o que a explicação diz, no desenho do instrumento, para ver, tocar e ouvir. */
export function NoInstrumento({ exercicios }: { exercicios: Exercicio[] }) {
  const quadros = useMemo(() => quadrosDaAula(exercicios), [exercicios]);
  const [qual, setQual] = useState(0);
  const [soou, setSoou] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [agora, setAgora] = useState<Momento | null>(null);
  const [semSom, setSemSom] = useState(false);
  const calar = useRef<(() => void) | null>(null);
  const luzes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = useCallback(() => { calar.current?.(); calar.current = null; luzes.current.forEach(clearTimeout); setAgora(null); setTocando(false); }, []);
  // Quem sai para praticar não leva o som junto.
  useEffect(() => () => { calar.current?.(); luzes.current.forEach(clearTimeout); }, []);
  const quadro = quadros[qual];
  if (!quadro) return null;

  const ouvir = (devagar: boolean) => {
    const { sons, momentos } = paraTocar(quadro, devagar);
    calar.current = tocarBatida(sons, parar);
    setSemSom(!calar.current);
    if (!calar.current) return;
    setTocando(true);
    const comeco = ANTES_DA_BATIDA * 1000 + atrasoDoSom();
    luzes.current = momentos.map((m) => setTimeout(() => setAgora(m), comeco + m.em * 1000));
    setSoou((n) => n + 1);
  };
  return (
    <Cartao titulo="No instrumento">
      {quadros.length > 1 && <Pilulas opcoes={quadros.map((q, i) => ({ valor: String(i), rotulo: q.rotulo }))} valor={String(qual)} aoEscolher={(i) => { parar(); setSoou(0); setQual(Number(i)); }} />}
      <Desenhado key={qual} quadro={quadro} agora={agora} soou={soou} />
      <Botao secundario titulo={tocando ? 'Parar' : 'Ouvir como soa'} onPress={tocando ? parar : () => ouvir(false)} />
      {/* O acorde soa todo junto: devagar não mostraria nada a mais. */}
      {!tocando && momentosDe(quadro).length > 1 && <Botao secundario titulo="Ouvir devagar" onPress={() => ouvir(true)} />}
      {semSom && <Aviso>Este aparelho não conseguiu tocar o som.</Aviso>}
    </Cartao>
  );
}

function Desenhado({ quadro, agora, soou }: { quadro: Quadro; agora: Momento | null; soou: number }) {
  const d = quadro.desenho;
  if (d.tipo === 'teclas') {
    return (
      <>
        <Tecladinho notas={d.notas} alvo={agora?.notas ?? d.notas} acertadas={[]} errada={null} aoTocar={tocar} aoSoltar={nada} nome={nomeNaAula} acesa="nota da aula" dedos={quadro.maos?.dedos} />
        <Texto suave>{`${[...new Set(d.notas.map(nomeNaAula))].join(', ')}. Toque uma tecla para ouvir.`}</Texto>
        {quadro.maos && <Texto suave>{quadro.maos.explica}</Texto>}
      </>
    );
  }
  if (d.tipo === 'forma') return <AcordeNoBraco forma={d.casas} soou={soou} />;
  if (d.tipo === 'grade') return <Grade ex={d.ex} compasso={d.compasso} passo={agora?.passo ?? null} />;
  return <NotasNoBraco {...d} dedos={quadro.dedosNoBraco} agora={agora?.posicoes} soou={soou} />;
}

function AcordeNoBraco({ forma, soou }: { forma: (number | null)[]; soou: number }) {
  const instrumento = useInstrumentoDaTela(AFINACAO_VIOLAO);
  return <NoViolao instrumento={instrumento === 'guitarra' ? 'guitarra' : 'violao'} forma={forma} aoTocar={tocar} nome={nomeNaAula} soou={soou} />;
}

function NotasNoBraco({ afinacao, posicoes, dedos, agora, soou }: { dedos: Quadro['dedosNoBraco']; afinacao: number[]; posicoes: Posicao[]; agora?: Posicao[]; soou: number }) {
  const instrumento = useInstrumentoDaTela(afinacao);
  const acesas = agora ?? posicoes;
  const qualDedo = dedoEm(dedos ?? null);
  const marcas = acesas.map((p) => ({ ...p, dedo: qualDedo(p), texto: nomeNaAula(notaDaCorda(afinacao, p.corda, p.casa)) }));
  return (
    <>
      <Instrumento3D instrumento={instrumento} afinacao={afinacao} aoTocar={tocar} soou={soou || null} pose={poseDasNotas(marcas, casaDoIndicador(posicoes, dedos ? posicoes.map(qualDedo) : null), !!dedos && !!agora)}>
        <Braco afinacao={afinacao} casas={casasPara(posicoes)} alvo={acesas} acertadas={[]} errada={null} aoTocar={tocar} nome={nomeNaAula} acesa={() => 'nota da aula'} dedoEm={qualDedo} />
      </Instrumento3D>
      <Texto suave>A corda mais fina fica em cima. Toque no desenho para ouvir.</Texto>
      {dedos && <Texto suave>{O_QUE_E_O_NUMERO}</Texto>}
      <VirarBraco />
    </>
  );
}
