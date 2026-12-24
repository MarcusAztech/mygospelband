import { tr } from '@/lib/idioma';
import type { Culto } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { diaCurto } from '../escala-mes';
import { nomeDoEvento } from '../evento';
import { Botao, Campo } from '../campos';
import { Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { encontrosParaCopiar, fraseDaEquipe } from './equipes-dados';

/** Na escala do culto (liderança): escalar uma equipe salva, ou salvar a escala atual como equipe. */
export function EquipesNoCulto({ culto, igrejaId, token, rascunho, aoMudar }: { culto: Culto; igrejaId: string; token: string; rascunho: boolean; aoMudar: () => unknown }) {
  const cliente = useQueryClient();
  const equipes = useQuery({ queryKey: ['equipes', igrejaId], queryFn: () => api.equipes(token, igrejaId) });
  const lista = (equipes.data?.itens ?? []).filter((e) => !e.ministerioId || !culto.ministerioId || e.ministerioId === culto.ministerioId);
  const [resultado, setResultado] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [nome, setNome] = useState('');
  const escalar = useMutation({
    mutationFn: (equipeId: string) => api.escalarEquipe(token, igrejaId, culto.id, equipeId, rascunho),
    onSuccess: (r) => { setResultado(fraseDaEquipe(r)); return aoMudar(); },
  });
  const doCulto = culto.escala.flatMap((e) => (e.membroId ? [{ membroId: e.membroId, funcao: e.funcao }] : []));
  const anteriores = useQuery({
    queryKey: ['cultos-antes', igrejaId, culto.id],
    queryFn: () => api.cultosEntre(token, igrejaId, new Date(new Date(culto.data).getTime() - 60 * 86_400_000), new Date(culto.data)),
  });
  const deOnde = anteriores.data ? encontrosParaCopiar(anteriores.data.itens, culto) : [];
  const copiar = useMutation({
    mutationFn: (deCultoId: string) => api.copiarEscala(token, igrejaId, culto.id, deCultoId, rascunho),
    onSuccess: (r) => { setResultado(fraseDaEquipe(r)); return aoMudar(); },
  });
  const salvar = useMutation({
    mutationFn: () => api.criarEquipe(token, igrejaId, { nome: nome.trim(), ministerioId: culto.ministerioId, itens: doCulto }),
    onSuccess: (e) => {
      setSalvando(false); setNome(''); setResultado(tr('Equipe “{0}” salva com {1} {2}.', e.nome, e.itens.length, e.itens.length === 1 ? tr('função') : tr('funções')));
      return cliente.invalidateQueries({ queryKey: ['equipes', igrejaId] });
    },
  });

  return (
    <View style={{ gap: espaco.p }}>
      {lista.length > 0 && (
        <>
          <Text style={estilos.rotulo}>{tr('Escalar uma equipe')}</Text>
          <View style={estilos.chips}>
            {lista.map((e) => (
              <Pressable key={e.id} accessibilityRole="button" accessibilityLabel={tr('Escalar a {0}: {1}', e.nome, e.itens.map((i) => `${i.nome} (${tr(i.funcao)})`).join(', '))}
                onPress={() => escalar.mutate(e.id)} disabled={escalar.isPending} style={estilos.chip}>
                <Text style={estilos.textoChip}>{(() => { const n = new Set(e.itens.map((i) => i.membroId)).size; return `${e.nome} (${n} ${n === 1 ? tr('pessoa') : tr('pessoas')})`; })()}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      {deOnde.length > 0 && (
        <>
          <Text style={estilos.rotulo}>{tr('Copiar a escala de')}</Text>
          <View style={estilos.chips}>
            {deOnde.map((c) => {
              const pessoas = new Set(c.escala.flatMap((e) => (e.membroId && e.confirmacao !== 'recusado' ? [e.membroId] : []))).size;
              return (
                <Pressable key={c.id} accessibilityRole="button" onPress={() => copiar.mutate(c.id)} disabled={copiar.isPending} style={estilos.chip}
                  accessibilityLabel={tr('Copiar a escala de {0}: {1}', diaCurto(c.data), c.escala.filter((e) => e.membroId && e.confirmacao !== 'recusado').map((e) => `${e.nome} (${tr(e.funcao)})`).join(', '))}>
                  <Text style={estilos.textoChip}>{`${diaCurto(c.data)} · ${nomeDoEvento(c)} (${pessoas} ${pessoas === 1 ? tr('pessoa') : tr('pessoas')})`}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      )}
      {resultado && <Texto>{resultado}</Texto>}
      {(escalar.isError || salvar.isError || copiar.isError) && <Texto>{(escalar.error ?? salvar.error ?? copiar.error)!.message}</Texto>}
      {doCulto.length > 0 && (salvando ? (
        <View style={{ gap: espaco.p }}>
          <Campo value={nome} onChangeText={setNome} placeholder={tr('Nome da equipe (ex.: Equipe A)')} maxLength={60} />
          <Botao titulo={tr('Salvar equipe')} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={nome.trim().length < 2} />
          <Botao secundario titulo={tr('Cancelar')} onPress={() => setSalvando(false)} />
        </View>
      ) : (
        <Botao secundario titulo={tr('Salvar esta escala como equipe')} onPress={() => setSalvando(true)} />
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  rotulo: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: raio.pilula, backgroundColor: cores.primariaClara },
  textoChip: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 14 },
});
