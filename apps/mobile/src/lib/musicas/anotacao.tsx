import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { espaco } from '../tema';
import { Acao, Aviso, Fila } from './campos-musica';

const MAXIMO = 2000;

const useAnotacoes = (igrejaId: string, token: string | null | undefined) =>
  useQuery({ queryKey: ['anotacoes', igrejaId, token], queryFn: () => api.minhasAnotacoes(token!, igrejaId), enabled: !!token });

/** Só para ler, na hora de tocar. */
export function LerAnotacao({ musicaId, igrejaId, token }: { musicaId: string | undefined; igrejaId: string; token: string | null | undefined }) {
  const texto = useAnotacoes(igrejaId, token).data?.itens.find((a) => a.musicaId === musicaId)?.texto;
  return texto ? <View><Texto suave>Minha anotação</Texto><Texto forte>{texto}</Texto></View> : null;
}

/** O que a pessoa anota para si na música: capotraste, timbre, onde entra. Ninguém mais vê. */
export function MinhaAnotacao({ musicaId, titulo, igrejaId, token, soMudar }: {
  musicaId: string; titulo: string; igrejaId: string; token: string;
  /** Fechada, mostra só o botão: a tela já tem o texto em outro lugar. */
  soMudar?: boolean;
}) {
  const cliente = useQueryClient();
  const lista = useAnotacoes(igrejaId, token);
  const salva = lista.data?.itens.find((a) => a.musicaId === musicaId)?.texto ?? '';
  const [rascunho, setRascunho] = useState<string | null>(null);
  const salvar = useMutation({
    mutationFn: (texto: string) => api.anotar(token, igrejaId, musicaId, texto),
    onSuccess: () => { setRascunho(null); return cliente.invalidateQueries({ queryKey: ['anotacoes', igrejaId] }); },
  });
  // Sem a lista não dá para saber se já existe anotação: escrever agora poderia apagar a antiga.
  if (!lista.data) return null;
  if (rascunho === null) {
    return (
      <View style={{ gap: espaco.p }}>
        {!!salva && !soMudar && <><Texto forte>Minha anotação</Texto><Texto>{salva}</Texto></>}
        <Fila><Acao titulo={salva ? 'Mudar a minha anotação' : 'Anotar algo para mim'} aoTocar={() => setRascunho(salva)} /></Fila>
      </View>
    );
  }
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>Minha anotação</Texto>
      <Campo value={rascunho} onChangeText={setRascunho} multiline maxLength={MAXIMO} autoFocus accessibilityLabel={`Minha anotação em ${titulo}`}
        placeholder="Capo na 2, entro no segundo verso, timbre limpo…" style={{ minHeight: 96 }} />
      <Texto suave>Só você vê.</Texto>
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Botao titulo="Guardar anotação" onPress={() => salvar.mutate(rascunho.trim())} carregando={salvar.isPending} desabilitado={rascunho.trim() === salva} />
      <Acao titulo="Cancelar" aoTocar={() => { salvar.reset(); setRascunho(null); }} />
    </View>
  );
}
