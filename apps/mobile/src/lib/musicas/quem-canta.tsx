import type { Musica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { fraseDoTom } from '../ensino/extensao';
import { Acao } from './campos-musica';
import { useTonsPorVoz } from './tom-por-voz';

/** Escolhe quem canta a música. Se a pessoa já cantou esta, o tom dela entra junto. */
export function QuemCanta({ igrejaId, token, musicaId, versaoId, titulo, valor, tom, tons, aoMudar }: {
  igrejaId: string; token: string; musicaId: string; versaoId: string | null; titulo: string; valor: string | null; tom: string; tons: NonNullable<Musica['tons']>;
  aoMudar: (cantaId: string | null, tom?: string) => void;
}) {
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const [aberto, setAberto] = useState(false);
  const [todos, setTodos] = useState(false);
  const lista = membros.data?.itens ?? [];
  const nome = (id: string) => lista.find((m) => m.id === id)?.nome.split(' ')[0] ?? 'alguém';
  const tomDe = (id: string) => tons.find((t) => t.membroId === id)?.tom;
  // Quem marcou voz ou já cantou esta música vem antes; sem ninguém assim, mostra a igreja toda.
  const cantam = lista.filter((m) => m.instrumentos.includes('voz') || m.id === valor || tomDe(m.id));
  const mostrar = todos || cantam.length === 0 ? lista : cantam;
  const pelaVoz = useTonsPorVoz(token, igrejaId, musicaId, versaoId, !!valor).data?.itens.find((t) => t.membroId === valor);
  const lembrado = valor ? tomDe(valor) : undefined;

  return (
    // Só o botão cabe ao lado do tom; com algo a mais para mostrar, ocupa a linha toda.
    <View style={[{ gap: espaco.p }, (aberto || !!(valor && (pelaVoz || (lembrado && lembrado !== tom)))) && { width: '100%' }]}>
      <Acao titulo={valor ? `Canta: ${nome(valor)}` : 'Quem canta?'} rotulo={`${valor ? `Canta: ${nome(valor)}` : 'Quem canta?'} (${titulo})`} aoTocar={() => setAberto((a) => !a)} />
      {aberto && (
        <>
          <Pilulas opcoes={mostrar.map((m) => ({ valor: m.id, rotulo: tomDe(m.id) ? `${m.nome} (${tomDe(m.id)})` : m.nome }))} valor={valor}
            aoEscolher={(id) => { aoMudar(id === valor ? null : id, id === valor ? undefined : tomDe(id)); setAberto(false); }} />
          {mostrar.length < lista.length && <Acao titulo="Mostrar a igreja toda" aoTocar={() => setTodos(true)} />}
        </>
      )}
      {valor && lembrado && lembrado !== tom && <Texto suave>{`${nome(valor)} cantou em ${lembrado} da última vez.`}</Texto>}
      {valor && pelaVoz && <Texto suave>{fraseDoTom(nome(valor), pelaVoz, tom)}</Texto>}
      {valor && pelaVoz && pelaVoz.tom !== tom && (
        <View style={{ flexDirection: 'row' }}><Acao titulo={`Usar ${pelaVoz.tom}`} rotulo={`Usar ${pelaVoz.tom} (${titulo})`} aoTocar={() => aoMudar(valor, pelaVoz.tom)} /></View>
      )}
    </View>
  );
}
