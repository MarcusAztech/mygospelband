import type { Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { dataBonita } from '@/lib/datas';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { Pilulas } from '@/lib/pilulas';
import { TicoDiz } from '@/lib/tico';
import { Avatar } from '@/lib/avatar';
import { IconeInstrumento } from '@/lib/instrumentos';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';

const nomeConfirmacao = { pendente: 'Aguardando', confirmado: 'Confirmado', recusado: 'Não vai' } as const;
const tomConfirmacao = { pendente: 'neutro', confirmado: 'marca', recusado: 'alerta' } as const;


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
      <Tela titulo="Ministério">
        <Cartao>
          <Texto>Entre para ver suas escalas, o repertório do culto e confirmar presença.</Texto>
          <Botao titulo="Entrar com e-mail" onPress={() => router.push('/entrar')} />
        </Cartao>
      </Tela>
    );
  }
  if (eu.isPending) return <Tela><ActivityIndicator color={cores.primaria} /></Tela>;
  if (igrejas.length === 0) {
    return (
      <Tela titulo="Ministério">
        <TicoDiz>Você ainda não está em nenhuma igreja. Pede o código de convite pro líder e cola lá no Perfil.</TicoDiz>
      </Tela>
    );
  }

  return (
    <Tela titulo="Ministério" subtitulo="Escalas e repertório dos próximos 60 dias">
      {igrejas.length > 1 && (
        <Pilulas opcoes={igrejas.map((i) => ({ valor: i.id, rotulo: i.nome }))} valor={igrejaId} aoEscolher={setEscolhida} />
      )}
      {lider && (
        <Botao titulo="Novo culto ou ensaio" onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId: igrejaId! } })} />
      )}
      {cultos.isPending && <ActivityIndicator color={cores.primaria} />}
      {cultos.isError && <Cartao titulo="Escalas"><Texto>Não consegui carregar os cultos.</Texto></Cartao>}
      {cultos.data?.itens.length === 0 && (
        <TicoDiz>{lider ? 'Nenhum culto marcado. Cria o próximo aí em cima que eu ajudo a montar a escala.' : 'Nenhum culto marcado nos próximos 60 dias. Folga merecida?'}</TicoDiz>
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
          <Texto forte>{`Você está escalado: ${minha.funcao}${minha.tom ? ` · tom ${minha.tom}` : ''}`}</Texto>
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
          ) : <Etiqueta tom={tomConfirmacao[minha.confirmacao]}>{nomeConfirmacao[minha.confirmacao]}</Etiqueta>}
        </View>
      )}

      <Text style={estilos.subtitulo}>Escala</Text>
      {culto.escala.length === 0 ? <Texto suave>Ninguém escalado ainda.</Texto> : culto.escala.map((e) => (
        <View key={e.id} style={estilos.item}>
          <Avatar nome={e.nome} tamanho={36} />
          <View style={{ flex: 1 }}>
            <Texto forte>{e.nome}</Texto>
            <View style={estilos.linhaFuncao}>
              <IconeInstrumento funcao={e.funcao} cor={cores.primariaTexto} tamanho={15} />
              <Text style={estilos.funcao}>{`${e.funcao}${e.tom ? ` · ${e.tom}` : ''}`}</Text>
            </View>
            {e.indisponivel && <Text style={estilos.aviso}>Marcou que está indisponível</Text>}
          </View>
          <Etiqueta tom={tomConfirmacao[e.confirmacao]}>{nomeConfirmacao[e.confirmacao]}</Etiqueta>
        </View>
      ))}

      <Text style={estilos.subtitulo}>Repertório</Text>
      {culto.repertorio.length === 0 ? <Texto suave>Repertório ainda não definido.</Texto> : culto.repertorio.map((m) => (
        <View key={`${m.ordem}-${m.musicaId}`} style={estilos.item}>
          <View style={estilos.tom}><Text style={estilos.textoTom}>{m.tom ?? '–'}</Text></View>
          <View style={{ flex: 1 }}><Texto>{m.titulo}</Texto></View>
        </View>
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
  destaque: { backgroundColor: cores.primariaClara, borderRadius: raio.campo + 4, padding: espaco.m, gap: espaco.p + 2 },
  subtitulo: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto, marginTop: espaco.p },
  item: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  funcao: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
  linhaFuncao: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aviso: { fontFamily: fontes.textoMedio, color: cores.alerta, fontSize: 12 },
  tom: { minWidth: 36, height: 28, paddingHorizontal: 6, borderRadius: 10, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
});
