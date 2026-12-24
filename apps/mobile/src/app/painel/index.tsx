import { tr } from '@/lib/idioma';
import { faltamNasVagas, fraseDasVagas, type Culto } from '@mgb/contratos';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Cartao, Etiqueta, Texto } from '@/lib/componentes';
import { diaCurto } from '@/lib/escala-mes';
import { nomeDoEvento } from '@/lib/evento';
import { pendenciasDaEscala } from '@/lib/ministerio/pendencias';
import { jaPassou, resumoDosEncontros, vagasPorMinisterio } from '@/lib/painel/dados';
import { diaMes, LadoALado, LinkDaTabela, Numero, Parte, Tabela, TelaPainel, usePainel } from '@/lib/painel/pecas';
import { cores, espaco } from '@/lib/tema';

const QUANTOS = 6;

/** Começo do painel: como estão os próximos encontros, o que falta resolver e o que mudou. */
export default function PainelVisaoGeral() {
  const router = useRouter();
  const { token, igrejaId, igreja, pronto } = usePainel();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId!), enabled: pronto });
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token!, igrejaId!), enabled: pronto });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: pronto });
  // Chave própria: a tela do histórico guarda páginas nesta mesma consulta, em outro formato.
  const historico = useQuery({ queryKey: ['historico-recente', igrejaId], queryFn: () => api.historico(token!, igrejaId!), enabled: pronto });

  const agora = new Date();
  const itens = cultos.data?.itens ?? [];
  const lista = ministerios.data?.itens ?? [];
  const vagas = vagasPorMinisterio(lista);
  const proximos = itens.filter((c) => !jaPassou(c, agora)).sort((a, b) => a.data.localeCompare(b.data)).slice(0, QUANTOS);
  const preparo = useQueries({
    queries: proximos.map((c) => ({
      queryKey: ['prontidao', igrejaId, c.id], queryFn: () => api.prontidao(token!, igrejaId!, c.id), enabled: pronto && c.escala.length > 0 && c.repertorio.length > 0,
    })),
  });
  const prontidao = new Map(proximos.map((c, k) => [c.id, preparo[k]?.data?.percentual ?? null]));
  const resumo = resumoDosEncontros(itens, agora);
  const pendencias = pendenciasDaEscala(itens, agora, 14, vagas);
  const abrir = (id: string) => router.push({ pathname: '/culto/[id]', params: { id, igrejaId: igrejaId! } });
  const falta = (c: Culto) => fraseDasVagas(faltamNasVagas((c.ministerioId && vagas.get(c.ministerioId)) || [], c.escala));
  const nome = (c: Culto) => [nomeDoEvento(c), lista.find((m) => m.id === c.ministerioId)?.nome].filter(Boolean).join(' · ');
  const doCulto = new Map(itens.map((c) => [c.id, c]));

  return (
    <TelaPainel titulo={tr('Visão geral')} subtitulo={igreja?.nome} acoes={(
      <>
        <Botao secundario titulo={tr('Marcar encontro')} onPress={() => router.push({ pathname: '/culto-novo', params: { igrejaId: igrejaId! } })} />
        <Botao titulo={tr('Montar a escala')} onPress={() => router.push({ pathname: '/painel/escalas', params: { igrejaId: igrejaId! } })} />
      </>
    )}>
      {cultos.isError && <Cartao titulo={tr('Não consegui carregar os encontros')}><Texto>{cultos.error.message}</Texto></Cartao>}
      {cultos.isPending && <ActivityIndicator color={cores.primaria} />}
      {cultos.data && (
        <LadoALado>
          <Numero rotulo={tr('Encontros')} valor={String(resumo.encontros)} detalhe={tr('nos próximos 14 dias')} />
          <Numero rotulo={tr('Presenças confirmadas')} valor={resumo.escalados ? tr('{0} de {1}', resumo.confirmados, resumo.escalados) : '–'}
            detalhe={resumo.escalados ? tr('nos próximos 14 dias') : tr('ninguém escalado ainda')} />
          <Numero rotulo={tr('Sem resposta')} valor={String(resumo.semResposta)} detalhe={tr('nos próximos 14 dias')} />
          <Numero rotulo={tr('Pessoas na igreja')} valor={membros.data ? String(membros.data.itens.length) : '–'}
            detalhe={`${lista.length} ${lista.length === 1 ? tr('ministério') : tr('ministérios')}`} />
        </LadoALado>
      )}
      {cultos.data && (
        <LadoALado>
          <Parte base={600} peso={2}>
            <Cartao titulo={tr('Próximos encontros')}>
              {proximos.length === 0 ? <Texto suave>{tr('Nenhum encontro marcado nos próximos 60 dias.')}</Texto> : (
                <Tabela nome={tr('Próximos encontros')} linhas={proximos} chave={(c) => c.id} larguraMinima={600} colunas={[
                  { titulo: tr('Quando'), peso: 1.6, celula: (c) => <LinkDaTabela titulo={diaCurto(c.data)} detalhe={nome(c)} aoAbrir={() => abrir(c.id)} /> },
                  { titulo: tr('Confirmados'), celula: (c) => {
                    const vao = c.escala.filter((e) => e.confirmacao !== 'recusado' && !e.rascunho);
                    if (!vao.length && c.escalaEmRascunho) return <Etiqueta>{tr('Rascunho')}</Etiqueta>;
                    return <Texto>{vao.length ? tr('{0} de {1}', vao.filter((e) => e.confirmacao === 'confirmado').length, vao.length) : tr('Sem escala')}</Texto>;
                  } },
                  { titulo: tr('Falta'), peso: 1.2, celula: (c) => (falta(c) ? <Etiqueta tom="ambar">{falta(c)}</Etiqueta> : <Texto suave>–</Texto>) },
                  { titulo: tr('Preparo'), aDireita: true, celula: (c) => {
                    const p = prontidao.get(c.id);
                    return p == null ? <Texto suave>–</Texto> : <Texto forte>{`${p}%`}</Texto>;
                  } },
                ]} />
              )}
            </Cartao>
          </Parte>
          <Parte base={320}>
            <Cartao titulo={tr('Para resolver')}>
              {pendencias.length === 0 && <Texto suave>{tr('Nada pendente nas escalas dos próximos 14 dias.')}</Texto>}
              {pendencias.slice(0, 8).map((p, k) => (
                <Pressable key={`${p.cultoId}-${k}`} accessibilityRole="link" onPress={() => abrir(p.cultoId)} style={estilos.pendencia}>
                  <Texto forte>{p.texto.charAt(0).toUpperCase() + p.texto.slice(1)}</Texto>
                  <Texto suave>{doCulto.has(p.cultoId) ? `${diaCurto(p.data)} · ${nome(doCulto.get(p.cultoId)!)}` : diaCurto(p.data)}</Texto>
                </Pressable>
              ))}
              {pendencias.length > 8 && <Texto suave>{tr('E mais {0}.', pendencias.length - 8)}</Texto>}
            </Cartao>
            <Cartao titulo={tr('O que mudou')}>
              {historico.isError && <Texto>{historico.error.message}</Texto>}
              {historico.data?.itens.length === 0 && <Texto suave>{tr('Nada por aqui ainda.')}</Texto>}
              {historico.data?.itens.slice(0, 6).map((i) => (
                <Texto key={i.id}>{`${i.quem?.nome ?? (i.entidade === 'assinaturas' ? tr('O app') : tr('Conta apagada'))} ${i.frase} (${diaMes(i.quando)})`}</Texto>
              ))}
              {!!historico.data?.itens.length && (
                <Botao secundario titulo={tr('Ver tudo')} onPress={() => router.push({ pathname: '/historico', params: { igrejaId: igrejaId! } })} />
              )}
            </Cartao>
          </Parte>
        </LadoALado>
      )}
    </TelaPainel>
  );
}

const estilos = StyleSheet.create({ pendencia: { minHeight: 44, justifyContent: 'center', paddingVertical: espaco.pp } });
