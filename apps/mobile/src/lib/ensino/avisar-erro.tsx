import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { useSessao } from '@/lib/sessao';

/** No fim da explicação: avisa quem revisa que algo parece errado e mostra a resposta quando ela vier. */
export function AvisarErro({ aulaId }: { aulaId: string }) {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const chave = ['aviso-aula', aulaId, token];
  const meu = useQuery({ queryKey: chave, queryFn: () => api.meuAvisoDaAula(token!, aulaId), enabled: !!token });
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState('');
  const enviar = useMutation({
    mutationFn: () => api.avisarErroNaAula(token!, aulaId, texto.trim()),
    onSuccess: (r) => { cliente.setQueryData(chave, r); setAberto(false); setTexto(''); },
  });
  if (!token || !meu.data) return null;
  const aviso = meu.data.aviso;
  if (aviso && !aviso.resolvido) return <Texto suave>{tr('Você avisou de um erro nesta aula. Um professor vai olhar e a resposta aparece aqui.')}</Texto>;
  if (aberto) {
    return (
      <Cartao titulo={tr('O que parece errado?')}>
        <Texto suave>{tr('Diga onde está e o que você esperava. Quem revisa não vê o seu nome.')}</Texto>
        <Campo value={texto} onChangeText={setTexto} multiline maxLength={500} accessibilityLabel={tr('O que parece errado nesta aula')}
          placeholder={tr('No segundo exercício, o dedo…')} style={estilos.campo} />
        {enviar.isError && <Aviso>{enviar.error.message}</Aviso>}
        <Botao titulo={tr('Enviar aviso')} desabilitado={texto.trim().length < 5} carregando={enviar.isPending} onPress={() => enviar.mutate()} />
        <Acao titulo={tr('Cancelar')} aoTocar={() => setAberto(false)} />
      </Cartao>
    );
  }
  return (
    <>
      {aviso?.resolvido && <Texto suave>{aviso.resposta ? tr('Resposta ao seu aviso: {0}', aviso.resposta) : tr('Um professor olhou o seu aviso sobre esta aula. Obrigado.')}</Texto>}
      <Acao titulo={tr('Avisar de um erro nesta aula')} aoTocar={() => setAberto(true)} />
    </>
  );
}

const estilos = StyleSheet.create({ campo: { minHeight: 88, textAlignVertical: 'top' } });
