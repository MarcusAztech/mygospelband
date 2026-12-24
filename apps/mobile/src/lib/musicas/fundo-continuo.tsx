import { tr } from '@/lib/idioma';
import { View } from 'react-native';
import { Cartao, Texto } from '@/lib/componentes';
import { Pilulas } from '@/lib/pilulas';
import { espaco } from '@/lib/tema';
import { NOTAS } from '@/lib/tom';
import { Acao, Redondo } from './campos-musica';
import { mesmoFundo, notasDoFundo, VOLUMES } from './notas-do-fundo';
import { mudarVolume, pararFundo, tocarFundo, useFundo, useTelaComFundo } from './usar-fundo';

/** Liga o fundo no tom da música. Some quando ele já está tocando: daí vale a barra de cima. */
export function LigarFundo({ tom }: { tom: string | null }) {
  const fundo = useFundo();
  if (fundo.tom || !tom || !notasDoFundo(tom)) return null;
  return <View style={{ alignItems: 'flex-start' }}><Acao titulo={tr('Fundo contínuo em {0}', tom)} rotulo={tr('Tocar um fundo contínuo em {0}', tom)} aoTocar={() => tocarFundo(tom)} /></View>;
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
        <Acao titulo={tr('Parar o fundo')} aoTocar={pararFundo} />
        {passar && <Acao titulo={tr('Passar para {0}', passar)} rotulo={tr('Passar o fundo de {0} para {1}', fundo.tom, passar)} aoTocar={() => tocarFundo(passar)} />}
      </View>
      <Texto suave>{`${fundo.tom} · ${fundo.volume + 1}/${VOLUMES.length}`}</Texto>
      <Redondo rotulo={tr('Abaixar o fundo')} texto="−" aoTocar={() => mudarVolume(-1)} />
      <Redondo rotulo={tr('Aumentar o fundo')} texto="+" aoTocar={() => mudarVolume(1)} />
    </View>
  );
}

/** Fora de uma música, para a hora da oração: tocar numa nota liga o fundo nela ou passa para ela aos poucos. */
export function CartaoDoFundo() {
  const { tom } = useFundo();
  return (
    <Cartao titulo={tr('Fundo contínuo')}>
      <Texto suave>{tr('Um som parado, para a oração ou para emendar uma música na outra. Serve ao tom maior e ao menor.')}</Texto>
      <Pilulas opcoes={NOTAS.map((n) => ({ valor: n, rotulo: n }))} valor={NOTAS.find((n) => mesmoFundo(n, tom)) ?? null} aoEscolher={tocarFundo} />
      <BarraDoFundo tom={null} />
    </Cartao>
  );
}
