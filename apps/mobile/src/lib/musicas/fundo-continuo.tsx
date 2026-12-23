import { View } from 'react-native';
import { Texto } from '@/lib/componentes';
import { espaco } from '@/lib/tema';
import { Acao, Redondo } from './campos-musica';
import { mesmoFundo, notasDoFundo, VOLUMES } from './notas-do-fundo';
import { mudarVolume, pararFundo, tocarFundo, useFundo, useTelaComFundo } from './usar-fundo';

/** Liga o fundo no tom da música. Some quando ele já está tocando: daí vale a barra de cima. */
export function LigarFundo({ tom }: { tom: string | null }) {
  const fundo = useFundo();
  if (fundo.tom || !tom || !notasDoFundo(tom)) return null;
  return <View style={{ alignItems: 'flex-start' }}><Acao titulo={`Fundo contínuo em ${tom}`} rotulo={`Tocar um fundo contínuo em ${tom}`} aoTocar={() => tocarFundo(tom)} /></View>;
}

/** Fica à vista enquanto o fundo toca. Mudou a música, é a pessoa quem decide a hora de passar para o tom novo. */
export function BarraDoFundo({ tom }: { tom: string | null }) {
  const fundo = useFundo();
  useTelaComFundo();
  if (!fundo.tom) return null;
  const passar = tom && notasDoFundo(tom) && !mesmoFundo(fundo.tom, tom) ? tom : null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
        <Acao titulo="Parar o fundo" aoTocar={pararFundo} />
        {passar && <Acao titulo={`Passar para ${passar}`} rotulo={`Passar o fundo de ${fundo.tom} para ${passar}`} aoTocar={() => tocarFundo(passar)} />}
      </View>
      <Texto suave>{`${fundo.tom} · ${fundo.volume + 1}/${VOLUMES.length}`}</Texto>
      <Redondo rotulo="Abaixar o fundo" texto="−" aoTocar={() => mudarVolume(-1)} />
      <Redondo rotulo="Aumentar o fundo" texto="+" aoTocar={() => mudarVolume(1)} />
    </View>
  );
}
