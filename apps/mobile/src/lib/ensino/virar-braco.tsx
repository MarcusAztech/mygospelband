import { tr } from '@/lib/idioma';
import { View } from 'react-native';
import { Texto } from '../componentes';
import { Acao } from '../musicas/campos-musica';
import { espaco } from '../tema';
import { guardarCanhoto, useCanhoto } from './canhoto';

/** Embaixo do desenho do braço: vira para canhoto e volta. */
export function VirarBraco() {
  const canhoto = useCanhoto();
  return (
    <View style={{ alignItems: 'flex-start', gap: espaco.p }}>
      {canhoto && <Texto suave>{tr('Braço virado para canhoto. Onde o texto diz mão direita, use a esquerda, e o contrário.')}</Texto>}
      <Acao titulo={canhoto ? tr('Desenho para destro') : tr('Sou canhoto')} rotulo={canhoto ? tr('Voltar o desenho do braço para destro') : tr('Sou canhoto: virar o desenho do braço')} aoTocar={() => guardarCanhoto(!canhoto)} />
    </View>
  );
}
