import { tr } from '@/lib/idioma';
import type { ItemRepertorio } from '@mgb/contratos';
import { useEffect } from 'react';
import { Botao } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { oQueMudou, retratar } from './mudancas';
import { useVisto } from './usar-vistos';

/** Mostra o que mudou desde a última vez e só some quando o músico diz que viu. Na primeira visita, só guarda. */
export function MudouDesdeAUltimaVez({ cultoId, itens, atualizando }: { cultoId: string; itens: ItemRepertorio[]; atualizando: boolean }) {
  const [antes, guardar] = useVisto(cultoId);
  const primeiraVez = antes === null && itens.length > 0 && !atualizando;
  useEffect(() => {
    if (primeiraVez) guardar(retratar(itens));
  }, [primeiraVez, guardar, itens]);

  const frases = antes ? oQueMudou(antes, itens) : [];
  if (frases.length === 0) return null;
  return (
    <Cartao titulo={tr('Mudou desde a última vez que você viu')}>
      {frases.map((f, i) => <Texto key={i}>{f}</Texto>)}
      <Botao secundario titulo={tr('Já vi')} onPress={() => guardar(retratar(itens))} />
    </Cartao>
  );
}
