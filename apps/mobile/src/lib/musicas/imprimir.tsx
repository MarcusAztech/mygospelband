import type { Letra } from '@mgb/contratos';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { Acao, Aviso, Fila } from './campos-musica';
import { folhaImpressa, type ListaImpressa } from './folha-impressa';

export const ABA_BLOQUEADA = 'O navegador bloqueou a aba nova. Libere as janelas deste site e tente de novo.';

/** Abre a página numa aba nova, com o botão de imprimir ligado. Falso quando o navegador bloqueia a aba. */
export function abrirFolha(html: string): boolean {
  const aba = window.open('', '_blank');
  if (!aba) return false;
  aba.document.write(html);
  aba.document.close();
  aba.document.getElementById('imprimir')?.addEventListener('click', () => aba.print());
  return true;
}

/** Abre a folha numa aba nova; lá a pessoa confere e manda para a impressora ou salva em PDF. Só no navegador. */
export function Imprimir({ titulo, lista, letras }: {
  titulo: string; lista: ListaImpressa;
  /** As letras, ou como buscar. A busca vem antes do botão: o navegador só deixa abrir a aba no toque. */
  letras: Letra[] | (() => Promise<Letra[]>);
}) {
  const [aberto, setAberto] = useState(false);
  const [conteudo, setConteudo] = useState<'cifra' | 'graus' | 'letra'>('cifra');
  const [desenhos, setDesenhos] = useState<'sem' | 'com'>('sem');
  const [folha, setFolha] = useState<'uma' | 'seguidas'>('uma');
  const [tamanho, setTamanho] = useState<'normal' | 'grande'>('normal');
  const [bloqueada, setBloqueada] = useState(false);
  const buscar = typeof letras === 'function' ? letras : null;
  const buscadas = useQuery({ queryKey: ['letras-imprimir', lista.arquivo, lista.itens.map((i) => i.versao?.id)], queryFn: () => buscar!(), enabled: aberto && !!buscar, gcTime: 0 });
  const prontas = buscar ? buscadas.data : (letras as Letra[]);
  if (Platform.OS !== 'web') return null;
  if (!aberto) return <Acao titulo={titulo} aoTocar={() => setAberto(true)} />;

  const abrir = () => {
    if (!prontas) return;
    setBloqueada(!abrirFolha(folhaImpressa(lista, prontas, { cifra: conteudo !== 'letra', graus: conteudo === 'graus', umaPorFolha: folha === 'uma', letraGrande: tamanho === 'grande', desenhos: desenhos === 'com' })));
  };
  return (
    <View style={{ width: '100%', gap: espaco.p }}>
      <Fila><Acao titulo="Fechar a impressão" aoTocar={() => setAberto(false)} /></Fila>
      <Pilulas opcoes={[{ valor: 'cifra', rotulo: 'Letra com cifra' }, { valor: 'graus', rotulo: 'Letra com graus' }, { valor: 'letra', rotulo: 'Só a letra' }]} valor={conteudo} aoEscolher={setConteudo} />
      {conteudo === 'cifra' && <Pilulas opcoes={[{ valor: 'sem', rotulo: 'Sem desenhos' }, { valor: 'com', rotulo: 'Com desenho dos acordes' }]} valor={desenhos} aoEscolher={setDesenhos} />}
      {lista.itens.length > 1 && <Pilulas opcoes={[{ valor: 'uma', rotulo: 'Cada música numa folha' }, { valor: 'seguidas', rotulo: 'Uma depois da outra' }]} valor={folha} aoEscolher={setFolha} />}
      <Pilulas opcoes={[{ valor: 'normal', rotulo: 'Tamanho normal' }, { valor: 'grande', rotulo: 'Letra grande' }]} valor={tamanho} aoEscolher={setTamanho} />
      <Botao titulo="Abrir para imprimir" onPress={abrir} carregando={!prontas && !buscadas.isError} desabilitado={!prontas} />
      {!!buscar && buscadas.isError && <Aviso>Não consegui carregar as letras.</Aviso>}
      {bloqueada && <Aviso>{ABA_BLOQUEADA}</Aviso>}
      <Texto suave>Use só com a banda e a igreja, dentro da autorização de cada música.</Texto>
    </View>
  );
}
