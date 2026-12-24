import { tr } from '@/lib/idioma';
import { fraseDaChegada, ministraNoCulto } from '@mgb/contratos';
import { BotaoVoltar } from '@/lib/voltar';
import { useQuery } from '@tanstack/react-query';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Linking } from 'react-native';
import { Botao } from '@/lib/campos';
import { fraseSemEscala } from '@/lib/ministerio/rascunho-dados';
import { linkWhatsappGrupo, mensagemDoCulto } from '@/lib/mensagem-culto';
import { api, API_URL } from '@/lib/api';
import { Cartao, Tela, Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { ProntidaoEquipe } from '@/lib/prontidao';
import { Repertorio, RepertorioLido } from '@/lib/repertorio';
import { RoteiroDoCulto } from '@/lib/ministerio/roteiro';
import { MandarNaConversa } from '@/lib/ministerio/conversa-culto';
import { ComoFoi } from '@/lib/ministerio/como-foi';
import { TarefasDoCulto } from '@/lib/ministerio/tarefas';
import { EscalaDoCulto } from '@/lib/ministerio/escala';
import { EditarCulto } from '@/lib/ministerio/editar-culto';
import { PlanoDeEnsaio } from '@/lib/ministerio/plano-ensaio';
import { ImprimirFicha } from '@/lib/ministerio/ficha-culto';
import { RepetirCulto } from '@/lib/ministerio/repetir-culto';
import { nomeDoEvento } from '@/lib/evento';
import { AbasDaPagina } from '@/lib/abas-da-pagina';
import { MinhaResposta } from '@/lib/ministerio/minha-resposta';
import { useIgreja } from '@/lib/igreja-atual';
import { CaminhoDoCulto } from '@/lib/movimento/caminho';
import { useSessao } from '@/lib/sessao';

/** Tela do líder: monta a escala e o repertório de um culto. Quem ministra monta só o repertório; os outros só leem. */
export default function MontarCulto() {
  const { id, igrejaId: daUrl, aba } = useLocalSearchParams<{ id: string; igrejaId?: string; aba?: string }>();
  const { token } = useSessao();
  // Links do e-mail e da agenda trazem só o culto: descobre de qual igreja ele é.
  const achada = useQuery({
    queryKey: ['igreja-do-culto', id, token],
    enabled: !!token && !daUrl,
    queryFn: async () => {
      const eu = await api.eu(token!);
      for (const i of eu.igrejas) {
        if ((await api.cultos(token!, i.id)).itens.some((c) => c.id === id)) return i.id;
      }
      return null;
    },
  });
  const igrejaId = (daUrl ?? achada.data ?? '') as string;
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token!, igrejaId), enabled: !!token && !!igrejaId });
  const culto = cultos.data?.itens.find((c) => c.id === id);
  const ministerios = useQuery({
    queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId), enabled: !!token && !!culto?.ministerioId,
  });
  const nomeMin = ministerios.data?.itens.find((m) => m.id === culto?.ministerioId)?.nome ?? null;
  const titulo = culto ? [culto.tipo !== 'culto' || culto.titulo ? nomeDoEvento(culto) : null, nomeMin].filter(Boolean).join(' · ') || null : null;
  const { lider, usuarioId } = useIgreja(igrejaId || null);
  const router = useRouter();
  const voltarPara = culto?.ministerioId ? `/ministerio/${culto.ministerioId}?igrejaId=${igrejaId}` : '/ministerio';

  // Só quem monta alguma coisa aqui lê "Montar"; para o resto é a página do encontro.
  const monta = !!culto && (lider || ministraNoCulto(culto, usuarioId));
  const encontro = culto?.tipo === 'ensaio' ? 'ensaio' : culto?.tipo === 'evento' ? 'evento' : 'culto';
  const nomes = { culto: [tr('Culto'), tr('Montar culto')], ensaio: [tr('Ensaio'), tr('Montar ensaio')], evento: [tr('Evento'), tr('Montar evento')] } as const;
  const tituloDaTela = nomes[encontro][monta ? 1 : 0];

  return (
    <Tela>
      <Stack.Screen options={{ headerShown: true, title: tituloDaTela, headerLeft: () => <BotaoVoltar para={voltarPara} /> }} />
      {(cultos.isPending || achada.isFetching) && token && <ActivityIndicator />}
      {!token && <Cartao titulo={tr('Culto')}><Texto>{tr('Entre no app para ver a escala e o repertório.')}</Texto></Cartao>}
      {achada.data === null && <Cartao titulo={tr('Culto')}><Texto>{tr('Não achei esse culto nas suas igrejas.')}</Texto></Cartao>}
      {cultos.data && !culto && <Cartao titulo={tr('Culto')}><Texto>{tr('Culto não encontrado.')}</Texto></Cartao>}
      {culto && (
        <>
          <Cartao titulo={titulo ? `${titulo}` : dataBonita(culto.data)}>
            {titulo && <Texto forte>{dataBonita(culto.data)}</Texto>}
            {culto.local && <Texto suave>{culto.local}</Texto>}
            {fraseDaChegada(culto.data, culto.chegadaMin) && <Texto forte>{`🕐 ${fraseDaChegada(culto.data, culto.chegadaMin)}`}</Texto>}
            {culto.observacao && <Texto>{`📝 ${culto.observacao}`}</Texto>}
            <CaminhoDoCulto culto={culto} todos={cultos.data!.itens} igrejaId={igrejaId} token={token!} usuarioId={usuarioId} equipe={lider} aqui="escala" />
            <Botao secundario titulo={tr('Mandar no grupo do WhatsApp')} onPress={() => void Linking.openURL(linkWhatsappGrupo(
              mensagemDoCulto(culto, { titulo, link: `${API_URL || (typeof window !== 'undefined' ? window.location.origin : '')}/culto/${culto.id}?igrejaId=${igrejaId}` })))} />
            {(lider || ministraNoCulto(culto, usuarioId)) && <MandarNaConversa culto={culto} titulo={titulo} igrejaId={igrejaId} token={token!} />}
          </Cartao>
          {usuarioId && <MinhaResposta key={`resposta-${culto.id}`} culto={culto} usuarioId={usuarioId} igrejaId={igrejaId} token={token!} />}
          {culto && !lider && ministraNoCulto(culto, usuarioId) && (
            <Cartao titulo={tr('Você ministra')}><Texto>{tr('Monte o repertório deste encontro. Quando salvar, dá para avisar a banda por e-mail.')}</Texto></Cartao>
          )}
          {(() => {
            const escala = lider ? <EscalaDoCulto culto={culto} igrejaId={igrejaId} token={token!} /> : (
              <Cartao titulo={tr('Escala')}>
                {culto.escala.length === 0 ? <Texto suave>{fraseSemEscala(culto)}</Texto>
                  : culto.escala.map((e) => <Texto key={e.id}>{`${e.nome} · ${tr(e.funcao)}${e.aprendiz ? tr(' (aprendiz)') : ''}${e.confirmacao === 'recusado' ? tr(' (não pode)') : ''}`}</Texto>)}
              </Cartao>
            );
            const prontidao = <ProntidaoEquipe cultoId={culto.id} igrejaId={igrejaId} token={token!} />;
            const musicas = (
              <>
                {lider || ministraNoCulto(culto, usuarioId)
                  ? <Repertorio culto={culto} igrejaId={igrejaId} token={token!} lider={lider} />
                  : <RepertorioLido culto={culto} igrejaId={igrejaId} />}
                {lider && culto.repertorio.length > 0 && culto.escala.length > 0 && new Date(culto.data) > new Date() && (
                  <Cartao titulo={tr('Aulas para este repertório')}>
                    <Texto>{tr('Veja que aulas as músicas pedem de quem está na escala e indique com um toque.')}</Texto>
                    <Botao secundario titulo={tr('Ver as aulas')} onPress={() => router.push({ pathname: '/aulas-do-culto/[id]', params: { id: culto.id, igrejaId } })} />
                  </Cartao>
                )}
              </>
            );
            const ordem = (
              <>
                <RoteiroDoCulto culto={culto} igrejaId={igrejaId} token={token!} lider={lider} />
                {culto.tipo === 'ensaio' && <PlanoDeEnsaio culto={culto} igrejaId={igrejaId} token={token!} />}
              </>
            );
            const comoFoi = <ComoFoi culto={culto} igrejaId={igrejaId} token={token!} lider={lider} />;
            const tarefas = <TarefasDoCulto culto={culto} igrejaId={igrejaId} token={token!} lider={lider} />;
            const ficha = <ImprimirFicha cultoId={culto.id} igrejaId={igrejaId} token={token!} />;
            // Quem só consulta tem pouca coisa: vê tudo em sequência. A liderança escolhe a parte.
            if (!lider) return <>{escala}{prontidao}{musicas}{ordem}{comoFoi}{tarefas}{ficha}</>;
            const pessoas = new Set(culto.escala.map((e) => e.membroId ?? e.id)).size;
            return (
              <>
                {comoFoi}
                <AbasDaPagina key={culto.id} inicial={aba === 'musicas' ? 'musicas' : 'escala'} partes={[
                  { valor: 'escala', rotulo: tr('Escala ({0})', pessoas), conteudo: <>{escala}{prontidao}</> },
                  { valor: 'musicas', rotulo: tr('Músicas ({0})', culto.repertorio.length), conteudo: musicas },
                  { valor: 'roteiro', rotulo: tr('Roteiro e tarefas'), conteudo: <>{ordem}{tarefas}</> },
                  { valor: 'mais', rotulo: tr('Mais'), conteudo: (
                    <>
                      <EditarCulto key={`${culto.id}-${culto.data}-${culto.tipo}-${culto.titulo}-${culto.local}-${culto.chegadaMin}-${culto.observacao}`} culto={culto} igrejaId={igrejaId} token={token!}
                        aoCancelar={() => router.replace(voltarPara as never)} />
                      {culto.tipo !== 'ensaio' && new Date(culto.data) > new Date() && (
                        <RepetirCulto key={`ensaio-${culto.id}`} ensaio culto={culto} igrejaId={igrejaId} token={token!} />
                      )}
                      <RepetirCulto key={`repetir-${culto.id}`} culto={culto} igrejaId={igrejaId} token={token!} />
                      {ficha}
                    </>
                  ) },
                ]} />
              </>
            );
          })()}
        </>
      )}
    </Tela>
  );
}
