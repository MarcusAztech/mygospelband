import { tr } from '@/lib/idioma';
import type { ParteMapa } from '@mgb/contratos';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { Acao } from './campos-musica';
import { marcarParte, momentoTexto, marcarNoMapa } from './trechos-do-video';

/**
 * A pessoa ouve o vídeo noutro aparelho ou janela e toca quando cada parte começa. O app só conta o tempo:
 * não toca, não lê e não grava nada do YouTube.
 */
export function MarcarOuvindo({ mapa, partes, maximo, aoMudar }: { mapa: ParteMapa[]; partes: readonly string[]; maximo: number; aoMudar: (m: ParteMapa[]) => void }) {
  const [aberto, setAberto] = useState(false);
  const [inicio, setInicio] = useState<number | null>(null);
  const [agora, setAgora] = useState(0);
  // Os mapas de antes de cada toque, para desfazer. Com mapa pronto, cada toque anda para a parte seguinte.
  const [antes, setAntes] = useState<ParteMapa[][]>([]);
  const [montando, setMontando] = useState(false);
  useEffect(() => {
    if (inicio === null) return;
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, [inicio]);
  const segundos = inicio === null ? 0 : Math.max(0, Math.floor((agora - inicio) / 1000));
  const fechar = () => { setAberto(false); setInicio(null); setAntes([]); };
  const mudar = (novo: ParteMapa[]) => { setAntes((a) => [...a, mapa]); aoMudar(novo); };
  const tocou = () => Math.max(0, Math.floor((Date.now() - inicio!) / 1000));
  const seguinte = montando ? undefined : mapa[antes.length];

  if (!aberto) return <Acao titulo={mapa.length > 0 ? tr('Marcar os começos ouvindo o vídeo') : tr('Montar o mapa ouvindo o vídeo')} aoTocar={() => { setMontando(mapa.length === 0); setAberto(true); }} />;
  return (
    <View style={estilos.caixa}>
      {inicio === null ? (
        <>
          <Texto>{tr('Abra o vídeo noutro aparelho ou noutra janela. Toque em Começar no instante em que o vídeo começar, do zero{0}', montando ? tr(' e, a cada parte nova, toque no nome dela.') : tr(' e, depois, no botão da parte assim que ela entrar.'))}</Texto>
          <Texto suave>{tr('Espere os anúncios acabarem e não pause o vídeo.')}</Texto>
          <Botao titulo={tr('Começar')} onPress={() => { const t = Date.now(); setAgora(t); setInicio(t); }} />
        </>
      ) : (
        <>
          <Text style={estilos.relogio}>{momentoTexto(segundos)}</Text>
          {montando && mapa.length < maximo && (
            <View style={estilos.fila}>
              {partes.map((parte) => <Acao key={parte} titulo={parte} rotulo={tr('{0} começa agora', parte)} aoTocar={() => mudar([...mapa, marcarParte({ parte, vezes: 1 }, tocou())])} />)}
            </View>
          )}
          {seguinte && <Botao titulo={tr('{0} começa agora', seguinte.parte)} onPress={() => mudar(marcarNoMapa(mapa, antes.length, tocou()))} />}
          {!montando && !seguinte && <Texto forte>{tr('Todas as partes foram marcadas.')}</Texto>}
          {antes.length > 0 && <Texto suave>{tr('Última: {0}', ultimaMarcada(mapa, montando ? mapa.length - 1 : antes.length - 1))}</Texto>}
        </>
      )}
      <View style={estilos.fila}>
        {antes.length > 0 && <Acao titulo={tr('Desfazer')} rotulo={tr('Desfazer a última marca')} aoTocar={() => { aoMudar(antes[antes.length - 1]!); setAntes((a) => a.slice(0, -1)); }} />}
        <Acao titulo={antes.length > 0 ? tr('Terminar') : tr('Fechar')} rotulo={tr('Fechar a marcação pelo vídeo')} aoTocar={fechar} />
      </View>
    </View>
  );
}

function ultimaMarcada(mapa: ParteMapa[], n: number): string {
  const p = mapa[n];
  return p ? `${p.parte}, ${momentoTexto(p.noVideo ?? 0)}` : '';
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.p, padding: espaco.m, borderRadius: raio.cartao, backgroundColor: cores.primariaClara },
  relogio: { fontFamily: fontes.titulo, fontSize: 34, color: cores.primariaTexto, textAlign: 'center' },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
