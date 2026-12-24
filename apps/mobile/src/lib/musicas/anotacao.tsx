import { tr } from '@/lib/idioma';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { View } from 'react-native';
import { AnotacaoPessoal } from '../anotacao-pessoal';
import { api } from '../api';
import { Texto } from '../componentes';

const useAnotacoes = (igrejaId: string, token: string | null | undefined) =>
  useQuery({ queryKey: ['anotacoes', igrejaId, token], queryFn: () => api.minhasAnotacoes(token!, igrejaId), enabled: !!token });

/** Só para ler, na hora de tocar. */
export function LerAnotacao({ musicaId, igrejaId, token }: { musicaId: string | undefined; igrejaId: string; token: string | null | undefined }) {
  const texto = useAnotacoes(igrejaId, token).data?.itens.find((a) => a.musicaId === musicaId)?.texto;
  return texto ? <View><Texto suave>{tr('Minha anotação')}</Texto><Texto forte>{texto}</Texto></View> : null;
}

/** O que a pessoa anota para si na música: capotraste, timbre, onde entra. Ninguém mais vê. */
export function MinhaAnotacao({ musicaId, titulo, igrejaId, token, soMudar }: {
  musicaId: string; titulo: string; igrejaId: string; token: string;
  /** Fechada, mostra só o botão: a tela já tem o texto em outro lugar. */
  soMudar?: boolean;
}) {
  const cliente = useQueryClient();
  const lista = useAnotacoes(igrejaId, token);
  // Sem a lista não dá para saber se já existe anotação: escrever agora poderia apagar a antiga.
  if (!lista.data) return null;
  return (
    <AnotacaoPessoal salva={lista.data.itens.find((a) => a.musicaId === musicaId)?.texto ?? ''} sobre={titulo} soMudar={soMudar}
      exemplo={tr('Capo na 2, entro no segundo verso, timbre limpo…')}
      aoGuardar={async (texto) => { await api.anotar(token, igrejaId, musicaId, texto); await cliente.invalidateQueries({ queryKey: ['anotacoes', igrejaId] }); }} />
  );
}
