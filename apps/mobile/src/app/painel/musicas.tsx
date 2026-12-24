import { tr } from '@/lib/idioma';
import type { Musica } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { api } from '@/lib/api';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Texto } from '@/lib/componentes';
import { dia, musicasDaPlanilha } from '@/lib/musicas/planilha';
import { tabelaDeMusicas, type OrdemMusicas } from '@/lib/painel/dados';
import { LinkDaTabela, Tabela, TelaPainel, usePainel } from '@/lib/painel/pecas';
import { Pilulas } from '@/lib/pilulas';
import { cores } from '@/lib/tema';

const PAGINA = 50;
const ORIGEM = { nosso: tr('Nosso'), comunidade: tr('Da comunidade'), igreja: tr('Da igreja') } as const;
const versao = (m: Musica) => m.versoes.find((v) => v.daIgreja) ?? m.versoes[0];

/** As músicas numa tabela, para ver de uma vez tom, quanto tocou e há quanto tempo. */
export default function PainelMusicas() {
  const router = useRouter();
  const { token, igrejaId, pronto } = usePainel();
  const [busca, setBusca] = useState('');
  const [quais, setQuais] = useState<'igreja' | 'todas'>('igreja');
  const [ordem, setOrdem] = useState<OrdemMusicas>('titulo');
  const [mostrar, setMostrar] = useState(PAGINA);
  const musicas = useQuery({ queryKey: ['musicas-igreja', igrejaId], queryFn: () => api.musicasDaIgreja(token!, igrejaId!), enabled: pronto });
  const linhas = useMemo(() => {
    const todas = musicas.data?.itens ?? [];
    return tabelaDeMusicas(quais === 'igreja' ? musicasDaPlanilha(todas) : todas, busca, ordem);
  }, [musicas.data, quais, busca, ordem]);
  const ir = (pathname: '/musica-nova' | '/musicas-lista') => router.push({ pathname, params: { igrejaId: igrejaId! } });

  return (
    <TelaPainel titulo={tr('Músicas')} subtitulo={musicas.data ? tr('{0} {1} na lista', linhas.length, linhas.length === 1 ? tr('música') : tr('músicas')) : undefined} acoes={(
      <>
        <Botao secundario titulo={tr('Colar uma lista')} onPress={() => ir('/musicas-lista')} />
        <Botao titulo={tr('Cadastrar música')} onPress={() => ir('/musica-nova')} />
      </>
    )}>
      <Cartao>
        <Campo value={busca} onChangeText={(t) => { setBusca(t); setMostrar(PAGINA); }} placeholder={tr('Buscar por título, autor ou intérprete')} accessibilityLabel={tr('Buscar músicas')} />
        <Pilulas opcoes={[{ valor: 'igreja', rotulo: tr('Que a igreja usa') }, { valor: 'todas', rotulo: tr('Todas') }]} valor={quais} aoEscolher={setQuais} />
        <Pilulas opcoes={[{ valor: 'titulo', rotulo: tr('Por título') }, { valor: 'mais', rotulo: tr('Mais tocadas') }, { valor: 'parada', rotulo: tr('Paradas há mais tempo') }]}
          valor={ordem} aoEscolher={setOrdem} />
        {musicas.isPending && <ActivityIndicator color={cores.primaria} />}
        {musicas.isError && <Texto>{musicas.error.message}</Texto>}
        {musicas.data && linhas.length === 0 && <Texto suave>{busca ? tr('Nenhuma música com esse nome.') : tr('A igreja ainda não tem músicas. Cadastre uma ou cole a lista que vocês já usam.')}</Texto>}
        {linhas.length > 0 && (
          <Tabela nome={tr('Músicas')} linhas={linhas.slice(0, mostrar)} chave={(m) => m.id} larguraMinima={860} colunas={[
            { titulo: tr('Música'), peso: 2.2, celula: (m) => (
              <LinkDaTabela titulo={m.titulo} detalhe={versao(m)?.interprete || m.autores.join(', ')}
                aoAbrir={() => router.push({ pathname: '/musica/[id]', params: { id: m.id, igrejaId: igrejaId! } })} />
            ) },
            { titulo: tr('Origem'), peso: 1.2, celula: (m) => <Etiqueta tom={m.camada === 'igreja' ? 'marca' : 'neutro'}>{ORIGEM[m.camada]}</Etiqueta> },
            { titulo: tr('Tom'), peso: 0.6, celula: (m) => <Texto>{versao(m)?.tom ?? m.tomOriginal ?? '–'}</Texto> },
            { titulo: tr('BPM'), peso: 0.6, aDireita: true, celula: (m) => <Texto>{String(versao(m)?.bpm ?? m.bpm ?? '–')}</Texto> },
            { titulo: tr('Em 6 meses'), aDireita: true, celula: (m) => <Texto>{`${m.uso?.vezesRecentes ?? 0}×`}</Texto> },
            { titulo: tr('Última vez'), aDireita: true, celula: (m) => <Texto suave={!m.uso?.ultimaVez}>{m.uso?.ultimaVez ? dia(m.uso.ultimaVez) : tr('Nunca')}</Texto> },
            { titulo: tr('Próxima'), aDireita: true, celula: (m) => <Texto suave={!m.uso?.proximaVez}>{m.uso?.proximaVez ? dia(m.uso.proximaVez) : '–'}</Texto> },
          ]} />
        )}
        {linhas.length > mostrar && <Botao secundario titulo={tr('Mostrar mais ({0})', linhas.length - mostrar)} onPress={() => setMostrar((n) => n + PAGINA)} />}
      </Cartao>
    </TelaPainel>
  );
}
