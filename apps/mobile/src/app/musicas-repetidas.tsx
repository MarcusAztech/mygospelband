import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { mesmoNome, resumoVersao, textoUso } from '@/lib/musicas/dados';
import { quaseIguais } from '@/lib/musicas/nomes-parecidos';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const CAMADA = { nosso: tr('Catálogo Nosso'), comunidade: tr('Da comunidade'), igreja: tr('Da igreja') } as const;

/** A liderança vê as músicas com nome igual ou quase e junta as que são a mesma. */
export default function MusicasRepetidas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const musicas = useQuery({
    queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!igrejaId && lider,
  });
  const grupos = useMemo(() => mesmoNome(musicas.data?.itens ?? []), [musicas.data]);
  const pares = useMemo(() => (lider ? quaseIguais(musicas.data?.itens ?? []) : []), [lider, musicas.data]);
  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Músicas repetidas'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (lider && musicas.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !lider && <Cartao><Texto>{tr('Só a liderança da igreja pode juntar músicas.')}</Texto></Cartao>}
      {musicas.isError && <Aviso>{musicas.error.message}</Aviso>}
      {musicas.data && lider && (grupos.length + pares.length === 0
        ? <Cartao><Texto>{tr('Nenhuma música com nome igual ou quase igual. Tudo em ordem.')}</Texto></Cartao>
        : <Texto suave>{tr('Se for a mesma música cadastrada duas vezes, junte. Se forem músicas diferentes, deixe como está.')}</Texto>)}
      {token && igrejaId && lider && grupos.map((g) => <Grupo key={g.map((m) => m.id).sort().join()} grupo={g} token={token} igrejaId={igrejaId} />)}
      {pares.length > 0 && <Texto forte>{tr('Nomes quase iguais')}</Texto>}
      {pares.length > 0 && <Texto suave>{tr('Pode ser erro de digitação ou outra música. Confira antes de juntar.')}</Texto>}
      {token && igrejaId && pares.map((g) => <Grupo key={g.map((m) => m.id).sort().join()} grupo={g} token={token} igrejaId={igrejaId} />)}
    </Tela>
  );
}

function Grupo({ grupo, token, igrejaId }: { grupo: Musica[]; token: string; igrejaId: string }) {
  const cliente = useQueryClient();
  const [ficaId, setFicaId] = useState(grupo[0]!.id);
  const [sai, setSai] = useState<Musica | null>(null);
  const fica = grupo.find((m) => m.id === ficaId) ?? grupo[0]!;
  const juntar = useMutation({
    mutationFn: (repetidaId: string) => api.juntarMusicas(token, igrejaId, fica.id, repetidaId),
    onSuccess: async (m) => {
      cliente.setQueryData(['musica', igrejaId, m.id], m);
      await Promise.all(['musicas-igreja', 'cultos', 'repertorios'].map((k) => cliente.invalidateQueries({ queryKey: [k, igrejaId] })));
    },
    onSettled: () => setSai(null),
  });
  const detalhes = (m: Musica) => [
    [CAMADA[m.camada], ...m.autores].join(' · '),
    ...m.versoes.map((v) => resumoVersao(v)),
    textoUso(m.uso) ?? tr('Ainda não tocada'),
  ].filter(Boolean).join('\n');

  return (
    <Cartao titulo={fica.titulo}>
      {grupo.map((m) => (
        <View key={m.id} style={estilos.musica}>
          <Texto forte>{m.id === fica.id ? tr('✓ {0} (fica)', m.titulo) : m.titulo}</Texto>
          <Texto suave>{detalhes(m)}</Texto>
          {m.id !== fica.id && (
            <View style={estilos.fila}>
              {m.camada === 'igreja' && <Acao titulo={tr('Juntar na que fica')} aoTocar={() => { juntar.reset(); setSai(m); }} />}
              <Acao titulo={tr('Prefiro que esta fique')} aoTocar={() => { setFicaId(m.id); setSai(null); }} />
            </View>
          )}
          {sai?.id === m.id && (
            <View style={{ gap: espaco.p }}>
              <Texto>{tr('As versões, letras, partituras, repertórios, treinos e sugestões desta passam para a que fica, e este cadastro é apagado. Não dá para desfazer.')}</Texto>
              <Botao titulo={tr('Sim, juntar')} onPress={() => juntar.mutate(m.id)} carregando={juntar.isPending} />
              <Acao titulo={tr('Cancelar')} aoTocar={() => setSai(null)} />
            </View>
          )}
        </View>
      ))}
      {juntar.isError && <Aviso>{juntar.error.message}</Aviso>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  musica: { gap: espaco.p, paddingVertical: espaco.p, borderTopWidth: 1, borderTopColor: cores.linha },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
