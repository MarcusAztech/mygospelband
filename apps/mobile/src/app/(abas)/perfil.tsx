import { tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BaixarMeusDados } from '@/lib/meus-dados';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { api, ErroApi } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { PorNaTela } from '@/lib/por-na-tela';
import { NOME_PAPEL } from '@/lib/papeis';
import { abrirPagina, PrivacidadeETermos } from '@/lib/privacidade';
import { LinhaMenu } from '@/lib/menu';
import { Convidar, SairDaIgreja, SemIgreja } from '@/lib/igreja-acoes';
import { Avatar } from '@/lib/avatar';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';

const nomePapel = NOME_PAPEL;

export default function Perfil() {
  const router = useRouter();
  const { token, carregando, sair } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });

  const cliente = useQueryClient();
  const avisos = useMutation({
    mutationFn: (email: boolean) => api.definirAvisos(token!, email),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
  });
  const revisao = useQuery({ queryKey: ['sou-revisor', token], queryFn: () => api.souRevisor(token!), enabled: !!token });

  // Contratar é só na web: as lojas não deixam o app mostrar preço nem levar a um pagamento de fora.
  const plano = useQuery({ queryKey: ['meu-plano', token], queryFn: () => api.meuPlano(token!), enabled: Platform.OS === 'web' && !!token });

  // Sessão vencida ou encerrada em outro aparelho: limpa e volta para o estado de visitante.
  useEffect(() => {
    if (eu.error instanceof ErroApi && eu.error.status === 401) void sair(true);
  }, [eu.error, sair]);

  if (carregando || (token && eu.isPending)) return <Tela><ActivityIndicator color={cores.primaria} /></Tela>;

  if (!token || !eu.data) {
    return (
      <Tela titulo={tr('Perfil')}>
        <TicoDiz>{tr('Sem senha pra esquecer: você recebe um código de 6 números no e-mail e pronto.')}</TicoDiz>
        <Cartao>
          <Texto>{tr('Entre para ver seus instrumentos, seu nível e as escalas da sua igreja.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
        <Botao secundario titulo={tr('Aparência e idioma')} onPress={() => router.push('/aparencia')} />
        <Botao secundario titulo={tr('Direitos autorais')} onPress={() => router.push('/direitos')} />
        <PrivacidadeETermos />
      </Tela>
    );
  }

  const { usuario, igrejas } = eu.data;
  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr('Meu avatar')} onPress={() => router.push('/meu-avatar')}>
          <Avatar nome={usuario.nome} pixel={usuario.avatar} tamanho={64} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={estilos.nome} accessibilityRole="header">{usuario.nome}</Text>
          <Text style={estilos.email}>{usuario.email}</Text>
        </View>
      </View>
      {igrejas.length === 0 ? <SemIgreja token={token} /> : (
        <Cartao titulo={tr('Igrejas')}>
          {igrejas.map((i) => (
            <View key={i.id} style={estilos.linha}>
              <View style={{ flex: 1 }}><Texto forte>{i.nome}</Texto></View>
              <Etiqueta tom={i.papel === 'lider' || i.papel === 'admin' ? 'marca' : 'neutro'}>{nomePapel[i.papel]}</Etiqueta>
            </View>
          ))}
        </Cartao>
      )}
      {igrejas.filter((i) => i.papel === 'lider' || i.papel === 'admin').map((i) => (
        <Convidar key={i.id} token={token} igrejaId={i.id} igrejaNome={i.nome} />
      ))}
      <PorNaTela />
      <Cartao titulo={tr('Você')}>
        <LinhaMenu titulo={tr('Meu nome e o que eu toco')} onPress={() => router.push('/editar-perfil')} />
        <LinhaMenu titulo={tr('Meu avatar em pixel art')} onPress={() => router.push('/meu-avatar')} />
        <LinhaMenu titulo={tr('Minha voz: extensão e tom')} onPress={() => router.push('/minha-voz')} />
        <LinhaMenu titulo={tr('Minha prática: meta e conquistas')} onPress={() => router.push('/minha-pratica')} />
        {igrejas.length > 0 && <LinhaMenu titulo={tr('Meu histórico: quanto já toquei')} onPress={() => router.push('/meu-historico')} />}
      </Cartao>
      <Cartao titulo={tr('Tocar')}>
        <LinhaMenu titulo={tr('Dias em que não posso tocar')} onPress={() => router.push('/indisponibilidade')} />
        <LinhaMenu titulo={tr('Minhas escalas no calendário')} onPress={() => router.push('/agenda')} />
        <LinhaMenu titulo={tr('Rede de músicos: tocar em outras igrejas')} onPress={() => router.push('/rede')} />
      </Cartao>
      <Cartao titulo={tr('Ajustes')}>
        <View style={estilos.linha}>
          <View style={{ flex: 1 }}>
            <Texto forte>{tr('Avisos por e-mail')}</Texto>
            <Texto suave>{tr('Quando eu entrar numa escala e na véspera do culto, com link para confirmar.')}</Texto>
          </View>
          <Switch accessibilityLabel={tr('Receber os avisos da escala por e-mail')}
            value={avisos.isPending ? avisos.variables : usuario.avisosEmail}
            onValueChange={(v) => avisos.mutate(v)}
            trackColor={{ true: cores.primaria, false: cores.campoBorda }} thumbColor="#FFFFFF" />
        </View>
        {avisos.isError && <Texto>{avisos.error.message}</Texto>}
        {Platform.OS === 'web' && <LinhaMenu titulo={tr('Notificações no celular')} onPress={() => router.push('/notificacoes')} />}
        <LinhaMenu titulo={tr('Aparência e idioma')} onPress={() => router.push('/aparencia')} />
        {plano.data?.ligada && <LinhaMenu titulo={tr('Meu plano')} onPress={() => router.push('/meu-plano')} />}
        {revisao.data?.revisor && <LinhaMenu titulo={tr('Avisos e pedidos de retirada')} onPress={() => router.push('/revisao')} />}
      </Cartao>
      <Cartao titulo={tr('Privacidade e direitos')}>
        <LinhaMenu titulo={tr('Direitos autorais')} onPress={() => router.push('/direitos')} />
        <LinhaMenu titulo={tr('Política de privacidade')} onPress={() => abrirPagina('/privacidade')} />
        <LinhaMenu titulo={tr('Termos de uso')} onPress={() => abrirPagina('/termos')} />
      </Cartao>
      <BaixarMeusDados token={token} />
      {igrejas.length > 0 && <SairDaIgreja token={token} usuarioId={usuario.id} igrejas={igrejas} />}
      <Botao secundario titulo={tr('Sair da conta')} onPress={() => void sair()} />
      <Botao secundario titulo={tr('Excluir minha conta')} onPress={() => router.push('/excluir-conta')} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m },
  nome: { fontFamily: fontes.titulo, fontSize: 24, color: cores.texto },
  email: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
});
