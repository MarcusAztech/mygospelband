import { APP, CODIGO, type Pagina } from '../html.js';

const PECAS = [
  ['Módulo de controle', 'É o centro de tudo: recebe os instrumentos e os pedais e conversa com o app por USB.'],
  ['Captador por corda', 'Para violão e guitarra. Uma bobina para cada corda, para o app saber qual delas você tocou.'],
  ['Caixinhas da bateria', 'Vão na bateria acústica, sentem a batida e acendem na hora de tocar.'],
  ['Fita de luz do teclado', 'Fica atrás das teclas e acende a próxima nota, com uma cor para cada mão.'],
] as const;

export const equipamentos: Pagina = {
  caminho: 'equipamentos',
  titulo: 'Equipamentos',
  descricao: 'Módulo, captador, caixinhas e fita de luz para o app ouvir instrumentos sem USB. Em desenvolvimento, sem venda por enquanto.',
  corpo: `<section class="largura cabeca">
<h1>Para o instrumento que não tem entrada USB</h1>
<p class="grande">Muita igreja tem bateria acústica, teclado antigo e violão sem captador. Estamos desenvolvendo peças para o app ouvir esses instrumentos com precisão, mesmo com a banda toda tocando.</p>
</section>
<section class="largura">
<dl class="pecas">
${PECAS.map(([nome, texto]) => `<div><dt>${nome}</dt><dd>${texto}</dd></div>`).join('\n')}
</dl>
</section>
<section class="largura colunas">
<div><h2>Em que pé está</h2>
<p>As placas ainda não existem e nada está à venda. O que já funciona é a conversa entre o módulo e o app, testada com um módulo simulado no computador. Preço e prazo só vão aparecer aqui quando houver uma peça pronta.</p></div>
<div><h2>Você não precisa esperar</h2>
<p>Violão, guitarra, baixo e voz já funcionam pelo microfone. Teclado e bateria eletrônica com saída USB ligam direto no computador ou no Android.</p>
<p><a class="botao botao-claro" href="${APP}">Abrir o app</a></p></div>
<div><h2>Projeto aberto</h2>
<p>O protocolo é MIDI, o padrão dos instrumentos. Ele está <a href="${CODIGO}/tree/main/packages/protocolo">publicado no GitHub</a>, junto com o módulo simulado.</p></div>
</section>`,
};
