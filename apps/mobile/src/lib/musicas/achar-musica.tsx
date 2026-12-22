import type { MusicaEncontrada } from '@mgb/contratos';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, fontes } from '../tema';
import { Acao, Aviso, Fila } from './campos-musica';
import { duracaoTexto } from './dados';

interface Busca {
  token: string; inicial: string; aoEscolher: (m: MusicaEncontrada) => void;
  /** Não achou: o nome digitado vai para o título, sem escrever de novo. */
  aoUsarNome?: (nome: string) => void;
}

export function AcharMusica(p: Busca) {
  return <Cartao titulo="Procurar a música"><CamposDaBusca {...p} /></Cartao>;
}

/** Procura a gravação pelo nome e devolve a escolhida, para preencher o cadastro. */
export function CamposDaBusca({ token, inicial, aoEscolher, aoUsarNome }: Busca) {
  const [termo, setTermo] = useState(inicial);
  const busca = useMutation({ mutationFn: () => api.buscarMusicas(token, termo.trim()) });
  const procurar = () => { if (termo.trim().length >= 3) busca.mutate(); };
  return (
    <>
      <Campo accessibilityLabel="Nome da música ou artista" value={termo} onChangeText={setTermo} onSubmitEditing={procurar} placeholder="Nome da música e artista" maxLength={100} />
      <Botao secundario titulo="Procurar" onPress={procurar} carregando={busca.isPending} desabilitado={termo.trim().length < 3} />
      {busca.isError && <Aviso>{busca.error.message}</Aviso>}
      {busca.data?.itens.length === 0 && <Texto suave>Não achei. Preencha os campos abaixo ou cole um link.</Texto>}
      {busca.data?.itens.map((m, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={`Usar ${m.titulo}${m.interprete ? ` de ${m.interprete}` : ''}`} onPress={() => { aoEscolher(m); busca.reset(); }} style={estilos.item}>
          <Text style={estilos.titulo}>{m.titulo}</Text>
          <Texto suave>{[m.interprete, m.versao, m.duracaoSegundos && duracaoTexto(m.duracaoSegundos)].filter(Boolean).join(' · ')}</Texto>
        </Pressable>
      ))}
      {aoUsarNome && (busca.isError || busca.data) && termo.trim() !== '' && (
        <Fila><Acao titulo={busca.data?.itens.length ? 'Nenhuma: usar o que escrevi' : 'Usar este nome como título'} rotulo={`Usar ${termo.trim()} como título`} aoTocar={() => { aoUsarNome(termo.trim()); busca.reset(); }} /></Fila>
      )}
      {!!busca.data?.itens.length && <Texto suave>Dados do MusicBrainz.</Texto>}
    </>
  );
}

const estilos = StyleSheet.create({
  item: { padding: 12, borderRadius: 12, borderWidth: 2, borderColor: cores.primariaClara },
  titulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
});
