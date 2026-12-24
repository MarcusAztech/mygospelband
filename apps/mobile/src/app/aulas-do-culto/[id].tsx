import { tr } from '@/lib/idioma';
import type { AulasDoCulto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { faltaIndicar, fraseDoGrupo, porQueAAula, recadoDoCulto, resumoDaAula } from '@/lib/ensino/indicadas';
import { INSTRUMENTOS_ENSINO } from '@/lib/ensino/instrumentos';
import { useIgreja } from '@/lib/igreja-atual';
import { Aviso } from '@/lib/musicas/campos-musica';
import { BotaoVoltar } from '@/lib/voltar';

/** A liderança vê que aulas o repertório pede de quem está na escala e indica sem procurar na trilha. */
export default function TelaAulasDoCulto() {
  const { id: cultoId, igrejaId: daUrl } = useLocalSearchParams<{ id: string; igrejaId: string }>();
  const { token, igrejaId, lider, carregando } = useIgreja(daUrl);
  const ligado = !!token && !!igrejaId && lider;
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId!), enabled: ligado });
  const culto = cultos.data?.itens.find((c) => c.id === cultoId);
  const aulas = useQuery({ queryKey: ['aulas-indicadas', igrejaId, 'culto', cultoId], queryFn: () => api.aulasDoCulto(token!, igrejaId!, cultoId), enabled: ligado });
  const { itens = [], semCifra = [] } = aulas.data ?? {};

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Aulas para o repertório'), headerLeft: () => <BotaoVoltar para={`/culto/${cultoId}?igrejaId=${daUrl}`} /> }} />
      {carregando && <ActivityIndicator />}
      {!carregando && !lider && <Cartao titulo={tr('Só a liderança')}><Texto>{tr('Indicar aulas é só para a liderança. As suas aparecem na Escola.')}</Texto></Cartao>}
      {ligado && (aulas.isPending || cultos.isPending) && <ActivityIndicator />}
      {aulas.isError && <Aviso>{aulas.error.message}</Aviso>}
      {culto && <Texto forte>{dataBonita(culto.data)}</Texto>}
      {aulas.isSuccess && itens.length === 0 && (
        <Cartao titulo={tr('Nada para indicar')}><Texto>{tr('Nenhuma música pede uma aula além do básico de quem está na escala. Se a escala ainda está em rascunho, publique e volte aqui.')}</Texto></Cartao>
      )}
      {culto && itens.map((i) => <Aula key={i.aulaId} item={i} igrejaId={igrejaId!} token={token!} recado={recadoDoCulto(culto.data)} />)}
      {semCifra.length > 0 && (
        <Texto suave>{tr('Sem cifra no tom do culto, só olhei o compasso, o andamento e o tom de: {0}.', semCifra.join(', '))}</Texto>
      )}
      {itens.length > 0 && <Texto suave>{tr('O app não mostra aqui o que cada um já estudou por conta própria. Quem já sabe só revê.')}</Texto>}
    </Tela>
  );
}

function Aula({ item, igrejaId, token, recado }: { item: AulasDoCulto['itens'][number]; igrejaId: string; token: string; recado: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const [feito, setFeito] = useState<string | null>(null);
  const faltam = faltaIndicar(item);
  const indicar = useMutation({
    mutationFn: () => api.indicarEmGrupo(token, igrejaId, { aulaId: item.aulaId, membroIds: faltam, recado }),
    onSuccess: async (r) => { setFeito(fraseDoGrupo(r)); await cliente.invalidateQueries({ queryKey: ['aulas-indicadas'] }); },
  });
  return (
    <Cartao titulo={item.titulo}>
      <Texto suave>{tr('{0} · {1} min', INSTRUMENTOS_ENSINO[item.instrumento].rotulo, item.minutos)}</Texto>
      {porQueAAula(item).map((frase, n) => <Texto key={n}>{frase}</Texto>)}
      {item.pessoas.map((p) => <Texto key={p.membroId} forte>{`${p.nome}: ${resumoDaAula(p)}`}</Texto>)}
      {faltam.length > 0 && (
        <Botao titulo={faltam.length === 1 ? tr('Indicar para {0}', item.pessoas.find((p) => p.membroId === faltam[0])!.nome.split(' ')[0]) : tr('Indicar para {0} pessoas', faltam.length)}
          carregando={indicar.isPending} onPress={() => indicar.mutate()} />
      )}
      <Botao secundario titulo={tr('Ver a aula')} onPress={() => router.push({ pathname: '/aula/[id]', params: { id: item.aulaId } })} />
      {feito && <View accessibilityLiveRegion="polite"><Texto suave>{feito}</Texto></View>}
      {indicar.isError && <Aviso>{indicar.error.message}</Aviso>}
    </Cartao>
  );
}
