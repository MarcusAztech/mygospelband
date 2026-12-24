import { tr } from '@/lib/idioma';
import type { MetaMinisterio, MudarMeta } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { cores, espaco, fontes, raio } from '../tema';
import { prazoDaquiA, textoDoPrazo } from './metas-prazo';

const PRAZOS = [{ rotulo: tr('Sem prazo'), dias: null }, { rotulo: tr('1 mês'), dias: 30 }, { rotulo: tr('3 meses'), dias: 90 }, { rotulo: tr('6 meses'), dias: 180 }] as const;

/** Metas do ministério na página dele: a liderança cria e avança passo a passo; quem é do ministério acompanha. */
export function MetasDoMinisterio({ igrejaId, ministerioId, token }: { igrejaId: string; ministerioId: string; token: string }) {
  const cliente = useQueryClient();
  const chave = ['metas', ministerioId];
  const q = useQuery({ queryKey: chave, queryFn: () => api.metasMinisterio(token, igrejaId, ministerioId) });
  const [aberto, setAberto] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [total, setTotal] = useState('1');
  const [dias, setDias] = useState<number | null>(null);
  const recarregar = () => void cliente.invalidateQueries({ queryKey: chave });
  const criar = useMutation({
    mutationFn: () => api.criarMeta(token, igrejaId, ministerioId, {
      titulo: titulo.trim(), total: Math.max(1, Math.min(1000, Number(total) || 1)), prazo: dias === null ? null : prazoDaquiA(dias, new Date()),
    }),
    onSuccess: () => { setTitulo(''); setTotal('1'); setDias(null); setAberto(false); recarregar(); },
  });
  const mudar = useMutation({ mutationFn: (v: { id: string; corpo: MudarMeta }) => api.mudarMeta(token, igrejaId, ministerioId, v.id, v.corpo), onSuccess: recarregar });
  const apagar = useMutation({ mutationFn: (id: string) => api.apagarMeta(token, igrejaId, ministerioId, id), onSuccess: recarregar });
  if (!q.data) return null;
  const { lideranca, itens } = q.data;
  if (!lideranca && itens.length === 0) return null;
  const hoje = new Date();

  return (
    <Cartao titulo={tr('🎯 Metas do ministério')}>
      {itens.length === 0 && <Texto suave>{tr('Combine metas com a equipe, como "aprender 4 músicas novas" ou "ensaio geral todo mês", e marque cada passo aqui.')}</Texto>}
      {itens.map((m) => <Meta key={m.id} m={m} lideranca={lideranca} hoje={hoje} ocupado={mudar.isPending || apagar.isPending}
        avancar={(feitos) => mudar.mutate({ id: m.id, corpo: { feitos } })} apagar={() => apagar.mutate(m.id)} />)}
      {lideranca && !aberto && <Botao secundario titulo={tr('Nova meta')} onPress={() => setAberto(true)} />}
      {lideranca && aberto && (
        <View style={{ gap: espaco.p }}>
          <Campo value={titulo} onChangeText={(t) => setTitulo(t.slice(0, 120))} accessibilityLabel={tr('Meta')} placeholder={tr('Ex.: Aprender 4 músicas novas')} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <Text style={estilos.texto}>{tr('Quantos passos?')}</Text>
            <View style={{ width: 90 }}>
              <Campo value={total} onChangeText={(t) => setTotal(t.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" accessibilityLabel={tr('Quantos passos')} />
            </View>
          </View>
          <Text style={estilos.texto}>{tr('Prazo')}</Text>
          <View style={{ flexDirection: 'row', gap: espaco.p, flexWrap: 'wrap' }}>
            {PRAZOS.map((p) => (
              <Pressable key={p.rotulo} accessibilityRole="radio" aria-checked={dias === p.dias} onPress={() => setDias(p.dias)}
                style={[estilos.chip, dias === p.dias && estilos.chipAtivo]}>
                <Text style={estilos.chipTexto}>{p.rotulo}</Text>
              </Pressable>
            ))}
          </View>
          {criar.isError && <Texto>{criar.error.message}</Texto>}
          <View style={{ flexDirection: 'row', gap: espaco.p }}>
            <View style={{ flex: 1 }}><Botao titulo={tr('Criar meta')} onPress={() => criar.mutate()} carregando={criar.isPending} desabilitado={titulo.trim().length < 3} /></View>
            <View style={{ flex: 1 }}><Botao secundario titulo={tr('Cancelar')} onPress={() => setAberto(false)} /></View>
          </View>
        </View>
      )}
    </Cartao>
  );
}

function Meta({ m, lideranca, hoje, ocupado, avancar, apagar }: {
  m: MetaMinisterio; lideranca: boolean; hoje: Date; ocupado: boolean; avancar: (feitos: number) => void; apagar: () => void;
}) {
  const parte = Math.min(1, m.feitos / m.total);
  const prazo = !m.concluidaEm && m.prazo ? textoDoPrazo(m.prazo, hoje) : null;
  return (
    <View style={[estilos.item, m.concluidaEm && { opacity: 0.8 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p, flexWrap: 'wrap' }}>
        <Text style={estilos.titulo}>{m.titulo}</Text>
        {m.concluidaEm && <Etiqueta tom="marca">{tr('Cumprida 🎉')}</Etiqueta>}
      </View>
      <View style={estilos.barra} accessibilityRole="progressbar" accessibilityLabel={tr('{0} de {1}', m.feitos, m.total)}
        accessibilityValue={{ min: 0, max: m.total, now: m.feitos }}>
        <View style={[estilos.cheio, { width: `${Math.round(parte * 100)}%` }]} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.m, flexWrap: 'wrap' }}>
        {m.total > 1 && <Text style={estilos.suave}>{tr('{0} de {1}', m.feitos, m.total)}</Text>}
        {prazo && <Text style={[estilos.suave, prazo.atrasada && { color: cores.alerta }]}>{prazo.texto}</Text>}
      </View>
      {lideranca && (
        <View style={{ flexDirection: 'row', gap: espaco.m, alignItems: 'center', flexWrap: 'wrap' }}>
          {!m.concluidaEm && (
            <Pressable accessibilityRole="button" accessibilityLabel={m.total > 1 ? tr('Marcar mais um passo') : tr('Marcar como cumprida')} disabled={ocupado}
              onPress={() => avancar(m.feitos + 1)} style={estilos.passo}>
              <Text style={estilos.passoTexto}>{m.total > 1 ? tr('+1 passo') : tr('Cumprida')}</Text>
            </Pressable>
          )}
          {m.feitos > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Voltar um passo')} disabled={ocupado} onPress={() => avancar(m.feitos - 1)} style={estilos.acao}>
              <Text style={estilos.link}>{tr('Voltar um')}</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Apagar a meta {0}', m.titulo)} disabled={ocupado} onPress={apagar} style={estilos.acao}>
            <Text style={estilos.apagar}>{tr('Apagar')}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  item: { gap: espaco.pp, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  titulo: { fontFamily: fontes.titulo, color: cores.texto, fontSize: 16, flexShrink: 1 },
  texto: { fontFamily: fontes.texto, color: cores.texto, fontSize: 15 },
  suave: { fontFamily: fontes.texto, color: cores.textoSuave, fontSize: 14 },
  barra: { height: 10, borderRadius: raio.pilula, backgroundColor: cores.cartao, overflow: 'hidden' },
  cheio: { height: '100%', borderRadius: raio.pilula, backgroundColor: cores.primaria },
  passo: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.primariaFundo },
  passoTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  acao: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
  apagar: { fontFamily: fontes.textoForte, color: cores.alerta, fontSize: 15 },
  chip: { minHeight: 44, paddingHorizontal: espaco.m, borderRadius: raio.pilula, justifyContent: 'center', backgroundColor: cores.neutroSuave },
  chipAtivo: { backgroundColor: cores.primariaFundo },
  chipTexto: { fontFamily: fontes.textoForte, color: cores.primariaTexto, fontSize: 15 },
});
