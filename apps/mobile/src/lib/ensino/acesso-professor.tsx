import { idadeEm } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ActivityIndicator, Linking, Platform, Share, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { linkWhatsappGrupo } from '@/lib/mensagem-culto';
import { Aviso } from '@/lib/musicas/campos-musica';
import { espaco } from '@/lib/tema';
import { mensagemAoResponsavel, montarNascimento } from './professor';

/** Pergunta uma vez só. Mostra a idade antes de guardar, porque a data não muda depois. */
export function DizerNascimento({ aoGuardar, porque, sigilo }: {
  aoGuardar: (data: string) => Promise<unknown>;
  /** Por que o app pergunta e quem não vê a resposta. */
  porque: string; sigilo: string;
}) {
  const cliente = useQueryClient();
  const [dia, setDia] = useState('');
  const [mes, setMes] = useState('');
  const [ano, setAno] = useState('');
  const hoje = new Date().toLocaleDateString('en-CA');
  const data = montarNascimento(dia, mes, ano, hoje);
  const idade = data ? idadeEm(data, hoje) : null;
  const guardar = useMutation({
    mutationFn: () => aoGuardar(data!),
    onSettled: () => Promise.all([cliente.invalidateQueries({ queryKey: ['professor'] }), cliente.invalidateQueries({ queryKey: ['rede', 'eu'] })]),
  });
  const campo = (valor: string, mudar: (t: string) => void, rotulo: string, tamanho: number) => (
    <Campo value={valor} onChangeText={(t) => mudar(t.replace(/\D/g, ''))} placeholder={rotulo} accessibilityLabel={`${rotulo} em que nasci`}
      keyboardType="number-pad" inputMode="numeric" maxLength={tamanho} style={estilos.campo} />
  );
  return (
    <Cartao titulo="Quando você nasceu?">
      <Texto>{porque}</Texto>
      <Texto suave>{sigilo}</Texto>
      <View style={estilos.linha}>
        {campo(dia, setDia, 'Dia', 2)}
        {campo(mes, setMes, 'Mês', 2)}
        {campo(ano, setAno, 'Ano', 4)}
      </View>
      {ano.length === 4 && !!dia && !!mes && !data && <Aviso>Confira a data: esse dia não existe ou ainda não chegou.</Aviso>}
      {idade !== null && <Texto>{`Você tem ${idade} ${idade === 1 ? 'ano' : 'anos'}, certo? Depois de confirmar, a data não muda.`}</Texto>}
      {guardar.isError && <Aviso>{guardar.error.message}</Aviso>}
      <Botao titulo="Confirmar" desabilitado={!data} carregando={guardar.isPending} onPress={() => guardar.mutate()} />
    </Cartao>
  );
}

export function PedirAoResponsavel({ token, conferir, conferindo }: { token: string; conferir: () => void; conferindo: boolean }) {
  const [copiado, setCopiado] = useState(false);
  const link = useQuery({ queryKey: ['link-responsavel', token], queryFn: () => api.linkDoResponsavel(token) });
  const copiar = async (url: string) => {
    if (Platform.OS === 'web') {
      await navigator.clipboard?.writeText(url).then(() => setCopiado(true), () => undefined);
    } else await Share.share({ message: mensagemAoResponsavel(url) }).catch(() => undefined);
  };
  return (
    <Cartao titulo="Peça a um responsável">
      <Texto>Mande o link para seu pai, sua mãe ou quem cuida de você. A pessoa lê como funciona e autoriza, sem precisar de conta.</Texto>
      {link.isPending && <ActivityIndicator />}
      {link.isError && (
        <>
          <Aviso>{link.error.message}</Aviso>
          <Botao secundario titulo="Tentar de novo" onPress={() => void link.refetch()} />
        </>
      )}
      {link.data && (
        <>
          <Botao titulo="Mandar pelo WhatsApp" onPress={() => void Linking.openURL(linkWhatsappGrupo(mensagemAoResponsavel(link.data.url)))} />
          <Botao secundario titulo={copiado ? 'Link copiado ✓' : Platform.OS === 'web' ? 'Copiar o link' : 'Compartilhar'} onPress={() => void copiar(link.data.url)} />
          <Botao secundario titulo="Já autorizaram? Conferir" carregando={conferindo} onPress={conferir} />
        </>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.p },
  campo: { flex: 1, minWidth: 0 },
});
