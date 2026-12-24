import { LOCALE, tr } from '@/lib/idioma';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco } from '../tema';

const quando = (dia: string) => new Date(`${dia}T12:00:00Z`).toLocaleDateString(LOCALE, { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' }).replace(/\./g, '');
const faltam = (dia: string) => Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.now()) / 86_400_000);

/** Para a liderança, na aba Ministério: as próximas datas especiais, com um toque para marcar o evento. */
export function DatasQueVem({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const [verTodas, setVerTodas] = useState(false);
  const q = useQuery({ queryKey: ['datas-especiais', igrejaId], queryFn: () => api.datasEspeciais(token, igrejaId, 90) });
  const marcar = useMutation({
    // 19h de Brasília (22h UTC); a liderança ajusta depois na página do encontro.
    mutationFn: (d: { dia: string; nome: string }) => api.criarCulto(token, igrejaId, `${d.dia}T22:00:00.000Z`, undefined, { tipo: 'evento', titulo: d.nome }),
    onSuccess: (c) => {
      void cliente.invalidateQueries({ queryKey: ['datas-especiais', igrejaId] });
      void cliente.invalidateQueries({ queryKey: ['cultos', igrejaId] });
      router.push({ pathname: '/culto/[id]', params: { id: c.id, igrejaId } });
    },
  });
  const todas = (q.data?.itens ?? []).slice(0, 3);
  const itens = verTodas ? todas : todas.slice(0, 1);
  if (!itens.length) return null;
  return (
    <Cartao titulo={tr('Datas que vêm aí')}>
      {itens.map((d) => (
        <View key={d.chave} style={estilos.linha}>
          <View style={estilos.topo}>
            <Texto forte>{`${tr(d.nome)} · ${quando(d.dia)}`}</Texto>
            <Etiqueta tom={faltam(d.dia) <= 21 ? 'ambar' : 'neutro'}>{faltam(d.dia) <= 0 ? tr('hoje') : faltam(d.dia) === 1 ? tr('amanhã') : tr('em {0} dias', faltam(d.dia))}</Etiqueta>
          </View>
          <Texto suave>{tr(d.dica)}</Texto>
          {d.encontros.length ? (
            <Botao secundario titulo={tr('Abrir {0}', d.encontros[0]!.titulo ?? (d.encontros[0]!.tipo === 'culto' ? tr('o culto') : tr('o encontro')))}
              onPress={() => router.push({ pathname: '/culto/[id]', params: { id: d.encontros[0]!.id, igrejaId } })} />
          ) : (
            <Botao secundario titulo={tr('Marcar evento nesse dia')} carregando={marcar.isPending && marcar.variables?.dia === d.dia}
              onPress={() => marcar.mutate({ dia: d.dia, nome: d.nome })} />
          )}
        </View>
      ))}
      {todas.length > itens.length && <Botao secundario titulo={tr('Ver mais datas ({0})', todas.length - itens.length)} onPress={() => setVerTodas(true)} />}
      {marcar.isError && <Texto>{marcar.error.message}</Texto>}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { gap: 6, paddingVertical: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.campoBorda },
  topo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: espaco.p, flexWrap: 'wrap' },
});
