import { useMutation } from '@tanstack/react-query';
import { Botao } from './campos';
import { Cartao, Texto } from './componentes';
import { instalar, useCaminhoDeInstalar } from './convite-instalar';

const PASSOS = {
  iphone: 'No Safari, toque em Compartilhar e depois em "Adicionar à Tela de Início".',
  menu: 'Abra o menu do navegador (⋮) e toque em "Adicionar à tela inicial" ou "Instalar app".',
};

/** Oferece pôr o app na tela inicial. Some quando ele já está lá. */
export function PorNaTela() {
  const caminho = useCaminhoDeInstalar();
  const por = useMutation({ mutationFn: instalar });
  if (!caminho) return null;
  return (
    <Cartao titulo="Pôr na tela inicial">
      <Texto>O MyGospelBand abre com um toque, em tela cheia, como os outros apps.</Texto>
      {caminho === 'convite' ? <Botao titulo="Instalar" onPress={() => por.mutate()} carregando={por.isPending} /> : <Texto>{PASSOS[caminho]}</Texto>}
    </Cartao>
  );
}
