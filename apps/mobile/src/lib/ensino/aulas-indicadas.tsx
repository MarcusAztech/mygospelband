import { InstrumentoEnsino, MAX_AULAS_INDICADAS, type Eu } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Botao, Campo } from '../campos';
import { Cartao, Etiqueta, Texto } from '../componentes';
import { IconeInstrumento } from '../instrumentos';
import { Pilulas } from '../pilulas';
import { useSessao } from '../sessao';
import { cores, espaco, fontes } from '../tema';
import { aulasParaIndicar, situacaoDaIndicada, subtituloDaMinha } from './indicadas';
import { INSTRUMENTOS_ENSINO } from './instrumentos';
import { instrumentoDeclarado } from './treino';

const OPCOES = InstrumentoEnsino.options.map((valor) => ({ valor, rotulo: INSTRUMENTOS_ENSINO[valor].rotulo }));

/** Na ficha de uma pessoa: a liderança indica aulas e vê quais já foram feitas. */
export function IndicarAulas({ token, igrejaId, membro }: {
  token: string; igrejaId: string; membro: { id: string; nome: string; instrumentos: Eu['igrejas'][number]['instrumentos'] };
}) {
  const cliente = useQueryClient();
  const nome = membro.nome.split(' ')[0]!;
  const chave = ['aulas-indicadas', igrejaId, membro.id];
  const q = useQuery({ queryKey: chave, queryFn: () => api.aulasIndicadas(token, igrejaId, membro.id) });
  const [aberto, setAberto] = useState(false);
  const [instrumento, setInstrumento] = useState<InstrumentoEnsino>(instrumentoDeclarado([membro]) ?? 'teclado');
  const [moduloId, setModuloId] = useState<string | null>(null);
  const [aulaId, setAulaId] = useState<string | null>(null);
  const [recado, setRecado] = useState('');
  const trilhas = useQuery({ queryKey: ['trilhas'], queryFn: api.trilhas, enabled: aberto });
  const recarregar = () => cliente.invalidateQueries({ queryKey: ['aulas-indicadas'] });
  const fechar = () => { setAberto(false); setModuloId(null); setAulaId(null); setRecado(''); };
  const indicar = useMutation({
    mutationFn: (id: string) => api.indicarAula(token, igrejaId, membro.id, { aulaId: id, recado: recado.trim() || undefined }),
    onSuccess: () => { fechar(); return recarregar(); },
  });
  const retirar = useMutation({ mutationFn: (id: string) => api.retirarAulaIndicada(token, igrejaId, id), onSettled: recarregar });

  const itens = q.data?.itens ?? [];
  const abertas = itens.filter((i) => !i.feitaEm).length;
  const modulos = trilhas.data?.itens.find((t) => t.instrumento === instrumento)?.modulos ?? [];
  const aulas = moduloId ? aulasParaIndicar(trilhas.data?.itens ?? [], instrumento, moduloId, itens) : [];

  return (
    <Cartao titulo="Aulas indicadas" acao={abertas ? <Etiqueta tom="ambar">{abertas === 1 ? '1 por fazer' : `${abertas} por fazer`}</Etiqueta> : undefined}>
      {q.isError && <Texto suave>{q.error.message}</Texto>}
      {q.isSuccess && itens.length === 0 && <Texto suave>{`Escolha uma aula e ela vai para a frente do treino de ${nome}, com aviso no celular.`}</Texto>}
      {itens.map((i) => (
        <View key={i.id} style={estilos.linha}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.nome}>{`${i.feitaEm ? '✓ ' : ''}${i.titulo}`}</Text>
            <Text style={estilos.sub}>{`${INSTRUMENTOS_ENSINO[i.instrumento].rotulo} · ${situacaoDaIndicada(i)}`}</Text>
            {i.recado && <Text style={estilos.sub}>{`"${i.recado}"`}</Text>}
          </View>
          {!i.feitaEm && (
            <Pressable accessibilityRole="button" accessibilityLabel={`Retirar a aula ${i.titulo}`} disabled={retirar.isPending} onPress={() => retirar.mutate(i.id)} style={estilos.retirar}>
              <Text style={estilos.textoRetirar}>Retirar</Text>
            </Pressable>
          )}
        </View>
      ))}
      {retirar.isError && <Texto suave>{retirar.error.message}</Texto>}
      {itens.length > 0 && <Texto suave>Você vê se a aula foi feita. A nota só a própria pessoa vê.</Texto>}

      {!aberto && (abertas < MAX_AULAS_INDICADAS
        ? <Botao secundario titulo="Indicar uma aula" onPress={() => setAberto(true)} />
        : <Texto suave>{`São ${MAX_AULAS_INDICADAS} aulas por fazer, o máximo. Retire uma para indicar outra.`}</Texto>)}
      {aberto && (
        <View style={{ gap: espaco.p }}>
          <Texto forte>Instrumento</Texto>
          <Pilulas opcoes={OPCOES} valor={instrumento} aoEscolher={(v) => { setInstrumento(v); setModuloId(null); setAulaId(null); }} />
          <Texto forte>Módulo</Texto>
          {trilhas.isError ? <Texto suave>{trilhas.error.message}</Texto> : trilhas.isPending && <Texto suave>Carregando…</Texto>}
          <Pilulas opcoes={modulos.map((m) => ({ valor: m.id, rotulo: m.titulo }))} valor={moduloId} aoEscolher={(v) => { setModuloId(v); setAulaId(null); }} />
          {moduloId && <Texto forte>Aula</Texto>}
          {moduloId && (aulas.length
            ? <Pilulas opcoes={aulas.map((a) => ({ valor: a.id, rotulo: a.titulo }))} valor={aulaId} aoEscolher={setAulaId} />
            : <Texto suave>Todas as aulas deste módulo já estão indicadas.</Texto>)}
          {aulaId && <Campo placeholder="Recado (opcional). Ex.: para o culto de domingo" accessibilityLabel="Recado" value={recado} onChangeText={setRecado} maxLength={200} />}
          <Botao titulo={`Indicar para ${nome}`} desabilitado={!aulaId} carregando={indicar.isPending} onPress={() => aulaId && indicar.mutate(aulaId)} />
          <Botao secundario titulo="Cancelar" onPress={fechar} />
          {indicar.isError && <Texto suave>{indicar.error.message}</Texto>}
        </View>
      )}
    </Cartao>
  );
}

/** Na Escola: o que a liderança pediu e a pessoa ainda não fez. Some quando não há nada. */
export function AulasIndicadasParaMim() {
  const router = useRouter();
  const { token } = useSessao();
  const { data } = useQuery({ queryKey: ['aulas-indicadas', 'minhas', token], queryFn: () => api.minhasAulasIndicadas(token!), enabled: !!token });
  const itens = data?.itens ?? [];
  if (itens.length === 0) return null;
  const varias = new Set(itens.map((i) => i.igreja)).size > 1;
  return (
    <Cartao titulo="Indicadas para você" acao={<Etiqueta tom="ambar">{itens.length === 1 ? '1 por fazer' : `${itens.length} por fazer`}</Etiqueta>}>
      {itens.map((i) => (
        <Pressable key={i.id} accessibilityRole="link" onPress={() => router.push(`/aula/${i.aulaId}`)} style={({ pressed }) => [estilos.linha, pressed && { opacity: 0.7 }]}>
          <IconeInstrumento funcao={INSTRUMENTOS_ENSINO[i.instrumento].funcao} cor={cores.primariaTexto} tamanho={24} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={estilos.nome}>{i.titulo}</Text>
            <Text style={estilos.sub}>{subtituloDaMinha(i, varias)}</Text>
          </View>
          <Text style={estilos.nome}>›</Text>
        </Pressable>
      ))}
      <Texto suave>A liderança fica sabendo quando você passar na aula. A nota só você vê.</Texto>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p + 2, paddingVertical: 6, minHeight: 48 },
  nome: { fontFamily: fontes.textoForte, fontSize: 16, color: cores.texto },
  sub: { fontFamily: fontes.textoMedio, fontSize: 13, color: cores.textoSuave },
  retirar: { minHeight: 44, minWidth: 44, paddingHorizontal: espaco.p, alignItems: 'center', justifyContent: 'center' },
  textoRetirar: { fontFamily: fontes.textoForte, fontSize: 14, color: cores.primariaTexto },
});
