import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Botao, Campo } from './campos';
import { Texto } from './componentes';
import { Acao, Aviso, Fila } from './musicas/campos-musica';
import { espaco } from './tema';

const MAXIMO = 2000;

/** O que a pessoa anota para si, numa música ou numa aula. Ninguém mais vê. Texto vazio apaga. */
export function AnotacaoPessoal({ salva, sobre, exemplo, aoGuardar, soMudar }: {
  salva: string; sobre: string; exemplo: string; aoGuardar: (texto: string) => Promise<unknown>;
  /** Fechada, mostra só o botão: a tela já tem o texto em outro lugar. */
  soMudar?: boolean;
}) {
  const [rascunho, setRascunho] = useState<string | null>(null);
  const salvar = useMutation({ mutationFn: aoGuardar, onSuccess: () => setRascunho(null) });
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
      <Campo value={rascunho} onChangeText={setRascunho} multiline maxLength={MAXIMO} autoFocus accessibilityLabel={`Minha anotação em ${sobre}`}
        placeholder={exemplo} style={{ minHeight: 96 }} />
      <Texto suave>Só você vê.</Texto>
      {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
      <Botao titulo="Guardar anotação" onPress={() => salvar.mutate(rascunho.trim())} carregando={salvar.isPending} desabilitado={rascunho.trim() === salva} />
      <Acao titulo="Cancelar" aoTocar={() => { salvar.reset(); setRascunho(null); }} />
    </View>
  );
}
