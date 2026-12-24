import { tr } from '@/lib/idioma';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { Texto } from '../componentes';
import { nomeNaAula } from './avaliacao';
import { type AcordeNaBatida, agoraEDepois } from './batidas';
import { Braco, casasPara } from './braco';
import { dedoEm, dedosDaForma } from './em-3d/pose';
import { tocarNota } from './som';
import { VirarBraco } from './virar-braco';

const lugares = ({ casas }: AcordeNaBatida) => casas.flatMap((casa, i) => (casa === null ? [] : [{ corda: casas.length - i, casa }]));
const nada = () => undefined;

/** O que a mão esquerda segura enquanto a pessoa bate valendo nota. `mudo` enquanto o microfone ouve: o som do app contaria como golpe. */
export function AcordeDaBatida({ acordes, tempo, mudo }: { acordes: AcordeNaBatida[]; tempo: number; mudo: boolean }) {
  const { atual, proximo } = agoraEDepois(acordes, tempo);
  const doBaixo = atual.casas.length === AFINACAO_BAIXO.length;
  // As casas de todos os acordes: o desenho não pode pular no meio do exercício.
  const casas = casasPara(acordes.flatMap(lugares));
  return (
    <>
      <Texto forte>{proximo ? tr('{0} agora, depois {1}', atual.nome, proximo.nome) : tr('{0} até o fim', atual.nome)}</Texto>
      <Braco afinacao={doBaixo ? AFINACAO_BAIXO : AFINACAO_VIOLAO} casas={casas[0] === 0 ? casas : [0, ...casas]} alvo={lugares(atual)} acertadas={[]} errada={null}
        abafadas={doBaixo ? [] : atual.casas.flatMap((casa, i) => (casa === null ? [atual.casas.length - i] : []))}
        dedoEm={doBaixo ? undefined : dedoEm(dedosDaForma(atual.casas))} aoTocar={mudo ? nada : (nota) => { tocarNota(nota, 1); }} nome={nomeNaAula} />
      {!mudo && <VirarBraco />}
    </>
  );
}
