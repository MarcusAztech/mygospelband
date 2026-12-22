import type { NivelOuvido, PraticaLivre } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Botao } from '../campos';
import { Aviso } from '../musicas/campos-musica';
import { useSessao } from '../sessao';
import { CHAVES_DA_PRATICA } from './dia';
import { SeguirTreino } from './treino-de-hoje';

/** Guarda a nota de uma prática fora das aulas, para contar no treino do dia. */
export function useGuardarPratica(tipo: PraticaLivre, nivel?: NivelOuvido) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  return useMutation({
    mutationFn: (nota: number) => api.registrarPraticaLivre(token!, { tipo, nota, ...(nivel ? { nivel } : {}) }),
    onSuccess: () => Promise.all(CHAVES_DA_PRATICA.map((queryKey) => cliente.invalidateQueries({ queryKey }))),
  });
}

/** Depois de guardar, o que falta para a meta; se não guardou, como tentar de novo. */
export function DepoisDaPratica({ tipo, guardar }: { tipo: PraticaLivre; guardar: ReturnType<typeof useGuardarPratica> }) {
  if (guardar.isSuccess) return <SeguirTreino depoisDe={tipo} />;
  if (!guardar.isError) return null;
  return (
    <>
      <Aviso>{`Não consegui guardar a prática. ${guardar.error.message}`}</Aviso>
      <Botao titulo="Guardar de novo" onPress={() => guardar.mutate(guardar.variables)} />
    </>
  );
}
