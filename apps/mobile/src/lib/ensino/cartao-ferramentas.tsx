import type { InstrumentoEnsino } from '@mgb/contratos';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Botao } from '../campos';
import { Cartao, Texto } from '../componentes';
import { Acao, Fila } from '../musicas/campos-musica';
import { ferramentasDoCartao } from './ferramentas-da-escola';

/** O que abre a qualquer hora, sem aula: primeiro o que serve para o instrumento da pessoa. */
export function CartaoFerramentas({ meus }: { meus: InstrumentoEnsino[] }) {
  const router = useRouter();
  const [todas, setTodas] = useState(false);
  const { minhas, outras } = ferramentasDoCartao(meus);
  return (
    <Cartao titulo="Ferramentas">
      <Texto>Para usar a qualquer hora, sem abrir aula.</Texto>
      {[...minhas, ...(todas ? outras : [])].map((f) => <Botao key={f.id} secundario titulo={f.cartao} onPress={() => router.push(f.rota)} />)}
      {outras.length > 0 && <Fila><Acao titulo={todas ? 'Mostrar só as minhas' : 'Ver as de outros instrumentos'} aoTocar={() => setTodas(!todas)} /></Fila>}
    </Cartao>
  );
}
