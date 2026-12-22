import { PLANOS, reais } from '@mgb/contratos';
import { APP, CODIGO, celular, link, tico, type Pagina } from '../html.js';

/** Como o app ouve cada instrumento. Precisa bater com `entrada` das trilhas (services/api/src/conteudo/trilhas.ts). */
const INSTRUMENTOS = [
  ['Teclado', 'cabo USB (MIDI)', 'Do Dó central a acompanhar com as duas mãos.'],
  ['Canto', 'microfone', 'Afinar nota por nota e segurar a segunda voz.'],
  ['Violão', 'microfone', 'De afinar as cordas à batida firme.'],
  ['Guitarra', 'microfone', 'Power chords, pentatônica e o seu lugar na banda.'],
  ['Baixo', 'microfone', 'A nota certa do acorde, junto com o bumbo.'],
  ['Bateria', 'bateria eletrônica (USB) ou a tela', 'Da primeira levada às viradas do culto.'],
] as const;

const PERGUNTAS = [
  ['Preciso instalar alguma coisa?', 'Não. O app abre no navegador do celular, do tablet ou do computador, e dá para pôr o ícone na tela inicial. Os apps para as lojas da Apple e do Google estão em preparação.'],
  ['Quanto custa hoje?', `Nada. Estamos em fase de testes e ninguém é cobrado. Os preços previstos para depois estão na <a href="${link('planos')}">página de planos</a>.`],
  ['O som do meu microfone é gravado?', 'Nas aulas, não. O som é analisado no seu próprio aparelho para dar a nota e não é enviado para o servidor.'],
  ['Teclado e bateria USB funcionam em qualquer aparelho?', 'Funcionam no Chrome e no Edge, em computador ou Android. O Safari do iPhone e do iPad não conversa com instrumentos USB.'],
  ['E as letras e cifras? Têm direito autoral.', 'Cada igreja cadastra as próprias letras e cifras, diz de onde veio a autorização, e só ela vê. Quem encontrar uma obra sua sem autorização pode <a href="/direitos">pedir a retirada</a>, sem precisar de conta.'],
  ['E se a internet da igreja cair?', 'Os cultos e as cifras que você já abriu no navegador continuam disponíveis no aparelho.'],
  ['Posso hospedar na minha igreja?', `Pode. O <a href="${CODIGO}">código está no GitHub</a>, com licença para uso não comercial.`],
] as const;

const menor = PLANOS.find((p) => p.id === 'essencial')!;

export const inicio: Pagina = {
  caminho: '',
  titulo: 'ensino e escala para a banda da igreja',
  descricao: 'Aulas de música com nota na hora, escala, repertório, cifra e telão do culto no mesmo app. Para músicos e líderes de louvor.',
  corpo: `<section class="abertura largura">
<div class="abertura-texto">
<h1>Toque melhor no culto de domingo, um pouco por dia.</h1>
<p class="grande">O músico treina as músicas da própria igreja e recebe a nota na hora. A liderança monta a escala, avisa todo mundo e vê quem ainda não respondeu.</p>
<div class="acoes">
<a class="botao" href="${APP}">Abrir o app no navegador</a>
<a class="botao botao-claro" href="#como">Ver como funciona</a>
</div>
<p class="miudo">Em fase de testes: grátis, só com e-mail, sem senha.</p>
</div>
<div class="abertura-tela">
${celular('hoje.webp', 'Tela Hoje do app: treino do dia de 10 minutos, próximo culto no domingo às 19h e botões para responder a escala.', true)}
<div class="tico-fala">
<p><b>Tico, o professor</b>Ensaiou ou só abriu a cifra no carro? Eu sei a diferença.</p>
${tico('tico-grande', 'Tico, um metrônomo de olhos grandes com o pêndulo balançando')}
</div>
</div>
</section>

<section id="como" class="faixa-branca">
<div class="largura passo">
<div class="passo-texto">
<h2>Para quem toca: o treino já vem pronto</h2>
<p>Você abre o app e encontra o treino do dia. Ele mistura a próxima aula da sua trilha com as músicas do culto em que você está na escala, no tom em que a igreja vai tocar.</p>
<p>Errou? O app mostra em que ponto e deixa repetir só aquele trecho, mais devagar.</p>
</div>
<table class="instrumentos">
<caption>Seis trilhas, do primeiro som ao culto</caption>
<thead><tr><th scope="col">Trilha</th><th scope="col">Como o app ouve</th></tr></thead>
<tbody>
${INSTRUMENTOS.map(([nome, entrada, texto]) => `<tr><th scope="row">${nome}<span>${texto}</span></th><td>${entrada}</td></tr>`).join('\n')}
</tbody>
</table>
</div>
</section>

<section class="largura passo passo-inverso">
${celular('culto.webp', 'Tela Montar culto: escala de seis músicos com quem confirmou, quem não respondeu e o botão Cobrar quem não respondeu.')}
<div class="passo-texto">
<h2>Para quem lidera: a escala sem correr atrás de ninguém</h2>
<p>O app sugere a escala em rodízio e respeita os dias em que cada um não pode. Cada músico responde pelo e-mail, pela notificação ou pelo app.</p>
<ul class="lista">
<li><b>Alguém não pode?</b> O app mostra quem pode substituir.</li>
<li><b>Ninguém respondeu?</b> O lembrete sai sozinho antes do culto.</li>
<li><b>Prefere o grupo?</b> Um botão manda a escala pronta para o WhatsApp.</li>
<li><b>Usa agenda no celular?</b> Os cultos aparecem na agenda do Google ou da Apple.</li>
</ul>
</div>
</section>

<section class="faixa-escura">
<div class="largura">
<div class="domingo-texto">
<h2>No domingo, todo mundo na mesma parte</h2>
<p>Quem cuida do telão passa a letra. A cifra no celular da banda acompanha e destaca a parte da vez, cada um com seu tamanho de letra e seu capotraste.</p>
</div>
<div class="domingo-telas">
<figure class="telao"><p>Amanhecer de graça<br>Renova o meu cantar</p><figcaption>O telão, em qualquer projetor ligado a um computador</figcaption></figure>
<figure class="na-mao">${celular('cifra.webp', 'Tela Acompanhar: cifra da música com acordes sobre a letra, tom em Sol e as quatro músicas do culto.')}<figcaption>A cifra na mão do músico</figcaption></figure>
</div>
<ul class="domingo-mais">
<li><b>Clique e contagem</b>Os aparelhos da banda contam juntos, cada um no seu fone.</li>
<li><b>Luz do palco</b>A cena muda com a parte da música, em fitas WLED ou refletores DMX.</li>
<li><b>Versículo e avisos</b>Entram no telão na hora, sem outro programa.</li>
</ul>
</div>
</section>

<section class="largura andamento">
<h2>O que já funciona e o que ainda vem</h2>
<div class="colunas">
<div><h3>Já no ar, no navegador</h3><ul class="lista">
<li>Aulas e treinos das seis trilhas</li>
<li>Escala, trocas, avisos e disponibilidade</li>
<li>Músicas, repertório, cifra e partitura</li>
<li>Telão, clique da banda e luz do palco</li>
</ul></div>
<div><h3>Em desenvolvimento</h3><ul class="lista lista-depois">
<li>Apps na App Store e no Google Play</li>
<li>Análise de uma música a partir do áudio</li>
<li>Rede para encontrar músicos de outras igrejas</li>
<li><a href="${link('equipamentos')}">Equipamentos próprios</a> para instrumentos sem USB</li>
</ul></div>
</div>
</section>

<section class="largura">
<div class="chamada">
<div><h2>Grátis na fase de testes</h2>
<p>Depois, os planos de igreja começam em ${reais(menor.centavos)} por mês, e os músicos da igreja não pagam nada.</p></div>
<a class="botao botao-ambar" href="${link('planos')}">Ver os planos</a>
</div>
</section>

<section class="largura perguntas">
<h2>Perguntas de quem está chegando</h2>
<div>
${PERGUNTAS.map(([p, r]) => `<details><summary>${p}</summary><p>${r}</p></details>`).join('\n')}
</div>
</section>`,
};
