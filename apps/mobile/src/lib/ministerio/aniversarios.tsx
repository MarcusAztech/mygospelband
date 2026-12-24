import { tr } from '@/lib/idioma';
import { descreverAniversario, fraseDoMarco, quandoFazAniversario } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { mensagemDeMarco, mensagemDeParabens } from '../aniversario-dados';
import { Avatar } from '../avatar';
import { Botao } from '../campos';
import { Cartao } from '../componentes';
import { linkWhatsappGrupo } from '../mensagem-culto';
import { cores, espaco, fontes } from '../tema';

/** No Hoje: quem faz aniversário nesta semana. Some quando ninguém faz. */
export function AniversariantesNoHoje({ igrejaId, token, usuarioId }: { igrejaId: string; token: string; usuarioId?: string }) {
  const lista = useQuery({
    queryKey: ['aniversariantes', igrejaId],
    queryFn: () => api.aniversariantes(token, igrejaId, 7),
    staleTime: 60 * 60 * 1000,
  });
  const itens = lista.data?.itens ?? [];
  if (itens.length === 0) return null;
  const deHoje = itens.filter((a) => a.emDias === 0 && a.usuarioId !== usuarioId);
  return (
    <Cartao titulo={tr('🎂 Aniversários da semana')}>
      {itens.map((a) => {
        const eu = a.usuarioId === usuarioId;
        return (
          <View key={a.usuarioId} style={estilos.linha}>
            <Avatar nome={a.nome} pixel={a.avatar} tamanho={36} />
            <View style={{ flex: 1 }}>
              <Text style={estilos.nome}>{eu ? tr('{0} (você)', a.nome) : a.nome}</Text>
              <Text style={[estilos.quando, a.emDias === 0 && estilos.hoje]}>
                {`${quandoFazAniversario(a.emDias)} · ${descreverAniversario(a.aniversario)}`}
              </Text>
            </View>
            {eu && a.emDias === 0 && <Text accessibilityLabel={tr('Parabéns!')} style={estilos.festa}>🎉</Text>}
          </View>
        );
      })}
      {deHoje.length > 0 && (
        <Botao secundario titulo={tr('Mandar parabéns no grupo')}
          onPress={() => void Linking.openURL(linkWhatsappGrupo(mensagemDeParabens(deHoje.map((a) => a.nome))))} />
      )}
    </Cartao>
  );
}

/** No Hoje: quem completa ano(s) tocando num ministério nesta semana. Some quando ninguém completa. */
export function MarcosNoHoje({ igrejaId, token, usuarioId }: { igrejaId: string; token: string; usuarioId?: string }) {
  const lista = useQuery({
    queryKey: ['marcos-ministerio', igrejaId],
    queryFn: () => api.marcosMinisterio(token, igrejaId, 7),
    staleTime: 60 * 60 * 1000,
  });
  const itens = lista.data?.itens ?? [];
  if (itens.length === 0) return null;
  return (
    <Cartao titulo={tr('🎉 Tempo de ministério')}>
      {itens.map((m) => {
        const eu = m.usuarioId === usuarioId;
        return (
          <View key={`${m.usuarioId}-${m.ministerioId}`} style={{ gap: espaco.p }}>
            <View style={estilos.linha}>
              <Avatar nome={m.nome} pixel={m.avatar} tamanho={36} />
              <View style={{ flex: 1 }}>
                <Text style={estilos.nome}>{eu ? tr('{0} (você)', m.nome) : m.nome}</Text>
                <Text style={[estilos.quando, m.emDias === 0 && estilos.hoje]}>{fraseDoMarco(m)}</Text>
              </View>
            </View>
            {m.emDias === 0 && !eu && (
              <Botao secundario titulo={tr('Agradecer no grupo')} onPress={() => void Linking.openURL(linkWhatsappGrupo(mensagemDeMarco(m)))} />
            )}
          </View>
        );
      })}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: 4 },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  quando: { fontFamily: fontes.texto, fontSize: 13, color: cores.textoSuave },
  hoje: { color: cores.primariaTexto, fontFamily: fontes.textoForte },
  festa: { fontSize: 22 },
});
