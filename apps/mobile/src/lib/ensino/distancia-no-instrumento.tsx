import { tr } from '@/lib/idioma';
import type { PerguntaIntervalo } from '@mgb/contratos';
import { Texto } from '../componentes';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { EscolherOndeVer, useOndeVer } from './acorde-andando';
import { nomeNaAula } from './avaliacao';
import { dedosDosLugares, dizerNosLugares, dizerNoTeclado, doisLugares } from './dois-lugares';
import { poseNoTeclado } from './em-3d/pose-no-teclado';
import { Teclado3D } from './em-3d/teclado-3d';
import { LugaresNoBraco } from './no-instrumento';
import { tocarNota } from './som';
import { Tecladinho } from './tecladinho';
import { VirarBraco } from './virar-braco';

const nada = () => undefined;
const tocar = (nota: number) => { tocarNota(nota, 1); };

/** Depois da resposta: as duas notas que tocaram, no instrumento da pessoa. */
export function DistanciaNoInstrumento({ p }: { p: PerguntaIntervalo }) {
  const [onde, escolher] = useOndeVer();
  const juntas = p.sentido === 'juntas';
  const semitons = (p.sentido === 'desce' ? -1 : 1) * p.opcoes[p.certa]!.semitons;
  const outra = p.base + semitons;
  const nome = (nota: number) => (p.nomes && nota % 12 === p.base % 12 ? p.nomes[0] : p.nomes && nota % 12 === outra % 12 ? p.nomes[1] : nomeNaAula(nota));
  return (
    <>
      <EscolherOndeVer titulo={tr('Ver as duas notas')} sem={tr('Sem desenho')} valor={onde} aoEscolher={escolher} />
      {onde === 'teclado' && (
        <>
          <Teclado3D notas={[p.base, outra]} pose={poseNoTeclado([p.base, outra], null)} nome={nome} aoTocar={tocar}>
            <Tecladinho notas={[p.base, outra]} alvo={[p.base, outra]} acertadas={[]} errada={null} aoTocar={tocar} aoSoltar={nada} nome={nome} />
          </Teclado3D>
          <Texto>{dizerNoTeclado(semitons)}</Texto>
        </>
      )}
      {(onde === 'violao' || onde === 'baixo') && <NoBraco instrumento={onde} base={p.base} outra={outra} juntas={juntas} nome={nome} />}
    </>
  );
}

function NoBraco({ instrumento, base, outra, juntas, nome }: { instrumento: 'violao' | 'baixo'; base: number; outra: number; juntas: boolean; nome: (nota: number) => string }) {
  const afinacao = instrumento === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO;
  const lugares = doisLugares(base, outra, afinacao, juntas);
  if (!lugares) return null;
  return (
    <>
      <LugaresNoBraco instrumento={instrumento} afinacao={afinacao} posicoes={lugares} agora={lugares} dedos={dedosDosLugares(lugares)} soou={0} nome={nome} />
      <Texto>{dizerNosLugares(lugares, juntas)}</Texto>
      <Texto suave>{tr('A corda mais fina fica em cima. Cada casa é meio tom.')}</Texto>
      <VirarBraco />
    </>
  );
}
