import type { Culto, Letra } from '@mgb/contratos';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Botao } from '../campos';
import { Texto } from '../componentes';
import { Pilulas } from '../pilulas';
import { espaco } from '../tema';
import { Acao, Aviso, Fila } from './campos-musica';
import { folhaImpressa } from './folha-impressa';

/** Abre a folha numa aba nova; lá a pessoa confere e manda para a impressora ou salva em PDF. Só no navegador. */
export function ImprimirRepertorio({ culto, letras }: { culto: Culto; letras: Letra[] }) {
  const [aberto, setAberto] = useState(false);
  const [conteudo, setConteudo] = useState<'cifra' | 'letra'>('cifra');
  const [desenhos, setDesenhos] = useState<'sem' | 'com'>('sem');
  const [folha, setFolha] = useState<'uma' | 'seguidas'>('uma');
  const [tamanho, setTamanho] = useState<'normal' | 'grande'>('normal');
  const [bloqueada, setBloqueada] = useState(false);
  if (Platform.OS !== 'web') return null;
  if (!aberto) return <Acao titulo="Imprimir o repertório" aoTocar={() => setAberto(true)} />;

  const abrir = () => {
    const aba = window.open('', '_blank');
    setBloqueada(!aba);
    if (!aba) return;
    aba.document.write(folhaImpressa(culto, letras, { cifra: conteudo === 'cifra', umaPorFolha: folha === 'uma', letraGrande: tamanho === 'grande', desenhos: desenhos === 'com' }));
    aba.document.close();
    aba.document.getElementById('imprimir')?.addEventListener('click', () => aba.print());
  };
  return (
    <View style={{ width: '100%', gap: espaco.p }}>
      <Fila><Acao titulo="Fechar a impressão" aoTocar={() => setAberto(false)} /></Fila>
      <Pilulas opcoes={[{ valor: 'cifra', rotulo: 'Letra com cifra' }, { valor: 'letra', rotulo: 'Só a letra' }]} valor={conteudo} aoEscolher={setConteudo} />
      {conteudo === 'cifra' && <Pilulas opcoes={[{ valor: 'sem', rotulo: 'Sem desenhos' }, { valor: 'com', rotulo: 'Com desenho dos acordes' }]} valor={desenhos} aoEscolher={setDesenhos} />}
      <Pilulas opcoes={[{ valor: 'uma', rotulo: 'Cada música numa folha' }, { valor: 'seguidas', rotulo: 'Uma depois da outra' }]} valor={folha} aoEscolher={setFolha} />
      <Pilulas opcoes={[{ valor: 'normal', rotulo: 'Tamanho normal' }, { valor: 'grande', rotulo: 'Letra grande' }]} valor={tamanho} aoEscolher={setTamanho} />
      <Botao titulo="Abrir para imprimir" onPress={abrir} />
      {bloqueada && <Aviso>O navegador bloqueou a aba nova. Libere as janelas deste site e tente de novo.</Aviso>}
      <Texto suave>Use só com a banda e a igreja, dentro da autorização de cada música.</Texto>
    </View>
  );
}
