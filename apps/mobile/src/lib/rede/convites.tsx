import { tr } from '@/lib/idioma';
import { type ConviteRede, fraseDoValor } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { FUNCAO_DO_INSTRUMENTO } from '../ministerio/cores';
import { Aviso } from '../musicas/campos-musica';
import { cores, espaco, fontes } from '../tema';
import { TicoDiz } from '../tico';
import { proximosNaRede, quemChamou, situacaoDoConvite } from './dados';

const useConvites = (token: string) => useQuery({ queryKey: ['rede', 'convites', token], queryFn: () => api.convitesDaRede(token) });

export function LinhaConvite({ c }: { c: ConviteRede }) {
  const router = useRouter();
  const s = situacaoDoConvite(c);
  return (
    <Pressable accessibilityRole="link" style={estilos.linha} onPress={() => router.push(`/rede/convite/${c.id}`)}>
      <Avatar nome={c.outro.nome} pixel={c.outro.avatar} tamanho={40} />
      <View style={{ flex: 1, gap: 2 }}>
        <Texto forte>{quemChamou(c)}</Texto>
        <Texto suave>{`${tr(FUNCAO_DO_INSTRUMENTO[c.instrumento])} · ${dataBonita(c.quando)} · ${fraseDoValor(c.valorCentavos)}`}</Texto>
        <Etiqueta tom={s.tom}>{s.rotulo}</Etiqueta>
      </View>
      <Text style={estilos.seta}>›</Text>
    </Pressable>
  );
}

export function ConvitesDaRede({ token }: { token: string }) {
  const q = useConvites(token);
  if (q.isPending) return <ActivityIndicator color={cores.primaria} />;
  if (q.isError) return <Aviso>{q.error.message}</Aviso>;
  if (q.data.itens.length === 0) return <TicoDiz>{tr('Nenhum convite ainda. Deixa teu perfil na busca ou chama alguém para tocar.')}</TicoDiz>;
  const vivo = (c: ConviteRede) => (c.situacao === 'aberto' || c.situacao === 'aceito') && new Date(c.quando) > new Date();
  const falta = (c: ConviteRede) => !!c.avaliacao?.pode;
  const grupos = [[tr('Para avaliar'), q.data.itens.filter(falta)], [tr('Para acontecer'), q.data.itens.filter(vivo)], [tr('Encerrados'), q.data.itens.filter((c) => !vivo(c) && !falta(c))]] as const;
  return (
    <>
      {grupos.map(([titulo, itens]) => itens.length > 0 && (
        <Cartao key={titulo} titulo={titulo}>{itens.map((c) => <LinhaConvite key={c.id} c={c} />)}</Cartao>
      ))}
    </>
  );
}

/** No Hoje: convite esperando a minha resposta ou combinado para os próximos dias. Também para quem não está em nenhuma igreja. */
export function RedeNoHoje({ token }: { token: string }) {
  const itens = proximosNaRede(useConvites(token).data?.itens ?? [], new Date()).slice(0, 3);
  if (itens.length === 0) return null;
  return <Cartao titulo={tr('Rede de músicos')}>{itens.map((c) => <LinhaConvite key={c.id} c={c} />)}</Cartao>;
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
