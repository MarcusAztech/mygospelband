import { tr } from '@/lib/idioma';
import type { Letra } from '@mgb/contratos';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Texto } from '../componentes';
import { espaco } from '../tema';
import { semitons, tomComCapo } from '../tom';
import { Acao, Redondo } from './campos-musica';
import { sugerirCapo } from './capo';

/** Escolha da casa do capotraste, com a sugestão da que deixa os acordes mais fáceis. Some quando não se sabe o tom em que a cifra foi escrita. */
export function Capotraste({ letra, tom, casa, aoMudar }: { letra: Pick<Letra, 'conteudo' | 'tom'>; tom: string | null; casa: number; aoMudar: (casa: number) => void }) {
  const sugestao = useMemo(() => sugerirCapo(letra.conteudo ?? '', letra.tom, tom), [letra.conteudo, letra.tom, tom]);
  if (semitons(letra.tom, tom) === null) return null;
  const mudar = (c: number) => aoMudar(Math.max(0, Math.min(9, c)));
  return (
    <View style={{ gap: espaco.p }}>
      <View style={estilos.linha}>
        <View style={{ flex: 1 }}><Texto suave>{casa ? tr('Capotraste na casa {0}: acordes de {1}', casa, tomComCapo(tom, casa)) : tr('Capotraste: sem')}</Texto></View>
        <Redondo rotulo={tr('Capotraste uma casa para baixo')} texto="−" aoTocar={() => mudar(casa - 1)} />
        <Redondo rotulo={tr('Capotraste uma casa para cima')} texto="+" aoTocar={() => mudar(casa + 1)} />
      </View>
      {sugestao && sugestao.casa !== casa && (
        <Acao titulo={tr('Mais fácil no violão: casa {0}, {1}', sugestao.casa, sugestao.semPestana ? tr('sem pestana') : tr('com menos pestana'))} aoTocar={() => mudar(sugestao.casa)} />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({ linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p } });
