import { taxaDePresenca } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Tela, Texto } from '@/lib/componentes';
import { nomeDoEvento } from '@/lib/evento';
import { IndicarAulas } from '@/lib/ensino/aulas-indicadas';
import { useIgreja } from '@/lib/igreja-atual';
import { FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { NotasDoMembro } from '@/lib/ministerio/notas-membro';
import { NOME_PAPEL } from '@/lib/papeis';
import { Pilulas } from '@/lib/pilulas';
import { espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

const PERIODOS = [{ valor: '90', rotulo: '3 meses' }, { valor: '180', rotulo: '6 meses' }, { valor: '365', rotulo: '12 meses' }];
const dataCurta = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', {
  timeZone: 'America/Sao_Paulo', weekday: 'short', day: '2-digit', month: '2-digit',
});
const RESPOSTA = { confirmado: '✓ confirmou', pendente: '⏳ sem resposta', recusado: '✗ não pode' } as const;

/** Ficha de uma pessoa para a liderança: o que vem, quando não pode e como tem sido. */
export default function FichaDoMembro() {
  const params = useLocalSearchParams<{ igrejaId?: string; membroId?: string }>();
  const router = useRouter();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const [dias, setDias] = useState('180');
  const ficha = useQuery({
    queryKey: ['ficha', igrejaId, params.membroId, dias],
    queryFn: () => api.fichaMembro(token!, igrejaId!, params.membroId!, Number(dias)),
    enabled: !!token && !!igrejaId && !!params.membroId && lider,
  });
  const f = ficha.data;
  const h = f?.historico;
  const presenca = h ? taxaDePresenca(h) : null;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: 'Ficha', headerLeft: () => <BotaoVoltar para={`/membros?igrejaId=${igrejaId ?? ''}`} /> }} />
      {(carregando || ficha.isPending) && lider && <ActivityIndicator />}
      {!carregando && !lider && <Cartao titulo="Só a liderança"><Texto>A ficha das pessoas é só para a liderança.</Texto></Cartao>}
      {ficha.isError && <Cartao titulo="Ficha"><Texto>{ficha.error.message}</Texto></Cartao>}
      {f && h && (
        <>
          <Cartao>
            <View style={estilos.topo}>
              <Avatar nome={f.membro.nome} pixel={f.membro.avatar} tamanho={56} />
              <View style={{ flex: 1, gap: 2 }}>
                <Texto forte>{f.membro.nome}</Texto>
                <Texto suave>{[NOME_PAPEL[f.membro.papel], ...f.membro.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i])].join(' · ')}</Texto>
                {f.membro.maxPorMes !== null && <Texto suave>{`Topa tocar até ${f.membro.maxPorMes === 1 ? '1 vez' : `${f.membro.maxPorMes} vezes`} por mês`}</Texto>}
                    {!!f.membro.minPorMes && <Texto suave>{`Quer tocar pelo menos ${f.membro.minPorMes === 1 ? '1 vez' : `${f.membro.minPorMes} vezes`} por mês`}</Texto>}
                {f.vaiJuntoCom.length > 0 && <Texto suave>{`Vai junto com ${f.vaiJuntoCom.map((p) => p.nome).join(', ')}`}</Texto>}
                {(f.ministerios ?? []).map((l) => <Texto key={l} suave>{`🎵 ${l}`}</Texto>)}
                {(f.lugaresFixos ?? []).map((l) => <Texto key={l} suave>{`📌 ${l}`}</Texto>)}
                {(f.obrigadosRecebidos ?? 0) > 0 && <Texto suave>{`💛 Recebeu ${f.obrigadosRecebidos} ${f.obrigadosRecebidos === 1 ? 'obrigado' : 'obrigados'} nos últimos 60 dias`}</Texto>}
              </View>
            </View>
          </Cartao>

          <Cartao titulo="Próximas escalas">
            {f.proximas.length === 0 && <Texto suave>Nenhuma escala marcada.</Texto>}
            {f.proximas.map((p) => (
              <Pressable key={p.cultoId} accessibilityRole="link" style={estilos.linha}
                onPress={() => router.push({ pathname: '/culto/[id]', params: { id: p.cultoId, igrejaId: igrejaId! } })}>
                <View style={{ flex: 1 }}>
                  <Texto forte>{`${dataCurta(p.data)} · ${nomeDoEvento(p)}`}</Texto>
                  <Texto suave>{p.funcoes.join(' e ')}</Texto>
                </View>
                <Etiqueta tom={p.confirmacao === 'confirmado' ? 'marca' : p.confirmacao === 'recusado' ? 'neutro' : 'ambar'}>{RESPOSTA[p.confirmacao]}</Etiqueta>
              </Pressable>
            ))}
          </Cartao>

          <Cartao titulo="Avisou que não pode">
            {f.naoPode.length === 0 ? <Texto suave>Nenhum dia marcado.</Texto> : f.naoPode.map((t) => <Texto key={t}>{`• ${t}`}</Texto>)}
            <Botao secundario titulo="Marcar ou apagar por essa pessoa"
              onPress={() => router.push({ pathname: '/indisponibilidade', params: { igrejaId: igrejaId!, membroId: params.membroId!, nome: f.membro.nome } })} />
          </Cartao>

          <NotasDoMembro key={`notas-${params.membroId}`} token={token!} igrejaId={igrejaId!} membroId={params.membroId!} nome={f.membro.nome} />
          <IndicarAulas key={params.membroId} token={token!} igrejaId={igrejaId!} membro={{ ...f.membro, id: params.membroId! }} />

          <Cartao titulo="Como tem sido">
            <Pilulas opcoes={PERIODOS} valor={dias} aoEscolher={setDias} />
            <View style={estilos.numeros}>
              <Numero valor={h.vezes} rotulo={h.vezes === 1 ? 'vez na escala' : 'vezes na escala'} />
              <Numero valor={h.recusou} rotulo={h.recusou === 1 ? 'recusa' : 'recusas'} />
              <Numero valor={presenca === null ? '–' : `${presenca}%`} rotulo="de presença" />
            </View>
            {h.faltou > 0 && <Texto suave>{`Faltou ${h.faltou === 1 ? '1 vez' : `${h.faltou} vezes`} (pela chamada).`}</Texto>}
            {h.funcoes.length > 0 && <Texto>{`Funções: ${h.funcoes.map((x) => `${x.funcao} (${x.vezes})`).join(', ')}`}</Texto>}
            {h.musicas.length > 0 && <Texto suave>{`Mais tocadas: ${h.musicas.slice(0, 5).map((m) => m.titulo).join(', ')}`}</Texto>}
          </Cartao>
        </>
      )}
    </Tela>
  );
}

function Numero({ valor, rotulo }: { valor: number | string; rotulo: string }) {
  return (
    <View style={estilos.numero}>
      <Texto forte>{String(valor)}</Texto>
      <Texto suave>{rotulo}</Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  topo: { flexDirection: 'row', gap: espaco.m, alignItems: 'center' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: espaco.p, paddingVertical: espaco.p },
  numeros: { flexDirection: 'row', gap: espaco.p },
  numero: { flex: 1, alignItems: 'center' },
});
