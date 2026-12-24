import { tr } from '@/lib/idioma';
import { type DenunciaRede, NOMES_MOTIVO_DENUNCIA } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { Acao, Aviso } from '../musicas/campos-musica';

/** Para quem mantém o app: denúncia de uma pessoa da rede, ou conta suspensa que pode voltar. */
export function DenunciaDaRede({ denuncia: d, token }: { denuncia: DenunciaRede; token: string }) {
  const cliente = useQueryClient();
  const decidir = useMutation({
    mutationFn: (suspender: boolean) => api.decidirNaRede(token, d.id, suspender),
    onSettled: () => cliente.invalidateQueries({ queryKey: ['revisao'] }),
  });
  return (
    <Cartao titulo={d.sobre.nome} acao={<Etiqueta tom="alerta">{d.suspenso ? tr('Suspensa da rede') : tr('Denúncia na rede')}</Etiqueta>}>
      <Texto forte>{`${NOMES_MOTIVO_DENUNCIA[d.motivo]} · ${d.denunciantes === 1 ? tr('1 pessoa denunciou') : tr('{0} pessoas denunciaram', d.denunciantes)}`}</Texto>
      {!!d.texto && <Texto>{`“${d.texto}”`}</Texto>}
      {!!d.perfil && <Texto suave>{tr('No perfil: {0}', d.perfil)}</Texto>}
      {d.conversa.map((m, i) => <Texto suave key={i}>{`${m.doDenunciado ? d.sobre.nome.split(' ')[0] : tr('Quem denunciou')}: ${m.texto}`}</Texto>)}
      {decidir.isError && <Aviso>{decidir.error.message}</Aviso>}
      {!d.suspenso && <Botao titulo={tr('Suspender da rede')} onPress={() => decidir.mutate(true)} carregando={decidir.isPending && decidir.variables} />}
      <Acao titulo={d.suspenso ? tr('Devolver a conta à rede') : tr('Está tudo certo, encerrar')} aoTocar={() => decidir.mutate(false)} />
    </Cartao>
  );
}
