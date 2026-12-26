import { tr } from '@/lib/idioma';
import { useRouter } from 'expo-router';
import { Botao } from '../campos';
import { Cartao } from '../componentes';
import { TicoDiz } from '../tico';
import { resumoDoDia, rotaDoItem } from './dia';
import type { Maos } from './exercicios-de-dedo';
import { useTreinoDoDia } from './treino-de-hoje';

const ORDEM: Maos[] = ['D', 'E', 'DE'];

/** O primeiro passo do treino: o Tico conduz mão direita, esquerda e as duas, e manda para a aula. */
export function GuiaDoAquecimento({ maos, tocando, aoTrocar }: { maos: Maos; tocando: boolean; aoTrocar: (m: Maos) => void }) {
  const router = useRouter();
  const treino = useTreinoDoDia();
  const proximo = treino.data && resumoDoDia(treino.data).proximo;
  const passo = ORDEM.indexOf(maos);
  const fala = maos === 'D' ? tr('Primeiro a mão direita: polegar no Dó e um dedo em cada tecla. Aperte Começar, eu conto quatro e você entra comigo.')
    : maos === 'E' ? tr('Agora a esquerda, no grave. Quem começa no Dó é o mindinho.')
      : tr('Agora as duas juntas, sem pressa.');
  return (
    <Cartao titulo={tr('Aquecimento: passo {0} de {1}', passo + 1, ORDEM.length)}>
      <TicoDiz humor="sorrindo">{fala}</TicoDiz>
      {!tocando && passo < ORDEM.length - 1 && <Botao secundario titulo={tr('Próximo passo')} onPress={() => aoTrocar(ORDEM[passo + 1]!)} />}
      {!tocando && <Botao titulo={proximo ? tr('Aquecido, ir para a aula') : tr('Voltar para a Escola')} onPress={() => router.replace(proximo ? rotaDoItem(proximo) : '/escola')} />}
    </Cartao>
  );
}
