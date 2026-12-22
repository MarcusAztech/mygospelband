import type { ExtremosMelodia, VersaoMusica } from '@mgb/contratos';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { AcharNota } from '../ensino/achar-nota';
import { extremosIniciais, fraseDoTom, nomeComOitava } from '../ensino/extensao';
import { espaco } from '../tema';
import { Acao, Aviso } from './campos-musica';

export const useTonsPorVoz = (token: string, igrejaId: string, musicaId: string, versaoId: string | null, ligado = true) => useQuery({
  queryKey: ['tons-por-voz', igrejaId, musicaId, versaoId], queryFn: () => api.tonsPorVoz(token, igrejaId, musicaId, versaoId!), enabled: ligado && !!versaoId,
});

/** Na versão da igreja: os extremos da melodia e o tom que serve a cada cantor. */
export function TomPorVoz({ versao, musicaId, token, igrejaId }: { versao: VersaoMusica; musicaId: string; token: string; igrejaId: string }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState(false);
  const tons = useTonsPorVoz(token, igrejaId, musicaId, versao.id, aberto);
  const { melodia, itens } = tons.data ?? { melodia: null, itens: [] };

  if (!aberto) return <View style={{ flexDirection: 'row' }}><Acao titulo="Tom para cada voz" aoTocar={() => setAberto(true)} /></View>;
  return (
    <View style={{ gap: espaco.p }}>
      <Texto forte>Tom para cada voz</Texto>
      {tons.isError && <Aviso>{`Não consegui carregar. ${tons.error.message}`}</Aviso>}
      {!versao.tom && !melodia && <Texto suave>Indique primeiro o tom desta versão, em Editar.</Texto>}
      {tons.data && (editando || (!melodia && versao.tom)) ? (
        <EditarMelodia melodia={melodia} tom={versao.tom ?? melodia!.tom} fechar={melodia ? () => setEditando(false) : undefined}
          salvar={async (m) => { await api.definirMelodia(token, igrejaId, musicaId, versao.id, m); setEditando(false); }} />
      ) : melodia && (
        <>
          <Texto suave>{`Em ${melodia.tom}, a melodia vai do ${nomeComOitava(melodia.grave)} ao ${nomeComOitava(melodia.aguda)}.`}</Texto>
          {itens.map((i) => <Texto key={i.membroId}>{fraseDoTom(i.nome.split(' ')[0]!, i, versao.tom ?? melodia.tom)}</Texto>)}
          {itens.length === 0 && <Texto>Ninguém da igreja mediu a voz ainda. Cada pessoa mede a sua no Perfil.</Texto>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: espaco.p }}>
            <Acao titulo="Corrigir a melodia" aoTocar={() => setEditando(true)} />
            <Acao titulo="Medir a minha voz" aoTocar={() => router.push('/minha-voz')} />
          </View>
        </>
      )}
    </View>
  );
}

function EditarMelodia({ melodia, tom, salvar, fechar }: {
  melodia: ExtremosMelodia | null; tom: string; salvar: (m: ExtremosMelodia) => Promise<void>; fechar?: () => void;
}) {
  const cliente = useQueryClient();
  // Se a versão mudou de tom, as notas antigas não valem mais: começa de novo.
  const aproveita = melodia?.tom === tom ? melodia : null;
  const [grave, setGrave] = useState(aproveita?.grave ?? null);
  const [aguda, setAguda] = useState(aproveita?.aguda ?? null);
  const inicio = extremosIniciais(tom);
  const guardar = useMutation({
    mutationFn: salvar, onSuccess: () => cliente.invalidateQueries({ queryKey: ['tons-por-voz'] }),
  });
  const trocadas = grave !== null && aguda !== null && aguda <= grave;
  return (
    <View style={{ gap: espaco.m }}>
      <Texto suave>{`Cante, em ${tom}, só a nota mais grave e a mais aguda da melodia, ou ache as duas nos botões. Pode ser na sua oitava.`}</Texto>
      <AcharNota rotulo="Nota mais grave da melodia" lado="grave" valor={grave} inicial={inicio.grave} aoMudar={setGrave} />
      <AcharNota rotulo="Nota mais aguda da melodia" lado="aguda" valor={aguda} inicial={inicio.aguda} aoMudar={setAguda} />
      {trocadas && <Aviso>A nota mais aguda precisa ficar acima da mais grave.</Aviso>}
      {guardar.isError && <Aviso>{`Não consegui guardar. ${guardar.error.message}`}</Aviso>}
      <Botao titulo="Guardar a melodia" onPress={() => guardar.mutate({ grave: grave!, aguda: aguda!, tom })} carregando={guardar.isPending}
        desabilitado={grave === null || aguda === null || trocadas} />
      {fechar && <Acao titulo="Cancelar" aoTocar={fechar} />}
    </View>
  );
}
