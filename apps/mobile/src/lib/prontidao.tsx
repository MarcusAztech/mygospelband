import { tr } from '@/lib/idioma';
import type { ItemRepertorio, Preparo } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from './api';
import { Avatar } from './avatar';
import { Botao } from './campos';
import { Cartao, Texto } from './componentes';
import { fraseDoPreparo, preparoDaPassada, type MusicaPassada } from './ensino/passar-repertorio';
import { Festa } from './movimento/festa';
import { NumeroVivo, RecheioDaBarra } from './movimento/medida';
import { useVoo } from './movimento/voo';
import { ESTADOS, faltaTreinar, fraseDaEquipe, juntar } from './prontidao-dados';
import { cores, espaco, fontes, raio } from './tema';

/** Fica embaixo de ['cultos', igrejaId]: mudar a escala ou o repertório também atualiza a prontidão. */
const chave = (igrejaId: string, cultoId: string) => ['cultos', igrejaId, 'prontidao', cultoId];

export function useProntidao(token: string, igrejaId: string, cultoId: string) {
  return useQuery({ queryKey: chave(igrejaId, cultoId), queryFn: () => api.prontidao(token, igrejaId, cultoId) });
}

function Barra({ percentual, rotulo }: { percentual: number; rotulo: string }) {
  return (
    <View style={estilos.trilho} accessibilityRole="progressbar" accessibilityLabel={rotulo}
      accessibilityValue={{ min: 0, max: 100, now: percentual }}>
      <RecheioDaBarra percentual={percentual} style={[estilos.barra, percentual === 100 && { backgroundColor: cores.primaria }]} />
    </View>
  );
}

/** Para a liderança, na tela do culto: o quanto a equipe está pronta e quem precisa treinar o quê. */
export function ProntidaoEquipe({ cultoId, igrejaId, token }: { cultoId: string; igrejaId: string; token: string }) {
  const { data, isError } = useProntidao(token, igrejaId, cultoId);
  if (!data) return isError ? <Cartao titulo={tr('Prontidão da equipe')}><Texto suave>{tr('Não consegui carregar a prontidão.')}</Texto></Cartao> : null;
  return (
    <Cartao titulo={tr('Prontidão da equipe')} acao={data.percentual === null ? undefined : <NumeroVivo valor={data.percentual} sufixo="%" style={estilos.numero} />}>
      {data.percentual !== null && <Barra percentual={data.percentual} rotulo={tr('Prontidão da equipe')} />}
      <Texto>{fraseDaEquipe(data)}</Texto>
      {data.percentual !== null && data.pessoas.map((p) => {
        const falta = faltaTreinar(p);
        return (
          <View key={p.membroId} style={estilos.pessoa}>
            <Avatar nome={p.nome} pixel={p.avatar} tamanho={36} />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={estilos.linha}>
                <View style={{ flex: 1 }}><Texto forte>{p.nome}</Texto></View>
                <Text style={estilos.percentual}>{`${p.percentual}%`}</Text>
              </View>
              <Barra percentual={p.percentual ?? 0} rotulo={tr('Prontidão de {0}', p.nome)} />
              <Texto suave>{`${juntar(p.funcoes.map((x) => tr(x)))} · ${falta.length ? tr('falta {0}', juntar(falta.map((m) => m.titulo))) : tr('tudo pronto')}`}</Texto>
            </View>
          </View>
        );
      })}
      {data.pessoas.length > 0 && <Texto suave>{tr('Cada pessoa marca o próprio preparo na tela Hoje.')}</Texto>}
    </Cartao>
  );
}

/** Para quem está escalado, na tela Hoje: marca como está em cada música do culto. */
export function MeuPreparo({ cultoId, igrejaId, token, usuarioId, repertorio }: {
  cultoId: string; igrejaId: string; token: string; usuarioId: string; repertorio: ItemRepertorio[];
}) {
  const { data } = useProntidao(token, igrejaId, cultoId);
  const eu = data?.pessoas.find((p) => p.usuarioId === usuarioId);
  // Quem recusou não aparece na prontidão, e enquanto carrega (ou sem conexão) as músicas continuam à vista.
  const musicas = eu?.musicas ?? repertorio.filter((m, n) => repertorio.findIndex((x) => x.musicaId === m.musicaId) === n);
  if (musicas.length === 0) return <Texto suave>{tr('As músicas ainda não foram escolhidas.')}</Texto>;
  return (
    <>
      {eu && eu.percentual !== null && (
        <>
          <Texto forte>{tr('Seu preparo: {0}%', eu.percentual)}</Texto>
          <Barra percentual={eu.percentual} rotulo={tr('Seu preparo')} />
        </>
      )}
      {musicas.map((m) => (
        <LinhaMusica key={m.musicaId} musica={{ ...m, tom: m.tom ?? repertorio.find((x) => x.musicaId === m.musicaId)?.versao?.tom ?? null }} preparo={eu ? (m as Preparo) : null} igrejaId={igrejaId} token={token} />
      ))}
    </>
  );
}

function LinhaMusica({ musica, preparo, igrejaId, token }: {
  musica: { musicaId: string; titulo: string; tom: string | null }; preparo: Preparo | null; igrejaId: string; token: string;
}) {
  const router = useRouter();
  const voo = useVoo(`musica:${musica.musicaId}`);
  return (
    <View style={estilos.musica}>
      <Pressable accessibilityRole="link" accessibilityLabel={tr('Abrir {0}', musica.titulo)} style={estilos.linha}
        onPress={() => voo.ir(() => router.push({ pathname: '/musica/[id]', params: { id: musica.musicaId, igrejaId } }))}>
        <View ref={voo.ref} style={estilos.tom}><Text style={estilos.textoTom}>{musica.tom ?? '–'}</Text></View>
        <View style={{ flex: 1 }}><Texto>{musica.titulo}</Texto></View>
        <Text style={estilos.seta}>›</Text>
      </Pressable>
      {preparo && <MarcarPreparo preparo={preparo} titulo={musica.titulo} igrejaId={igrejaId} token={token} />}
    </View>
  );
}

/** Na tela de ensaio: marca a música ali mesmo. Só aparece para quem está escalado no culto. */
export function PreparoNoEnsaio({ cultoId, musicaId, igrejaId, token, usuarioId }: {
  cultoId: string; musicaId: string; igrejaId: string; token: string; usuarioId: string;
}) {
  const { data } = useProntidao(token, igrejaId, cultoId);
  const m = data?.pessoas.find((p) => p.usuarioId === usuarioId)?.musicas.find((x) => x.musicaId === musicaId);
  return m ? <MarcarPreparo preparo={m} titulo={m.titulo} igrejaId={igrejaId} token={token} /> : null;
}

/** Depois de passar o repertório: um toque leva o resultado para o preparo. Quem marca é a pessoa, porque a liderança vê; a nota não vai junto. */
export function PreparoDaPassada({ feitas, cultoId, igrejaId, token, usuarioId }: {
  feitas: MusicaPassada[]; cultoId: string; igrejaId: string; token: string; usuarioId: string;
}) {
  const cliente = useQueryClient();
  const { data } = useProntidao(token, igrejaId, cultoId);
  const novos = preparoDaPassada(feitas, data?.pessoas.find((p) => p.usuarioId === usuarioId)?.musicas ?? []);
  const marcar = useMutation({
    mutationFn: async () => { for (const n of novos) await api.marcarPreparo(token, igrejaId, n.musicaId, n.estado); },
    onSettled: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId], predicate: (q) => q.queryKey[2] === 'prontidao' }),
  });
  if (!novos.length) return marcar.isSuccess ? <Cartao><Texto forte>{tr('Preparo atualizado. A liderança já vê como você está.')}</Texto></Cartao> : null;
  return (
    <Cartao titulo={tr('Atualizar meu preparo?')}>
      <Texto>{fraseDoPreparo(novos)}</Texto>
      <Texto suave>{tr('A liderança vê como você está em cada música, nunca a nota.')}</Texto>
      {marcar.isError && <Texto suave>{tr('Não salvou: {0}', marcar.error.message)}</Texto>}
      <Botao titulo={tr('Atualizar')} desabilitado={marcar.isPending} onPress={() => marcar.mutate()} />
    </Cartao>
  );
}

function MarcarPreparo({ preparo, titulo, igrejaId, token }: { preparo: Preparo; titulo: string; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const marcar = useMutation({
    mutationFn: (estado: Preparo['estado']) => api.marcarPreparo(token, igrejaId, preparo.musicaId, estado),
    // Espera a recarga, para a marcação não piscar de volta. A mesma música pode estar em outros cultos.
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['cultos', igrejaId], predicate: (q) => q.queryKey[2] === 'prontidao' }),
  });
  const estado = marcar.isPending ? marcar.variables : preparo.estado;
  return (
    <View style={{ gap: espaco.pp }}>
      <Festa quando={marcar.isSuccess && marcar.variables === 'pronta'} />
      <View style={estilos.opcoes} accessibilityRole="radiogroup" accessibilityLabel={tr('Como você está em {0}', titulo)}>
        {ESTADOS.map((o) => {
          const ativa = o.valor === estado;
          return (
            <Pressable key={o.valor} accessibilityRole="radio" aria-checked={ativa} disabled={marcar.isPending}
              accessibilityLabel={`${titulo}: ${o.rotulo}`} onPress={() => marcar.mutate(o.valor)}
              style={[estilos.opcao, ativa && estilos[o.valor]]}>
              <Text style={[estilos.textoOpcao, ativa && { color: cores.texto }, ativa && o.valor === 'pronta' && { color: cores.sobrePrimaria },
                ativa && o.valor === 'treinando' && { color: cores.ambarTexto }]}>{o.rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {preparo.rever && !marcar.isPending && <Texto suave>{tr('Faz tempo que você marcou como pronta. Passe de novo e confirme.')}</Texto>}
      {marcar.isError && <Texto suave>{tr('Não salvou: {0}', marcar.error.message)}</Texto>}
    </View>
  );
}

const estilos = StyleSheet.create({
  numero: { fontFamily: fontes.tituloForte, fontSize: 24, color: cores.primariaTexto },
  percentual: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
  trilho: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  barra: { height: 8, borderRadius: raio.pilula, backgroundColor: cores.ambar },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2 },
  musica: { gap: espaco.p },
  tom: { minWidth: 36, height: 28, paddingHorizontal: 6, borderRadius: 10, backgroundColor: cores.primariaClara, alignItems: 'center', justifyContent: 'center' },
  textoTom: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 13 },
  seta: { fontFamily: fontes.titulo, fontSize: 20, color: cores.textoSuave },
  opcoes: { flexDirection: 'row', backgroundColor: cores.neutroSuave, borderRadius: raio.campo, padding: 3 },
  opcao: { flex: 1, minHeight: 40, borderRadius: raio.campo - 3, alignItems: 'center', justifyContent: 'center' },
  nao_comecei: { backgroundColor: cores.cartao },
  treinando: { backgroundColor: cores.ambarClaro },
  pronta: { backgroundColor: cores.primaria },
  textoOpcao: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
});
