import { tr } from '@/lib/idioma';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { VagasParaAssumir } from '@/lib/ministerio/trocas';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Trocas de escala: vagas oferecidas por quem não pode ir (o link do e-mail cai aqui). */
export default function TelaTrocas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Trocas de escala'), headerLeft: () => <BotaoVoltar para="/" /> }} />
      <TicoDiz>{tr('Imprevisto acontece. Quem não pode oferece a vaga, quem pode assume. Quem chegar primeiro leva, e a liderança vê tudo.')}</TicoDiz>
      {!carregando && !token && <Texto>{tr('Entre com seu e-mail para ver as trocas.')}</Texto>}
      {token && igrejaId && <VagasParaAssumir igrejaId={igrejaId} token={token} todas />}
    </Tela>
  );
}
