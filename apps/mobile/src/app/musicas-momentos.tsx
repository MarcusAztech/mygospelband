import { tr } from '@/lib/idioma';
import { TEMAS, type Tema } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso } from '@/lib/musicas/campos-musica';
import { emUso, filtrarMusicas, NOME_TEMA } from '@/lib/musicas/dados';
import { marcada, mudancas, quantasMudaram, trocar, type Marcas } from '@/lib/musicas/momentos';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PAGINA = 40;

/** Escolhe um momento do culto e marca, numa lista só, todas as músicas da igreja que servem para ele. */
export default function MomentosDasMusicas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const { token, igrejaId, carregando } = useIgreja(params.igrejaId);
  const cliente = useQueryClient();
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: !!token && !!igrejaId });
  const [tema, setTema] = useState<Tema>(TEMAS[0]);
  const [marcas, setMarcas] = useState<Marcas>({});
  const [busca, setBusca] = useState('');
  const [soSem, setSoSem] = useState(false);
  const [quantas, setQuantas] = useState(PAGINA);
  // Só as que a igreja cadastrou: o catálogo público é igual para todas.
  const todas = useMemo(() => (musicas.data?.itens ?? []).filter((m) => m.camada === 'igreja' && emUso(m))
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')), [musicas.data]);
  const semMomento = todas.filter((m) => m.temas.length === 0);
  const lista = filtrarMusicas(soSem ? semMomento : todas, busca);
  const total = quantasMudaram(marcas);
  const salvar = useMutation({
    mutationFn: () => api.marcarMomentos(token!, igrejaId!, mudancas(marcas)),
    onSuccess: async () => {
      await Promise.all(['musicas-igreja', 'musica'].map((k) => cliente.invalidateQueries({ queryKey: [k, igrejaId] })));
      setMarcas({});
    },
  });
  const mexer = (acao: () => void) => { salvar.reset(); acao(); };

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Momentos do culto'), headerLeft: () => <BotaoVoltar para="/musicas" /> }} />
      {(carregando || (!!igrejaId && musicas.isPending)) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !igrejaId && <Cartao><Texto>{tr('Entre com a conta da sua igreja para marcar as músicas.')}</Texto></Cartao>}
      {musicas.isError && <Aviso>{tr('Não consegui carregar as músicas.')}</Aviso>}
      {musicas.data && todas.length === 0 && <Cartao><Texto>{tr('A igreja ainda não cadastrou músicas.')}</Texto></Cartao>}
      {todas.length > 0 && (
        <>
          <Texto suave>{tr('Escolha um momento e toque nas músicas que servem para ele. Uma música pode ter vários. A sugestão de repertório e os filtros usam essas marcas.')}</Texto>
          <Pilulas opcoes={TEMAS.map((t) => ({ valor: t, rotulo: `${NOME_TEMA[t]} (${todas.filter((m) => marcada(m, t, marcas)).length})` }))} valor={tema} aoEscolher={setTema} />
          <Campo accessibilityLabel={tr('Buscar música')} value={busca} onChangeText={(b) => { setBusca(b); setQuantas(PAGINA); }} placeholder={tr('Buscar por nome ou artista')} />
          {(soSem || (semMomento.length > 0 && semMomento.length < todas.length)) && (
            <Acao titulo={soSem ? tr('Ver todas as músicas') : tr('Ver só as que não têm momento ({0})', semMomento.length)}
              aoTocar={() => { setSoSem((s) => !s); setQuantas(PAGINA); }} />
          )}
          <Cartao titulo={NOME_TEMA[tema]}>
            {lista.length === 0 && <Texto suave>{busca ? tr('Nada com essa busca.') : tr('Todas já têm algum momento.')}</Texto>}
            {lista.slice(0, quantas).map((m) => {
              const ativa = marcada(m, tema, marcas);
              const outros = TEMAS.filter((t) => t !== tema && marcada(m, t, marcas)).map((t) => NOME_TEMA[t]).join(', ');
              return (
                <Pressable key={m.id} accessibilityRole="checkbox" aria-checked={ativa} accessibilityLabel={m.titulo} disabled={salvar.isPending}
                  onPress={() => mexer(() => setMarcas((v) => trocar(m, tema, v)))} style={estilos.linha}>
                  <View style={[estilos.caixa, ativa && estilos.cheia]} />
                  <View style={{ flex: 1 }}>
                    <Texto forte={ativa}>{m.titulo}</Texto>
                    {!!outros && <Texto suave>{outros}</Texto>}
                  </View>
                </Pressable>
              );
            })}
            {lista.length > quantas && <Acao titulo={tr('Mostrar mais ({0})', lista.length - quantas)} aoTocar={() => setQuantas((q) => q + PAGINA)} />}
          </Cartao>
          {salvar.isError && <Aviso>{salvar.error.message}</Aviso>}
          {salvar.isSuccess && total === 0 && <Texto suave>{tr('Salvo.')}</Texto>}
          <Botao titulo={total === 0 ? tr('Salvar') : total === 1 ? tr('Salvar 1 música') : tr('Salvar {0} músicas', total)}
            onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={total === 0} />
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
