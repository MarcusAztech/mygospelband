import { tr } from '@/lib/idioma';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { AFINACAO_VIOLAO } from '../musicas/acorde';
import { Aviso } from '../musicas/campos-musica';
import { NoViolao } from '../musicas/ver-acorde';
import { Pilulas } from '../pilulas';
import { ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { atrasoDoSom } from './atraso-do-som';
import type { Quadro } from './aula-no-instrumento';
import { nomeNota, notasDaForma } from './avaliacao';
import { dedosNasTeclas, NUMERO_NA_TECLA } from './dedos-do-acorde';
import { passosParaTocar } from './dicionario';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { exemploNasTeclas, exemploNoViolao, nomesDoExemplo, soUmaPorVez } from './exemplo-no-instrumento';
import { quadroDaFrase } from './frase-no-instrumento';
import { TrechoNoInstrumento } from './no-instrumento';
import type { OndeVer } from './onde-ver';
import { tocarAcordes, tocarNota } from './som';
import { Tecladinho } from './tecladinho';

type Onde = Exclude<OndeVer, 'nome'>;
interface Exemplo { legenda: string; passos: number[][] }
const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };

/** O exemplo de uma palavra do dicionário, para ver, tocar e ouvir no instrumento da pessoa. */
export function VerExemplo({ exemplo }: { exemplo: Exemplo }) {
  const [daPessoa, escolher] = useOndeVer();
  return soUmaPorVez(exemplo.passos) ? <NotasDoExemplo exemplo={exemplo} daPessoa={daPessoa} aoEscolher={escolher} /> : <AcordesDoExemplo exemplo={exemplo} daPessoa={daPessoa} aoEscolher={escolher} />;
}

interface Props { exemplo: Exemplo; daPessoa: OndeVer; aoEscolher: (o: OndeVer) => void }

function Escolha({ onde, tem, aoEscolher }: { onde: Onde; tem: Onde[]; aoEscolher: (o: OndeVer) => void }) {
  return tem.length > 1 ? <Pilulas valor={onde} aoEscolher={aoEscolher} opcoes={tem.map((o) => ({ valor: o, rotulo: ROTULO_DE_ONDE[o] }))} /> : null;
}

/** Nota por nota: só aparecem os instrumentos em que o exemplo cabe na mão. */
function NotasDoExemplo({ exemplo, daPessoa, aoEscolher }: Props) {
  const quadros = useMemo(() => {
    const frase = exemplo.passos.map(([midi]) => ({ midi: midi! }));
    return { teclado: quadroDaFrase(frase, 'teclado'), violao: quadroDaFrase(frase, 'cordas'), baixo: quadroDaFrase(frase, 'baixo') } satisfies Record<Onde, Quadro | null>;
  }, [exemplo]);
  const tem = (['teclado', 'violao', 'baixo'] as const).filter((o) => quadros[o]);
  const onde = tem.find((o) => o === daPessoa) ?? 'teclado';
  return (
    <>
      <Escolha onde={onde} tem={tem} aoEscolher={aoEscolher} />
      <TrechoNoInstrumento key={onde} quadro={quadros[onde]!} nome={nomeNota} titulo={tr('Ouvir: {0}', exemplo.legenda)} />
    </>
  );
}

/** Passo por passo: ouvindo, o desenho anda junto; parado, dá para escolher um e comparar. */
function AcordesDoExemplo({ exemplo: { legenda, passos }, daPessoa, aoEscolher }: Props) {
  const [qual, setQual] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [semSom, setSemSom] = useState(false);
  const [soou, setSoou] = useState(0);
  const calar = useRef<(() => void) | null>(null);
  const luzes = useRef<ReturnType<typeof setTimeout>[]>([]);
  const parar = () => { calar.current?.(); calar.current = null; luzes.current.forEach(clearTimeout); setTocando(false); };
  useEffect(() => () => { calar.current?.(); luzes.current.forEach(clearTimeout); }, []);
  const nomes = useMemo(() => nomesDoExemplo(legenda, passos), [legenda, passos]);
  const formas = useMemo(() => exemploNoViolao(passos, nomes), [passos, nomes]);
  const teclas = useMemo(() => exemploNasTeclas(passos), [passos]);
  const onde = formas && daPessoa === 'violao' ? 'violao' : 'teclado';
  // O som é o do que está desenhado: a forma do violão tem mais notas do que o acorde no teclado.
  const sons = formas && onde === 'violao' ? formas.map((f) => notasDaForma(AFINACAO_VIOLAO, f)) : teclas;
  const soar = (quais: number[][], de: number) => {
    parar();
    const horarios = passosParaTocar(quais);
    calar.current = tocarAcordes(horarios);
    setSemSom(!calar.current);
    if (!calar.current) return;
    const atraso = atrasoDoSom();
    const fim = horarios.at(-1)!;
    luzes.current = horarios.map((h, i) => setTimeout(() => { setQual(de + i); setSoou((n) => n + 1); }, h.em * 1000 + atraso));
    if (quais.length > 1) { setTocando(true); luzes.current.push(setTimeout(() => setTocando(false), (fim.em + fim.dura) * 1000 + atraso)); }
  };
  const naMao = teclas[qual]!;
  const dedos = dedosNasTeclas(naMao);
  return (
    <>
      <Escolha onde={onde} tem={formas ? ['teclado', 'violao'] : ['teclado']} aoEscolher={(o) => { parar(); aoEscolher(o); }} />
      {passos.length > 1 && <Pilulas valor={String(qual)} aoEscolher={(i) => { setQual(Number(i)); soar([sons[Number(i)]!], Number(i)); }} opcoes={nomes.map((n, i) => ({ valor: String(i), rotulo: n }))} />}
      {formas && onde === 'violao' ? <NoViolao forma={formas[qual]!} aoTocar={tocar} nome={nomeNota} soou={soou} /> : (
        <>
          <Teclado3D notas={teclas.flat()} pose={poseNoTeclado(naMao, dedos)} nome={nomeNota} aoTocar={tocar}>
            <Tecladinho notas={teclas.flat()} alvo={naMao} acertadas={[]} errada={null} aoTocar={tocar} aoSoltar={nada} nome={nomeNota} acesa={tr('nota do exemplo')} dedos={dedos} />
          </Teclado3D>
          {dedos && <Texto suave>{NUMERO_NA_TECLA}</Texto>}
        </>
      )}
      <Botao secundario titulo={tocando ? tr('Parar') : tr('Ouvir: {0}', legenda)} onPress={tocando ? parar : () => soar(sons, 0)} />
      {semSom && <Aviso>{tr('Este aparelho não conseguiu tocar o som.')}</Aviso>}
    </>
  );
}
