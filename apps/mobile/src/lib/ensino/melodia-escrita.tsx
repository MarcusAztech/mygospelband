import { tr } from '@/lib/idioma';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { DICA_CLAVE, NOME_CLAVE } from './ler-notas';
import type { MelodiaEscrita } from './melodia-na-pauta';
import { PautaDeNotas } from './partitura-notas';

/** A melodia cantada na pauta: ler com uma música que a pessoa já sabe. */
export function MelodiaEscritaNaPauta({ escrita: { clave, linhas } }: { escrita: MelodiaEscrita }) {
  const router = useRouter();
  const comSinal = linhas.flat().some((n) => n.acidente !== 0);
  return (
    <Cartao titulo={tr('A sua melodia na pauta')}>
      <Texto>{tr('{0}. Cante de novo e siga as bolinhas com o dedo: quando a voz sobe, elas sobem.', NOME_CLAVE[clave])}</Texto>
      {linhas.map((notas, i) => <View key={i}><PautaDeNotas clave={clave} notas={notas} /></View>)}
      <Texto suave>{DICA_CLAVE[clave]}</Texto>
      {comSinal && <Texto suave>{tr('O sinal antes da bolinha vale só para ela.')}</Texto>}
      <Texto suave>{tr('Aqui está só a altura das notas, na altura da sua voz. Quanto cada uma dura não aparece.')}</Texto>
      <Botao secundario titulo={tr('Treinar ler notas')} onPress={() => router.push('/notas')} />
    </Cartao>
  );
}
