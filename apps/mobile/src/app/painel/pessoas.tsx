import { tr } from '@/lib/idioma';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { api } from '@/lib/api';
import { Avatar } from '@/lib/avatar';
import { Botao, Campo } from '@/lib/campos';
import { Cartao, Etiqueta, Texto } from '@/lib/componentes';
import { Convidar } from '@/lib/igreja-acoes';
import { FUNCAO_DO_INSTRUMENTO } from '@/lib/ministerio/cores';
import { tabelaDePessoas, type OrdemPessoas } from '@/lib/painel/dados';
import { diaMes, LinkDaTabela, Tabela, TelaPainel, usePainel } from '@/lib/painel/pecas';
import { ehGestao, NOME_PAPEL } from '@/lib/papeis';
import { Pilulas } from '@/lib/pilulas';
import { cores, espaco } from '@/lib/tema';

const DIAS = 90;

/** Todo mundo da igreja numa tabela: em que ministério está, o que toca e quanto tocou. */
export default function PainelPessoas() {
  const router = useRouter();
  const { token, igrejaId, igreja, pronto } = usePainel();
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<OrdemPessoas>('nome');
  const [convidando, setConvidando] = useState(false);
  const membros = useQuery({ queryKey: ['membros', igrejaId], queryFn: () => api.membros(token!, igrejaId!), enabled: pronto });
  const ministerios = useQuery({ queryKey: ['ministerios', igrejaId], queryFn: () => api.ministerios(token!, igrejaId!), enabled: pronto });
  const relatorio = useQuery({ queryKey: ['painel-relatorio-escala', igrejaId, DIAS], queryFn: () => api.relatorioEscala(token!, igrejaId!, DIAS), enabled: pronto });
  const linhas = tabelaDePessoas(membros.data?.itens ?? [], ministerios.data?.itens ?? [], relatorio.data, busca, ordem);
  const total = membros.data?.itens.length;

  return (
    <TelaPainel titulo={tr('Pessoas')} subtitulo={total === undefined ? igreja?.nome : tr('{0} {1} na {2}', total, total === 1 ? tr('pessoa') : tr('pessoas'), igreja?.nome)} acoes={(
      <>
        <Botao secundario titulo={tr('Mudar papéis')} onPress={() => router.push({ pathname: '/membros', params: { igrejaId: igrejaId! } })} />
        <Botao titulo={convidando ? tr('Fechar convite') : tr('Convidar')} onPress={() => setConvidando((v) => !v)} />
      </>
    )}>
      {convidando && pronto && <Convidar token={token!} igrejaId={igrejaId!} igrejaNome={igreja!.nome} />}
      <Cartao>
        <Campo value={busca} onChangeText={setBusca} placeholder={tr('Buscar por nome ou ministério')} accessibilityLabel={tr('Buscar pessoas')} />
        <Pilulas opcoes={[{ valor: 'nome', rotulo: tr('Por nome') }, { valor: 'mais', rotulo: tr('Quem tocou mais') }, { valor: 'menos', rotulo: tr('Quem tocou menos') }]}
          valor={ordem} aoEscolher={setOrdem} />
        {membros.isPending && <ActivityIndicator color={cores.primaria} />}
        {[membros, ministerios, relatorio].filter((q) => q.isError).map((q, k) => <Texto key={k}>{q.error!.message}</Texto>)}
        {membros.data && linhas.length === 0 && <Texto suave>{tr('Ninguém com esse nome.')}</Texto>}
        {linhas.length > 0 && (
          <Tabela nome={tr('Pessoas da igreja')} linhas={linhas} chave={(l) => l.membro.id} larguraMinima={860} colunas={[
            { titulo: tr('Pessoa'), peso: 1.6, celula: ({ membro: m }) => (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: espaco.p }}>
                <Avatar nome={m.nome} pixel={m.avatar} tamanho={36} />
                <View style={{ flexShrink: 1 }}>
                  <LinkDaTabela titulo={m.nome} detalhe={m.maxPorMes === null ? null : tr('Até {0} por mês', m.maxPorMes)}
                    aoAbrir={() => router.push({ pathname: '/membro-ficha', params: { igrejaId: igrejaId!, membroId: m.id } })} />
                </View>
              </View>
            ) },
            { titulo: tr('Ministérios'), peso: 1.3, celula: (l) => <Texto suave={!l.ministerios.length}>{l.ministerios.join(', ') || tr('Nenhum')}</Texto> },
            { titulo: tr('Toca'), peso: 1.3, celula: ({ membro: m }) => (
              <Texto suave={!m.instrumentos.length}>{m.instrumentos.map((i) => FUNCAO_DO_INSTRUMENTO[i]).join(', ') || tr('Não marcou')}</Texto>
            ) },
            { titulo: tr('Papel'), celula: ({ membro: m }) => <Etiqueta tom={ehGestao(m.papel) ? 'marca' : 'neutro'}>{NOME_PAPEL[m.papel]}</Etiqueta> },
            { titulo: tr('Em {0} dias', DIAS), aDireita: true, celula: (l) => <Texto>{relatorio.data ? `${l.vezes} ${l.vezes === 1 ? tr('vez') : tr('vezes')}` : '–'}</Texto> },
            { titulo: tr('Última vez'), aDireita: true, celula: (l) => <Texto suave={!l.ultima}>{l.ultima ? diaMes(l.ultima) : '–'}</Texto> },
          ]} />
        )}
      </Cartao>
    </TelaPainel>
  );
}
