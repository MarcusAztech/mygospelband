import { TEMAS, type Musica, type Tema } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { Acao, Aviso, Fila, Rotulo } from './campos-musica';
import { NOME_TEMA } from './dados';
import { epocaDe } from './epoca';
import { sugerirLista, type Escolhida } from './sugerir-lista';
import { MAXIMO_MOMENTOS, sugerirPelosMomentos } from './sugerir-momentos';
import { useMomentos } from './usar-momentos';

/** Painel que completa o repertório. As músicas que a pessoa pôs na lista não saem. */
export function PainelSugerir({ data, igrejaId, token, naLista, aoSugerir }: {
  data: string; igrejaId: string; token: string; naLista: string[];
  /** Tira as da sugestão anterior e põe as novas no fim. */
  aoSugerir: (tirar: string[], por: Musica[]) => void;
}) {
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const [quantas, setQuantas] = useState('5');
  const [tema, setTema] = useState<Tema | null>(null);
  const [vez, setVez] = useState(0);
  const [ultima, setUltima] = useState<Escolhida[] | null>(null);
  const [momentos, setMomentos] = useMomentos(igrejaId);
  // Quem já montou a ordem do culto uma vez volta direto para ela.
  const [porMomento, setPorMomento] = useState(momentos.length > 0);
  const [semMusica, setSemMusica] = useState<Tema[]>([]);
  const todas = musicas.data?.itens ?? [];
  const temas = TEMAS.filter((t) => todas.some((m) => m.temas.includes(t)));
  const dasSugeridas = (ultima ?? []).map((e) => e.musica.id);
  const daPessoa = naLista.filter((id) => !dasSugeridas.includes(id));

  function sugerir() {
    const vagas = porMomento ? sugerirPelosMomentos(todas, { data: new Date(data), momentos, jaTem: daPessoa, vez }) : [];
    const escolhidas = porMomento ? vagas.flatMap((v) => (v.escolhida ? [v.escolhida] : []))
      : sugerirLista(todas, { data: new Date(data), quantas: Number(quantas), tema, jaTem: daPessoa, vez });
    setSemMusica([...new Set(vagas.filter((v) => !v.escolhida).map((v) => v.momento))]);
    aoSugerir(dasSugeridas, escolhidas.map((e) => e.musica));
    setUltima(escolhidas);
    setVez((v) => v + 1);
  }
  const recomecar = () => setVez(0);
  const epoca = epocaDe(new Date(data));
  const mudarMomentos = (m: Tema[]) => { setMomentos(m); recomecar(); };
  const cheia = !porMomento && daPessoa.length >= Number(quantas);

  return (
    <View style={{ gap: espaco.p }}>
      {temas.length > 0 && (
        <Pilulas opcoes={[{ valor: 'livre' as const, rotulo: 'Por quantidade' }, { valor: 'momentos' as const, rotulo: 'Por momentos' }]} valor={porMomento ? 'momentos' : 'livre'}
          aoEscolher={(v) => { setPorMomento(v === 'momentos'); recomecar(); }} />
      )}
      {porMomento && (
        <>
          <Texto suave>Toque nos momentos na ordem em que o culto acontece. Cada um pede uma música, e dá para repetir. Fica lembrado neste aparelho.</Texto>
          {momentos.length > 0 && (
            <Fila>
              {momentos.map((t, n) => <Acao key={`${t}-${n}`} titulo={`${n + 1}. ${NOME_TEMA[t]} ✕`} rotulo={`Tirar ${NOME_TEMA[t]}, momento ${n + 1}`} aoTocar={() => mudarMomentos(momentos.filter((_, k) => k !== n))} />)}
            </Fila>
          )}
          {momentos.length < MAXIMO_MOMENTOS && (
            <>
              <Rotulo>{momentos.length === 0 ? 'O culto começa com' : 'Depois vem'}</Rotulo>
              <Pilulas opcoes={temas.map((t) => ({ valor: t, rotulo: NOME_TEMA[t] }))} valor={null} aoEscolher={(t) => mudarMomentos([...momentos, t])} />
            </>
          )}
        </>
      )}
      {!porMomento && <Rotulo>Quantas músicas no culto</Rotulo>}
      {!porMomento && <Pilulas opcoes={['3', '4', '5', '6', '7'].map((n) => ({ valor: n, rotulo: n }))} valor={quantas} aoEscolher={(n) => { setQuantas(n); recomecar(); }} />}
      {!porMomento && temas.length > 0 && (
        <>
          <Rotulo>Tema, se quiser</Rotulo>
          <Pilulas opcoes={temas.map((t) => ({ valor: t, rotulo: NOME_TEMA[t] }))} valor={tema} aoEscolher={(t) => { setTema(t === tema ? null : t); recomecar(); }} />
        </>
      )}
      {epoca && musicas.data && !tema && !porMomento && (
        <Texto suave>{temas.includes(epoca.tema)
          ? `Este culto é perto d${epoca.nome}: as músicas marcadas como ${NOME_TEMA[epoca.tema]} têm preferência.`
          : `Este culto é perto d${epoca.nome}, mas nenhuma música está marcada como ${NOME_TEMA[epoca.tema]}. Dá para marcar várias de uma vez em Músicas, Momentos do culto.`}</Texto>
      )}
      {musicas.isError && <Aviso>Não consegui carregar as músicas.</Aviso>}
      {cheia && <Texto suave>{`A lista já tem ${daPessoa.length} ${daPessoa.length === 1 ? 'música' : 'músicas'}. Aumente a quantidade para completar.`}</Texto>}
      <Botao secundario titulo={ultima ? 'Outra sugestão' : 'Sugerir'} onPress={sugerir} desabilitado={!musicas.data || cheia || (porMomento && momentos.length === 0)} />
      {ultima && (ultima.length === 0 && semMusica.length === 0
        ? <Texto suave>{porMomento ? 'As músicas da lista já cobrem todos os momentos.' : 'Não achei música da igreja para completar a lista.'}</Texto>
        : (
          <>
            {ultima.map((e) => <Texto key={e.musica.id} suave>{`${e.musica.titulo}: ${e.motivo[0]!.toLowerCase()}${e.motivo.slice(1)}`}</Texto>)}
            {semMusica.length > 0 && <Texto suave>{`Faltou música livre para: ${semMusica.map((t) => NOME_TEMA[t]).join(', ')}. Dá para marcar os momentos de várias músicas em Músicas.`}</Texto>}
            {!porMomento && daPessoa.length + ultima.length < Number(quantas) && <Texto suave>Não há mais músicas da igreja para completar.</Texto>}
            <Texto suave>{porMomento ? 'Estão na ordem do culto, depois das que você já tinha posto. ' : 'As animadas vêm primeiro e as calmas no fim. '}Ajuste como quiser: só vale depois de salvar.</Texto>
          </>
        ))}
    </View>
  );
}
