import { tr } from '@/lib/idioma';
import type { PassoMinisterio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { resumoDosPassos, trocarOrdem } from './passos-resumo';

const SUGESTOES = [tr('Conhecer o repertório'), tr('Ir a um ensaio'), tr('Entrar na conversa do ministério'), tr('Marcar os dias que não pode tocar')];

/**
 * Primeiros passos no ministério: a liderança define a lista e vê como cada pessoa está; quem é do ministério marca os seus.
 * Com `soPendentes`, só aparece para quem ainda tem passo por fazer (para a aba de entrada).
 */
export function PassosDoMinisterio({ igrejaId, ministerioId, token, soPendentes = false, outros = [] }: {
  igrejaId: string; ministerioId: string; token: string; soPendentes?: boolean;
  /** Outros ministérios da igreja, para copiar os passos de lá (o servidor só deixa se a pessoa liderar os dois). */
  outros?: { id: string; nome: string }[];
}) {
  const cliente = useQueryClient();
  const chave = ['passos', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.passosMinisterio(token, igrejaId, ministerioId) });
  const pessoas = useQuery({
    queryKey: ['passos-pessoas', ministerioId], queryFn: () => api.passosDasPessoas(token, igrejaId, ministerioId),
    enabled: !soPendentes && !!q.data?.lideranca && q.data.itens.length > 0,
  });
  const [titulo, setTitulo] = useState('');
  const [aberto, setAberto] = useState(false);
  const recarregar = () => {
    void cliente.invalidateQueries({ queryKey: chave });
    void cliente.invalidateQueries({ queryKey: ['passos-pessoas', ministerioId] });
    void cliente.invalidateQueries({ queryKey: ['meus-passos', igrejaId] });
  };
  const marcar = useMutation({ mutationFn: (p: PassoMinisterio) => api.marcarPasso(token, igrejaId, ministerioId, p.id, !p.feito), onSuccess: recarregar });
  const criar = useMutation({
    mutationFn: (t: string) => api.criarPasso(token, igrejaId, ministerioId, t),
    onSuccess: () => { setTitulo(''); recarregar(); },
  });
  const copiar = useMutation({
    mutationFn: (de: string) => api.copiarPassos(token, igrejaId, ministerioId, de),
    onSuccess: (r) => { setCopiado(r.itens.length > (q.data?.itens.length ?? 0) ? null : tr('Nada novo para copiar de lá.')); recarregar(); },
  });
  const [copiado, setCopiado] = useState<string | null>(null);
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarPasso(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  const mover = useMutation({
    mutationFn: (pares: [string, number][]) => Promise.all(pares.map(([id, ordem]) => api.mudarPasso(token, igrejaId, ministerioId, id, { ordem }))),
    onSuccess: recarregar,
  });
  if (!q.data) return null;
  const { lideranca, doMinisterio, itens } = q.data;
  const resumo = resumoDosPassos(itens);
  const marcaOsSeus = doMinisterio && !lideranca;
  if (soPendentes && (!marcaOsSeus || itens.length === 0 || resumo.terminou)) return null;
  if (!lideranca && itens.length === 0) return null;
  const ocupado = marcar.isPending || apagar.isPending || mover.isPending;

  return (
    <Cartao titulo={tr('👣 Primeiros passos no ministério')}>
      {lideranca && itens.length === 0 && (
        <Texto suave>{tr('Monte uma lista curta para quem chega: cada pessoa marca o que já fez, e você acompanha quem está chegando.')}</Texto>
      )}
      {marcaOsSeus && <Texto suave>{resumo.texto}</Texto>}
      {itens.map((p, i) => (
        <View key={p.id} style={estilos.linha}>
          {marcaOsSeus ? (
            <Pressable accessibilityRole="checkbox" aria-checked={p.feito} accessibilityLabel={p.titulo} disabled={ocupado}
              onPress={() => marcar.mutate(p)} style={estilos.marcar}>
              <View style={[estilos.caixa, p.feito && estilos.caixaFeita]}>{p.feito && <Text style={estilos.check}>✓</Text>}</View>
              <Text style={[estilos.texto, p.feito && estilos.feito]}>{p.titulo}</Text>
            </Pressable>
          ) : (
            <View style={estilos.marcar}>
              <Text style={estilos.numero}>{i + 1}</Text>
              <Text style={estilos.texto}>{p.titulo}</Text>
            </View>
          )}
          {lideranca && (
            <View style={estilos.acoes}>
              {p.quantosFizeram !== null && <Text style={estilos.suave}>{`${p.quantosFizeram} ✓`}</Text>}
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Subir {0}', p.titulo)} disabled={ocupado || i === 0}
                onPress={() => mover.mutate(trocarOrdem(itens, p.id, -1))} style={[estilos.botaozinho, i === 0 && { opacity: 0.3 }]}>
                <Text style={estilos.link}>↑</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar {0}', p.titulo)} disabled={ocupado}
                onPress={() => apagar.mutate(p.id)} style={estilos.botaozinho}>
                <Text style={estilos.apagar}>✕</Text>
              </Pressable>
            </View>
          )}
        </View>
      ))}
      {lideranca && (aberto || itens.length === 0) && (
        <View style={{ gap: espaco.p }}>
          <Campo value={titulo} onChangeText={(t) => setTitulo(t.slice(0, 120))} accessibilityLabel={tr('Novo passo')} placeholder={tr('Ex.: Conhecer o repertório')} />
          <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' }}>
            {SUGESTOES.filter((s) => !itens.some((p) => p.titulo === s)).map((s) => (
              <Pressable key={s} accessibilityRole="button" accessibilityLabel={tr('Usar "{0}"', s)} onPress={() => setTitulo(s)} style={estilos.chip}>
                <Text style={estilos.chipTexto}>{s}</Text>
              </Pressable>
            ))}
          </View>
          {outros.length > 0 && (
            <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap', alignItems: 'center' }}>
              <Text style={estilos.suave}>{tr('Ou copie de:')}</Text>
              {outros.map((o) => (
                <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={tr('Copiar os primeiros passos do {0}', o.nome)} disabled={copiar.isPending}
                  onPress={() => copiar.mutate(o.id)} style={estilos.chip}>
                  <Text style={estilos.chipTexto}>{o.nome}</Text>
                </Pressable>
              ))}
            </View>
          )}
          {copiado && <Texto suave>{copiado}</Texto>}
          {copiar.isError && <Texto>{copiar.error.message}</Texto>}
          {criar.isError && <Texto>{criar.error.message}</Texto>}
          <Botao titulo={tr('Pôr na lista')} onPress={() => criar.mutate(titulo.trim())} carregando={criar.isPending} desabilitado={titulo.trim().length < 3} />
        </View>
      )}
      {lideranca && !aberto && itens.length > 0 && <Botao secundario titulo={tr('Novo passo')} onPress={() => setAberto(true)} />}
      {lideranca && pessoas.data && pessoas.data.itens.length > 0 && (
        <View style={{ gap: espaco.pp, marginTop: espaco.p }}>
          <Text style={estilos.subtitulo}>{tr('Como cada um está')}</Text>
          {pessoas.data.itens.map((p) => (
            <View key={p.usuarioId} style={estilos.pessoa}>
              <Text style={[estilos.texto, { flex: 1 }]}>{p.nome}</Text>
              <Text style={[estilos.suave, p.feitos === pessoas.data!.total && { color: cores.primariaTexto }]}>
                {p.feitos === pessoas.data!.total ? tr('Fez todos ✓') : tr('{0} de {1}', p.feitos, pessoas.data!.total)}
              </Text>
            </View>
          ))}
        </View>
      )}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  marcar: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44 },
  caixa: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: cores.primaria, alignItems: 'center', justifyContent: 'center' },
  caixaFeita: { backgroundColor: cores.primaria },
  check: { color: cores.cartao, fontFamily: fontes.textoForte, fontSize: 16 },
  numero: { width: 26, textAlign: 'center', fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  texto: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15, flexShrink: 1 },
  feito: { color: cores.textoSuave, textDecorationLine: 'line-through' },
  suave: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 14 },
  subtitulo: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 16 },
  acoes: { flexDirection: 'row', alignItems: 'center', gap: espaco.pp },
  botaozinho: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 18 },
  apagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 16 },
  pessoa: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: espaco.pp, paddingHorizontal: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  chip: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.neutroSuave },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
});
