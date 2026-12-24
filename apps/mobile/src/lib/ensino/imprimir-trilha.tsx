import { tr } from '@/lib/idioma';
import type { Trilha } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Acao, Aviso, Fila } from '../musicas/campos-musica';
import { ABA_BLOQUEADA, abrirFolha } from '../musicas/imprimir';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { apostila, type TrilhaParaImprimir } from './folha-da-aula';

const TUDO = 'tudo';

/** A trilha, ou um módulo dela, no papel: para a turma estudar ou para um professor revisar. Só no navegador. */
export function ImprimirTrilha({ trilha }: { trilha: Trilha }) {
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [parte, setParte] = useState(trilha.modulos[0]!.id);
  const [para, setPara] = useState<'estudar' | 'revisar'>('estudar');
  const [bloqueada, setBloqueada] = useState(false);
  // A busca vem antes do botão de abrir: o navegador só deixa abrir a aba no toque.
  const juntar = useMutation({
    networkMode: 'always',
    mutationFn: async (qual: string): Promise<TrilhaParaImprimir> => {
      const modulos: TrilhaParaImprimir['modulos'] = [];
      // Uma de cada vez, para não pesar no servidor; o que já foi aberto vem da memória.
      for (const m of trilha.modulos.filter((x) => qual === TUDO || x.id === qual)) {
        const aulas = [];
        for (const { id } of m.aulas) aulas.push(await cliente.ensureQueryData({ queryKey: ['aula', id], queryFn: () => api.aula(id) }));
        modulos.push({ titulo: m.titulo, aulas });
      }
      return { titulo: trilha.titulo, modulos };
    },
  });
  if (Platform.OS !== 'web') return null;
  if (!aberto) return <Fila><Acao titulo={tr('Imprimir as aulas')} rotulo={tr('Imprimir as aulas de {0}', trilha.titulo)} aoTocar={() => setAberto(true)} /></Fila>;
  const pronta = juntar.data;
  return (
    <View style={{ gap: espaco.p }}>
      <Fila><Acao titulo={tr('Fechar a impressão')} aoTocar={() => { setAberto(false); juntar.reset(); }} /></Fila>
      <Pilulas valor={parte} aoEscolher={(v) => { setParte(v); juntar.reset(); }} opcoes={[...trilha.modulos.map((m) => ({ valor: m.id, rotulo: m.titulo })), { valor: TUDO, rotulo: tr('Trilha inteira') }]} />
      <Pilulas valor={para} aoEscolher={setPara} opcoes={[{ valor: 'estudar', rotulo: tr('Para estudar') }, { valor: 'revisar', rotulo: tr('Para um professor revisar') }]} />
      {para === 'revisar' && <Texto suave>{tr('Cada aula sai com um espaço para o professor dizer se está certa e o que mudar.')}</Texto>}
      {pronta
        ? <Botao titulo={tr('Abrir para imprimir')} onPress={() => setBloqueada(!abrirFolha(apostila(pronta, para === 'revisar')))} />
        : <Botao secundario titulo={tr('Juntar as aulas')} carregando={juntar.isPending} onPress={() => juntar.mutate(parte)} />}
      {juntar.isError && <Aviso>{tr('Não consegui juntar as aulas. {0}', juntar.error.message)}</Aviso>}
      {bloqueada && <Aviso>{ABA_BLOQUEADA}</Aviso>}
    </View>
  );
}
