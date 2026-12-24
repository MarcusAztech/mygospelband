import { tr } from '@/lib/idioma';
import type { Culto, Musica, Repertorio } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { nomeDoEvento } from '@/lib/evento';
import { itemDaMusica, paraEnviar, paraRascunho } from '@/lib/repertorio';
import { espaco } from '@/lib/tema';
import { Acao, Aviso, EscolherVarios, Fila } from './campos-musica';
import { encontrosSemAMusica, MAXIMO } from './proximos';

const rotulo = (c: Culto) => `${dataBonita(c.data)}${c.tipo === 'culto' ? '' : ` (${nomeDoEvento(c)})`}`;

/** Telas que mudam quando o repertório de um encontro muda. */
const MUDAM = ['repertorios', 'cultos', 'musicas-igreja', 'musica', 'minhas-ministracoes'];
/** Quantos cultos seguidos o atalho marca. */
const SEGUIDOS = 4;

/** Datas dos próximos encontros, seis de cada vez. */
function Datas({ encontros, aoEscolher }: { encontros: Culto[]; aoEscolher: (c: Culto) => void }) {
  const [quantos, setQuantos] = useState(6);
  return (
    <>
      {encontros.slice(0, quantos).map((c) => <Acao key={c.id} titulo={rotulo(c)} aoTocar={() => aoEscolher(c)} />)}
      {encontros.length > quantos && <Acao titulo={tr('Mais datas')} aoTocar={() => setQuantos((q) => q + 8)} />}
    </>
  );
}

function Pronto({ frase, culto, igrejaId }: { frase: string; culto: Culto; igrejaId: string }) {
  const router = useRouter();
  return (
    <>
      <Texto>{frase}</Texto>
      <Fila><Acao titulo={tr('Abrir o encontro')} aoTocar={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} /></Fila>
    </>
  );
}

/** Na página da música: põe esta música no fim do repertório de um ou de vários dos próximos encontros. */
export function PorNumEncontro({ musica, igrejaId, token }: { musica: Musica; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [quantos, setQuantos] = useState(6);
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId), enabled: aberto });
  const livres = useMemo(() => encontrosSemAMusica(cultos.data?.itens ?? [], musica.id, new Date()), [cultos.data, musica.id]);
  // A lista pode mudar com a tela aberta: só vai para o que ainda está livre.
  const vao = livres.filter((c) => marcados.includes(c.id));
  const seguidos = livres.filter((c) => c.tipo === 'culto').slice(0, SEGUIDOS);
  const por = useMutation({
    mutationFn: async (escolhidos: Culto[]) => {
      // Lê de novo antes de gravar: outra pessoa pode ter mexido nas listas.
      const atuais = new Map((await api.cultos(token, igrejaId)).itens.map((c) => [c.id, c]));
      const entrou: Culto[] = [];
      const ficou: Culto[] = [];
      for (const c of escolhidos) {
        const agora = atuais.get(c.id);
        const lista = agora ? paraRascunho(agora.repertorio) : [];
        const jaTem = lista.some((i) => i.musicaId === musica.id);
        if (!agora || (!jaTem && lista.length >= MAXIMO)) {
          ficou.push(c);
          continue;
        }
        try {
          if (!jaTem) await api.definirRepertorio(token, igrejaId, c.id, paraEnviar([...lista, itemDaMusica(musica)]));
          entrou.push(c);
        } catch (e) {
          // Nada gravado ainda: mostra o motivo. Se parte já entrou, conta o que faltou.
          if (entrou.length === 0) throw e;
          ficou.push(c);
        }
      }
      return { entrou, ficou };
    },
    onSuccess: () => {
      setAberto(false);
      setMarcados([]);
    },
    onSettled: () => {
      for (const chave of MUDAM) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
    },
  });
  const feito = por.data;
  const unico = feito?.entrou.length === 1 ? feito.entrou[0] : undefined;

  return (
    <View style={{ gap: espaco.p }}>
      <Fila>
        <Acao titulo={aberto ? tr('Fechar') : tr('Pôr num encontro')} rotulo={aberto ? tr('Fechar os encontros') : undefined}
          aoTocar={() => { por.reset(); setMarcados([]); setAberto((a) => !a); }} />
      </Fila>
      {aberto && livres.length > 0 && (
        <>
          <Texto suave>{tr('Toque nas datas. Para a igreja aprender uma música nova, vale repetir por algumas semanas.')}</Texto>
          <EscolherVarios opcoes={livres.slice(0, quantos).map((c) => ({ valor: c.id, rotulo: rotulo(c) }))} valor={marcados} aoMudar={setMarcados} />
          <Fila>
            {seguidos.length > 1 && <Acao titulo={tr('Marcar os próximos {0} cultos', seguidos.length)} aoTocar={() => { setMarcados(seguidos.map((c) => c.id)); setQuantos((q) => Math.max(q, livres.indexOf(seguidos[seguidos.length - 1]!) + 1)); }} />}
            {livres.length > quantos && <Acao titulo={tr('Mais datas')} aoTocar={() => setQuantos((q) => q + 8)} />}
          </Fila>
          {vao.length > 0 && <Botao titulo={vao.length === 1 ? tr('Pôr em {0}', rotulo(vao[0]!)) : tr('Pôr em {0} encontros', vao.length)} onPress={() => por.mutate(vao)} carregando={por.isPending} />}
        </>
      )}
      {aberto && cultos.data && livres.length === 0 && <Texto suave>{tr('Nenhum encontro marcado sem esta música.')}</Texto>}
      {aberto && cultos.isError && <Aviso>{cultos.error.message}</Aviso>}
      {por.isError && <Aviso>{por.error.message}</Aviso>}
      {unico && <Pronto frase={tr('Pronto, entrou no fim da lista de {0}.', rotulo(unico))} culto={unico} igrejaId={igrejaId} />}
      {feito && feito.entrou.length > 1 && <Texto>{tr('Pronto, entrou no fim da lista de {0} encontros: {1}.', feito.entrou.length, feito.entrou.map(rotulo).join(' · '))}</Texto>}
      {feito && feito.ficou.length > 0 && <Aviso>{tr('Não entrou em {0}: a lista está cheia, o encontro foi apagado ou a internet falhou.', feito.ficou.map(rotulo).join(' · '))}</Aviso>}
    </View>
  );
}

/** Tocaram uma fora da lista: a liderança põe no fim da lista daquele encontro, no tom em que saiu, e o histórico fica certo. */
export function PorNaLista({ musica, versaoId, tom, cultoId, igrejaId, token }: { musica: Musica; versaoId: string | null; tom: string | null; cultoId: string; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId) });
  const culto = cultos.data?.itens.find((c) => c.id === cultoId);
  const por = useMutation({
    mutationFn: async () => {
      // Lê de novo antes de gravar: outra pessoa pode ter mexido na lista.
      const agora = (await api.cultos(token, igrejaId)).itens.find((c) => c.id === cultoId);
      if (!agora) throw new Error(tr('Este encontro não existe mais.'));
      const lista = paraRascunho(agora.repertorio);
      if (lista.some((i) => i.musicaId === musica.id)) return;
      if (lista.length >= MAXIMO) throw new Error(tr('A lista já tem {0} músicas.', MAXIMO));
      await api.definirRepertorio(token, igrejaId, cultoId, paraEnviar([...lista, { ...itemDaMusica(musica), versaoId, tom: tom ?? '' }]));
    },
    onSettled: () => {
      for (const chave of [...MUDAM, 'letras-culto', 'partituras-culto']) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
    },
  });
  if (!culto) return null;
  if (por.isSuccess || culto.repertorio.some((i) => i.musicaId === musica.id)) return <Texto suave>{tr('Está na lista de {0}.', rotulo(culto))}</Texto>;
  return (
    <View style={{ gap: espaco.p }}>
      <Fila><Acao titulo={por.isPending ? tr('Pondo na lista…') : tr('Pôr na lista de {0}{1}', rotulo(culto), tom ? tr(', em {0}', tom) : '')} aoTocar={() => { if (!por.isPending) por.mutate(); }} /></Fila>
      {por.isError && <Aviso>{por.error.message}</Aviso>}
    </View>
  );
}

/** Leva o repertório inteiro para um dos próximos encontros. Se ele já tem músicas, pergunta antes de trocar. */
export function UsarEm({ repertorio, encontros, igrejaId, token }: { repertorio: Repertorio; encontros: Culto[]; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [trocar, setTrocar] = useState<Culto | null>(null);
  const usar = useMutation({
    mutationFn: (c: Culto) => api.definirRepertorio(token, igrejaId, c.id, paraEnviar(paraRascunho(repertorio.itens))),
    onSuccess: () => {
      setAberto(false);
      setTrocar(null);
      for (const chave of MUDAM) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
    },
  });
  if (repertorio.itens.length === 0 || encontros.length === 0) return null;
  const nome = repertorio.cultoData ? dataBonita(repertorio.cultoData) : repertorio.nome;

  return (
    <View style={{ gap: espaco.p }}>
      <Fila>
        <Acao titulo={aberto ? tr('Fechar') : tr('Usar num encontro')} rotulo={aberto ? tr('Fechar os encontros') : tr('Usar num encontro: {0}', nome)}
          aoTocar={() => { usar.reset(); setTrocar(null); setAberto((a) => !a); }} />
        {aberto && <Datas encontros={encontros} aoEscolher={(c) => { if (usar.isPending) return; if (c.repertorio.length > 0) setTrocar(c); else usar.mutate(c); }} />}
      </Fila>
      {trocar && (
        <>
          <Texto>{tr('{0} já tem {1}: {2}.', rotulo(trocar), trocar.repertorio.length === 1 ? tr('1 música') : tr('{0} músicas', trocar.repertorio.length), trocar.repertorio.map((i) => i.titulo).join(', '))}</Texto>
          <Botao secundario titulo={tr('Trocar por este repertório')} onPress={() => usar.mutate(trocar)} carregando={usar.isPending} />
        </>
      )}
      {usar.isError && <Aviso>{usar.error.message}</Aviso>}
      {usar.isSuccess && <Pronto frase={tr('Pronto, está em {0}.', rotulo(usar.variables))} culto={usar.variables} igrejaId={igrejaId} />}
    </View>
  );
}
