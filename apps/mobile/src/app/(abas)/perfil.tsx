import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api, ErroApi } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Convidar, SemIgreja } from '@/lib/igreja-acoes';
import { Avatar } from '@/lib/avatar';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';

const nomePapel = { lider: 'Líder', musico: 'Músico', aluno: 'Aluno', professor: 'Professor', admin: 'Administrador' } as const;

export default function Perfil() {
  const router = useRouter();
  const { token, carregando, sair } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });

  const revisao = useQuery({ queryKey: ['sou-revisor', token], queryFn: () => api.souRevisor(token!), enabled: !!token });

  // Sessão vencida ou encerrada em outro aparelho: limpa e volta para o estado de visitante.
  useEffect(() => {
    if (eu.error instanceof ErroApi && eu.error.status === 401) void sair();
  }, [eu.error, sair]);

  if (carregando || (token && eu.isPending)) return <Tela><ActivityIndicator color={cores.primaria} /></Tela>;

  if (!token || !eu.data) {
    return (
      <Tela titulo="Perfil">
        <TicoDiz>Sem senha pra esquecer: você recebe um código de 6 números no e-mail e pronto.</TicoDiz>
        <Cartao>
          <Texto>Entre para ver seus instrumentos, seu nível e as escalas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
        <Botao secundario titulo="Aparência: tema e cores" onPress={() => router.push('/aparencia')} />
      </Tela>
    );
  }

  const { usuario, igrejas } = eu.data;
  return (
    <Tela>
      <View style={estilos.topo}>
        <Pressable accessibilityRole="button" accessibilityLabel="Meu avatar" onPress={() => router.push('/meu-avatar')}>
          <Avatar nome={usuario.nome} pixel={usuario.avatar} tamanho={64} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={estilos.nome} accessibilityRole="header">{usuario.nome}</Text>
          <Text style={estilos.email}>{usuario.email}</Text>
        </View>
      </View>
      {igrejas.length === 0 ? <SemIgreja token={token} /> : (
        <Cartao titulo="Igrejas">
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
      <Botao secundario titulo="Meu avatar em pixel art" onPress={() => router.push('/meu-avatar')} />
      {revisao.data?.revisor && <Botao secundario titulo="Avisos da comunidade" onPress={() => router.push('/revisao')} />}
      <Botao secundario titulo="Aparência: tema e cores" onPress={() => router.push('/aparencia')} />
      <Botao secundario titulo="Sair" onPress={() => void sair()} />
    </Tela>
  );
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m },
  nome: { fontFamily: fontes.titulo, fontSize: 24, color: cores.texto },
  email: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
});
