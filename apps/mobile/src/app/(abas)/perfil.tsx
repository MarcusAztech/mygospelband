import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator } from 'react-native';
import { api, ErroApi } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { Convidar, SemIgreja } from '@/lib/igreja-acoes';
import { useSessao } from '@/lib/sessao';

const nomePapel = { lider: 'Líder', musico: 'Músico', aluno: 'Aluno', professor: 'Professor', admin: 'Administrador' } as const;

export default function Perfil() {
  const router = useRouter();
  const { token, carregando, sair } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });

  // Sessão vencida ou encerrada em outro aparelho: limpa e volta para o estado de visitante.
  useEffect(() => {
    if (eu.error instanceof ErroApi && eu.error.status === 401) void sair();
  }, [eu.error, sair]);

  if (carregando || (token && eu.isPending)) return <Tela><ActivityIndicator /></Tela>;

  if (!token || !eu.data) {
    return (
      <Tela>
        <Cartao titulo="Perfil">
          <Texto>Entre para ver seus instrumentos, seu nível e as escalas da sua igreja.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }

  const { usuario, igrejas } = eu.data;
  return (
    <Tela>
      <Cartao titulo={usuario.nome}>
        <Texto suave>{usuario.email}</Texto>
      </Cartao>
      {igrejas.length === 0 ? <SemIgreja token={token} /> : (
        <Cartao titulo="Igrejas">
          {igrejas.map((i) => <Texto key={i.id}>{`${i.nome} · ${nomePapel[i.papel]}`}</Texto>)}
        </Cartao>
      )}
      {igrejas.filter((i) => i.papel === 'lider' || i.papel === 'admin').map((i) => (
        <Convidar key={i.id} token={token} igrejaId={i.id} igrejaNome={i.nome} />
      ))}
      <Botao secundario titulo="Sair" onPress={() => void sair()} />
    </Tela>
  );
}
