import type { Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { dataBonita } from '@/lib/datas';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useSessao } from '@/lib/sessao';
import { cores, espaco } from '@/lib/tema';

const nomeConfirmacao = { pendente: 'Aguardando', confirmado: 'Confirmado', recusado: 'Não vai' } as const;
const corConfirmacao = { pendente: cores.textoSuave, confirmado: cores.sucesso, recusado: cores.alerta } as const;


export default function Ministerio() {
  const router = useRouter();
  const { token } = useSessao();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [escolhida, setEscolhida] = useState<string | null>(null);
  const igrejas = eu.data?.igrejas ?? [];
  const igrejaId = escolhida ?? igrejas[0]?.id ?? null;
  const papel = igrejas.find((i) => i.id === igrejaId)?.papel;
  const lider = papel === 'lider' || papel === 'admin';
  const cultos = useQuery({
    queryKey: ['cultos', igrejaId],
    queryFn: () => api.cultos(token!, igrejaId!),
    enabled: !!token && !!igrejaId,
  });

  if (!token) {
    return (
      <Tela>
        <Cartao titulo="Ministério">
          <Texto>Entre para ver suas escalas, o repertório do culto e confirmar presença.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (eu.isPending) return <Tela><ActivityIndicator /></Tela>;
  if (igrejas.length === 0) {
    return (
      <Tela>
        <Cartao titulo="Ministério">
          <Texto>Você ainda não está em nenhuma igreja. Entre com o código de convite na aba Perfil.</Texto>
        </Cartao>
      </Tela>
    );
  }

  return (
    <Tela>
      {igrejas.length > 1 && (
        <View style={estilos.linha}>
          {igrejas.map((i) => (
            <Pressable key={i.id} onPress={() => setEscolhida(i.id)}
              style={[estilos.pilula, i.id === igrejaId && estilos.pilulaAtiva]}>
              <Text style={[estilos.textoPilula, i.id === igrejaId && { color: '#fff' }]}>{i.nome}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {lider && (
        <Botao titulo="Novo culto ou ensaio" onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId: igrejaId! } })} />
      )}
      {cultos.isPending && <ActivityIndicator />}
      {cultos.isError && <Cartao titulo="Escalas"><Texto>Não consegui carregar os cultos.</Texto></Cartao>}
      {cultos.data?.itens.length === 0 && (
        <Cartao titulo="Escalas"><Texto>Nenhum culto marcado nos próximos 60 dias.</Texto></Cartao>
      )}
      {cultos.data?.itens.map((c) => (
        <CartaoCulto key={c.id} culto={c} igrejaId={igrejaId!} token={token} meuId={eu.data!.usuario.id} lider={lider} />
      ))}
    </Tela>
  );
}

function CartaoCulto({ culto, igrejaId, token, meuId, lider }: {
  culto: Culto; igrejaId: string; token: string; meuId: string; lider: boolean;
}) {
  const cliente = useQueryClient();
  const router = useRouter();
  const confirmar = useMutation({
    mutationFn: ({ escalaId, confirmacao }: { escalaId: string; confirmacao: 'confirmado' | 'recusado' }) =>
      api.confirmarEscala(token, igrejaId, escalaId, confirmacao),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] }),
  });
  const minha = culto.escala.find((e) => e.usuarioId === meuId);

  return (
    <Cartao titulo={dataBonita(culto.data)}>
      {culto.local && <Texto suave>{culto.local}</Texto>}

      {minha && (
        <View style={estilos.destaque}>
          <Texto>{`Você está escalado: ${minha.funcao}${minha.tom ? ` · tom ${minha.tom}` : ''}`}</Texto>
          {minha.confirmacao === 'pendente' ? (
            <View style={estilos.linha}>
              <View style={{ flex: 1 }}>
                <Botao titulo="Confirmo" carregando={confirmar.isPending}
                  onPress={() => confirmar.mutate({ escalaId: minha.id, confirmacao: 'confirmado' })} />
              </View>
              <View style={{ flex: 1 }}>
                <Botao secundario titulo="Não posso" carregando={confirmar.isPending}
                  onPress={() => confirmar.mutate({ escalaId: minha.id, confirmacao: 'recusado' })} />
              </View>
            </View>
          ) : <Texto suave>{nomeConfirmacao[minha.confirmacao]}</Texto>}
        </View>
      )}

      <Text style={estilos.subtitulo}>Escala</Text>
      {culto.escala.length === 0 ? <Texto suave>Ninguém escalado ainda.</Texto> : culto.escala.map((e) => (
        <View key={e.id} style={estilos.item}>
          <Texto>{`${e.funcao}: ${e.nome}${e.indisponivel ? ' (marcou indisponível)' : ''}`}</Texto>
          <Text style={{ color: corConfirmacao[e.confirmacao], fontSize: 13 }}>{nomeConfirmacao[e.confirmacao]}</Text>
        </View>
      ))}

      <Text style={estilos.subtitulo}>Repertório</Text>
      {culto.repertorio.length === 0 ? <Texto suave>Repertório ainda não definido.</Texto> : culto.repertorio.map((m) => (
        <Texto key={`${m.ordem}-${m.musicaId}`}>{`${m.ordem}. ${m.titulo}${m.tom ? ` (${m.tom})` : ''}`}</Texto>
      ))}
      {lider && (
        <Botao secundario titulo="Montar escala e repertório"
          onPress={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} />
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' },
  pilula: { borderWidth: 1, borderColor: cores.primaria, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  pilulaAtiva: { backgroundColor: cores.primaria },
  textoPilula: { color: cores.primaria, fontWeight: '600' },
  destaque: { backgroundColor: '#EEF2FF', borderRadius: 12, padding: espaco.m, gap: espaco.p },
  subtitulo: { fontSize: 14, fontWeight: '700', color: cores.texto, marginTop: espaco.p },
  item: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: espaco.p },
});
