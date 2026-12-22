import type { Musica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { gruposParaArrumar, NOME_GRUPO, type Grupo } from '@/lib/musicas/arrumar';
import { Acao, Aviso, Fila } from '@/lib/musicas/campos-musica';
import { textoUso } from '@/lib/musicas/dados';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 40;

/** Guarda de uma vez as músicas que a igreja não toca mais, ou traz de volta as guardadas. */
export default function ArrumarMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const pode = !!token && !!igrejaId && lider;
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pode });
  const [agora] = useState(() => new Date());
  const [escolhido, setEscolhido] = useState<Grupo | null>(null);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [quantas, setQuantas] = useState(PAGINA);
  const [feitas, setFeitas] = useState(0);
  const grupos = useMemo(() => gruposParaArrumar(musicas.data?.itens ?? [], agora), [musicas.data, agora]);
  // O grupo esvaziou depois de guardar: mostra o primeiro que sobrou.
  const atual = grupos.find((g) => g.grupo === escolhido) ?? grupos[0];
  const lista = atual?.musicas ?? [];
  const vao = lista.filter((m) => marcadas.includes(m.id));
  const volta = atual?.grupo === 'guardadas';

  const mudar = useMutation({
    mutationFn: async ({ quais, situacao }: { quais: Musica[]; situacao: 'guardada' | null }) => {
      setFeitas(0);
      for (const m of quais) {
        await api.definirSituacao(token!, igrejaId!, m.id, situacao);
        setFeitas((n) => n + 1);
      }
    },
    onSuccess: () => setMarcadas([]),
    // Mesmo se parou no meio, as que já mudaram precisam sair da lista.
    onSettled: () => Promise.all(['musicas-igreja', 'musica'].map((k) => cliente.invalidateQueries({ queryKey: [k, igrejaId] }))),
  });
  const mexer = (acao: () => void) => { if (mudar.isPending) return; mudar.reset(); acao(); };
  const conta = (n: number) => (n === 1 ? '1 música' : `${n} músicas`);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Arrumar a lista', headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (pode && musicas.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !pode && <Cartao><Texto>Só a liderança do ministério guarda músicas.</Texto></Cartao>}
      {musicas.isError && <Aviso>Não consegui carregar as músicas.</Aviso>}
      {mudar.isSuccess && (
        <Cartao><Texto>{mudar.variables.situacao ? `Pronto, ${conta(feitas)} para as guardadas.` : `Pronto, ${conta(feitas)} de volta na lista.`}</Texto></Cartao>
      )}
      {musicas.data && !atual && <Cartao><Texto>Não há nada para arrumar. Toda música da igreja está em uso.</Texto></Cartao>}
      {atual && (
        <>
          <Texto suave>Guardada sai das listas e das sugestões, mas a busca acha, e a letra e o histórico ficam. O app só conta os cultos montados aqui.</Texto>
          <Pilulas opcoes={grupos.map((g) => ({ valor: g.grupo, rotulo: `${NOME_GRUPO[g.grupo]} (${g.musicas.length})` }))} valor={atual.grupo}
            aoEscolher={(g) => mexer(() => { setEscolhido(g); setMarcadas([]); setQuantas(PAGINA); })} />
          <Cartao titulo={NOME_GRUPO[atual.grupo]}>
            <Fila>
              {vao.length < lista.length && <Acao titulo={`Marcar todas (${lista.length})`} aoTocar={() => mexer(() => setMarcadas(lista.map((m) => m.id)))} />}
              {vao.length > 0 && <Acao titulo="Desmarcar" aoTocar={() => mexer(() => setMarcadas([]))} />}
            </Fila>
            {lista.slice(0, quantas).map((m) => {
              const ativa = marcadas.includes(m.id);
              const uso = textoUso(m.uso);
              return (
                <Pressable key={m.id} accessibilityRole="checkbox" aria-checked={ativa} accessibilityLabel={m.titulo} disabled={mudar.isPending} style={estilos.linha}
                  onPress={() => mexer(() => setMarcadas((v) => (ativa ? v.filter((id) => id !== m.id) : [...v, m.id])))}>
                  <View style={[estilos.caixa, ativa && estilos.cheia]} />
                  <View style={{ flex: 1 }}>
                    <Texto forte={ativa}>{m.titulo}</Texto>
                    {uso && <Texto suave>{uso}</Texto>}
                  </View>
                </Pressable>
              );
            })}
            {lista.length > quantas && <Acao titulo={`Mostrar mais (${lista.length - quantas})`} aoTocar={() => setQuantas((q) => q + PAGINA)} />}
          </Cartao>
          {mudar.isPending && <Texto suave>{`${feitas} de ${conta(mudar.variables.quais.length)}…`}</Texto>}
          {mudar.isError && <Aviso>{`${mudar.error.message} ${feitas > 0 ? `${conta(feitas)} já ${feitas === 1 ? 'mudou' : 'mudaram'}. ` : ''}Toque de novo para continuar.`}</Aviso>}
          <Botao titulo={vao.length === 0 ? (volta ? 'Trazer de volta' : 'Guardar') : `${volta ? 'Trazer de volta' : 'Guardar'} ${conta(vao.length)}`}
            onPress={() => mudar.mutate({ quais: vao, situacao: volta ? null : 'guardada' })} carregando={mudar.isPending} desabilitado={vao.length === 0} />
        </>
      )}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.m, minHeight: 44, paddingVertical: 6 },
  caixa: { width: 22, height: 22, borderWidth: 2, borderColor: cores.campoBorda, borderRadius: 6, backgroundColor: cores.cartao },
  cheia: { backgroundColor: cores.primaria, borderColor: cores.primaria },
});
