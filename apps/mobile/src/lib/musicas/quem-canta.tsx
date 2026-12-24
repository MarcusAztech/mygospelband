import { tr } from '@/lib/idioma';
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
import { aoMudarQuemCanta, tomDaPessoa } from './versao-de-quem-canta';

/** Escolhe quem canta a música. A versão com o nome da pessoa e o tom dela entram junto. */
export function QuemCanta({ igrejaId, token, musicaId, versaoId, titulo, valor, tom, musica, aoMudar }: {
  igrejaId: string; token: string; musicaId: string; versaoId: string | null; titulo: string; valor: string | null; tom: string; musica: Musica | undefined;
  aoMudar: (novo: { cantaId: string | null; versaoId?: string | null; tom?: string }) => void;
}) {
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token, igrejaId) });
  const [aberto, setAberto] = useState(false);
  const [todos, setTodos] = useState(false);
  const lista = membros.data?.itens ?? [];
  const nome = (id: string) => lista.find((m) => m.id === id)?.nome.split(' ')[0] ?? tr('alguém');
  const cantor = (id: string | null) => lista.find((m) => m.id === id) ?? null;
  const tomDe = (id: string) => { const c = cantor(id); return c ? tomDaPessoa(musica, c) : undefined; };
  // Quem marcou voz ou já cantou esta música vem antes; sem ninguém assim, mostra a igreja toda.
  const cantam = lista.filter((m) => m.instrumentos.includes('voz') || m.id === valor || tomDe(m.id));
  const mostrar = todos || cantam.length === 0 ? lista : cantam;
  const daIgreja = musica?.versoes.find((v) => v.id === versaoId && v.daIgreja)?.id ?? null;
  const pelaVoz = useTonsPorVoz(token, igrejaId, musicaId, daIgreja, !!valor).data?.itens.find((t) => t.membroId === valor);
  const lembrado = valor ? musica?.tons?.find((t) => t.membroId === valor)?.tom : undefined;
  const escolher = (id: string | null) => aoMudar({ cantaId: id, ...aoMudarQuemCanta({ versaoId, tom }, musica, cantor(valor), cantor(id)) });

  return (
    // Só o botão cabe ao lado do tom; com algo a mais para mostrar, ocupa a linha toda.
    <View style={[{ gap: espaco.p }, (aberto || !!(valor && (pelaVoz || (lembrado && lembrado !== tom)))) && { width: '100%' }]}>
      <Acao titulo={valor ? tr('Canta: {0}', nome(valor)) : tr('Quem canta?')} rotulo={`${valor ? tr('Canta: {0}', nome(valor)) : tr('Quem canta?')} (${titulo})`} aoTocar={() => setAberto((a) => !a)} />
      {aberto && (
        <>
          <Pilulas opcoes={mostrar.map((m) => ({ valor: m.id, rotulo: tomDe(m.id) ? `${m.nome} (${tomDe(m.id)})` : m.nome }))} valor={valor}
            aoEscolher={(id) => { escolher(id === valor ? null : id); setAberto(false); }} />
          {mostrar.length < lista.length && <Acao titulo={tr('Mostrar a igreja toda')} aoTocar={() => setTodos(true)} />}
        </>
      )}
      {valor && lembrado && lembrado !== tom && <Texto suave>{tr('{0} cantou em {1} da última vez.', nome(valor), lembrado)}</Texto>}
      {valor && pelaVoz && <Texto suave>{fraseDoTom(nome(valor), pelaVoz, tom)}</Texto>}
      {valor && pelaVoz && pelaVoz.tom !== tom && (
        <View style={{ flexDirection: 'row' }}><Acao titulo={tr('Usar {0}', pelaVoz.tom)} rotulo={tr('Usar {0} ({1})', pelaVoz.tom, titulo)} aoTocar={() => aoMudar({ cantaId: valor, tom: pelaVoz.tom })} /></View>
      )}
    </View>
  );
}
