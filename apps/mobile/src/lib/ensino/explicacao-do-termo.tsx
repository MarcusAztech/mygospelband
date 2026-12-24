import { tr } from '@/lib/idioma';
import type { TermoDoDicionario } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { Texto } from '../componentes';
import { VerExemplo } from './ver-exemplo';

/** O conteúdo só muda quando o app muda: uma busca por visita basta. */
export const useDicionario = () => useQuery({ queryKey: ['dicionario'], queryFn: api.dicionario, staleTime: Infinity });

/** O que a palavra quer dizer, com um exemplo no instrumento quando ajuda. */
export function ExplicacaoDoTermo({ termo }: { termo: TermoDoDicionario }) {
  return (
    <>
      <Texto>{termo.texto}</Texto>
      {termo.outros.length > 0 && <Texto suave>{tr('Também se diz: {0}.', termo.outros.join(', '))}</Texto>}
      {termo.som && <VerExemplo key={termo.id} exemplo={termo.som} />}
    </>
  );
}
