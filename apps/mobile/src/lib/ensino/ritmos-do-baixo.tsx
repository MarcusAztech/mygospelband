import { tr } from '@/lib/idioma';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { juntar } from '../prontidao-dados';
import { espaco } from '../tema';
import { ondeSai } from './levadas-da-gravacao';
import { type MusicaComBaixo, ritmosDoBaixo } from './ritmo-do-baixo';
import { TocarJunto } from './tocar-junto';

const dizerBumbo = (quanto: number) => (quanto >= 0.75 ? tr('Quase toda nota cai junto com o bumbo.') : quanto >= 0.4 ? tr('Boa parte das notas cai junto com o bumbo.') : tr('A maior parte das notas cai fora do bumbo.'));

/** O ritmo do baixista em cada parte, para tocar junto nos acordes que o app ouviu. */
export function RitmosDoBaixo({ musica }: { musica: MusicaComBaixo }) {
  const ritmos = useMemo(() => ritmosDoBaixo(musica), [musica]);
  const [aberto, setAberto] = useState<number | null>(null);
  const r = aberto === null ? undefined : ritmos[aberto];
  if (!musica.baixo) return <Texto suave>{tr('Para tirar o ritmo do baixo da gravação, o app precisa separar os instrumentos.')}</Texto>;
  if (ritmos.length === 0) return <Texto suave>{tr('Não achei um ritmo do baixo que se repete nesta gravação.')}</Texto>;
  if (r) return <TocarJunto key={aberto} batida={{ ...r.batida, nome: tr('O ritmo do baixo: {0}', juntar(r.nomes)) }} instrumento="baixo" daMusica={r.acordes} ouvidos bpm={r.batida.bpmAte} outra={tr('Voltar aos ritmos')} aoVoltar={() => setAberto(null)} />;
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>{tr('O ritmo do baixo na gravação')}</Texto>
      <Texto suave>{tr('O que mais se repete em cada parte. Confira de ouvido.')}</Texto>
      {ritmos.map(({ nomes, fora, comBumbo }, i) => (
        <View key={nomes.join()} style={{ gap: espaco.pp }}>
          <Texto>{[juntar(nomes), fora.length > 0 && ondeSai(fora)].filter(Boolean).join('. ')}</Texto>
          {comBumbo !== null && <Texto suave>{dizerBumbo(comBumbo)}</Texto>}
          <Fila><Acao titulo={tr('Ver e tocar junto')} rotulo={tr('Ver e tocar junto o ritmo do baixo: {0}', juntar(nomes))} aoTocar={() => setAberto(i)} /></Fila>
        </View>
      ))}
    </View>
  );
}
