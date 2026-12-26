import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { useMemo, useState } from 'react';
import { Cartao, Texto } from '../componentes';
import { AFINACAO_VIOLAO } from '../musicas/acorde';
import { O_QUE_E_O_NUMERO } from '../musicas/desenho-acorde';
import { NoViolao } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { type Momento, quadrosDaAula, type Quadro } from './aula-no-instrumento';
import { nomeNaAula, notaDaCorda } from './avaliacao';
import { BateriaDesenhada } from './bateria-desenhada';
import { Braco, casasPara, type Posicao } from './braco';
import { Bateria3D } from './em-3d/bateria-3d';
import { Instrumento3D } from './em-3d/instrumento-3d';
import { maoNotaPorNota } from './em-3d/nota-por-nota';
import { casaDoIndicador, dedoEm, poseDasNotas } from './em-3d/pose';
import type { OutraMao } from './em-3d/tipos';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { useInstrumentoDaTela, useQuemBate } from './em-3d/qual-instrumento';
import { Teclado3D } from './em-3d/teclado-3d';
import { Grade } from './exercicios-golpes';
import { MaoDaBatidaNoBraco } from './mao-da-batida';
import { BotoesDeOuvir, useOuvirQuadro } from './ouvir-quadro';
import { VerPartitura } from './ver-partitura';
import { tocarNota } from './som';
import { Tecladinho } from './tecladinho';
import { VirarBraco } from './virar-braco';

const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };

/** Antes de praticar: o que a explicação diz, no desenho do instrumento, para ver, tocar e ouvir. */
export function NoInstrumento({ exercicios }: { exercicios: Exercicio[] }) {
  const quemBate = useQuemBate();
  const quadros = useMemo(() => quadrosDaAula(exercicios, quemBate), [exercicios, quemBate]);
  const [qual, setQual] = useState(0);
  const quadro = quadros[qual];
  const som = useOuvirQuadro(quadro);
  if (!quadro) return null;
  return (
    <Cartao titulo={tr('No instrumento')}>
      {quadros.length > 1 && <Pilulas opcoes={quadros.map((q, i) => ({ valor: String(i), rotulo: q.rotulo }))} valor={String(qual)} aoEscolher={(i) => { som.recomecar(); setQual(Number(i)); }} />}
      <Desenhado key={qual} quadro={quadro} agora={som.agora} soou={som.soou} />
      <BotoesDeOuvir quadro={quadro} som={som} />
    </Cartao>
  );
}

/** Um trecho que não é de aula: o desenho e os botões de ouvir, sem cartão. */
export function TrechoNoInstrumento({ quadro, nome, titulo }: { quadro: Quadro; nome: (nota: number) => string; titulo: string }) {
  const som = useOuvirQuadro(quadro);
  return (
    <>
      <Desenhado quadro={quadro} agora={som.agora} soou={som.soou} nome={nome} />
      <BotoesDeOuvir quadro={quadro} titulo={titulo} som={som} />
    </>
  );
}

/** O desenho de um quadro. `agora` acende só o que é da vez. */
export function Desenhado({ quadro, agora, soou, nome = nomeNaAula, aoTocar = tocar }: { quadro: Quadro; agora: Momento | null; soou: number; nome?: (nota: number) => string; /** Em teclas e lugares do braço. */ aoTocar?: (nota: number) => void }) {
  const quemBate = useQuemBate();
  const d = quadro.desenho;
  if (d.tipo === 'teclas') {
    return (
      <>
        {/* Uma nota por vez se lê na pauta; o acorde fica só no teclado. */}
        {!quadro.momentos && quadro.sons.every((s, i) => i === 0 || s.em > quadro.sons[i - 1]!.em) && <VerPartitura notas={quadro.sons.flatMap((s) => ('nota' in s ? [s.nota] : []))} />}
        <Teclado3D notas={d.notas} pose={poseNoTeclado(d.notas, quadro.maos?.dedos, { mao: quadro.maos?.mao, agora: agora?.notas })} nome={nome} aoTocar={aoTocar}>
          <Tecladinho notas={d.notas} alvo={agora?.notas ?? d.notas} acertadas={[]} errada={null} aoTocar={aoTocar} aoSoltar={nada} nome={nome} acesa={tr('nota da aula')} dedos={quadro.maos?.dedos} />
        </Teclado3D>
        <Texto suave>{tr('{0}. Toque uma tecla para ouvir.', [...new Set(d.notas.map(nome))].join(', '))}</Texto>
        {quadro.maos && <Texto suave>{quadro.maos.explica}</Texto>}
      </>
    );
  }
  if (d.tipo === 'forma') return <AcordeNoBraco forma={d.casas} soou={soou} />;
  if (d.tipo === 'grade') {
    return (
      <>
        {d.ex.tipo === 'levada' && <Bateria3D ex={d.ex} compasso={d.compasso} passo={agora?.passo ?? null}><BateriaDesenhada ex={d.ex} compasso={d.compasso} passo={agora?.passo ?? null} /></Bateria3D>}
        {/* A guitarra não bate no acorde aberto que o app toca quando a aula não diz o acorde. */}
        {d.ex.tipo === 'batida' && quemBate && (quemBate !== 'guitarra' || d.ex.acordes) && <MaoDaBatidaNoBraco batida={d.ex} instrumento={quemBate} mostra={d.compasso} soa={agora?.passo === undefined ? null : { compasso: d.compasso, passo: agora.passo }} />}
        <Grade ex={d.ex} compasso={d.compasso} passo={agora?.passo ?? null} />
        {d.ex.tipo === 'levada' && <Texto suave>{tr('Toque numa peça para ouvir.')}</Texto>}
      </>
    );
  }
  return <NotasNoBraco {...d} nome={nome} aoTocar={aoTocar} dedos={quadro.dedosNoBraco} agora={agora?.posicoes} soou={soou} caminho={quadro.onde} vez={agora?.vez} />;
}

function AcordeNoBraco({ forma, soou }: { forma: (number | null)[]; soou: number }) {
  const instrumento = useInstrumentoDaTela(AFINACAO_VIOLAO);
  return <NoViolao instrumento={instrumento === 'guitarra' ? 'guitarra' : 'violao'} forma={forma} aoTocar={tocar} nome={nomeNaAula} soou={soou} />;
}

function NotasNoBraco({ afinacao, ...resto }: Omit<PropsDoBraco, 'instrumento'>) {
  const instrumento = useInstrumentoDaTela(afinacao);
  return (
    <>
      <LugaresNoBraco {...resto} afinacao={afinacao} instrumento={instrumento} />
      <Texto suave>{tr('A corda mais fina fica em cima. Toque no desenho para ouvir.')}</Texto>
      {resto.dedos && <Texto suave>{O_QUE_E_O_NUMERO}</Texto>}
      <VirarBraco />
    </>
  );
}

interface PropsDoBraco {
  instrumento: 'violao' | 'guitarra' | 'baixo'; afinacao: number[]; posicoes: Posicao[]; dedos: Quadro['dedosNoBraco'];
  /** Ouvindo, só o que soa agora. */
  agora?: Posicao[]; soou: number; nome: (nota: number) => string;
  casas?: number[];
  /** Numa escala, a nota (de 0 a 11) que dá nome a ela. */
  tonica?: number;
  /** As notas na ordem em que soam, e qual delas soa agora: daí sai a mão que toca. */
  caminho?: Posicao[]; vez?: number;
  /** No lugar do caminho, a mão que toca já pronta, para quem mostra também o ritmo. */
  outraMao?: OutraMao | null;
  /** Quais dos lugares acender, com os outros ainda à vista no desenho. */
  destaque?: Posicao[];
  /** No lugar de só soar, para quem precisa saber do toque. */
  aoTocar?: (nota: number) => void;
}

/** Vários lugares do braço, em desenho ou em 3D. Ao ouvir, a mão aperta um de cada vez. */
export function LugaresNoBraco({ instrumento, afinacao, posicoes, dedos, agora, soou, nome, casas = casasPara(posicoes), tonica, caminho, vez, destaque, aoTocar = tocar, outraMao = caminho && maoNotaPorNota(instrumento, caminho, vez ?? null) }: PropsDoBraco) {
  const acesas = agora ?? posicoes;
  const qualDedo = dedoEm(dedos ?? null);
  const marcas = (destaque ?? acesas).map((p) => ({ ...p, dedo: qualDedo(p), texto: nome(notaDaCorda(afinacao, p.corda, p.casa)) }));
  return (
    <Instrumento3D instrumento={instrumento} afinacao={afinacao} aoTocar={aoTocar} soou={soou || null} outraMao={outraMao} pose={poseDasNotas(marcas, casaDoIndicador(posicoes, dedos ? posicoes.map(qualDedo) : null), !!dedos && !!agora)}>
      <Braco afinacao={afinacao} casas={casas} alvo={acesas} acertadas={[]} errada={null} aoTocar={aoTocar} nome={nome} tonica={tonica} acesa={tonica === undefined ? () => tr('nota da aula') : undefined} dedoEm={qualDedo} destaque={destaque} />
    </Instrumento3D>
  );
}
