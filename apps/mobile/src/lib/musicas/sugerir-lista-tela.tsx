import { tr } from '@/lib/idioma';
import { TEMAS, type Musica, type Tema } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '../api';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { Aviso, Rotulo } from './campos-musica';
import { NOME_TEMA } from './dados';
import { epocaDe } from './epoca';
import { sugerirLista, type Escolhida } from './sugerir-lista';
import { OrdemDosMomentos } from './ordem-dos-momentos';
import { sugerirPelosMomentos } from './sugerir-momentos';
import { useMomentos } from './usar-momentos';

/** Painel que completa o repertório. As músicas que a pessoa pôs na lista não saem. */
export function PainelSugerir({ data, igrejaId, token, naLista, aoSugerir }: {
  /** Nula num repertório pronto, que serve para qualquer dia. */
  data: string | null; igrejaId: string; token: string; naLista: string[];
  /** Tira as da sugestão anterior e põe as novas no fim. */
  aoSugerir: (tirar: string[], por: Musica[]) => void;
}) {
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token, igrejaId) });
  const [quantas, setQuantas] = useState('5');
  const [tema, setTema] = useState<Tema | null>(null);
  const [agora] = useState(() => new Date());
  const quando = data ? new Date(data) : agora;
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
    const vagas = porMomento ? sugerirPelosMomentos(todas, { data: quando, momentos, jaTem: daPessoa, vez }) : [];
    const escolhidas = porMomento ? vagas.flatMap((v) => (v.escolhida ? [v.escolhida] : []))
      : sugerirLista(todas, { data: quando, quantas: Number(quantas), tema, jaTem: daPessoa, vez });
    setSemMusica([...new Set(vagas.filter((v) => !v.escolhida).map((v) => v.momento))]);
    aoSugerir(dasSugeridas, escolhidas.map((e) => e.musica));
    setUltima(escolhidas);
    setVez((v) => v + 1);
  }
  const recomecar = () => setVez(0);
  const epoca = data ? epocaDe(quando) : null;
  const mudarMomentos = (m: Tema[]) => { setMomentos(m); recomecar(); };
  const cheia = !porMomento && daPessoa.length >= Number(quantas);

  return (
    <View style={{ gap: espaco.p }}>
      {temas.length > 0 && (
        <Pilulas opcoes={[{ valor: 'livre' as const, rotulo: tr('Por quantidade') }, { valor: 'momentos' as const, rotulo: tr('Por momentos') }]} valor={porMomento ? 'momentos' : 'livre'}
          aoEscolher={(v) => { setPorMomento(v === 'momentos'); recomecar(); }} />
      )}
      {porMomento && <OrdemDosMomentos momentos={momentos} temas={temas} aoMudar={mudarMomentos} />}
      {!porMomento && <Rotulo>{tr('Quantas músicas no culto')}</Rotulo>}
      {!porMomento && <Pilulas opcoes={['3', '4', '5', '6', '7'].map((n) => ({ valor: n, rotulo: n }))} valor={quantas} aoEscolher={(n) => { setQuantas(n); recomecar(); }} />}
      {!porMomento && temas.length > 0 && (
        <>
          <Rotulo>{tr('Tema, se quiser')}</Rotulo>
          <Pilulas opcoes={temas.map((t) => ({ valor: t, rotulo: NOME_TEMA[t] }))} valor={tema} aoEscolher={(t) => { setTema(t === tema ? null : t); recomecar(); }} />
        </>
      )}
      {epoca && musicas.data && !tema && !porMomento && (
        <Texto suave>{temas.includes(epoca.tema)
          ? tr('Este culto é perto d{0}: as músicas marcadas como {1} têm preferência.', epoca.nome, NOME_TEMA[epoca.tema])
          : tr('Este culto é perto d{0}, mas nenhuma música está marcada como {1}. Dá para marcar várias de uma vez em Músicas, Momentos do culto.', epoca.nome, NOME_TEMA[epoca.tema])}</Texto>
      )}
      {musicas.isError && <Aviso>{tr('Não consegui carregar as músicas.')}</Aviso>}
      {cheia && <Texto suave>{tr('A lista já tem {0} {1}. Aumente a quantidade para completar.', daPessoa.length, daPessoa.length === 1 ? tr('música') : tr('músicas'))}</Texto>}
      <Botao secundario titulo={ultima ? tr('Outra sugestão') : tr('Sugerir')} onPress={sugerir} desabilitado={!musicas.data || cheia || (porMomento && momentos.length === 0)} />
      {ultima && (ultima.length === 0 && semMusica.length === 0
        ? <Texto suave>{porMomento ? tr('As músicas da lista já cobrem todos os momentos.') : tr('Não achei música da igreja para completar a lista.')}</Texto>
        : (
          <>
            {ultima.map((e) => <Texto key={e.musica.id} suave>{`${e.musica.titulo}: ${e.motivo[0]!.toLowerCase()}${e.motivo.slice(1)}`}</Texto>)}
            {semMusica.length > 0 && <Texto suave>{tr('Faltou música livre para: {0}. Dá para marcar os momentos de várias músicas em Músicas.', semMusica.map((t) => NOME_TEMA[t]).join(', '))}</Texto>}
            {!porMomento && daPessoa.length + ultima.length < Number(quantas) && <Texto suave>{tr('Não há mais músicas da igreja para completar.')}</Texto>}
            <Texto suave>{tr('{0}Ajuste como quiser: só vale depois de salvar.', porMomento ? tr('Estão na ordem do culto, depois das que você já tinha posto. ') : tr('As animadas vêm primeiro e as calmas no fim. '))}</Texto>
          </>
        ))}
    </View>
  );
}
