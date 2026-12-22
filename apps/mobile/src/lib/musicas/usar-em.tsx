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
import { Acao, Aviso, Fila } from './campos-musica';
import { proximosEncontros } from './proximos';

const rotulo = (c: Culto) => `${dataBonita(c.data)}${c.tipo === 'culto' ? '' : ` (${nomeDoEvento(c)})`}`;

/** Telas que mudam quando o repertório de um encontro muda. */
const MUDAM = ['repertorios', 'cultos', 'musicas-igreja', 'musica', 'minhas-ministracoes'];
const MAXIMO = 30;

/** Datas dos próximos encontros, seis de cada vez. */
function Datas({ encontros, aoEscolher }: { encontros: Culto[]; aoEscolher: (c: Culto) => void }) {
  const [quantos, setQuantos] = useState(6);
  return (
    <>
      {encontros.slice(0, quantos).map((c) => <Acao key={c.id} titulo={rotulo(c)} aoTocar={() => aoEscolher(c)} />)}
      {encontros.length > quantos && <Acao titulo="Mais datas" aoTocar={() => setQuantos((q) => q + 8)} />}
    </>
  );
}

function Pronto({ frase, culto, igrejaId }: { frase: string; culto: Culto; igrejaId: string }) {
  const router = useRouter();
  return (
    <>
      <Texto>{frase}</Texto>
      <Fila><Acao titulo="Abrir o encontro" aoTocar={() => router.push({ pathname: '/culto/[id]', params: { id: culto.id, igrejaId } })} /></Fila>
    </>
  );
}

/** Na página da música: põe esta música no fim do repertório de um dos próximos encontros. */
export function PorNumEncontro({ musica, igrejaId, token }: { musica: Musica; igrejaId: string; token: string }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const cultos = useQuery({ queryKey: ['cultos', igrejaId], queryFn: () => api.cultos(token, igrejaId), enabled: aberto });
  const livres = useMemo(() => proximosEncontros(cultos.data?.itens ?? [], new Date()).map((p) => p.culto)
    .filter((c) => c.repertorio.length < MAXIMO && !c.repertorio.some((i) => i.musicaId === musica.id)), [cultos.data, musica.id]);
  const por = useMutation({
    mutationFn: async (c: Culto) => {
      // Lê de novo antes de gravar: outra pessoa pode ter mexido na lista.
      const agora = (await api.cultos(token, igrejaId)).itens.find((x) => x.id === c.id);
      if (!agora) throw new Error('Este encontro não existe mais.');
      const lista = paraRascunho(agora.repertorio);
      if (lista.some((i) => i.musicaId === musica.id)) return;
      if (lista.length >= MAXIMO) throw new Error('Este encontro já tem 30 músicas.');
      await api.definirRepertorio(token, igrejaId, c.id, paraEnviar([...lista, itemDaMusica(musica)]));
    },
    onSuccess: () => {
      setAberto(false);
      for (const chave of MUDAM) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
    },
  });
  return (
    <View style={{ gap: espaco.p }}>
      <Fila>
        <Acao titulo={aberto ? 'Fechar' : 'Pôr num encontro'} rotulo={aberto ? 'Fechar os encontros' : undefined} aoTocar={() => { por.reset(); setAberto((a) => !a); }} />
        {aberto && <Datas encontros={livres} aoEscolher={(c) => { if (!por.isPending) por.mutate(c); }} />}
      </Fila>
      {aberto && cultos.data && livres.length === 0 && <Texto suave>Nenhum encontro marcado sem esta música.</Texto>}
      {aberto && cultos.isError && <Aviso>{cultos.error.message}</Aviso>}
      {por.isError && <Aviso>{por.error.message}</Aviso>}
      {por.isSuccess && <Pronto frase={`Pronto, entrou no fim da lista de ${rotulo(por.variables)}.`} culto={por.variables} igrejaId={igrejaId} />}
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
        <Acao titulo={aberto ? 'Fechar' : 'Usar num encontro'} rotulo={aberto ? 'Fechar os encontros' : `Usar num encontro: ${nome}`}
          aoTocar={() => { usar.reset(); setTrocar(null); setAberto((a) => !a); }} />
        {aberto && <Datas encontros={encontros} aoEscolher={(c) => { if (usar.isPending) return; if (c.repertorio.length > 0) setTrocar(c); else usar.mutate(c); }} />}
      </Fila>
      {trocar && (
        <>
          <Texto>{`${rotulo(trocar)} já tem ${trocar.repertorio.length === 1 ? '1 música' : `${trocar.repertorio.length} músicas`}: ${trocar.repertorio.map((i) => i.titulo).join(', ')}.`}</Texto>
          <Botao secundario titulo="Trocar por este repertório" onPress={() => usar.mutate(trocar)} carregando={usar.isPending} />
        </>
      )}
      {usar.isError && <Aviso>{usar.error.message}</Aviso>}
      {usar.isSuccess && <Pronto frase={`Pronto, está em ${rotulo(usar.variables)}.`} culto={usar.variables} igrejaId={igrejaId} />}
    </View>
  );
}
