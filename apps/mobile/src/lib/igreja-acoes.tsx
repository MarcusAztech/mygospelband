import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Share } from 'react-native';
import { api } from './api';
import { Botao, Campo } from './campos';
import { Cartao, Texto } from './componentes';

/** Para quem ainda não está em nenhuma igreja: entrar com convite ou criar a própria. */
export function SemIgreja({ token }: { token: string }) {
  const cliente = useQueryClient();
  const [codigo, setCodigo] = useState('');
  const [nome, setNome] = useState('');
  const atualizar = () => cliente.invalidateQueries({ queryKey: ['eu'] });

  const aceitar = useMutation({ mutationFn: () => api.aceitarConvite(token, codigo.trim()), onSuccess: atualizar });
  const criar = useMutation({ mutationFn: () => api.criarIgreja(token, nome.trim()), onSuccess: atualizar });

  return (
    <>
      <Cartao titulo="Tenho um convite">
        <Texto suave>O líder do ministério manda o código no grupo.</Texto>
        <Campo value={codigo} onChangeText={(t) => setCodigo(t.toUpperCase())} placeholder="Código do convite"
          autoCapitalize="characters" autoCorrect={false} />
        {aceitar.isError && <Texto>{aceitar.error.message}</Texto>}
        <Botao titulo="Entrar na igreja" onPress={() => aceitar.mutate()} carregando={aceitar.isPending}
          desabilitado={codigo.trim().length < 4} />
      </Cartao>
      <Cartao titulo="Sou líder e quero cadastrar minha igreja">
        <Campo value={nome} onChangeText={setNome} placeholder="Nome da igreja" />
        {criar.isError && <Texto>{criar.error.message}</Texto>}
        <Botao secundario titulo="Criar igreja" onPress={() => criar.mutate()} carregando={criar.isPending}
          desabilitado={nome.trim().length < 3} />
      </Cartao>
    </>
  );
}

/** Para a liderança: gera o código e abre o compartilhar do celular (WhatsApp, por exemplo). */
export function Convidar({ token, igrejaId, igrejaNome }: { token: string; igrejaId: string; igrejaNome: string }) {
  const convite = useMutation({
    mutationFn: () => api.criarConvite(token, igrejaId),
    onSuccess: (c) => {
      void Share.share({
        message: `Entre no ministério da ${igrejaNome} no MyGospelBand com o código ${c.codigo}`,
      }).catch(() => undefined);
    },
  });
  return (
    <Cartao titulo="Convidar músicos">
      <Texto suave>O código vale por 7 dias e serve para todo o grupo.</Texto>
      {convite.data && <Texto>{`Código: ${convite.data.codigo}`}</Texto>}
      {convite.isError && <Texto>{convite.error.message}</Texto>}
      <Botao titulo="Gerar código" onPress={() => convite.mutate()} carregando={convite.isPending} />
    </Cartao>
  );
}
