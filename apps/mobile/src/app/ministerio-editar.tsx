import { tr } from '@/lib/idioma';
import { FUNCAO_DA_VAGA, INSTRUMENTOS_DE_VAGA, frasesAoApagar, type Encontro, type NivelMinisterio, type LinkMinisterio, type SalvarMinisterio, type Vaga } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { IconeInstrumento } from '@/lib/instrumentos';
import {
  DIAS_CURTOS, FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS, type InstrumentoApi, NOMES_NIVEL, TIPOS_BANDA,
} from '@/lib/ministerio/cores';
import { Pilulas } from '@/lib/pilulas';
import { useSessao } from '@/lib/sessao';
import { cores, DESTAQUES, espaco, fontes, raio } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';
import { iconeDoLink, prepararLink } from '@/lib/ministerio/links';
import { pressionado } from '@/lib/acessivel';

type EncontroForm = { dia: number; hora: string; nome: string; tipo?: 'culto' | 'ensaio'; chegadaMin?: number | null };
const CHEGADAS = [null, 15, 30, 45, 60] as const;
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Cadastro do ministério (criar ou editar): onde, quando, formação, nível, cor e quem toca o quê. */
export default function EditarMinisterio() {
  const { igrejaId, id } = useLocalSearchParams<{ igrejaId: string; id?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token } = useSessao();
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId), enabled: !!token });
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token!, igrejaId), enabled: !!token });
  const atual = id ? ministerios.data?.itens.find((m) => m.id === id) : undefined;

  const [nome, setNome] = useState('');
  const [descricao, setDescricao] = useState('');
  const [boasVindas, setBoasVindas] = useState('');
  const [local, setLocal] = useState('');
  const [encontros, setEncontros] = useState<EncontroForm[]>([{ dia: 0, hora: '19:00', nome: tr('Culto de domingo') }]);
  const [tipoBanda, setTipoBanda] = useState('');
  const [nivel, setNivel] = useState<NivelMinisterio | null>(null);
  const [cor, setCor] = useState<string | null>(null);
  const [vagas, setVagas] = useState<Partial<Record<Vaga['instrumento'], number>>>({});
  const [quem, setQuem] = useState<Map<string, InstrumentoApi[]>>(new Map());
  const [tarefas, setTarefas] = useState<string[]>([]);
  const [novaTarefa, setNovaTarefa] = useState('');
  const [links, setLinks] = useState<LinkMinisterio[]>([]);
  const [novoTitulo, setNovoTitulo] = useState('');
  const [novoUrl, setNovoUrl] = useState('');
  const novoLink = prepararLink(novoTitulo, novoUrl);
  const [carregado, setCarregado] = useState(!id);

  // Ao editar, começa com o que está salvo.
  useEffect(() => {
    if (!atual || carregado) return;
    setNome(atual.nome); setDescricao(atual.descricao ?? ''); setBoasVindas(atual.boasVindas ?? ''); setLocal(atual.local ?? '');
    setEncontros(atual.encontros); setTipoBanda(atual.tipoBanda ?? ''); setNivel(atual.nivel); setCor(atual.cor);
    setVagas(Object.fromEntries((atual.vagas ?? []).map((v) => [v.instrumento, v.quantidade])));
    setQuem(new Map(atual.membros.map((p) => [p.membroId, p.instrumentos])));
    setTarefas(atual.tarefas ?? []);
    setLinks(atual.links ?? []);
    setCarregado(true);
  }, [atual, carregado]);

  const encontrosValidos = encontros.every((e) => HORA.test(e.hora) && e.nome.trim().length >= 2);
  const salvar = useMutation({
    mutationFn: async () => {
      const corpo: SalvarMinisterio = {
        nome: nome.trim(), descricao: descricao.trim() || null, boasVindas: boasVindas.trim() || null, local: local.trim() || null,
        encontros: encontros.map((e): Encontro => ({ ...e, nome: e.nome.trim() })),
        tipoBanda: tipoBanda.trim() || null, nivel, cor,
        vagas: ((l) => (l.length ? l : null))(INSTRUMENTOS_DE_VAGA.flatMap((i) => (vagas[i] ? [{ instrumento: i, quantidade: vagas[i]! }] : []))),
        tarefas: ((l) => (l.length ? l : null))([...tarefas, ...(novaTarefa.trim().length >= 2 ? [novaTarefa.trim()] : [])].slice(0, 15)),
        links: ((l) => (l.length ? l : null))([...links, ...(novoLink ? [novoLink] : [])].slice(0, 8)),
      };
      const m = id ? await api.alterarMinisterio(token!, igrejaId, id, corpo) : await api.criarMinisterio(token!, igrejaId, corpo);
      await api.definirMembrosMinisterio(token!, igrejaId, m.id, [...quem].map(([membroId, instrumentos]) => ({ membroId, instrumentos })));
      return m;
    },
    onSuccess: async (m) => {
      await cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] });
      router.replace({ pathname: '/ministerio/[id]', params: { id: m.id, igrejaId } });
    },
  });
  const apagar = useMutation({
    mutationFn: () => api.apagarMinisterio(token!, igrejaId, id!),
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] });
      router.replace('/ministerio');
    },
  });
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const [parecido, setParecido] = useState<{ nome: string; comPessoas: boolean } | null>(null);
  const duplicar = useMutation({
    mutationFn: (p: { nome: string; comPessoas: boolean }) => api.duplicarMinisterio(token!, igrejaId, id!, { nome: p.nome.trim(), comPessoas: p.comPessoas }),
    onSuccess: async (m) => {
      await cliente.invalidateQueries({ queryKey: ['ministerios', igrejaId] });
      router.replace({ pathname: '/ministerio/[id]', params: { id: m.id, igrejaId } });
    },
  });
  const aoApagar = useQuery({
    queryKey: ['ao-apagar', igrejaId, id], queryFn: () => api.aoApagarMinisterio(token!, igrejaId, id!),
    enabled: confirmarApagar && !!token && !!id,
  });
  const frases = aoApagar.data ? frasesAoApagar(aoApagar.data) : null;

  const mudarEncontro = (n: number, parte: Partial<EncontroForm>) => setEncontros((v) => v.map((e, i) => (i === n ? { ...e, ...parte } : e)));
  const alternarPessoa = (membroId: string, instrumentos: InstrumentoApi[]) => setQuem((q) => {
    const n = new Map(q);
    if (n.has(membroId)) n.delete(membroId); else n.set(membroId, instrumentos);
    return n;
  });
  const alternarInstrumento = (membroId: string, i: InstrumentoApi) => setQuem((q) => {
    const n = new Map(q);
    const lista = n.get(membroId) ?? [];
    n.set(membroId, lista.includes(i) ? lista.filter((x) => x !== i) : [...lista, i]);
    return n;
  });

  if (id && !carregado) return <Tela><ActivityIndicator color={cores.primaria} /></Tela>;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: id ? tr('Editar ministério') : tr('Novo ministério'),
        headerLeft: () => <BotaoVoltar para={id ? `/ministerio/${id}?igrejaId=${igrejaId}` : '/ministerio'} /> }} />

      <Cartao titulo={tr('O ministério')}>
        <Texto suave>{tr('Nome')}</Texto>
        <Campo value={nome} onChangeText={setNome} placeholder={tr('Louvor de domingo')} />
        <Texto suave>{tr('Sobre (opcional)')}</Texto>
        <Campo value={descricao} onChangeText={setDescricao} placeholder={tr('O que esse ministério faz…')} multiline />
        <Texto suave>{tr('Boas-vindas para quem entra (opcional)')}</Texto>
        <Campo value={boasVindas} onChangeText={(t) => setBoasVindas(t.slice(0, 500))} multiline
          placeholder={tr('Que bom ter você! Ensaio é sábado às 16h, chegue 15 min antes…')} accessibilityLabel={tr('Boas-vindas para quem entra')} />
        <Texto suave>{tr('Onde se reúne')}</Texto>
        <Campo value={local} onChangeText={setLocal} placeholder={tr('Templo principal, salão, congregação…')} />
        <Texto suave>{tr('Cor no mapa')}</Texto>
        <View style={estilos.cores}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr('Automática')} {...pressionado(cor === null)}
            onPress={() => setCor(null)} style={[estilos.cor, { backgroundColor: cores.neutroSuave }, cor === null && estilos.corAtiva]}>
            <Text style={estilos.auto}>{tr('Auto')}</Text>
          </Pressable>
          {DESTAQUES.map((d) => (
            <Pressable key={d.id} accessibilityRole="button" accessibilityLabel={d.nome} {...pressionado(cor === d.cor)}
              onPress={() => setCor(d.cor)} style={[estilos.cor, { backgroundColor: d.cor }, cor === d.cor && estilos.corAtiva]} />
          ))}
        </View>
      </Cartao>

      <Cartao titulo={tr('Quando (cultos e ensaios fixos)')}>
        {encontros.map((e, n) => (
          <View key={n} style={estilos.encontro}>
            <Pilulas<string> valor={String(e.dia)} aoEscolher={(d) => mudarEncontro(n, { dia: Number(d) })}
              opcoes={DIAS_CURTOS.map((d, i) => ({ valor: String(i), rotulo: d }))} />
            <View style={estilos.linha}>
              <View style={{ width: 96 }}>
                <Campo value={e.hora} onChangeText={(hora) => mudarEncontro(n, { hora })} placeholder="19:00" keyboardType="numbers-and-punctuation" />
              </View>
              <View style={{ flex: 1 }}>
                <Campo value={e.nome} onChangeText={(t) => mudarEncontro(n, { nome: t })} placeholder={tr('Culto da família, Ensaio…')} />
              </View>
              <Pressable accessibilityLabel={tr('Tirar este horário')} onPress={() => setEncontros((v) => v.filter((_, i) => i !== n))} style={estilos.tirar}>
                <Text style={estilos.textoTirar}>✕</Text>
              </Pressable>
            </View>
            <Pilulas<string> valor={e.tipo ?? 'culto'} aoEscolher={(t) => mudarEncontro(n, { tipo: t as 'culto' | 'ensaio' })}
              opcoes={[{ valor: 'culto', rotulo: tr('Culto') }, { valor: 'ensaio', rotulo: tr('Ensaio') }]} />
            <Pilulas<string> valor={String(e.chegadaMin ?? '')} aoEscolher={(c) => mudarEncontro(n, { chegadaMin: c ? Number(c) : null })}
              opcoes={CHEGADAS.map((c) => ({ valor: String(c ?? ''), rotulo: c ? tr('Chegar {0} min antes', c) : tr('Chegar na hora') }))} />
          </View>
        ))}
        {!encontrosValidos && <Texto>{tr('Confira os horários (HH:MM) e dê um nome a cada encontro.')}</Texto>}
        <Botao secundario titulo={tr('Adicionar horário')} onPress={() => setEncontros((v) => [...v, { dia: 4, hora: '20:00', nome: tr('Ensaio'), tipo: 'ensaio' }])} />
      </Cartao>

      <Cartao titulo={tr('Formação e nível')}>
        <Texto suave>{tr('Tipo de banda')}</Texto>
        <Pilulas<string> valor={(TIPOS_BANDA as readonly string[]).includes(tipoBanda) ? tipoBanda : null} aoEscolher={setTipoBanda}
          opcoes={TIPOS_BANDA.map((t) => ({ valor: t, rotulo: tr(t) }))} />
        <Campo value={tipoBanda} onChangeText={setTipoBanda} placeholder={tr('Ou escreva outro')} />
        <Texto suave>{tr('Nível dos músicos')}</Texto>
        <Pilulas<NivelMinisterio> valor={nivel} aoEscolher={(v) => setNivel(v === nivel ? null : v)}
          opcoes={(Object.keys(NOMES_NIVEL) as NivelMinisterio[]).map((k) => ({ valor: k, rotulo: NOMES_NIVEL[k] }))} />
      </Cartao>

      <Cartao titulo={tr('Vagas da escala')}>
        <Texto suave>{tr('Quantas pessoas em cada instrumento. O rodízio sugere por aqui e a escala mostra o que falta. Tudo zerado = usa o tipo de banda.')}</Texto>
        {INSTRUMENTOS_DE_VAGA.map((i) => {
          const n = vagas[i] ?? 0;
          const mudar = (d: number) => setVagas((v) => ({ ...v, [i]: Math.max(0, Math.min(8, n + d)) }));
          return (
            <View key={i} style={estilos.vaga}>
              <IconeInstrumento funcao={FUNCAO_DA_VAGA[i]} cor={cores.primariaTexto} tamanho={22} />
              <Text style={estilos.nomeVaga}>{FUNCAO_DA_VAGA[i]}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Menos {0}', FUNCAO_DA_VAGA[i])} disabled={n === 0}
                onPress={() => mudar(-1)} style={[estilos.passo, n === 0 && { opacity: 0.4 }]}><Text style={estilos.textoPasso}>−</Text></Pressable>
              <Text accessibilityLabel={`${FUNCAO_DA_VAGA[i]}: ${n}`} style={estilos.quantos}>{n}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Mais {0}', FUNCAO_DA_VAGA[i])} disabled={n === 8}
                onPress={() => mudar(1)} style={estilos.passo}><Text style={estilos.textoPasso}>+</Text></Pressable>
            </View>
          );
        })}
      </Cartao>

      <Cartao titulo={tr('Tarefas de todo encontro')}>
        <Texto suave>{tr('Entram sozinhas em cada culto ou ensaio novo deste ministério. Lá dá para escolher quem faz cada uma.')}</Texto>
        {tarefas.map((t, k) => (
          <View key={`${k}-${t}`} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <Text style={[estilos.nomeVaga, { flex: 1 }]}>{`• ${t}`}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Tirar {0}', t)} onPress={() => setTarefas(tarefas.filter((_, i) => i !== k))}
              style={estilos.passo}><Text style={estilos.textoPasso}>×</Text></Pressable>
          </View>
        ))}
        {tarefas.length < 15 && (
          <View style={{ flexDirection: 'row', gap: espaco.p, alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Campo placeholder={tr('Ex.: ligar a mesa de som')} value={novaTarefa} onChangeText={setNovaTarefa} maxLength={200}
                onSubmitEditing={() => { if (novaTarefa.trim().length >= 2) { setTarefas([...tarefas, novaTarefa.trim()]); setNovaTarefa(''); } }} />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Pôr tarefa')} disabled={novaTarefa.trim().length < 2}
              onPress={() => { setTarefas([...tarefas, novaTarefa.trim()]); setNovaTarefa(''); }}
              style={[estilos.passo, novaTarefa.trim().length < 2 && { opacity: 0.4 }]}><Text style={estilos.textoPasso}>+</Text></Pressable>
          </View>
        )}
      </Cartao>

      <Cartao titulo={tr('Links do ministério')}>
        <Texto suave>{tr('Pasta das cifras, playlist dos ensaios, grupo do WhatsApp. Quem é do ministério vê na página dele.')}</Texto>
        {links.map((l, k) => (
          <View key={`${k}-${l.url}`} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
            <Text style={[estilos.nomeVaga, { flex: 1 }]} numberOfLines={1}>{`${iconeDoLink(l.url)} ${l.titulo}`}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={tr('Tirar {0}', l.titulo)} onPress={() => setLinks(links.filter((_, i) => i !== k))}
              style={estilos.passo}><Text style={estilos.textoPasso}>×</Text></Pressable>
          </View>
        ))}
        {links.length < 8 && (
          <>
            <Campo placeholder={tr('Nome, ex.: Pasta das cifras')} value={novoTitulo} onChangeText={setNovoTitulo} maxLength={60} accessibilityLabel={tr('Nome do link')} />
            <View style={{ flexDirection: 'row', gap: espaco.p, alignItems: 'center' }}>
              <View style={{ flex: 1 }}>
                <Campo placeholder={tr('Endereço, ex.: drive.google.com/…')} value={novoUrl} onChangeText={setNovoUrl} maxLength={500}
                  autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel={tr('Endereço do link')}
                  onSubmitEditing={() => { if (novoLink) { setLinks([...links, novoLink]); setNovoTitulo(''); setNovoUrl(''); } }} />
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={tr('Pôr link')} disabled={!novoLink}
                onPress={() => { if (novoLink) { setLinks([...links, novoLink]); setNovoTitulo(''); setNovoUrl(''); } }}
                style={[estilos.passo, !novoLink && { opacity: 0.4 }]}><Text style={estilos.textoPasso}>+</Text></Pressable>
            </View>
            {novoUrl.trim().length > 0 && !novoLink && <Texto suave>{novoTitulo.trim().length < 2 ? tr('Dê um nome ao link.') : tr('Use um endereço que comece com https://')}</Texto>}
          </>
        )}
      </Cartao>

      <Cartao titulo={tr('Quem toca ({0})', quem.size)}>
        <Texto suave>{tr('Toque na pessoa para pôr no ministério e marque os instrumentos de cada uma.')}</Texto>
        {membros.isPending && <ActivityIndicator color={cores.primaria} />}
        <View style={estilos.grade}>
          {membros.data?.itens.map((p) => {
            const dentro = quem.has(p.id);
            return (
              <Pressable key={p.id} accessibilityRole="checkbox" aria-checked={dentro} accessibilityLabel={p.nome}
                onPress={() => alternarPessoa(p.id, p.instrumentos as InstrumentoApi[])} style={[estilos.pessoa, dentro && estilos.pessoaDentro]}>
                <Avatar nome={p.nome} pixel={p.avatar} tamanho={44} />
                <Text style={estilos.nomePessoa} numberOfLines={2}>{p.nome}</Text>
              </Pressable>
            );
          })}
        </View>
        {membros.data?.itens.filter((p) => quem.has(p.id)).map((p) => (
          <View key={p.id} style={estilos.instrumentos}>
            <View style={estilos.linha}>
              <Avatar nome={p.nome} pixel={p.avatar} tamanho={28} />
              <Texto forte>{p.nome}</Texto>
            </View>
            <View style={estilos.linhaIcones}>
              {INSTRUMENTOS.map((i) => {
                const ativo = quem.get(p.id)?.includes(i) ?? false;
                return (
                  <Pressable key={i} accessibilityRole="checkbox" aria-checked={ativo}
                    accessibilityLabel={`${p.nome}: ${tr(FUNCAO_DO_INSTRUMENTO[i])}`}
                    onPress={() => alternarInstrumento(p.id, i)} style={[estilos.instrumento, ativo && estilos.instrumentoAtivo]}>
                    <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[i]} cor={ativo ? cores.sobrePrimaria : cores.primariaTexto} tamanho={20} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </Cartao>

      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      <Botao titulo={id ? tr('Salvar') : tr('Criar ministério')} onPress={() => salvar.mutate()} carregando={salvar.isPending}
        desabilitado={nome.trim().length < 2 || !encontrosValidos} />
      {id && (parecido ? (
        <Cartao titulo={tr('Criar um ministério parecido')}>
          <Texto suave>{tr('Vão junto o local, os encontros, a formação, as vagas e as tarefas padrão.')}</Texto>
          <Campo value={parecido.nome} onChangeText={(t) => setParecido({ ...parecido, nome: t })} placeholder={tr('Nome do novo ministério')} accessibilityLabel={tr('Nome do novo ministério')} />
          <Pilulas<'nao' | 'sim'> valor={parecido.comPessoas ? 'sim' : 'nao'} aoEscolher={(v) => setParecido({ ...parecido, comPessoas: v === 'sim' })}
            opcoes={[{ valor: 'nao', rotulo: tr('Sem as pessoas') }, { valor: 'sim', rotulo: tr('Com as mesmas pessoas') }]} />
          {duplicar.isError && <Texto>{duplicar.error.message}</Texto>}
          <Botao titulo={tr('Criar')} onPress={() => duplicar.mutate(parecido)} carregando={duplicar.isPending} desabilitado={parecido.nome.trim().length < 2} />
          <Botao secundario titulo={tr('Cancelar')} onPress={() => setParecido(null)} />
        </Cartao>
      ) : <Botao secundario titulo={tr('Criar um parecido')} onPress={() => setParecido({ nome: '', comPessoas: false })} />)}
      {id && (confirmarApagar ? (
        <Cartao titulo={tr('Apagar mesmo?')}>
          {aoApagar.isLoading && <ActivityIndicator />}
          <Texto suave>{tr('Fica 30 dias na lixeira (Histórico): dá para trazer de volta com tudo.')}</Texto>
          {frases?.somem.length ? <Texto>{tr('Some junto:\n{0}', frases.somem.map((f) => `• ${f}`).join('\n'))}</Texto> : null}
          {frases?.ficam.length ? <Texto suave>{tr('Fica:\n{0}', frases.ficam.map((f) => `• ${f}`).join('\n'))}</Texto> : null}
          {(!frases || (!frases.somem.length && !frases.ficam.length)) && !aoApagar.isLoading && (
            <Texto>{tr('As escalas já marcadas continuam, só que sem ministério.')}</Texto>
          )}
          {apagar.isError && <Texto>{apagar.error.message}</Texto>}
          <Botao variante="secundario" titulo={tr('Sim, apagar')} onPress={() => apagar.mutate()} carregando={apagar.isPending} />
          <Botao secundario titulo={tr('Não')} onPress={() => setConfirmarApagar(false)} />
        </Cartao>
      ) : <Botao secundario titulo={tr('Apagar ministério')} onPress={() => setConfirmarApagar(true)} />)}
    </Tela>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p },
  cores: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  cor: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  corAtiva: { borderWidth: 3, borderColor: cores.texto },
  auto: { fontFamily: fontes.textoForte, fontSize: 11, color: cores.texto },
  encontro: { gap: espaco.p, paddingBottom: espaco.p, borderBottomWidth: 1, borderBottomColor: cores.linha },
  tirar: { width: 40, height: 40, borderRadius: 20, backgroundColor: cores.alertaClaro, alignItems: 'center', justifyContent: 'center' },
  textoTirar: { fontFamily: fontes.textoForte, color: cores.alerta },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  pessoa: { width: 80, alignItems: 'center', gap: 4, paddingVertical: espaco.p, borderRadius: raio.campo, borderWidth: 2,
    borderColor: cores.campoBorda, backgroundColor: cores.cartao },
  pessoaDentro: { borderColor: cores.primaria, backgroundColor: cores.primariaFundo },
  nomePessoa: { fontFamily: fontes.textoForte, fontSize: 12, color: cores.texto, textAlign: 'center', paddingHorizontal: 4 },
  instrumentos: { gap: 6, padding: espaco.p, borderRadius: raio.campo, backgroundColor: cores.neutroSuave },
  linhaIcones: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  instrumento: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.cartao,
    borderWidth: 2, borderColor: cores.campoBorda },
  instrumentoAtivo: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  vaga: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, minHeight: 44 },
  nomeVaga: { flex: 1, fontFamily: fontes.textoForte, fontSize: 15, color: cores.texto },
  passo: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.primariaClara },
  textoPasso: { fontFamily: fontes.textoForte, fontSize: 20, color: cores.primariaTexto },
  quantos: { width: 28, textAlign: 'center', fontFamily: fontes.textoForte, fontSize: 17, color: cores.texto },
});
