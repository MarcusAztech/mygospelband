import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Cartao, Texto } from '../componentes';
import { textoDaVez } from './dados';
import { Acao } from './campos-musica';

const MOSTRAR = 5;

/** As datas em que a igreja tocou a música, com tom, versão e quem cantou. Sem nenhuma, o cartão não aparece. */
export function VezesTocada({ musicaId, igrejaId, token }: { musicaId: string; igrejaId: string; token: string }) {
  const [todas, setTodas] = useState(false);
  const vezes = useQuery({ queryKey: ['musica', igrejaId, musicaId, 'vezes'], queryFn: () => api.vezesDaMusica(token, igrejaId, musicaId) });
  const itens = vezes.data?.itens ?? [];
  if (itens.length === 0) return null;
  const agora = new Date();
  return (
    <Cartao titulo={tr('Nos cultos')}>
      {(todas ? itens : itens.slice(0, MOSTRAR)).map((v, n) => {
        const t = textoDaVez(v, agora);
        return <View key={`${v.cultoId}-${n}`}><Texto forte>{t.quando}</Texto>{!!t.como && <Texto suave>{t.como}</Texto>}</View>;
      })}
      {itens.length > MOSTRAR && <Acao titulo={todas ? tr('Mostrar menos') : tr('Ver todas ({0})', itens.length)} aoTocar={() => setTodas((x) => !x)} />}
    </Cartao>
  );
}
