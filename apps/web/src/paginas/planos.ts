import { PLANO_INDIVIDUAL, PLANOS, limitesDoPlano, reais } from '@mgb/contratos';
import { APP, CODIGO, tico, type Pagina } from '../html.js';

/** Para quem é cada plano. Preço, limite e se já abriu vêm de @mgb/contratos, que é o que a cobrança usa. */
const PARA_QUEM: Record<(typeof PLANOS)[number]['id'], string> = {
  grupo: 'Uma banda ou um grupo que toca junto.',
  essencial: 'Igreja com um ministério de louvor.',
  plus: 'Igreja com mais de uma equipe.',
  premium: 'Igreja grande, com vários ministérios.',
  enterprise: 'Igreja muito grande, sem limite de pessoas.',
};

const linha = (nome: string, quem: string, limites: string, preco: string, aberto: boolean) => `<tr>
<th scope="row">${nome}<span>${quem}</span></th>
<td data-rotulo="Tamanho">${limites}</td>
<td data-rotulo="Por mês" class="preco">${preco}</td>
<td data-rotulo="Situação">${aberto ? 'Abre primeiro' : 'Em breve'}</td>
</tr>`;

export const planos: Pagina = {
  caminho: 'planos',
  titulo: 'Planos',
  descricao: 'Grátis na fase de testes. Preços previstos dos planos para músicos, grupos e igrejas.',
  corpo: `<section class="largura cabeca">
<h1>Hoje ninguém paga. Depois, o preço é este.</h1>
<p class="grande">O MyGospelBand está em fase de testes e nenhuma igreja é cobrada. Quando a cobrança começar, quem já usa vai ser avisado antes e escolhe se quer assinar.</p>
<div class="acoes"><a class="botao" href="${APP}">Usar grátis agora</a></div>
</section>
<section class="largura">
<table class="planos">
<caption>Preços previstos</caption>
<thead><tr><th scope="col">Plano</th><th scope="col">Tamanho</th><th scope="col">Por mês</th><th scope="col">Situação</th></tr></thead>
<tbody>
${linha(PLANO_INDIVIDUAL.nome, 'Um músico que quer estudar por conta própria.', limitesDoPlano(PLANO_INDIVIDUAL), reais(PLANO_INDIVIDUAL.centavos), PLANO_INDIVIDUAL.aberto)}
${PLANOS.map((p) => linha(p.nome, PARA_QUEM[p.id], limitesDoPlano(p), reais(p.centavos), p.aberto)).join('\n')}
</tbody>
</table>
</section>
<section class="largura colunas colunas-tres">
<div><h2>A igreja paga, o músico não</h2><p>Quem está na equipe usa tudo o que o plano da igreja tem, sem assinatura própria.</p></div>
<div><h2>Sem susto na renovação</h2><p>A cobrança é mensal. Um e-mail avisa até 7 dias antes de cada renovação, com o link para trocar ou cancelar.</p></div>
<div><h2>Prefere cuidar do servidor?</h2><p>O <a href="${CODIGO}">código-fonte é aberto</a> para uso não comercial: a igreja pode hospedar sem assinar.</p></div>
</section>
<section class="largura recado">${tico('tico-medio')}<p><b>Tico</b>Preço escondido é igual a nota errada: todo mundo percebe no refrão.</p></section>`,
};
