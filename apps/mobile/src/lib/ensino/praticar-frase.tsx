import { tr } from '@/lib/idioma';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { AFINACAO_BAIXO, AFINACAO_VIOLAO } from '../musicas/acorde';
import { Aviso } from '../musicas/campos-musica';
import { espaco } from '../tema';
import { TicoDiz } from '../tico';
import { ajusteDe, alturaDe } from './altura';
import { momentosDe, type Quadro } from './aula-no-instrumento';
import type { AoQuadro } from './entrada-microfone';
import { COMECO } from './ler-notas';
import type { useEscuta } from './microfone';
import { useMidi } from './midi';
import { Desenhado } from './no-instrumento';
import type { OndeVer } from './onde-ver';
import { brilho, OuvinteNotas, volume } from './ouvido';
import { tocarNota } from './som';
import { dicaDoSolo, responderSolo, resultadoDoSolo } from './tocar-solo';

const DURA = 0.8;

/** A pessoa toca a frase no tempo dela: a nota da vez acende e só anda quando sai certa. Sem nota e sem guardar nada. O microfone fica com quem chama, para não religar a cada frase. */
export function PraticarFrase({ quadro, onde, nome, escuta, som, aoTerminar }: {
  quadro: Quadro; onde: Exclude<OndeVer, 'nome'>; nome: (nota: number) => string;
  escuta: ReturnType<typeof useEscuta>; som: RefObject<AoQuadro | null>; aoTerminar?: () => void;
}) {
  const alvos = useMemo(() => quadro.sons.flatMap((s) => ('nota' in s ? [s.nota] : [])), [quadro]);
  const momentos = useMemo(() => momentosDe(quadro), [quadro]);
  const [resposta, setResposta] = useState(COMECO);
  const mudoAte = useRef(0);
  const calar = useRef<(() => void) | null>(null);
  useEffect(() => () => calar.current?.(), []);
  const terminou = resposta.em === alvos.length;
  const { captador, aparelho } = useMidi((e) => {
    if (e.tipo === 'toque' && (onde === 'teclado' || e.corda)) setResposta((r) => responderSolo(r, e.nota, alvos));
  }, [onde === 'teclado' ? 'teclado' : 'corda'], { semPedir: true });
  const pelaTela = (nota: number) => {
    calar.current?.();
    calar.current = tocarNota(nota, DURA);
    // O microfone não pode ouvir o que o próprio app toca.
    mudoAte.current = performance.now() + DURA * 1000 + 200;
    setResposta((r) => responderSolo(r, nota, alvos));
  };
  const { ligado } = escuta;
  useEffect(() => {
    if (onde === 'teclado' || !ligado || captador) return;
    const ajuste = ajusteDe(onde === 'baixo' ? AFINACAO_BAIXO : AFINACAO_VIOLAO);
    const ouvinte = new OuvinteNotas((ajuste.tamanho / 44_100) * 1000);
    const ouvir: AoQuadro = (buf, taxa, t) => {
      if (t < mudoAte.current) return;
      const fim = buf.subarray(buf.length - 1024);
      const nota = ouvinte.quadro(t, alturaDe(buf, taxa, ajuste), volume(fim), brilho(fim));
      if (nota !== null) setResposta((r) => responderSolo(r, nota, alvos));
    };
    som.current = ouvir;
    return () => { if (som.current === ouvir) som.current = null; };
  }, [onde, ligado, captador, alvos, som]);

  const ligada = captador || (onde === 'teclado' && aparelho);
  // Uma nota só não tem momentos: o desenho já mostra tudo.
  const vez = momentos[Math.min(resposta.em, alvos.length - 1)] ?? null;
  return (
    <View style={{ gap: espaco.m }}>
      {!terminou && (
        <View accessibilityLiveRegion="polite">
          <Texto forte>{dicaDoSolo(resposta, alvos, nome)}</Texto>
          <Texto suave>{tr('Nota {0} de {1}, sem pressa. {2}', resposta.em + 1, alvos.length, ligada ? tr('Toque no instrumento ligado ou no desenho.') : onde !== 'teclado' && ligado ? tr('Toque no seu instrumento ou no desenho.') : tr('Toque no desenho.'))}</Texto>
        </View>
      )}
      <Desenhado quadro={quadro} agora={terminou ? null : vez} soou={0} nome={nome} aoTocar={pelaTela} />
      {onde !== 'teclado' && !ligado && !captador && !terminou && (
        <>
          <Texto suave>{tr('O app também ouve o seu instrumento, aqui no aparelho. O som não é gravado nem enviado.')}</Texto>
          {!!escuta.erro && <Aviso>{escuta.erro}</Aviso>}
          <Botao secundario titulo={tr('Ligar o microfone')} onPress={escuta.ligar} />
        </>
      )}
      {terminou && (
        <View style={{ gap: espaco.p }} accessibilityLiveRegion="polite">
          <TicoDiz humor="animado">{resultadoDoSolo(resposta)}</TicoDiz>
          <Botao secundario titulo={tr('Tocar de novo')} onPress={() => setResposta(COMECO)} />
          {aoTerminar && <Botao titulo={tr('Tocar a próxima frase')} onPress={aoTerminar} />}
        </View>
      )}
    </View>
  );
}
