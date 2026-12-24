import { tr } from '@/lib/idioma';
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
  return <Cartao titulo={tr('Procurar a música')}><CamposDaBusca {...p} /></Cartao>;
}

/** Procura a gravação pelo nome e devolve a escolhida, para preencher o cadastro. */
export function CamposDaBusca({ token, inicial, aoEscolher, aoUsarNome }: Busca) {
  const [termo, setTermo] = useState(inicial);
  const busca = useMutation({ mutationFn: () => api.buscarMusicas(token, termo.trim()) });
  const procurar = () => { if (termo.trim().length >= 3) busca.mutate(); };
  return (
    <>
      <Campo accessibilityLabel={tr('Nome da música ou artista')} value={termo} onChangeText={setTermo} onSubmitEditing={procurar} placeholder={tr('Nome da música e artista')} maxLength={100} />
      <Botao secundario titulo={tr('Procurar')} onPress={procurar} carregando={busca.isPending} desabilitado={termo.trim().length < 3} />
      {busca.isError && <Aviso>{busca.error.message}</Aviso>}
      {busca.data?.itens.length === 0 && <Texto suave>{tr('Não achei. Preencha os campos abaixo ou cole um link.')}</Texto>}
      {busca.data?.itens.map((m, i) => (
        <Pressable key={i} accessibilityRole="button" accessibilityLabel={tr('Usar {0}{1}', m.titulo, m.interprete ? tr(' de {0}', m.interprete) : '')} onPress={() => { aoEscolher(m); busca.reset(); }} style={estilos.item}>
          <Text style={estilos.titulo}>{m.titulo}</Text>
          <Texto suave>{[m.interprete, m.versao, m.duracaoSegundos && duracaoTexto(m.duracaoSegundos)].filter(Boolean).join(' · ')}</Texto>
        </Pressable>
      ))}
      {aoUsarNome && (busca.isError || busca.data) && termo.trim() !== '' && (
        <Fila><Acao titulo={busca.data?.itens.length ? tr('Nenhuma: usar o que escrevi') : tr('Usar este nome como título')} rotulo={tr('Usar {0} como título', termo.trim())} aoTocar={() => { aoUsarNome(termo.trim()); busca.reset(); }} /></Fila>
      )}
      {!!busca.data?.itens.length && <Texto suave>{tr('Dados do MusicBrainz.')}</Texto>}
    </>
  );
}

const estilos = StyleSheet.create({
  item: { padding: 12, borderRadius: 12, borderWidth: 2, borderColor: cores.primariaClara },
  titulo: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
});
