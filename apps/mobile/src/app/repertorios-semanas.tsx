import { tr } from '@/lib/idioma';
import { TEMAS } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { useIgreja } from '@/lib/igreja-atual';
import { Acao, Aviso, Rotulo } from '@/lib/musicas/campos-musica';
import { NOME_TEMA, tomSugerido, versaoPrincipal } from '@/lib/musicas/dados';
import { OrdemDosMomentos } from '@/lib/musicas/ordem-dos-momentos';
import { cultosVazios, planejar, trocarNoPlano, type PlanoDoCulto, type Regras } from '@/lib/musicas/planejar-semanas';
import { useMomentos } from '@/lib/musicas/usar-momentos';
import { Pilulas } from '@/lib/pilulas';
import { itemDaMusica, paraEnviar } from '@/lib/repertorio';
import { cores, espaco } from '@/lib/tema';
import { BotaoVoltar } from '@/lib/voltar';

/** Sugere o repertório de todos os cultos das próximas semanas que ainda estão vazios. */
export default function RepertoriosSemanas() {
  const params = useLocalSearchParams<{ igrejaId?: string }>();
  const router = useRouter();
  const cliente = useQueryClient();
  const { token, igrejaId, lider, carregando } = useIgreja(params.igrejaId);
  const pode = !!igrejaId && lider;
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId!), enabled: pode });
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pode });
  const [agora] = useState(() => new Date());
  const [quantas, setQuantas] = useState('5');
  const [semanas, setSemanas] = useState('2');
  const [vez, setVez] = useState(0);
  const [plano, setPlano] = useState<PlanoDoCulto[] | null>(null);
  const [fora, setFora] = useState<string[]>([]);
  const [recusadas, setRecusadas] = useState<Record<string, string[]>>({});
  const [semOutra, setSemOutra] = useState<string | null>(null);
  const vazios = useMemo(() => cultosVazios(cultos.data?.itens ?? [], agora), [cultos.data, agora]);
  const [momentos, setMomentos] = useMomentos(igrejaId ?? '');
  const [porMomento, setPorMomento] = useState(false);
  const temas = TEMAS.filter((t) => (musicas.data?.itens ?? []).some((m) => m.temas.includes(t)));
  const regras: Regras = { quantas: Number(quantas), momentos: porMomento ? momentos : [], semanasSemRepetir: Number(semanas), vez };
  const limpar = () => { setPlano(null); setFora([]); setRecusadas({}); setSemOutra(null); setVez(0); };

  function sugerir() {
    limpar();
    setPlano(planejar(musicas.data!.itens, cultos.data!.itens, agora, regras));
    setVez(vez + 1);
  }
  function trocar(cultoId: string, musicaId: string) {
    const novo = trocarNoPlano(plano!, cultoId, musicaId, recusadas[cultoId] ?? [], musicas.data!.itens, cultos.data!.itens, regras);
    setSemOutra(novo ? null : cultoId);
    if (!novo) return;
    setPlano(novo);
    setRecusadas((r) => ({ ...r, [cultoId]: [...(r[cultoId] ?? []), musicaId] }));
  }

  const vao = (plano ?? []).filter((p) => p.escolhidas.length > 0 && !fora.includes(p.culto.id));
  const salvar = useMutation({
    mutationFn: async () => {
      // Lê de novo antes de gravar: o que outra pessoa montou enquanto isso não é trocado.
      const atuais = new Map((await api.cultos(token!, igrejaId!)).itens.map((c) => [c.id, c]));
      let salvos = 0;
      for (const p of vao) {
        if (atuais.get(p.culto.id)?.repertorio.length !== 0) continue;
        await api.definirRepertorio(token!, igrejaId!, p.culto.id, paraEnviar(p.escolhidas.map((e) => itemDaMusica(e.musica))));
        salvos += 1;
      }
      return { salvos, pulados: vao.length - salvos };
    },
    onSuccess: limpar,
    // Mesmo se parou no meio, os que entraram precisam aparecer.
    onSettled: () => Promise.all(['repertorios', 'cultos', 'musicas-igreja', 'musica', 'minhas-ministracoes'].map((chave) => cliente.invalidateQueries({ queryKey: [chave, igrejaId] }))),
  });
  const erro = cultos.error ?? musicas.error ?? salvar.error;

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tr('Próximas semanas'), headerLeft: () => <BotaoVoltar para="/repertorios" /> }} />
      {(carregando || (pode && (cultos.isPending || musicas.isPending))) && <ActivityIndicator color={cores.primaria} />}
      {!carregando && !pode && <Cartao><Texto>{tr('Só a liderança do ministério monta repertórios.')}</Texto></Cartao>}
      {salvar.isSuccess && (
        <Cartao titulo={salvar.data.salvos === 1 ? tr('1 culto montado') : tr('{0} cultos montados', salvar.data.salvos)}>
          {salvar.data.pulados > 0 && <Texto>{salvar.data.pulados === 1 ? tr('1 culto já tinha músicas ou foi apagado, e ficou como estava.') : tr('{0} cultos já tinham músicas ou foram apagados, e ficaram como estavam.', salvar.data.pulados)}</Texto>}
          <Texto suave>{tr('A banda não recebeu aviso. Abra cada culto para ajustar e avisar.')}</Texto>
          <Botao titulo={tr('Ver os repertórios')} onPress={() => router.replace({ pathname: '/repertorios', params: { igrejaId: igrejaId! } })} />
        </Cartao>
      )}
      {pode && cultos.data && musicas.data && vazios.length === 0 && !salvar.isSuccess && (
        <Cartao><Texto>{tr('Nenhum culto das próximas cinco semanas está sem músicas.')}</Texto></Cartao>
      )}
      {pode && cultos.data && musicas.data && vazios.length > 0 && (
        <Cartao>
          <Texto>{vazios.length === 1 ? tr('1 culto das próximas cinco semanas ainda está sem músicas.') : tr('{0} cultos das próximas cinco semanas ainda estão sem músicas.', vazios.length)}</Texto>
          {temas.length > 0 && (
            <Pilulas opcoes={[{ valor: 'livre' as const, rotulo: tr('Por quantidade') }, { valor: 'momentos' as const, rotulo: tr('Por momentos') }]} valor={porMomento ? 'momentos' : 'livre'}
              aoEscolher={(v) => { setPorMomento(v === 'momentos'); limpar(); }} />
          )}
          {porMomento && <OrdemDosMomentos momentos={momentos} temas={temas} aoMudar={(m) => { setMomentos(m); limpar(); }} />}
          {!porMomento && <Rotulo>{tr('Músicas em cada culto')}</Rotulo>}
          {!porMomento && <Pilulas opcoes={['3', '4', '5', '6', '7'].map((n) => ({ valor: n, rotulo: n }))} valor={quantas} aoEscolher={(n) => { setQuantas(n); limpar(); }} />}
          <Rotulo>{tr('Não repetir a mesma música antes de')}</Rotulo>
          <Pilulas opcoes={['1', '2', '3', '4'].map((n) => ({ valor: n, rotulo: n === '1' ? tr('1 semana') : tr('{0} semanas', n) }))} valor={semanas} aoEscolher={(n) => { setSemanas(n); limpar(); }} />
          <Botao secundario={!!plano} titulo={plano ? tr('Outra sugestão') : tr('Sugerir')} onPress={sugerir} desabilitado={porMomento && momentos.length === 0} />
        </Cartao>
      )}
      {plano?.map(({ culto, escolhidas, faltou }) => {
        const saiu = fora.includes(culto.id);
        const data = dataBonita(culto.data);
        return (
          <Cartao key={culto.id} titulo={data} acao={escolhidas.length > 0 ? (
            <Acao titulo={saiu ? tr('Incluir') : tr('Deixar vazio')} rotulo={`${saiu ? tr('Incluir') : tr('Deixar vazio')}: ${data}`}
              aoTocar={() => setFora((f) => (saiu ? f.filter((id) => id !== culto.id) : [...f, culto.id]))} />
          ) : undefined}>
            {saiu && <Texto suave>{tr('Este culto fica sem músicas por enquanto.')}</Texto>}
            {!saiu && escolhidas.map(({ musica, motivo, momento }) => (
              <View key={musica.id} style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
                <View style={{ flex: 1 }}>
                  <Texto>{[musica.titulo, tomSugerido(musica, versaoPrincipal(musica))].filter(Boolean).join(' · ')}</Texto>
                  <Texto suave>{momento ? `${NOME_TEMA[momento]} · ${motivo}` : motivo}</Texto>
                </View>
                <Acao titulo={tr('Trocar')} rotulo={tr('Trocar {0} em {1}', musica.titulo, data)} aoTocar={() => trocar(culto.id, musica.id)} />
              </View>
            ))}
            {!saiu && faltou.length > 0 && <Texto suave>{tr('Faltou música livre para: {0}.', [...new Set(faltou)].map((t) => NOME_TEMA[t]).join(', '))}</Texto>}
            {!saiu && !porMomento && escolhidas.length < Number(quantas) && (
              <Texto suave>{escolhidas.length === 0 ? tr('Não sobrou música para este culto sem repetir. Diminua o prazo ou cadastre mais.') : tr('Não há mais músicas para completar sem repetir.')}</Texto>
            )}
            {semOutra === culto.id && <Texto suave>{tr('Não há outra música livre para esta data.')}</Texto>}
          </Cartao>
        );
      })}
      {erro && <Aviso>{erro.message}</Aviso>}
      {plano && <Botao titulo={vao.length === 1 ? tr('Salvar em 1 culto') : tr('Salvar em {0} cultos', vao.length)} onPress={() => salvar.mutate()} carregando={salvar.isPending} desabilitado={vao.length === 0} />}
    </Tela>
  );
}
