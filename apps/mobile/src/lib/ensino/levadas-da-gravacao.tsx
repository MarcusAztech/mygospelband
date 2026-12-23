import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { juntar } from '../prontidao-dados';
import { espaco } from '../tema';
import { type BateriaOuvida, levadasOuvidas } from './levada-ouvida';
import { TocarJunto } from './tocar-junto';

const MAIS_COMPASSOS = 6;
export const ondeSai = (fora: number[]) => (fora.length === 1 ? `Sai dela no compasso ${fora[0]}.` : `Sai dela nos compassos ${fora.length > MAIS_COMPASSOS ? `${fora.slice(0, MAIS_COMPASSOS).join(', ')} e outros ${fora.length - MAIS_COMPASSOS}` : juntar(fora.map(String))}.`);

const DA_MAO = { aberto: 'O chimbal parece ficar aberto. O desenho mostra só onde ele bate.', conducao: 'A mão parece ir no prato de condução. O desenho mostra no chimbal, na mesma hora.' };

/** O que o baterista faz em cada parte, para ver na bateria desenhada e tocar junto. */
export function LevadasDaGravacao({ musica, toques }: { musica: Omit<BateriaOuvida, 'toques'>; toques: BateriaOuvida['toques'] | null }) {
  const levadas = useMemo(() => (toques ? levadasOuvidas({ ...musica, toques }) : []), [musica, toques]);
  const [aberta, setAberta] = useState<number | null>(null);
  const l = aberta === null ? undefined : levadas[aberta];
  if (!toques) return <Texto suave>Para tirar a levada da gravação, o app precisa separar os instrumentos.</Texto>;
  if (levadas.length === 0) return <Texto suave>Não achei uma levada que se repete nesta gravação.</Texto>;
  if (l) return <TocarJunto key={aberta} batida={{ ...l.batida, nome: `A levada: ${juntar(l.nomes)}` }} instrumento="bateria" bpm={l.batida.bpmAte} outra="Voltar às levadas" aoVoltar={() => setAberta(null)} />;
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>A levada da gravação</Texto>
      <Texto suave>O que mais se repete em cada parte. Bumbo e caixa saem melhor que o chimbal, que a caixa cobre.</Texto>
      {levadas.map(({ nomes, fora, tambores, mao }, i) => (
        <View key={nomes.join()} style={{ gap: espaco.pp }}>
          <Texto>{[juntar(nomes), fora.length > 0 && ondeSai(fora)].filter(Boolean).join('. ')}</Texto>
          {mao && <Texto suave>{DA_MAO[mao]}</Texto>}
          {tambores && <Texto suave>Aqui o baterista também toca nos tambores, que este desenho não mostra. Ouça a gravação.</Texto>}
          <Fila><Acao titulo="Ver e tocar junto" rotulo={`Ver e tocar junto a levada: ${juntar(nomes)}`} aoTocar={() => setAberta(i)} /></Fila>
        </View>
      ))}
    </View>
  );
}
