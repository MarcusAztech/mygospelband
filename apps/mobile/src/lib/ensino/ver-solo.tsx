import { useMemo, useRef, useState } from 'react';
import { Cartao, Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { juntar } from '../prontidao-dados';
import { type AcordeDaGravacao, acordesDaFrase, comOsAcordes } from './acordes-do-solo';
import { ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { nomeNota } from './avaliacao';
import { fraseParaCantar } from './cantar-solo';
import type { AoQuadro } from './entrada-microfone';
import { TRECHO_DA_FRASE } from './exercicio-frase';
import { ExercicioCanto } from './exercicios';
import { useEscuta } from './microfone';
import { TrechoNoInstrumento } from './no-instrumento';
import { ImprimirSolo } from './imprimir-solo';
import { PraticarFrase } from './praticar-frase';
import { fraseDaOitava, minutos, type NotaDoSolo, soloNoInstrumento } from './solo-no-instrumento';

const nada = () => undefined;

/** O solo de uma gravação, frase por frase, no instrumento da pessoa. `aoOuvirOriginal` toca aquele pedaço da gravação, em segundos. */
export function SoloNoInstrumento({ notas, titulo = 'O solo no seu instrumento', nome = nomeNota, acordes, aoOuvirOriginal }: {
  notas: NotaDoSolo[]; titulo?: string; nome?: (nota: number) => string; aoOuvirOriginal?: (de: number, ate: number) => void;
  /** Os acordes da mesma gravação, para dizer e tocar sobre o que a frase é tocada. */
  acordes?: AcordeDaGravacao[];
}) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = daPessoa === 'nome' ? 'teclado' : daPessoa;
  const solo = useMemo(() => soloNoInstrumento(notas, onde), [notas, onde]);
  const [qual, setQual] = useState(0);
  const [comAcordes, setComAcordes] = useState(true);
  const [quem, setQuem] = useState<'app' | 'toco' | 'canto'>('app');
  // Outro solo no lugar pode ter menos frases.
  const vez = Math.min(qual, (solo?.frases.length ?? 1) - 1);
  const frase = solo?.frases[vez];
  const paraCantar = useMemo(() => frase && fraseParaCantar(frase), [frase]);
  const som = useRef<AoQuadro | null>(null);
  const escuta = useEscuta(TRECHO_DA_FRASE, (...q) => som.current?.(...q));
  if (!notas.length) return null;
  const porBaixo = frase && acordes ? acordesDaFrase(acordes, frase).map((a) => a.nome) : [];
  return (
    <Cartao titulo={titulo}>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={(['violao', 'baixo', 'teclado'] as const).map((o) => ({ valor: o, rotulo: o === 'violao' ? 'Violão ou guitarra' : ROTULO_DE_ONDE[o] }))} />
      {!solo || !frase ? <Texto>Esse solo vai do muito grave ao muito agudo e não cabe neste instrumento.</Texto> : (
        <>
          <Texto forte>{`Frase ${vez + 1} de ${solo.frases.length}, aos ${minutos(frase.de)} da música`}</Texto>
          <Fila>
            {vez > 0 && <Acao titulo="Frase anterior" aoTocar={() => setQual(vez - 1)} />}
            {vez < solo.frases.length - 1 && <Acao titulo="Próxima frase" aoTocar={() => setQual(vez + 1)} />}
            {aoOuvirOriginal && <Acao titulo="Ouvir na gravação" aoTocar={() => aoOuvirOriginal(frase.de, frase.ate)} />}
          </Fila>
          {solo.oitavas !== 0 && <Texto suave>{fraseDaOitava(solo.oitavas)}</Texto>}
          {porBaixo.length > 0 && <Texto>{`Sobre ${porBaixo.length > 1 ? 'os acordes' : 'o acorde'} ${juntar(porBaixo)}`}</Texto>}
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: 'O app toca' }, { valor: 'toco', rotulo: 'Agora eu toco' }, { valor: 'canto', rotulo: 'Agora eu canto' }]} />
          {quem === 'canto' && paraCantar ? (
            <>
              <Texto suave>Ouça a frase e cante devagar, uma nota de cada vez. O que a voz acha, a mão acha depois.</Texto>
              <ExercicioCanto key={paraCantar.id} ex={paraCantar} aoTerminar={nada} aoAparelho={nada} />
            </>
          ) : quem === 'toco' ? <PraticarFrase key={`${onde} ${vez} ${frase.de}`} quadro={frase.quadro} onde={onde} nome={nome} escuta={escuta} som={som} aoTerminar={vez < solo.frases.length - 1 ? () => setQual(vez + 1) : undefined} />
            : (
              <>
                {porBaixo.length > 0 && <Pilulas valor={comAcordes ? 'com' : 'so'} aoEscolher={(v) => setComAcordes(v === 'com')} opcoes={[{ valor: 'com', rotulo: 'Com os acordes' }, { valor: 'so', rotulo: 'Sem os acordes' }]} />}
                <TrechoNoInstrumento key={`${onde} ${vez} ${frase.de} ${comAcordes}`} quadro={comAcordes && porBaixo.length ? comOsAcordes(frase, acordes!) : frase.quadro} nome={nome} titulo="Ouvir a frase" />
              </>
            )}
          <ImprimirSolo solo={solo} onde={onde} titulo={titulo} nome={nome} />
          {frase.duvidas.length > 0 && <Texto suave>{`O app não teve certeza de: ${[...new Set(frase.duvidas.map(nome))].join(', ')}. Confira de ouvido.`}</Texto>}
        </>
      )}
    </Cartao>
  );
}
