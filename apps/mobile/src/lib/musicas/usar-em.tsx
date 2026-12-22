import type { Culto, Repertorio } from '@mgb/contratos';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { Botao } from '@/lib/campos';
import { Texto } from '@/lib/componentes';
import { dataBonita } from '@/lib/datas';
import { nomeDoEvento } from '@/lib/evento';
import { paraEnviar, paraRascunho } from '@/lib/repertorio';
import { espaco } from '@/lib/tema';
import { Acao, Aviso, Fila } from './campos-musica';

const rotulo = (c: Culto) => `${dataBonita(c.data)}${c.tipo === 'culto' ? '' : ` (${nomeDoEvento(c)})`}`;

/** Leva o repertório inteiro para um dos próximos encontros. Se ele já tem músicas, pergunta antes de trocar. */
export function UsarEm({ repertorio, encontros, igrejaId, token }: { repertorio: Repertorio; encontros: Culto[]; igrejaId: string; token: string }) {
  const router = useRouter();
  const cliente = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const [quantos, setQuantos] = useState(6);
  const [trocar, setTrocar] = useState<Culto | null>(null);
  const usar = useMutation({
    mutationFn: (c: Culto) => api.definirRepertorio(token, igrejaId, c.id, paraEnviar(paraRascunho(repertorio.itens))),
    onSuccess: () => {
      setAberto(false);
      setTrocar(null);
      for (const chave of ['repertorios', 'cultos', 'musicas-igreja', 'musica', 'minhas-ministracoes']) void cliente.invalidateQueries({ queryKey: [chave, igrejaId] });
    },
  });
  if (repertorio.itens.length === 0 || encontros.length === 0) return null;
  const nome = repertorio.cultoData ? dataBonita(repertorio.cultoData) : repertorio.nome;

  return (
    <View style={{ gap: espaco.p }}>
      <Fila>
        <Acao titulo={aberto ? 'Fechar' : 'Usar num encontro'} rotulo={aberto ? 'Fechar os encontros' : `Usar num encontro: ${nome}`}
          aoTocar={() => { usar.reset(); setTrocar(null); setAberto((a) => !a); }} />
        {aberto && encontros.slice(0, quantos).map((c) => (
          <Acao key={c.id} titulo={rotulo(c)} aoTocar={() => { if (usar.isPending) return; if (c.repertorio.length > 0) setTrocar(c); else usar.mutate(c); }} />
        ))}
        {aberto && encontros.length > quantos && <Acao titulo="Mais datas" aoTocar={() => setQuantos((q) => q + 8)} />}
      </Fila>
      {trocar && (
        <>
          <Texto>{`${rotulo(trocar)} já tem ${trocar.repertorio.length === 1 ? '1 música' : `${trocar.repertorio.length} músicas`}: ${trocar.repertorio.map((i) => i.titulo).join(', ')}.`}</Texto>
          <Botao secundario titulo="Trocar por este repertório" onPress={() => usar.mutate(trocar)} carregando={usar.isPending} />
        </>
      )}
      {usar.isError && <Aviso>{usar.error.message}</Aviso>}
      {usar.isSuccess && (
        <>
          <Texto>{`Pronto, está em ${rotulo(usar.variables)}.`}</Texto>
          <Fila><Acao titulo="Abrir o encontro" aoTocar={() => router.push({ pathname: '/culto/[id]', params: { id: usar.variables.id, igrejaId } })} /></Fila>
        </>
      )}
    </View>
  );
}
