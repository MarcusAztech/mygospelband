import { APP, link, tico, type Pagina } from '../html.js';

export const naoEncontrada: Pagina = {
  caminho: '404',
  titulo: 'Página não encontrada',
  descricao: 'Este endereço não existe no site.',
  corpo: `<section class="largura cabeca perdida">
${tico('tico-grande')}
<h1>Essa página saiu do compasso</h1>
<p class="grande">O endereço não existe ou mudou de lugar.</p>
<div class="acoes"><a class="botao" href="${link('')}">Ir para o início</a><a class="botao botao-claro" href="${APP}">Abrir o app</a></div>
</section>`,
};
