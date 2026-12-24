import { tr } from '@/lib/idioma';
import { useMemo, useRef, useState } from 'react';
import { Cartao, Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { Pilulas } from '../pilulas';
import { juntar } from '../prontidao-dados';
import { type AcordeDaGravacao, acordesDaFrase, comOsAcordes } from './acordes-do-solo';
import { ROTULO_DE_ONDE, useOndeVer } from './acorde-andando';
import { nomeNota } from './avaliacao';
import { fraseParaCantar } from './cantar-solo';
import { type CorrecaoDeNotas, CorrigirNotas } from './corrigir-notas';
import type { AoQuadro } from './entrada-microfone';
import { TRECHO_DA_FRASE } from './exercicio-frase';
import { ExercicioCanto } from './exercicios';
import { useEscuta } from './microfone';
import { TrechoNoInstrumento } from './no-instrumento';
import { ImprimirSolo } from './imprimir-solo';
import { PraticarFrase } from './praticar-frase';
import { fraseDaOitava, minutos, type NotaDoSolo, pedacoDaFrase, soloNoInstrumento } from './solo-no-instrumento';

const nada = () => undefined;

/** O tocador da gravação de onde o solo veio. Tudo em segundos da música. */
export interface NaGravacao {
  ouvir: (de: number, ate: number) => void;
  /** Repete o pedaço, começando devagar e subindo sozinho. */
  estudar: (de: number, ate: number) => void;
  parar: () => void;
  /** O que está repetindo agora. */
  volta: { de: number; ate: number } | null; velocidade: number;
}

/** O solo de uma gravação, frase por frase, no instrumento da pessoa. */
export function SoloNoInstrumento({ notas, titulo = tr('O solo no seu instrumento'), nome = nomeNota, acordes, gravacao, correcao }: {
  notas: NotaDoSolo[]; titulo?: string; nome?: (nota: number) => string; gravacao?: NaGravacao; correcao?: CorrecaoDeNotas;
  /** Os acordes da mesma gravação, para dizer e tocar sobre o que a frase é tocada. */
  acordes?: AcordeDaGravacao[];
}) {
  const [daPessoa, escolher] = useOndeVer();
  const onde = daPessoa === 'nome' ? 'teclado' : daPessoa;
  const solo = useMemo(() => soloNoInstrumento(notas, onde), [notas, onde]);
  const [qual, setQual] = useState(0);
  const [comAcordes, setComAcordes] = useState(true);
  const [quem, setQuem] = useState<'app' | 'toco' | 'canto'>('app');
  const [corrigindo, setCorrigindo] = useState(false);
  // Outro solo no lugar pode ter menos frases.
  const vez = Math.min(qual, (solo?.frases.length ?? 1) - 1);
  const frase = solo?.frases[vez];
  const paraCantar = useMemo(() => frase && fraseParaCantar(frase), [frase]);
  const som = useRef<AoQuadro | null>(null);
  const escuta = useEscuta(TRECHO_DA_FRASE, (...q) => som.current?.(...q));
  const desfazer = correcao?.desfazer && <Acao titulo={tr('Voltar ao que o app ouviu')} rotulo={tr('Voltar às notas que o app ouviu: {0}', titulo)} aoTocar={correcao.desfazer} />;
  if (!notas.length) return desfazer ? <Cartao titulo={titulo}><Texto>{tr('Você tirou todas as notas.')}</Texto><Fila>{desfazer}</Fila></Cartao> : null;
  const pedaco = frase && pedacoDaFrase(frase);
  const repetindo = !!pedaco && gravacao?.volta?.de === pedaco.de && gravacao.volta.ate === pedaco.ate;
  const porBaixo = frase && acordes ? acordesDaFrase(acordes, frase).map((a) => a.nome) : [];
  return (
    <Cartao titulo={titulo}>
      <Pilulas valor={onde} aoEscolher={escolher} opcoes={(['violao', 'baixo', 'teclado'] as const).map((o) => ({ valor: o, rotulo: o === 'violao' ? tr('Violão ou guitarra') : ROTULO_DE_ONDE[o] }))} />
      {!solo || !frase ? <Texto>{tr('Esse solo vai do muito grave ao muito agudo e não cabe neste instrumento.')}</Texto> : (
        <>
          <Texto forte>{tr('Frase {0} de {1}, aos {2} da música', vez + 1, solo.frases.length, minutos(frase.de))}</Texto>
          <Fila>
            {vez > 0 && <Acao titulo={tr('Frase anterior')} aoTocar={() => setQual(vez - 1)} />}
            {vez < solo.frases.length - 1 && <Acao titulo={tr('Próxima frase')} aoTocar={() => setQual(vez + 1)} />}
            {gravacao && <Acao titulo={tr('Ouvir na gravação')} aoTocar={() => gravacao.ouvir(frase.de, frase.ate)} />}
            {gravacao && pedaco && (repetindo
              ? <Acao titulo={tr('Parar de repetir')} rotulo={tr('Parar de repetir esta frase')} aoTocar={gravacao.parar} />
              : <Acao titulo={tr('Repetir devagar na gravação')} rotulo={tr('Repetir esta frase na gravação. Começa a 50% e sobe a cada duas voltas')} aoTocar={() => gravacao.estudar(pedaco.de, pedaco.ate)} />)}
          </Fila>
          {repetindo && <Texto suave>{tr('Repetindo esta frase na gravação, a {0}% da velocidade. Toque junto.', Math.round(gravacao!.velocidade * 100))}</Texto>}
          {solo.oitavas !== 0 && <Texto suave>{fraseDaOitava(solo.oitavas)}</Texto>}
          {porBaixo.length > 0 && <Texto>{tr('Sobre {0} {1}', porBaixo.length > 1 ? tr('os acordes') : tr('o acorde'), juntar(porBaixo))}</Texto>}
          <Pilulas valor={quem} aoEscolher={setQuem} opcoes={[{ valor: 'app', rotulo: tr('O app toca') }, { valor: 'toco', rotulo: tr('Agora eu toco') }, { valor: 'canto', rotulo: tr('Agora eu canto') }]} />
          {quem === 'canto' && paraCantar ? (
            <>
              <Texto suave>{tr('Ouça a frase e cante devagar, uma nota de cada vez. O que a voz acha, a mão acha depois.')}</Texto>
              <ExercicioCanto key={paraCantar.id} ex={paraCantar} aoTerminar={nada} aoAparelho={nada} />
            </>
          ) : quem === 'toco' ? <PraticarFrase key={`${onde} ${vez} ${frase.de} ${frase.notas.map((n) => n.nota).join(' ')}`} quadro={frase.quadro} onde={onde} nome={nome} escuta={escuta} som={som} aoTerminar={vez < solo.frases.length - 1 ? () => setQual(vez + 1) : undefined} />
            : (
              <>
                {porBaixo.length > 0 && <Pilulas valor={comAcordes ? 'com' : 'so'} aoEscolher={(v) => setComAcordes(v === 'com')} opcoes={[{ valor: 'com', rotulo: tr('Com os acordes') }, { valor: 'so', rotulo: tr('Sem os acordes') }]} />}
                <TrechoNoInstrumento key={`${onde} ${vez} ${frase.de} ${comAcordes} ${frase.notas.map((n) => n.nota).join(' ')}`} quadro={comAcordes && porBaixo.length ? comOsAcordes(frase, acordes!) : frase.quadro} nome={nome} titulo={tr('Ouvir a frase')} />
              </>
            )}
          <ImprimirSolo solo={solo} onde={onde} titulo={titulo} nome={nome} />
          {frase.duvidas.length > 0 && <Texto suave>{tr('O app não teve certeza de: {0}. Confira de ouvido.', [...new Set(frase.duvidas.map(nome))].join(', '))}</Texto>}
          {correcao && (corrigindo ? <CorrigirNotas notas={frase.notas} duvidas={frase.duvidas} nome={nome} correcao={correcao} aoFechar={() => setCorrigindo(false)} />
            : <Fila><Acao titulo={tr('Corrigir uma nota')} rotulo={tr('Corrigir uma nota da frase {0}: {1}', vez + 1, titulo)} aoTocar={() => setCorrigindo(true)} />{desfazer}</Fila>)}
        </>
      )}
    </Cartao>
  );
}
