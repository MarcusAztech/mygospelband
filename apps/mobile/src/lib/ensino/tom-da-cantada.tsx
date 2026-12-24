import { tr } from '@/lib/idioma';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { AcordeAndando } from './acorde-andando';
import { tonsDaMelodia } from './tom-da-melodia';

/** O tom que a melodia cantada parece ter, e quatro acordes dele para a pessoa cantar com a banda. */
export function TomDaCantada({ notas }: { notas: number[] }) {
  const router = useRouter();
  const tons = useMemo(() => tonsDaMelodia(notas), [notas]);
  if (!tons.length) return <Texto suave>{tr('Para eu dizer o tom, cante um pedaço maior, com pelo menos cinco notas de um tom só, e termine numa nota que descansa.')}</Texto>;
  return (
    <Cartao titulo={tons.length > 1 ? tr('Pode estar em dois tons') : tr('Parece estar em {0}', tons[0]!.nome)}>
      <Texto>{tons.length > 1 ? tr('Estas notas servem nos dois. Cante com cada um: no tom certo, a última nota descansa.') : tr('Eu olho as notas que mais aparecem e onde a melodia termina. É um palpite: o seu ouvido decide.')}</Texto>
      {tons.map((t) => (
        <Cartao key={t.cifra} titulo={t.nome}>
          {/* O instrumento já se escolhe no cartão da melodia, logo acima: `tocando` só esconde a escolha repetida. */}
          <AcordeAndando acorde={t.cifra} tocando />
          <Texto>{tr('Para acompanhar: {0}', t.acordes.join('  '))}</Texto>
          <Botao secundario titulo={tr('Cantar com a banda em {0}', t.nome)} onPress={() => router.push({ pathname: '/acordes', params: { modo: 'tocar', acordes: t.acordes.join(' ') } })} />
        </Cartao>
      ))}
      <Texto suave>{tr('São acordes comuns desse tom, não os da sua música. Se um não combinar, troque por outro na tela da banda.')}</Texto>
    </Cartao>
  );
}
