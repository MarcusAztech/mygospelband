import { tr } from '@/lib/idioma';
import { NOMES_NOTA, type Culto, type NotaEncontro } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { pressionado } from '../acessivel';
import { api } from '../api';
import { Avatar } from '../avatar';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { dataBonita } from '../datas';
import { cores, espaco, fontes, raio } from '../tema';

const CARAS: Record<NotaEncontro, string> = { 1: '😕', 2: '🙂', 3: '🤩' };
const NOTAS: NotaEncontro[] = [1, 2, 3];

function Notas({ nota, aoEscolher, grande }: { nota: NotaEncontro | null; aoEscolher: (n: NotaEncontro) => void; grande?: boolean }) {
  return (
    <View style={estilos.notas}>
      {NOTAS.map((n) => (
        <Pressable key={n} accessibilityRole="button" accessibilityLabel={NOMES_NOTA[n]} {...pressionado(nota === n)}
          onPress={() => aoEscolher(n)} style={[estilos.nota, grande && estilos.notaGrande, nota === n && estilos.notaEscolhida]}>
          <Text style={[estilos.cara, grande && { fontSize: 30 }]}>{CARAS[n]}</Text>
          <Text style={[estilos.nomeNota, nota === n && { color: cores.primariaTexto }]}>{NOMES_NOTA[n]}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Resumo para a liderança: média, quem respondeu e os comentários. */
function ResumoDaLideranca({ igrejaId, token, cultoId }: { igrejaId: string; token: string; cultoId: string }) {
  const q = useQuery({ queryKey: ['retornos', cultoId], queryFn: () => api.retornos(token, igrejaId, cultoId) });
  if (!q.data) return null;
  const { resumo, itens } = q.data;
  if (resumo.responderam === 0) return <Texto suave>{tr('Ninguém da escala contou ainda ({0} na escala).', resumo.naEscala)}</Texto>;
  return (
    <View style={{ gap: espaco.p }}>
      <Text style={estilos.resumo}>
        {tr('{0} de {1} contaram · ', resumo.responderam, resumo.naEscala)}
        {NOTAS.map((n) => `${CARAS[n]} ${resumo.contagem[n] ?? 0}`).join('   ')}
      </Text>
      {itens.filter((i) => i.funcionou || i.melhorar).map((i) => (
        <View key={i.pessoa.id} style={estilos.comentario}>
          <Avatar nome={i.pessoa.nome} pixel={i.pessoa.avatar} tamanho={28} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.quem}>{`${i.pessoa.nome} ${CARAS[i.nota]}`}</Text>
            {i.funcionou && <Text style={estilos.texto}>{`👍 ${i.funcionou}`}</Text>}
            {i.melhorar && <Text style={estilos.texto}>{`🔧 ${i.melhorar}`}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

/** "Como foi?" na página do encontro: depois que começa, quem tocou dá a nota; a liderança vê o resumo. */
export function ComoFoi({ culto, igrejaId, token, lider }: { culto: Culto; igrejaId: string; token: string; lider: boolean }) {
  const cliente = useQueryClient();
  const jaComecou = new Date(culto.data).getTime() <= Date.now();
  const q = useQuery({ queryKey: ['retorno', culto.id], queryFn: () => api.meuRetorno(token, igrejaId, culto.id), enabled: jaComecou });
  const [nota, setNota] = useState<NotaEncontro | null>(null);
  const [funcionou, setFuncionou] = useState('');
  const [melhorar, setMelhorar] = useState('');
  const [editando, setEditando] = useState(false);
  useEffect(() => {
    const r = q.data?.retorno;
    if (r) { setNota(r.nota); setFuncionou(r.funcionou ?? ''); setMelhorar(r.melhorar ?? ''); }
  }, [q.data?.retorno?.alteradoEm]);
  const salvar = useMutation({
    mutationFn: () => api.darRetorno(token, igrejaId, culto.id, { nota: nota!, funcionou, melhorar }),
    onSuccess: (r) => {
      cliente.setQueryData(['retorno', culto.id], r); setEditando(false);
      void cliente.invalidateQueries({ queryKey: ['retornos', culto.id] });
      void cliente.invalidateQueries({ queryKey: ['sem-retorno', igrejaId] });
    },
  });
  if (!jaComecou || !q.data) return null;
  const { podeContar, retorno } = q.data;
  if (!podeContar && !retorno && !lider) return null;
  const mostrarForm = podeContar && (!retorno || editando);

  return (
    <Cartao titulo={tr('Como foi?')} acao={retorno ? <Etiqueta tom="marca">{tr('Você: {0}', CARAS[retorno.nota])}</Etiqueta> : undefined}>
      {mostrarForm && (
        <>
          <Notas nota={nota} aoEscolher={setNota} />
          <Campo value={funcionou} onChangeText={setFuncionou} maxLength={500} accessibilityLabel={tr('O que funcionou')}
            placeholder={tr('O que funcionou? (opcional)')} />
          <Campo value={melhorar} onChangeText={setMelhorar} maxLength={500} accessibilityLabel={tr('O que dá para melhorar')}
            placeholder={tr('O que dá para melhorar? (opcional)')} />
          {salvar.isError && <Texto>{salvar.error.message}</Texto>}
          <Botao titulo={retorno ? tr('Salvar') : tr('Contar')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={!nota} />
          {!lider && <Texto suave>{tr('Só a liderança vê o que você contar.')}</Texto>}
        </>
      )}
      {retorno && !editando && (
        <View style={{ gap: 4 }}>
          <Texto>{tr('Você achou: {0}.', NOMES_NOTA[retorno.nota])}</Texto>
          {podeContar && <Botao secundario titulo={tr('Mudar o que eu disse')} onPress={() => setEditando(true)} />}
        </View>
      )}
      {lider && <ResumoDaLideranca igrejaId={igrejaId} token={token} cultoId={culto.id} />}
    </Cartao>
  );
}

/** No Hoje: o encontro mais recente em que a pessoa tocou e não contou como foi. Um toque já registra a nota. */
export function ComoFoiNoHoje({ igrejaId, token }: { igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const q = useQuery({ queryKey: ['sem-retorno', igrejaId], queryFn: () => api.semRetorno(token, igrejaId) });
  const [dado, setDado] = useState<{ cultoId: string; nota: NotaEncontro } | null>(null);
  const dar = useMutation({
    mutationFn: (v: { cultoId: string; nota: NotaEncontro }) => api.darRetorno(token, igrejaId, v.cultoId, { nota: v.nota }),
    onSuccess: (r, v) => { setDado(v); cliente.setQueryData(['retorno', v.cultoId], r); },
  });
  const e = q.data?.itens[0];
  const abrir = (id: string) => router.push({ pathname: '/culto/[id]', params: { id, igrejaId } });
  if (dado) {
    return (
      <Cartao titulo={tr('Valeu por contar!')}>
        <Texto>{tr('{0} {1}. Quer dizer o que funcionou ou o que dá para melhorar?', CARAS[dado.nota], NOMES_NOTA[dado.nota])}</Texto>
        <View style={estilos.acoes}>
          <Botao secundario titulo={tr('Contar mais')} onPress={() => abrir(dado.cultoId)} />
          <Botao secundario titulo={tr('Pronto')} onPress={() => { setDado(null); void cliente.invalidateQueries({ queryKey: ['sem-retorno', igrejaId] }); }} />
        </View>
      </Cartao>
    );
  }
  if (!e) return null;
  const nome = e.titulo ? `“${e.titulo}”` : e.tipo === 'ensaio' ? tr('o ensaio') : e.tipo === 'evento' ? tr('o evento') : tr('o culto');
  return (
    <Cartao titulo={tr('Como foi {0}?', nome)} acao={<Etiqueta>{dataBonita(e.data)}</Etiqueta>}>
      <Notas grande nota={dar.variables?.cultoId === e.cultoId ? dar.variables.nota : null} aoEscolher={(nota) => dar.mutate({ cultoId: e.cultoId, nota })} />
      {dar.isError && <Texto>{dar.error.message}</Texto>}
      <Texto suave>{tr('Só a liderança vê. Ajuda a preparar o próximo.')}</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  notas: { flexDirection: 'row', gap: espaco.p },
  nota: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: espaco.p, borderRadius: raio.campo, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  notaGrande: { paddingVertical: espaco.m },
  notaEscolhida: { borderColor: cores.primaria, backgroundColor: cores.primariaClara },
  cara: { fontSize: 24 },
  nomeNota: { fontFamily: fontes.textoMedio, fontSize: 12, color: cores.textoSuave, textAlign: 'center' },
  resumo: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  comentario: { flexDirection: 'row', gap: espaco.p, alignItems: 'flex-start' },
  quem: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
  texto: { fontFamily: fontes.texto, fontSize: 15, lineHeight: 21, color: cores.texto },
  acoes: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
});
