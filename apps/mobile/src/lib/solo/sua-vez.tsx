import type { Solo } from '@mgb/contratos';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { alturaDe } from '../ensino/altura';
import { nomeNaAula, notaDaCorda } from '../ensino/avaliacao';
import { COMECO } from '../ensino/ler-notas';
import { useEscuta } from '../ensino/microfone';
import { brilho, OuvinteNotas, volume } from '../ensino/ouvido';
import { BarraProgresso } from '../ensino/passo';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { espaco } from '../tema';
import { TicoDiz } from '../tico';
import { BracoDaNota } from './guitarra-plana';
import { AJUSTE_DO_SOLO } from './ouvido-do-solo';
import { dizerNota, notasDaParte, pularNota, responderSolo } from './textos';
import type { Tocador } from './tocador';

/** Tempo em que o microfone não vale, porque o som é do próprio app. */
const SOM_DO_APP_MS = 2000;
/** Depois de tantos erros na mesma nota, o app lembra que dá para pular. */
const TRAVOU = 3;

/** A pessoa toca o solo no seu tempo: a guitarra mostra a próxima nota e só anda quando ela sai certa. */
export function SuaVez({ solo, parte, tocador, aoResponder, aoTocar, aoMudarNota }: {
  solo: Solo; parte: number | null; tocador: Tocador;
  /** Por onde os toques na guitarra da tela chegam aqui. */
  aoResponder: RefObject<((midi: number) => void) | null>;
  aoTocar: (corda: number, casa: number) => void;
  aoMudarNota: (em: number) => void;
}) {
  const [notas] = useState(() => notasDaParte(solo, parte));
  const [resposta, setResposta] = useState(COMECO);
  const ouvinte = useRef(new OuvinteNotas());
  const mudoAte = useRef(0);
  const nota = notas[resposta.em];
  const calar = () => { mudoAte.current = performance.now() + SOM_DO_APP_MS; };

  const responder = (midi: number) => setResposta((e) => responderSolo(e, midi, solo, notas));
  const escuta = useEscuta(AJUSTE_DO_SOLO.tamanho, (buf, taxa, t) => {
    if (t < mudoAte.current) return;
    const fim = buf.subarray(buf.length - 1024);
    const ouvida = ouvinte.current.quadro(t, alturaDe(buf, taxa, AJUSTE_DO_SOLO), volume(fim), brilho(fim));
    if (ouvida !== null) responder(ouvida);
  });
  useEffect(() => {
    aoResponder.current = (midi) => { calar(); responder(midi); };
    return () => { aoResponder.current = null; };
  });
  const em = (nota ?? notas.at(-1)!).em;
  useEffect(() => { aoMudarNota(em); }, [em]);

  if (!nota) {
    const certas = resposta.deprimeira.filter(Boolean).length;
    const quanto = Math.round((certas / notas.length) * 100);
    return (
      <Cartao titulo="Chegou ao fim">
        <TicoDiz humor={quanto >= 70 ? 'animado' : 'sorrindo'}>
          {`${certas} de ${notas.length} notas de primeira. ${quanto >= 90 ? 'Agora toque junto com o som, a 75%.' : 'Repita uma parte por vez que a mão decora.'}`}
        </TicoDiz>
        <Botao titulo="Tocar de novo" onPress={() => { ouvinte.current = new OuvinteNotas(); setResposta(COMECO); }} />
      </Cartao>
    );
  }
  const texto = dizerNota(nota, notas[resposta.em - 1]);
  const midi = notaDaCorda(solo.afinacao, nota.corda, nota.casa);
  return (
    <Cartao titulo={`Nota ${resposta.em + 1} de ${notas.length}`}>
      <BarraProgresso etapa={resposta.em} total={notas.length} />
      <View accessibilityLiveRegion="polite" style={{ gap: espaco.pp }}>
        <Texto forte>{`${nomeNaAula(midi)}: ${texto}.`}</Texto>
        {resposta.errada !== null && <Texto suave>{`Ouvi ${nomeNaAula(resposta.errada)}. Tente de novo.${resposta.erros >= TRAVOU ? ' Se travou, pule esta nota.' : ''}`}</Texto>}
      </View>
      <BracoDaNota solo={solo} nota={nota} aoTocar={aoTocar} />
      <Fila>
        <Acao titulo="Ouvir esta nota" aoTocar={() => { calar(); tocador.nota(midi + nota.sobe); }} />
        <Acao titulo="Pular esta nota" aoTocar={() => setResposta(pularNota)} />
      </Fila>
      {!escuta.ligado && <Botao titulo="Tocar com o meu instrumento" onPress={() => void escuta.ligar()} />}
      {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
      <Texto suave>{escuta.ligado
        ? 'Estou ouvindo. Toque sem pressa: só ando quando a nota sai certa. O som não é gravado nem enviado.'
        : 'Pode tocar no desenho, na guitarra 3D ou ligar o microfone e usar o seu instrumento.'}</Texto>
    </Cartao>
  );
}
