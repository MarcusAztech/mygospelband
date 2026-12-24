import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { cores, fontes } from '@/lib/tema';
import { useProntidao } from '@/lib/prontidao';
import { caminhoDaEquipe, caminhoDaPessoa, etapaDeAgora, type ChaveEtapa, type Etapa } from './caminho-dados';
import { Laco } from './laco';
import { menosMovimento } from './menos';

const DESENHO: Record<ChaveEtapa, string> = {
  escala: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4',
  musicas: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
  treino: 'M4 12h2l3-7 5 14 3-7h3',
  ensaio: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM6 11a6 6 0 0012 0M12 17v4',
  culto: 'M12 2v6M9.5 4.5h5M4 21V13l8-5 8 5v8zM10 21v-5h4v5',
};
const PASSO_MS = 260;

/** O trilho entre duas paradas: enche quando a parada de trás está pronta. */
function Trecho({ cheio, ordem }: { cheio: boolean; ordem: number }) {
  const v = useRef(new Animated.Value(menosMovimento() && cheio ? 1 : 0)).current;
  useEffect(() => {
    const parado = menosMovimento();
    const a = Animated.timing(v, { toValue: cheio ? 1 : 0, duration: parado ? 0 : PASSO_MS, delay: parado ? 0 : 250 + ordem * PASSO_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    a.start();
    return () => a.stop();
  }, [cheio, ordem, v]);
  return (
    <View pointerEvents="none" style={estilos.trecho}>
      <View style={estilos.trilho}>
        <Animated.View style={[estilos.cheio, { transform: [{ scaleX: v }], transformOrigin: 'left' } as object]} />
      </View>
    </View>
  );
}

/**
 * O caminho até o culto, ligando as áreas do app: escala, músicas, treino, ensaio e o dia.
 * Cada parada mostra como está e leva para a tela que resolve aquela parte.
 */
export function Caminho({ etapas, aqui }: { etapas: Etapa[]; aqui?: ChaveEtapa }) {
  const router = useRouter();
  const agora = etapaDeAgora(etapas);
  return (
    <View style={estilos.caminho} role="list" aria-label={tr('Caminho até o encontro')}>
      {etapas.map((e, i) => {
        const atual = i === agora;
        const cor = e.feito ? cores.sobrePrimaria : atual ? cores.ambarTexto : cores.textoSuave;
        const miolo = (
          <>
            <View style={estilos.volta}>
              {atual && <Laco tipo="onda" style={estilos.onda}>{null}</Laco>}
              <View style={[estilos.bola, e.feito && estilos.feita, atual && estilos.atual]}>
                <Svg width={20} height={20} viewBox="0 0 24 24" aria-hidden>
                  <Path d={DESENHO[e.chave]} stroke={cor} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
              {e.feito && <View style={estilos.selo}><Text style={estilos.certo}>✓</Text></View>}
            </View>
            <Text style={[estilos.nome, atual && { color: cores.texto }]} numberOfLines={1}>{e.nome}</Text>
            <Text style={[estilos.detalhe, atual && { color: cores.ambarTexto, fontFamily: fontes.textoForte }]} numberOfLines={2}>{e.detalhe}</Text>
          </>
        );
        const rotulo = `${e.nome}: ${e.detalhe}${e.feito ? tr(', pronto') : atual ? tr(', é a parada de agora') : ''}`;
        return (
          <View key={e.chave} role="listitem" style={estilos.parada}>
            {i > 0 && <Trecho cheio={etapas[i - 1]!.feito} ordem={i - 1} />}
            {e.rota && e.chave !== aqui
              ? <Pressable accessibilityRole="link" accessibilityLabel={rotulo} onPress={() => router.push(e.rota!)} style={({ pressed }) => [estilos.toque, pressed && { transform: [{ scale: 0.94 }] }]}>{miolo}</Pressable>
              : <View accessible accessibilityLabel={rotulo} style={estilos.toque}>{miolo}</View>}
          </View>
        );
      })}
    </View>
  );
}

interface Pedido { culto: Culto; todos: Culto[]; igrejaId: string; token: string; aqui?: ChaveEtapa }

/** Quem está na escala vê o próprio caminho; a liderança que não toca vê o da equipe. Os outros não têm caminho a seguir. */
export function CaminhoDoCulto({ culto, todos, igrejaId, token, usuarioId, equipe, aqui }: Pedido & { usuarioId: string | null | undefined; equipe?: boolean }) {
  const { data } = useProntidao(token, igrejaId, culto.id);
  const minhas = culto.escala.filter((e) => !!usuarioId && e.usuarioId === usuarioId);
  const pedido = { culto, todos, igrejaId, agora: new Date() };
  if (equipe) return <Caminho aqui={aqui} etapas={caminhoDaEquipe({ ...pedido, percentual: data?.percentual ?? null })} />;
  if (!minhas.length) return null;
  const confirmacao = minhas.every((e) => e.confirmacao === 'recusado') ? 'recusado' : minhas.some((e) => e.confirmacao === 'pendente') ? 'pendente' : 'confirmado';
  if (confirmacao === 'recusado') return null;
  return <Caminho aqui={aqui} etapas={caminhoDaPessoa({ ...pedido, confirmacao, percentual: data?.pessoas.find((p) => p.usuarioId === usuarioId)?.percentual ?? null })} />;
}

const BOLA = 40;
const estilos = StyleSheet.create({
  caminho: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 6 },
  parada: { flex: 1, minWidth: 0 },
  toque: { alignItems: 'center', gap: 2, minHeight: 78 },
  // Da borda da bola de trás até a borda desta (a bola de trás é desenhada antes: por cima dela o trilho apareceria).
  trecho: { position: 'absolute', top: BOLA / 2 - 2, left: '-50%', width: '100%', paddingHorizontal: BOLA / 2 },
  trilho: { height: 4, backgroundColor: cores.campoBorda, overflow: 'hidden' },
  cheio: { width: '100%', height: 4, backgroundColor: cores.primaria },
  volta: { width: BOLA, height: BOLA },
  onda: { position: 'absolute', width: BOLA, height: BOLA, borderRadius: BOLA / 2, backgroundColor: cores.ambar },
  bola: { width: BOLA, height: BOLA, borderRadius: BOLA / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao, borderWidth: 3, borderColor: cores.campoBorda },
  feita: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  atual: { backgroundColor: cores.ambarClaro, borderColor: cores.ambar },
  selo: { position: 'absolute', right: -5, top: -4, width: 18, height: 18, borderRadius: 9, backgroundColor: cores.certo, borderWidth: 2, borderColor: cores.cartao, alignItems: 'center', justifyContent: 'center' },
  certo: { fontFamily: fontes.textoForte, fontSize: 9, lineHeight: 12, color: cores.sobreCerto },
  nome: { fontFamily: fontes.titulo, fontSize: 13, color: cores.textoSuave },
  detalhe: { fontFamily: fontes.textoMedio, fontSize: 12, lineHeight: 15, color: cores.textoSuave, textAlign: 'center' },
});
