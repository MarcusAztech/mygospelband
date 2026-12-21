import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { pendenciasDaEscala } from '@/lib/ministerio/pendencias';
import { MeuPreparo } from '@/lib/prontidao';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

export default function Hoje() {
  const router = useRouter();
  const { token } = useSessao();
  const saude = useQuery({ queryKey: ['saude'], queryFn: api.saude });
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const igrejaId = eu.data?.igrejas[0]?.id;
  const cultos = useQuery({
    queryKey: ['cultos', igrejaId],
    queryFn: () => api.cultos(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });
  const meuId = eu.data?.usuario.id;
  const proximo = cultos.data?.itens.find((c) => c.escala.some((e) => e.usuarioId === meuId));
  const minha = proximo?.escala.find((e) => e.usuarioId === meuId);
  const nome = eu.data?.usuario.nome.split(' ')[0];
  const papel = eu.data?.igrejas[0]?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const pendencias = lider && cultos.data ? pendenciasDaEscala(cultos.data.itens, new Date()) : [];

  const fala = !token
    ? 'Oi! Eu sou o Tico, o metrônomo sincero. Entra aí que eu te mostro tua escala e o que falta treinar.'
    : minha?.confirmacao === 'pendente'
      ? 'Tem escala pra confirmar. O líder não lê mente, avisa logo.'
      : proximo
        ? 'Escala confirmada. Agora é treinar o repertório, que no culto não tem “tenta de novo”.'
        : 'Nenhuma escala por enquanto. Ótimo momento pra treinar sem pressa.';

  return (
    <Tela>
      <View style={estilos.topo}>
        <View style={estilos.avatar}><Text style={estilos.letra}>{(nome ?? '?').slice(0, 1).toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={estilos.ola} accessibilityRole="header">{nome ? `${saudacao()}, ${nome}` : saudacao()}</Text>
          <Text style={estilos.sub}>{eu.data?.igrejas[0]?.nome ?? 'MyGospelBand'}</Text>
        </View>
      </View>

      <Cartao destaque titulo="Trilha do dia">
        <Texto claro suave>Seis instrumentos · 5 a 10 min</Texto>
        <Texto claro>Uma aula curta com nota na hora: teclado, canto, violão, guitarra, baixo ou bateria.</Texto>
        <Botao variante="ambar" titulo="Ir para a Escola" onPress={() => router.push('/escola')} />
      </Cartao>

      {token ? (
        <Cartao titulo="Próximo culto" acao={proximo ? <Etiqueta tom={minha?.confirmacao === 'confirmado' ? 'marca' : 'ambar'}>
          {minha?.confirmacao === 'confirmado' ? 'Confirmado' : minha?.confirmacao === 'recusado' ? 'Não vai' : 'Confirmar'}
        </Etiqueta> : undefined}>
          {proximo && minha ? (
            <>
              <Texto forte>{dataBonita(proximo.data)}</Texto>
              <Texto suave>{`Você: ${minha.funcao}${minha.tom ? ` · tom ${minha.tom}` : ''}`}</Texto>
              <MeuPreparo cultoId={proximo.id} igrejaId={igrejaId!} token={token} usuarioId={meuId!} repertorio={proximo.repertorio} />
              {proximo.repertorio.length > 0 && (
                <Botao titulo="Ensaiar o repertório" onPress={() => router.push({ pathname: '/ensaio/[id]', params: { id: proximo.id, igrejaId: igrejaId! } })} />
              )}
              <Botao secundario titulo="Ver escala" onPress={() => router.push('/ministerio')} />
            </>
          ) : (
            <Texto suave>{eu.data?.igrejas.length === 0 ? 'Entre numa igreja pelo Perfil para ver suas escalas.' : 'Você não está em nenhuma escala nos próximos 60 dias.'}</Texto>
          )}
        </Cartao>
      ) : (
        <Cartao titulo="Sua escala e seu treino">
          <Texto>Entre com seu e-mail para ver as escalas da sua igreja e confirmar presença.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      )}

      {lider && cultos.data && (
        <Cartao titulo="Para resolver na escala" acao={pendencias.length ? <Etiqueta tom="alerta">{String(pendencias.length)}</Etiqueta> : undefined}>
          {pendencias.length === 0 && <Texto suave>Tudo certo nas escalas das próximas duas semanas.</Texto>}
          {pendencias.slice(0, 6).map((p, k) => (
            <Pressable key={`${p.cultoId}-${k}`} accessibilityRole="link"
              onPress={() => router.push({ pathname: '/culto/[id]', params: { id: p.cultoId, igrejaId: igrejaId! } })}
              style={estilos.pendencia}>
              <View style={[estilos.ponto, { backgroundColor: p.peso === 0 ? cores.alerta : cores.ambar }]} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.quando}>{dataBonita(p.data)}</Text>
                <Texto>{p.texto}</Texto>
              </View>
              <Text style={estilos.seta}>›</Text>
            </Pressable>
          ))}
          {pendencias.length > 6 && <Texto suave>{`E mais ${pendencias.length - 6}. Veja no Ministério.`}</Texto>}
        </Cartao>
      )}

      <TicoDiz humor={minha?.confirmacao === 'pendente' ? 'desconfiado' : 'sorrindo'}>{fala}</TicoDiz>

      <Text style={estilos.rodape}>
        {saude.isError ? 'Sem conexão com o servidor' : saude.data ? `Servidor ok · versão ${saude.data.versao}` : 'Conferindo o servidor…'}
      </Text>
    </Tela>
  );
}

const estilos = StyleSheet.create({
  pendencia: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  ponto: { width: 10, height: 10, borderRadius: 5 },
  quando: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m - 4 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: cores.ambar, alignItems: 'center', justifyContent: 'center' },
  letra: { fontFamily: fontes.titulo, fontSize: 20, color: cores.texto },
  ola: { fontFamily: fontes.titulo, fontSize: 26, color: cores.texto, letterSpacing: -0.5 },
  sub: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  rodape: { fontFamily: fontes.texto, fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
});
