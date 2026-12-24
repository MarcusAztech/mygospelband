import { tr } from '@/lib/idioma';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Texto } from '../componentes';
import { Acao, Aviso, Redondo } from '../musicas/campos-musica';
import { cores, espaco, fontes } from '../tema';
import { criarCaca, NOTA_MAXIMA, NOTA_MINIMA, nomeComOitava } from './extensao';
import { useMicrofone } from './microfone';
import { tocarNota } from './som';

/** Uma nota escolhida de ouvido (mais, menos, ouvir) ou cantada no microfone. */
export function AcharNota({ rotulo, lado, valor, inicial, aoMudar }: {
  rotulo: string; lado: 'grave' | 'aguda'; valor: number | null;
  /** De onde os botões partem enquanto não há nota. */
  inicial: number; aoMudar: (nota: number) => void;
}) {
  const [cantando, setCantando] = useState(false);
  const parar = useRef<(() => void) | null>(null);
  useEffect(() => () => parar.current?.(), []);
  const ouvir = (nota: number) => { parar.current?.(); parar.current = tocarNota(nota, 1.2); };
  const mudar = (nota: number) => {
    const dentro = Math.max(NOTA_MINIMA, Math.min(NOTA_MAXIMA, nota));
    aoMudar(dentro);
    ouvir(dentro);
  };
  const nome = rotulo.toLowerCase();

  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>{rotulo}</Texto>
      <View style={estilos.linha}>
        <Redondo rotulo={tr('Descer: {0}', nome)} texto="−" aoTocar={() => mudar(valor === null ? inicial : valor - 1)} />
        <Text style={estilos.nota} accessibilityLiveRegion="polite">{valor === null ? '–' : nomeComOitava(valor)}</Text>
        <Redondo rotulo={tr('Subir: {0}', nome)} texto="+" aoTocar={() => mudar(valor === null ? inicial : valor + 1)} />
        {!cantando && valor !== null && <Acao titulo={tr('Ouvir')} rotulo={tr('Ouvir: {0}', nome)} aoTocar={() => ouvir(valor)} />}
        <Acao titulo={cantando ? tr('Pronto') : tr('Cantar')} rotulo={`${cantando ? tr('Pronto') : tr('Cantar')}: ${nome}`} aoTocar={() => { parar.current?.(); setCantando((c) => !c); }} />
      </View>
      {cantando && <Escuta lado={lado} aoAchar={aoMudar} />}
    </View>
  );
}

/** Fica montada só enquanto escuta: ao sair, o microfone desliga. */
function Escuta({ lado, aoAchar }: { lado: 'grave' | 'aguda'; aoAchar: (nota: number) => void }) {
  const mic = useMicrofone();
  const achar = useRef(aoAchar);
  achar.current = aoAchar;
  useEffect(() => {
    const caca = criarCaca(lado);
    let ultima: number | null = null;
    mic.ouvir((hz) => {
      const nota = caca(performance.now(), hz);
      if (nota !== null && nota !== ultima) { ultima = nota; achar.current(nota); }
    });
    void mic.ligar();
    return () => mic.ouvir(null);
  }, [lado, mic.ouvir, mic.ligar]);

  if (mic.erro) return <Aviso>{mic.erro}</Aviso>;
  return (
    <View style={{ gap: 4 }}>
      <Texto suave>
        {lado === 'grave' ? tr('Cante "ô" numa nota confortável e vá descendo, segurando um segundo em cada uma. Pare quando virar sopro.')
          : tr('Cante "ô" numa nota confortável e vá subindo, segurando um segundo em cada uma. Pare antes de forçar.')}
      </Texto>
      <Texto suave>{mic.frequencia ? tr('Ouvindo {0}', nomeComOitava(Math.round(69 + 12 * Math.log2(mic.frequencia / 440)))) : tr('Ouvindo…')}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: espaco.p },
  nota: { minWidth: 52, textAlign: 'center', fontFamily: fontes.titulo, fontSize: 22, color: cores.primariaTexto },
});
