import type { MensagemConversa } from '@mgb/contratos';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Texto } from '@/lib/componentes';
import { espaco } from '@/lib/tema';

type Acoes = {
  mensagem: MensagemConversa; igrejaId: string; token: string;
  fechar: () => void; apagar: () => void; apagando: boolean; silenciar: () => void; silenciando: boolean;
  /** Só para a liderança: fixar no topo da conversa. */
  fixar?: () => void; fixando?: boolean;
};

/** O que dá para fazer com a mensagem de outra pessoa: a liderança apaga, os outros denunciam, e qualquer um silencia quem escreveu. */
export function AcoesDaMensagem({ mensagem, igrejaId, token, fechar, apagar, apagando, silenciar, silenciando, fixar, fixando }: Acoes) {
  const [denunciando, setDenunciando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const denunciar = useMutation({ mutationFn: () => api.denunciarMensagem(token, igrejaId, mensagem.id, motivo.trim()) });
  const nome = mensagem.autor?.nome.split(' ')[0];
  const botaoSilenciar = nome && <Botao secundario titulo={`Silenciar ${nome}`} onPress={silenciar} carregando={silenciando} />;

  if (denunciar.isSuccess) {
    return (
      <View style={estilos.caixa} accessibilityLiveRegion="polite">
        <Texto>{denunciar.data.temQuemVeja
          ? 'Denúncia enviada. A liderança vai ver a mensagem, sem saber quem denunciou.'
          : 'Denúncia guardada, mas ninguém mais da liderança pode resolver. Se precisar, silencie a pessoa e escreva para o contato que está nos termos de uso, no Perfil.'}</Texto>
        <View style={estilos.fila}>
          {botaoSilenciar}
          <Botao secundario titulo="Fechar" onPress={fechar} />
        </View>
      </View>
    );
  }
  if (denunciando) {
    return (
      <View style={estilos.caixa}>
        <Texto>A liderança da igreja vai ver esta mensagem, sem saber quem denunciou.</Texto>
        <Campo value={motivo} onChangeText={setMotivo} maxLength={500} multiline accessibilityLabel="Motivo da denúncia" placeholder="O que aconteceu? (opcional)" />
        {denunciar.isError && <Texto>{denunciar.error.message}</Texto>}
        <View style={estilos.fila}>
          <Botao variante="ambar" titulo="Enviar denúncia" onPress={() => denunciar.mutate()} carregando={denunciar.isPending} />
          <Botao secundario titulo="Cancelar" onPress={fechar} />
        </View>
      </View>
    );
  }
  return (
    <View style={[estilos.caixa, estilos.fila]}>
      {mensagem.podeApagar
        ? <Botao variante="ambar" titulo="Apagar" onPress={apagar} carregando={apagando} />
        : <Botao variante="ambar" titulo="Denunciar" onPress={() => setDenunciando(true)} />}
      {fixar && <Botao secundario titulo="📌 Fixar no topo" onPress={fixar} carregando={fixando} />}
      {botaoSilenciar}
      <Botao secundario titulo="Fechar" onPress={fechar} />
    </View>
  );
}

/** Aviso no Hoje da liderança: há mensagem denunciada esperando decisão. */
export function DenunciasNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const q = useQuery({ queryKey: ['denuncias', igrejaId], queryFn: () => api.denuncias(token, igrejaId) });
  const n = q.data?.itens.length ?? 0;
  if (!n) return null;
  return (
    <Cartao titulo="Mensagens denunciadas">
      <Texto>{n === 1 ? 'Uma mensagem da conversa foi denunciada e espera a sua decisão.' : `${n} mensagens da conversa foram denunciadas e esperam a sua decisão.`}</Texto>
      <Botao titulo="Ver e decidir" onPress={() => router.push({ pathname: '/denuncias', params: { igrejaId } })} />
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.p, marginTop: 4, marginLeft: 38, marginBottom: espaco.p },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p, alignItems: 'center' },
});
