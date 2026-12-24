import { tr } from '@/lib/idioma';
import type { ItemEscala, ListaTrocas } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { diaCurto } from '../escala-mes';
import { nomeDoEvento } from '../evento';
import { cores, espaco, fontes } from '../tema';

type Troca = ListaTrocas['itens'][number];

const recarregar = (cliente: ReturnType<typeof useQueryClient>, igrejaId: string) => {
  for (const k of [['trocas', igrejaId], ['cultos', igrejaId], ['cultos-mes', igrejaId]]) void cliente.invalidateQueries({ queryKey: k });
};

/** No Hoje e no culto: "Não posso, alguém assume?" para as minhas funções, ou desistir da troca. */
export function PedirTroca({ minhas, igrejaId, token }: { minhas: ItemEscala[]; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [recado, setRecado] = useState('');
  const comTroca = minhas.filter((e) => e.troca);
  const pedir = useMutation({
    mutationFn: async () => {
      let avisados = 0;
      for (const e of minhas) avisados += (await api.pedirTroca(token, igrejaId, e.id, recado.trim())).avisados;
      return avisados;
    },
    onSuccess: () => { setAberto(false); setRecado(''); recarregar(cliente, igrejaId); },
  });
  const desistir = useMutation({
    mutationFn: async () => { for (const e of comTroca) await api.cancelarTroca(token, igrejaId, e.id); },
    onSuccess: () => recarregar(cliente, igrejaId),
  });

  if (comTroca.length) {
    return (
      <View style={estilos.caixa}>
        <Texto>{tr('🔁 Você pediu troca{0}. Quando alguém assumir, você recebe um e-mail.', pedir.data !== undefined ? (pedir.data ? `${tr(' e ')}${pedir.data === 1 ? tr('1 pessoa foi avisada') : tr('{0} pessoas foram avisadas', pedir.data)}` : '') : '')}</Texto>
        {desistir.isError && <Texto>{desistir.error.message}</Texto>}
        <Botao secundario titulo={tr('Desistir: vou poder ir')} onPress={() => desistir.mutate()} carregando={desistir.isPending} />
      </View>
    );
  }
  if (!aberto) return <Botao secundario titulo={tr('Não posso, alguém assume?')} onPress={() => setAberto(true)} />;
  return (
    <View style={estilos.caixa}>
      <Texto>{tr('Quem toca a mesma coisa e está livre recebe um aviso. Até alguém assumir, você continua na escala.')}</Texto>
      <Campo value={recado} onChangeText={setRecado} placeholder={tr('Recado (opcional): viagem, plantão…')} maxLength={200} />
      {pedir.isError && <Texto>{pedir.error.message}</Texto>}
      <Botao titulo={tr('Pedir troca')} onPress={() => pedir.mutate()} carregando={pedir.isPending} />
      <Botao secundario titulo={tr('Deixa pra lá')} onPress={() => setAberto(false)} />
    </View>
  );
}

function LinhaTroca({ t, igrejaId, token, aoAssumir }: { t: Troca; igrejaId: string; token: string; aoAssumir: (t: Troca) => void }) {
  const cliente = useQueryClient();
  const router = useRouter();
  const assumir = useMutation({
    mutationFn: () => api.assumirTroca(token, igrejaId, t.escalaId),
    onSuccess: () => aoAssumir(t),
    onSettled: () => recarregar(cliente, igrejaId),
  });
  return (
    <View style={estilos.linha}>
      <Avatar nome={t.quem.nome} pixel={t.quem.avatar} tamanho={40} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={estilos.quando}>{`${diaCurto(t.data)} · ${nomeDoEvento(t)}`}</Text>
        <Text style={estilos.frase}>
          <Text style={estilos.forte}>{tr(t.funcao)}</Text>{` · ${t.minha ? tr('você pediu troca') : tr('{0} não pode', t.quem.nome.split(' ')[0])}`}
        </Text>
        {t.recado && <Text style={estilos.recado}>{`“${t.recado}”`}</Text>}
        {!t.minha && !t.possoAssumir && <Etiqueta>{tr('não é o seu instrumento')}</Etiqueta>}
        {assumir.isError && <Texto>{assumir.error.message}</Texto>}
        {!t.minha && (
          <View style={estilos.botoes}>
            <Botao variante={t.possoAssumir ? undefined : 'secundario'} titulo={tr('Eu assumo')} onPress={() => assumir.mutate()} carregando={assumir.isPending} />
            <Botao secundario titulo={tr('Ver o culto')} onPress={() => router.push({ pathname: '/culto/[id]', params: { id: t.cultoId, igrejaId } })} />
          </View>
        )}
      </View>
    </View>
  );
}

/** Vagas oferecidas por quem não pode ir. No Hoje, só as que a pessoa pode assumir. */
export function VagasParaAssumir({ igrejaId, token, todas = false }: { igrejaId: string; token: string; todas?: boolean }) {
  const trocas = useQuery({ queryKey: ['trocas', igrejaId], queryFn: () => api.trocas(token, igrejaId) });
  const lista = (trocas.data?.itens ?? []).filter((t) => todas || (!t.minha && t.possoAssumir));
  const [assumidas, setAssumidas] = useState<Troca[]>([]);
  if (!todas && lista.length === 0 && assumidas.length === 0) return null;
  return (
    <Cartao titulo={todas ? tr('Vagas abertas') : tr('Precisam de você')} acao={lista.length ? <Etiqueta tom="ambar">{String(lista.length)}</Etiqueta> : undefined}>
      {trocas.isError && <Texto>{trocas.error.message}</Texto>}
      {assumidas.map((t) => (
        <Texto key={t.escalaId}>{tr('✓ A vaga é sua: {0} em {1}. Você já está confirmado.', tr(t.funcao), diaCurto(t.data))}</Texto>
      ))}
      {trocas.isSuccess && lista.length === 0 && assumidas.length === 0 && <Texto suave>{tr('Nenhuma troca pedida agora.')}</Texto>}
      {lista.map((t) => <LinhaTroca key={t.escalaId} t={t} igrejaId={igrejaId} token={token} aoAssumir={(x) => setAssumidas((a) => [...a, x])} />)}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  caixa: { gap: espaco.p },
  linha: { flexDirection: 'row', alignItems: 'flex-start', gap: espaco.p, paddingVertical: 4 },
  quando: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave },
  frase: { fontFamily: fontes.texto, fontSize: 15, color: cores.texto },
  forte: { fontFamily: fontes.textoForte },
  recado: { fontFamily: fontes.texto, fontSize: 14, color: cores.textoSuave, fontStyle: 'italic' },
  botoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
