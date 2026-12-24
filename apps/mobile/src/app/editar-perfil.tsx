import { tr } from '@/lib/idioma';
import type { Instrumento } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { IconeInstrumento } from '@/lib/instrumentos';
import { FUNCAO_DO_INSTRUMENTO, INSTRUMENTOS } from '@/lib/ministerio/cores';
import { descreverAniversario } from '@mgb/contratos';
import { MESES_CURTOS, montarAniversario } from '@/lib/aniversario-dados';
import { useSessao } from '@/lib/sessao';
import { cores, espaco, fontes, raio } from '@/lib/tema';
import { TicoDiz } from '@/lib/tico';
import { BotaoVoltar } from '@/lib/voltar';

/** Meu nome (como aparece na escala) e o que eu toco em cada igreja. */
export default function EditarPerfil() {
  const { token } = useSessao();
  const cliente = useQueryClient();
  const eu = useQuery({ queryKey: ['eu', token], queryFn: () => api.eu(token!), enabled: !!token });
  const [nome, setNome] = useState('');
  useEffect(() => { if (eu.data) setNome((n) => n || eu.data.usuario.nome); }, [eu.data]);
  const salvarNome = useMutation({
    mutationFn: () => api.mudarNome(token!, nome.trim()),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
  });
  const nomeMudou = !!eu.data && nome.trim() !== eu.data.usuario.nome;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Meu perfil'), headerLeft: () => <BotaoVoltar para="/perfil" /> }} />
      {eu.isPending && <ActivityIndicator color={cores.primaria} />}
      {eu.data && (
        <>
          <TicoDiz humor="sorrindo">{tr('Põe o nome que o pessoal conhece. E me conta o que você toca, que eu ajudo a liderança a montar o rodízio.')}</TicoDiz>
          <Cartao titulo={tr('Como você aparece na escala')}>
            <Campo value={nome} onChangeText={setNome} placeholder={tr('Seu nome')} maxLength={80} autoComplete="name" />
            {salvarNome.isError && <Texto>{salvarNome.error.message}</Texto>}
            {salvarNome.isSuccess && !nomeMudou && <Texto suave>{tr('Salvo ✓')}</Texto>}
            <Botao titulo={tr('Salvar nome')} onPress={() => salvarNome.mutate()} carregando={salvarNome.isPending}
              desabilitado={!nomeMudou || nome.trim().length < 2} />
          </Cartao>
          <MeuAniversario token={token!} atual={eu.data.usuario.aniversario} />
          {eu.data.igrejas.map((i) => (
            <View key={i.id} style={{ gap: espaco.m }}>
              <MeusInstrumentos token={token!} igrejaId={i.id} igrejaNome={i.nome} atuais={i.instrumentos}
                varias={eu.data.igrejas.length > 1} />
              <MeuLimite token={token!} igrejaId={i.id} igrejaNome={i.nome} atual={i.maxPorMes} varias={eu.data.igrejas.length > 1} />
              <MeuMinimo token={token!} igrejaId={i.id} igrejaNome={i.nome} atual={i.minPorMes ?? null} limite={i.maxPorMes} varias={eu.data.igrejas.length > 1} />
              <VamosJuntos token={token!} igrejaId={i.id} igrejaNome={i.nome} atuais={i.juntoCom} meuUsuarioId={eu.data.usuario.id}
                varias={eu.data.igrejas.length > 1} />
            </View>
          ))}
        </>
      )}
    </Tela>
  );
}

function MeusInstrumentos({ token, igrejaId, igrejaNome, atuais, varias }: {
  token: string; igrejaId: string; igrejaNome: string; atuais: Instrumento[]; varias: boolean;
}) {
  const cliente = useQueryClient();
  const salvar = useMutation({
    mutationFn: (lista: Instrumento[]) => api.definirMeusInstrumentos(token, igrejaId, lista),
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['eu'] }),
      cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    ]),
  });
  // Mostra na hora o que foi tocado, sem esperar a resposta.
  const marcados = salvar.isPending ? salvar.variables : atuais;
  const alternar = (t: Instrumento) =>
    salvar.mutate(marcados.includes(t) ? marcados.filter((x) => x !== t) : [...marcados, t]);
  return (
    <Cartao titulo={varias ? tr('O que eu toco na {0}', igrejaNome) : tr('O que eu toco')}>
      <View style={estilos.grade}>
        {INSTRUMENTOS.map((t) => {
          const ativo = marcados.includes(t as Instrumento);
          return (
            <Pressable key={t} accessibilityRole="checkbox" aria-checked={ativo}
              accessibilityLabel={tr(FUNCAO_DO_INSTRUMENTO[t])} onPress={() => alternar(t as Instrumento)}
              style={[estilos.opcao, ativo && estilos.ativa]}>
              <IconeInstrumento funcao={FUNCAO_DO_INSTRUMENTO[t]} cor={ativo ? cores.sobrePrimaria : cores.primariaTexto} tamanho={20} />
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{tr(FUNCAO_DO_INSTRUMENTO[t])}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
    </Cartao>
  );
}

const OPCOES_LIMITE: (number | null)[] = [null, 1, 2, 3, 4, 6, 8];

/** "Até N vezes por mês": o rodízio e as equipes respeitam; a escala avisa a liderança quando passa. */
function MeuLimite({ token, igrejaId, igrejaNome, atual, varias }: {
  token: string; igrejaId: string; igrejaNome: string; atual: number | null; varias: boolean;
}) {
  const cliente = useQueryClient();
  const salvar = useMutation({
    mutationFn: (n: number | null) => api.definirMeuLimite(token, igrejaId, n),
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['eu'] }),
      cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    ]),
  });
  const marcado = salvar.isPending ? salvar.variables : atual;
  return (
    <Cartao titulo={varias ? tr('Quantas vezes por mês na {0}', igrejaNome) : tr('Quantas vezes por mês eu topo tocar')}>
      <Texto suave>{tr('O rodízio da liderança deixa você de fora quando chegar nesse número no mês.')}</Texto>
      <View style={estilos.grade}>
        {OPCOES_LIMITE.map((n) => {
          const ativo = marcado === n;
          const rotulo = n === null ? tr('Sem limite') : n === 1 ? tr('1 vez') : tr('{0} vezes', n);
          return (
            <Pressable key={rotulo} accessibilityRole="radio" aria-checked={ativo} accessibilityLabel={rotulo}
              onPress={() => salvar.mutate(n)} style={[estilos.opcao, ativo && estilos.ativa]}>
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
    </Cartao>
  );
}

const OPCOES_MINIMO: (number | null)[] = [null, 1, 2, 3, 4];

/** "Quero tocar pelo menos N vezes por mês": enquanto não chega nisso no mês, o rodízio põe a pessoa na frente. */
function MeuMinimo({ token, igrejaId, igrejaNome, atual, limite, varias }: {
  token: string; igrejaId: string; igrejaNome: string; atual: number | null; limite: number | null; varias: boolean;
}) {
  const cliente = useQueryClient();
  const salvar = useMutation({
    mutationFn: (n: number | null) => api.definirMeuMinimo(token, igrejaId, n),
    onSuccess: () => Promise.all([
      cliente.invalidateQueries({ queryKey: ['eu'] }),
      cliente.invalidateQueries({ queryKey: ['membros', igrejaId] }),
    ]),
  });
  const marcado = salvar.isPending ? salvar.variables : atual;
  const opcoes = OPCOES_MINIMO.filter((n) => n === null || limite === null || n <= limite);
  return (
    <Cartao titulo={varias ? tr('Quero tocar mais na {0}', igrejaNome) : tr('Quero tocar mais')}>
      <Texto suave>{tr('Enquanto você não chega nesse número no mês, o rodízio da liderança põe você na frente da fila.')}</Texto>
      <View style={estilos.grade}>
        {opcoes.map((n) => {
          const ativo = marcado === n;
          const rotulo = n === null ? tr('Tanto faz') : n === 1 ? tr('Pelo menos 1 vez') : tr('Pelo menos {0} vezes', n);
          return (
            <Pressable key={rotulo} accessibilityRole="radio" aria-checked={ativo} accessibilityLabel={rotulo}
              onPress={() => salvar.mutate(n)} style={[estilos.opcao, ativo && estilos.ativa]}>
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{rotulo}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
    </Cartao>
  );
}

const MAX_JUNTOS = 5;

/** "Vamos juntos": família ou carona. O rodízio tenta pôr no mesmo encontro. */
function VamosJuntos({ token, igrejaId, igrejaNome, atuais, meuUsuarioId, varias }: {
  token: string; igrejaId: string; igrejaNome: string; atuais: string[]; meuUsuarioId: string; varias: boolean;
}) {
  const cliente = useQueryClient();
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const salvar = useMutation({
    mutationFn: (ids: string[]) => api.definirMeuJunto(token, igrejaId, ids),
    onSuccess: () => cliente.invalidateQueries({ queryKey: ['eu'] }),
  });
  const marcados = salvar.isPending ? salvar.variables : atuais;
  const outros = (membros.data?.itens ?? []).filter((m) => m.usuarioId !== meuUsuarioId);
  if (membros.isSuccess && outros.length === 0) return null;
  const alternar = (id: string) =>
    salvar.mutate(marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id]);
  return (
    <Cartao titulo={varias ? tr('Vamos juntos na {0}', igrejaNome) : tr('Vamos juntos')}>
      <Texto suave>{tr('Família ou carona? Marque até {0} pessoas. Quando der, o rodízio põe vocês no mesmo encontro.', MAX_JUNTOS)}</Texto>
      {membros.isPending && <ActivityIndicator color={cores.primaria} />}
      <View style={estilos.grade}>
        {outros.map((m) => {
          const ativo = marcados.includes(m.id);
          const cheio = !ativo && marcados.length >= MAX_JUNTOS;
          return (
            <Pressable key={m.id} accessibilityRole="checkbox" aria-checked={ativo} accessibilityLabel={m.nome} disabled={cheio}
              onPress={() => alternar(m.id)} style={[estilos.opcao, ativo && estilos.ativa, cheio && { opacity: 0.4 }]}>
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{m.nome}</Text>
            </Pressable>
          );
        })}
      </View>
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
    </Cartao>
  );
}

/** Só dia e mês: a igreja vê no Hoje na semana do aniversário. */
function MeuAniversario({ token, atual }: { token: string; atual: string | null }) {
  const cliente = useQueryClient();
  const [mes, setMes] = useState<number | null>(atual ? Number(atual.slice(0, 2)) : null);
  const [dia, setDia] = useState(atual ? String(Number(atual.slice(3, 5))) : '');
  const novo = montarAniversario(dia, mes);
  const salvar = useMutation({
    mutationFn: (valor: string | null) => api.definirAniversario(token, valor),
    onSuccess: (r) => {
      if (!r.aniversario) { setMes(null); setDia(''); }
      return Promise.all([cliente.invalidateQueries({ queryKey: ['eu'] }), cliente.invalidateQueries({ queryKey: ['aniversariantes'] })]);
    },
  });
  return (
    <Cartao titulo={tr('Meu aniversário')}>
      <Texto suave>{atual
        ? tr('A igreja vê: {0}. Só o dia e o mês, nunca o ano.', descreverAniversario(atual))
        : tr('Se quiser, conte o dia e o mês. A igreja vê na semana do seu aniversário. O ano não é pedido.')}</Texto>
      <View style={estilos.grade}>
        {MESES_CURTOS.map((m, i) => {
          const ativo = mes === i + 1;
          return (
            <Pressable key={m} accessibilityRole="radio" aria-checked={ativo} accessibilityLabel={tr('Mês {0}', m)}
              onPress={() => setMes(i + 1)} style={[estilos.opcao, estilos.mes, ativo && estilos.ativa]}>
              <Text style={[estilos.rotulo, ativo && { color: cores.sobrePrimaria }]}>{m}</Text>
            </Pressable>
          );
        })}
      </View>
      <Campo value={dia} onChangeText={(t) => setDia(t.replace(/\D/g, '').slice(0, 2))} placeholder={tr('Dia (1 a 31)')}
        keyboardType="number-pad" inputMode="numeric" maxLength={2} accessibilityLabel={tr('Dia do aniversário')} />
      {dia !== '' && mes !== null && !novo && <Texto>{tr('Esse dia não existe nesse mês.')}</Texto>}
      {salvar.isError && <Texto>{salvar.error.message}</Texto>}
      {salvar.isSuccess && !salvar.isPending && novo === atual && <Texto suave>{tr('Salvo ✓')}</Texto>}
      <Botao titulo={tr('Salvar aniversário')} onPress={() => salvar.mutate(novo)} carregando={salvar.isPending && salvar.variables !== null}
        desabilitado={!novo || novo === atual} />
      {atual && <Botao secundario titulo={tr('Não mostrar meu aniversário')} onPress={() => salvar.mutate(null)}
        carregando={salvar.isPending && salvar.variables === null} />}
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  mes: { minWidth: 56, justifyContent: 'center' },
  grade: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p },
  opcao: {
    flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14,
    borderRadius: raio.pilula, borderWidth: 2, borderColor: cores.campoBorda, backgroundColor: cores.cartao,
  },
  ativa: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  rotulo: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.texto },
});
