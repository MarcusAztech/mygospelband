import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { Cartao, Etiqueta, Texto } from './componentes';
import { type ChavePasso, primeirosPassos } from './primeiros-passos';
import { cores, espaco, fontes } from './tema';

/** No Hoje da liderança: o que falta para a igreja nova começar. Some quando tudo estiver feito. */
export function PrimeirosPassos({ cultos, igrejaId, token }: { cultos: Culto[]; igrejaId: string; token: string }) {
  const router = useRouter();
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  if (!membros.data || !musicas.data) return null;
  const passos = primeirosPassos({ membros: membros.data.itens.length, musicas: musicas.data.itens, cultos });
  const feitos = passos.filter((p) => p.feito).length;
  if (feitos === passos.length) return null;
  const abrir = (chave: ChavePasso) => {
    const proximo = cultos[0];
    if (chave === 'convidar') router.navigate('/perfil');
    else if (chave === 'musicas') router.navigate('/musicas');
    else if (chave === 'repertorio' && proximo) router.push({ pathname: '/culto/[id]', params: { id: proximo.id, igrejaId, aba: 'musicas' } });
    else router.push({ pathname: '/culto-novo', params: { igrejaId } });
  };
  return (
    <Cartao titulo={tr('Primeiros passos')} acao={<Etiqueta>{tr('{0} de {1}', feitos, passos.length)}</Etiqueta>}>
      {passos.map((p, n) => (p.feito ? (
        <View key={p.chave} style={estilos.passo} accessibilityLabel={tr('{0}: feito', p.titulo)}>
          <View style={[estilos.numero, estilos.feito]}><Text style={[estilos.textoNumero, { color: cores.sobrePrimaria }]}>✓</Text></View>
          <Texto suave>{p.titulo}</Texto>
        </View>
      ) : (
        <Pressable key={p.chave} accessibilityRole="link" accessibilityLabel={p.titulo} onPress={() => abrir(p.chave)} style={estilos.passo}>
          <View style={estilos.numero}><Text style={estilos.textoNumero}>{n + 1}</Text></View>
          <View style={{ flex: 1 }}>
            <Texto forte>{p.titulo}</Texto>
            <Texto suave>{p.ajuda}</Texto>
          </View>
          <Text style={estilos.seta}>›</Text>
        </Pressable>
      )))}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  passo: { flexDirection: 'row', alignItems: 'center', gap: espaco.m - 4, minHeight: 44 },
  numero: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  feito: { backgroundColor: cores.primaria },
  textoNumero: { fontFamily: fontes.titulo, fontSize: 15, color: cores.primariaTexto },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.primariaTexto },
});
