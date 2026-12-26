import { tr } from '@/lib/idioma';
import type { Conquista } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { CartaoCaderno } from '@/lib/ensino/caderno';
import { CartaoMes } from '@/lib/ensino/cartao-mes';
import { CartaoPontos } from '@/lib/ensino/cartao-pontos';
import { proximasConquistas } from '@/lib/ensino/conquistas-proximas';
import { fraseSequencia, resumoDoDia } from '@/lib/ensino/dia';
import { EvolucaoDosRapidos } from '@/lib/ensino/evolucao-dos-rapidos';
import { CartaoProfessor } from '@/lib/ensino/cartao-professor';
import { Semana, useTreinoDoDia } from '@/lib/ensino/treino-de-hoje';
import { RecheioDaBarra } from '@/lib/movimento/medida';
import { Aviso } from '@/lib/musicas/campos-musica';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const METAS = ['10', '15', '20', '30'] as const;
const HORAS = ['7', '12', '18', '19', '20', '21'] as const;

/** A semana, as conquistas, a meta de minutos por dia e o histórico. Só a própria pessoa vê. */
export default function MinhaPratica() {
  const router = useRouter();
  const { token } = useSessao();
  const [todas, setTodas] = useState(false);
  const [mudando, setMudando] = useState(false);
  const cliente = useQueryClient();
  const treino = useTreinoDoDia();
  const conquistas = useQuery({ queryKey: ['conquistas', token], queryFn: () => api.conquistas(token!), enabled: !!token });
  const meta = useMutation({
    mutationFn: (minutos: number) => api.definirMetaPratica(token!, minutos),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['treino-do-dia'] }),
  });
  const lembrete = useMutation({
    mutationFn: (hora: number | null) => api.definirLembretePratica(token!, hora),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['treino-do-dia'] }),
  });
  const aparelhos = useQuery({ queryKey: ['push-aparelhos', token], queryFn: () => api.meusAparelhosPush(token!), enabled: !!token });
  const t = treino.data;
  const hora = lembrete.isPending ? lembrete.variables : t?.lembreteHora ?? null;
  const lista = conquistas.data?.itens ?? [];
  const ganhas = lista.filter((c) => c.ganha);

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Minha prática'), headerLeft: () => <BotaoVoltar para="/escola" /> }} />
      {!token && (
        <Cartao titulo={tr('Minha prática')}>
          <Texto>{tr('Entre com seu e-mail para guardar os dias, a meta e as conquistas.')}</Texto>
          <Botao titulo={tr('Entrar com e-mail')} onPress={() => router.push('/entrar')} />
        </Cartao>
      )}
      {!!token && (treino.isPending || conquistas.isPending) && <ActivityIndicator />}
      {(treino.isError || conquistas.isError) && <Aviso>{tr('Não consegui carregar a sua prática. {0}', (treino.error ?? conquistas.error)!.message)}</Aviso>}
      {t && (
        <Cartao titulo={tr('Sua semana')} acao={<Text style={estilos.conta}>{tr('{0} de {1} min', t.minutosFeitos, t.metaMinutos)}</Text>}>
          <View style={estilos.meta} accessibilityLabel={tr('{0}% da meta de hoje', resumoDoDia(t).percentual)}><RecheioDaBarra percentual={resumoDoDia(t).percentual} style={estilos.metaCheia} /></View>
          <Semana semana={t.semana} />
          <Texto>{fraseSequencia(t)}</Texto>
          {t.sequencia.melhor > t.sequencia.atual && <Texto suave>{tr('Sua melhor sequência: {0} {1}.', t.sequencia.melhor, t.sequencia.melhor === 1 ? tr('dia') : tr('dias'))}</Texto>}
        </Cartao>
      )}
      {conquistas.data && (
        <Cartao titulo={tr('Conquistas')} acao={<Etiqueta tom="ambar">{tr('{0} de {1}', ganhas.length, lista.length)}</Etiqueta>}>
          {ganhas.length > 0 && (
            <View style={estilos.medalhas}>
              {ganhas.map((c) => (
                <View key={c.id} style={estilos.trofeu} accessible accessibilityLabel={`${c.titulo}. ${tr('Ganha.')}`}>
                  <View style={[estilos.medalha, estilos.ganha]}><Text style={[estilos.estrela, { color: '#17162B' /* âmbar é claro nos dois temas */ }]}>★</Text></View>
                  <Text style={estilos.nomeTrofeu} numberOfLines={2}>{c.titulo}</Text>
                </View>
              ))}
            </View>
          )}
          {!todas && ganhas.length < lista.length && <Text style={estilos.parte} accessibilityRole="header">{tr('As próximas')}</Text>}
          {(todas ? lista.filter((c) => !c.ganha) : proximasConquistas(lista)).map((c) => <LinhaConquista key={c.id} c={c} />)}
          {lista.length - ganhas.length > 3 && <Botao secundario titulo={todas ? tr('Mostrar menos') : tr('Ver todas')} onPress={() => setTodas(!todas)} />}
        </Cartao>
      )}
      {t && (
        <Cartao titulo={tr('Meta e lembrete')}>
          <Texto>{`🎯 ${tr('Meta por dia')}: ${tr('{0} min', meta.isPending ? meta.variables : t.metaMinutos)}`}</Texto>
          <Texto>{`🔔 ${tr('Lembrete no celular')}: ${hora === null ? tr('Desligado') : tr('{0}h', hora)}`}</Texto>
          {hora !== null && aparelhos.data?.itens.length === 0 && (
            <>
              <Texto>{tr('Falta ligar as notificações em um aparelho seu. Sem isso, o lembrete não chega.')}</Texto>
              <Botao titulo={tr('Ligar as notificações')} onPress={() => router.push('/notificacoes')} />
            </>
          )}
          {mudando && (
            <>
              <Text style={estilos.parte} accessibilityRole="header">{tr('Meta por dia')}</Text>
              <Pilulas valor={String(meta.isPending ? meta.variables : t.metaMinutos) as (typeof METAS)[number]} aoEscolher={(v) => meta.mutate(Number(v))}
                opcoes={METAS.map((m) => ({ valor: m, rotulo: tr('{0} min', m) }))} />
              <Texto suave>{tr('Pouco todo dia rende mais do que muito no sábado à noite. O tempo é o previsto de cada aula; o app não cronometra.')}</Texto>
              <Text style={estilos.parte} accessibilityRole="header">{tr('Lembrete no celular')}</Text>
              <Pilulas valor={hora === null ? 'nao' : String(hora)} aoEscolher={(v) => lembrete.mutate(v === 'nao' ? null : Number(v))}
                opcoes={[{ valor: 'nao', rotulo: tr('Desligado') }, ...HORAS.map((h) => ({ valor: h as string, rotulo: tr('{0}h', h) }))]} />
              <Texto suave>{tr('Uma vez por dia, no horário de Brasília. Se você já bateu a meta, não chega nada.')}</Texto>
            </>
          )}
          {meta.isError && <Aviso>{tr('Não consegui mudar a meta. {0}', meta.error.message)}</Aviso>}
          {lembrete.isError && <Aviso>{tr('Não consegui mudar o lembrete. {0}', lembrete.error.message)}</Aviso>}
          <Botao secundario titulo={mudando ? tr('Pronto') : tr('Mudar')} onPress={() => setMudando(!mudando)} />
        </Cartao>
      )}
      <CartaoMes />
      <CartaoPontos />
      <CartaoProfessor />
      <CartaoCaderno />
      <EvolucaoDosRapidos />
      <Texto suave>{tr('Só você vê esta tela. A liderança não vê nota, meta nem dias.')}</Texto>
    </Tela>
  );
}

function LinhaConquista({ c }: { c: Conquista }) {
  return (
    <View style={estilos.linha} accessible accessibilityLabel={`${c.titulo}. ${c.descricao} ${c.ganha ? tr('Ganha.') : tr('{0} de {1}.', c.atual, c.alvo)}`}>
      <View style={[estilos.medalha, c.ganha && estilos.ganha]}><Text style={[estilos.estrela, c.ganha && { color: '#17162B' /* âmbar é claro nos dois temas */ }]}>{c.ganha ? '★' : '☆'}</Text></View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={estilos.nome}>{c.titulo}</Text>
        <Texto suave>{c.descricao}</Texto>
        {!c.ganha && c.alvo > 1 && (
          <View style={estilos.trilho}><View style={[estilos.cheio, { width: `${(c.atual / c.alvo) * 100}%` }]} /></View>
        )}
      </View>
      {!c.ganha && c.alvo > 1 && <Text style={estilos.conta}>{`${c.atual}/${c.alvo}`}</Text>}
    </View>
  );
}

const estilos = StyleSheet.create({
  conta: { fontFamily: fontes.textoForte, fontSize: 13, color: cores.textoSuave },
  meta: { height: 12, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden' },
  metaCheia: { height: 12, borderRadius: raio.pilula, backgroundColor: cores.ambar },
  medalhas: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  trofeu: { width: 76, alignItems: 'center', gap: 4 },
  nomeTrofeu: { fontFamily: fontes.textoForte, fontSize: 12, lineHeight: 15, color: cores.texto, textAlign: 'center' },
  parte: { fontFamily: fontes.titulo, fontSize: 15, color: cores.texto },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 4, paddingVertical: 4 },
  medalha: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: cores.campoBorda, alignItems: 'center', justifyContent: 'center' },
  ganha: { backgroundColor: cores.ambar, borderColor: cores.ambar },
  estrela: { fontSize: 18, color: cores.textoSuave },
  nome: { fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  trilho: { height: 6, borderRadius: raio.pilula, backgroundColor: cores.neutroSuave, overflow: 'hidden', marginTop: 2 },
  cheio: { height: 6, backgroundColor: cores.primaria },
});
