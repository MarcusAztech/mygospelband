import { PRAZO_NA_ANTHROPIC } from '@mgb/contratos';
import type { FastifyPluginAsync } from 'fastify';
import type { Responsavel } from '../config.js';
import { escapar, pagina } from '../servicos/pagina.js';

const ESTILO = 'main{max-width:680px}h2{font-size:18px;margin:24px 0 8px}ul{padding-left:20px;margin:8px 0}li{line-height:1.5;margin-bottom:6px}';
/** Mude a data junto com o texto. */
const ATUALIZADO = '23 de dezembro de 2026';

/** Privacidade e termos, abertos sem login: as lojas pedem os dois endereços. Mudou o que o app guarda ou envia, mude aqui também. */
export const rotasLegal: FastifyPluginAsync<{ responsavel: Responsavel }> = async (app, { responsavel }) => {
  const quem = responsavel.nome ? escapar(responsavel.nome) : 'a equipe do MyGospelBand';
  const contato = responsavel.email
    ? `escreva para <a href="mailto:${escapar(responsavel.email)}">${escapar(responsavel.email)}</a>`
    : 'responda a qualquer e-mail que o MyGospelBand mandou para você';

  const PRIVACIDADE = `<p>Atualizada em ${ATUALIZADO}. Quem responde pelos seus dados é ${quem}.</p>
<h2>O que guardamos</h2>
<ul>
<li><b>Sua conta:</b> nome, e-mail, o que você toca e, se você quiser, dia e mês do aniversário, avatar e extensão da voz.</li>
<li><b>Sua vida no ministério:</b> igrejas, escalas, respostas, presença (e a hora em que você marcou "Cheguei" no dia, que a liderança vê na chamada), quem mexeu por último num equipamento do ministério (aparece para o ministério), os pedidos de compra que você faz para o ministério e quem aprovou ou comprou (aparecem para o ministério, com o primeiro nome), os "obrigado" que você manda e recebe no ministério (aparecem para o ministério por 60 dias, com o primeiro nome; quem escreveu ou a liderança apaga), quais dos primeiros passos no ministério você já marcou (a liderança do ministério vê, para acompanhar quem chegou; some se o passo for apagado), dias em que não pode tocar, recados (quando você abriu cada um, o que a liderança vê para saber se o recado chegou, e as reações que você deixa neles, que quem lê o mural vê), conversas (com as reações que você deixa nas mensagens e os votos nas enquetes, que quem lê a conversa vê, e as mensagens que você guarda para achar depois, que só você vê), sugestões que você manda à liderança do ministério (com seu nome, ou anônimas, quando o nome não fica guardado em lugar nenhum) e tarefas.</li>
<li><b>Pedidos de oração:</b> só se você escrever um. Podem falar de saúde e de fé, então guardamos só para mostrar a quem é do ministério (ou só à liderança, se você escolher), junto com quem marcou que orou. Não vão em aviso do celular nem em e-mail, são apagados sozinhos depois de 30 dias, e você ou a liderança podem apagar antes. Somem com a sua conta.</li>
<li><b>Seu estudo:</b> aulas, notas, treinos, metas e anotações.</li>
<li><b>O que a igreja coloca:</b> músicas, letras, cifras, partituras, imagens do telão e o nome e contato de músicos convidados de fora.</li>
<li><b>Assinatura, sua ou da igreja:</b> plano, valor, situação e data da próxima cobrança. Os dados do cartão são digitados na página do Stripe e não passam por nós.</li>
<li><b>Data de nascimento:</b> só se você usar o professor de IA, para saber se precisa da autorização de um responsável (nesse caso guardamos também o nome e o contato dele), ou a rede de músicos, que é só para maiores de 18 anos. Ela não aparece para ninguém.</li>
<li><b>Rede de músicos:</b> só se você criar o perfil. Guardamos o que você toca, sua cidade, até onde topa ir, se aceita cachê e quanto, o texto e o vídeo que você colocar, o WhatsApp se você quiser, os convites, as vagas que você abrir, os valores e mensagens trocados, e as avaliações de quem já tocou junto. Se você tocar em "Usar onde estou" no navegador e salvar, guardamos só a região, num quadrado de uns 2 km, e não o endereço nem o caminho que você faz.</li>
<li><b>Dados técnicos:</b> sessões abertas, endereço de internet (IP) nos registros do servidor e o histórico de quem mudou o quê na igreja.</li>
</ul>
<h2>O que fica só no seu aparelho</h2>
<ul>
<li>O som do microfone. Ele é analisado no aparelho e não é gravado nem enviado.</li>
<li>A nota de uma aula ou treino feito sem internet, até a internet voltar e ela ser enviada. Sair da conta apaga.</li>
<li>As gravações que você coloca para o app ouvir ou para ensaiar, o que ele entendeu delas e os instrumentos separados. "Esquecer esta" e tirar a faixa apagam.</li>
<li>As sequências, músicas e melodias que você guarda nas ferramentas da Escola. São só notas, acordes, o tempo de cada um e o nome que você deu.</li>
<li>A foto usada para criar o avatar e a logo usada para escolher a cor. Só o desenho e a cor são enviados.</li>
</ul>
<h2>Para que usamos</h2>
<p>Para o app funcionar: entrar na conta, montar escalas, mandar avisos, mostrar seu progresso e proteger o serviço. Não vendemos dados, não mostramos anúncios e não rastreamos você em outros apps ou sites.</p>
<h2>Quem mais vê</h2>
<ul>
<li><b>Sua igreja:</b> as pessoas da mesma igreja veem seu nome, o que você toca e suas escalas. A liderança vê também sua presença, sua disponibilidade e se você já fez as aulas que ela indicou, sem a nota, e o que você conta sobre como foi o encontro. Ela também pode guardar anotações sobre quem participa: só a liderança lê, e você pode pedir para saber o que há sobre você. A conversa de um ministério é vista por quem participa dele e pela liderança, inclusive quem reagiu a cada mensagem. Se alguém denuncia uma mensagem, a liderança recebe uma cópia do texto, sem o nome de quem denunciou.</li>
<li><b>Rede de músicos:</b> com o perfil ligado, qualquer pessoa maior de 18 anos que use a rede vê seu primeiro nome, a inicial do sobrenome, o avatar, a cidade, uma faixa de distância e o que você escreveu no perfil. Quem troca um convite com você lê a conversa dele. Seu nome inteiro e seu WhatsApp só aparecem para quem fechou um convite com você, e entram na escala da igreja que chamou. Depois de tocarem, os dois podem se avaliar: a média aparece para todos da rede a partir de 3 pessoas; o texto é lido por você, por quem escreveu e, enquanto seu perfil está ligado, por quem lidera uma igreja no app. Quem abre uma vaga mostra o primeiro nome, a igreja, a cidade, a data e o recado; o endereço só aparece para quem se oferece, e quem se oferece mostra o perfil a quem abriu. Desligar o perfil tira você da busca na hora. Se alguém denuncia, quem mantém o app recebe o perfil, as últimas mensagens do convite e a avaliação; a pessoa denunciada não sabe quem denunciou.</li>
<li><b>Hostinger:</b> hospeda o servidor e envia os e-mails.</li>
<li><b>Stripe:</b> recebe os pagamentos de quem assina. Vão o e-mail de quem contratou e o nome da igreja ou, no plano Individual, o da pessoa.</li>
<li><b>Cloudflare:</b> protege e entrega o tráfego do site e do app.</li>
<li><b>Google, Apple ou Mozilla:</b> entregam as notificações, se você ligar.</li>
<li><b>Anthropic:</b> responde às perguntas do professor de IA, só quando você pergunta. Vão a pergunta, a aula, a nota e o nível, e se você tem menos de 16 anos. Seu nome e e-mail não vão. ${PRAZO_NA_ANTHROPIC}</li>
</ul>
<p>Algumas dessas empresas podem guardar dados fora do Brasil.</p>
<h2>Crianças e adolescentes</h2>
<p>Quem tem menos de 16 anos só usa o professor de IA com a autorização de um responsável, que pode retirar a autorização quando quiser. A rede de músicos não abre para menores de 18 anos.</p>
<h2>Por quanto tempo</h2>
<p>Enquanto a conta existir, menos os pedidos de oração, que ficam 30 dias. Ao excluir a conta, apagamos na hora o cadastro, o progresso, as escalas, as sessões e o perfil, os convites, as vagas, as conversas e as avaliações da rede de músicos. O que você fez pela igreja, como cadastrar uma música ou escrever um recado ou uma mensagem, continua com ela, sem o seu nome no registro. Cópias de segurança antigas podem guardar esses dados por mais algum tempo.</p>
<h2>Seus direitos</h2>
<p>Pela Lei Geral de Proteção de Dados, você pode ver, corrigir, levar e apagar seus dados, e retirar um consentimento. Para corrigir, use o Perfil. Para levar, use Perfil → Baixar todos os meus dados: vem um arquivo com tudo o que você cadastrou ou fez no app, sem dados de outras pessoas. Para apagar tudo, use <a href="/excluir-conta">excluir minha conta</a>. Para o resto, ${contato}. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).</p>
<p><a href="/termos">Termos de uso</a></p>`;

  const TERMOS = `<p>Atualizados em ${ATUALIZADO}. O MyGospelBand é mantido por ${quem}. Ao usar o app, você concorda com estes termos.</p>
<h2>Sua conta</h2>
<ul>
<li>Use um e-mail seu e não passe o código de entrada para ninguém.</li>
<li>Quem lidera a igreja no app decide quem participa e o que cada um pode fazer.</li>
</ul>
<h2>Letras, cifras, partituras e imagens</h2>
<ul>
<li>Só coloque o que é seu, está em domínio público ou que a igreja tem autorização para usar.</li>
<li>Letras e partituras ficam visíveis só para a sua igreja.</li>
<li>Se uma obra sua está aqui sem autorização, <a href="/direitos">peça a retirada</a>. Podemos tirar o conteúdo do ar enquanto conferimos.</li>
</ul>
<h2>O que não pode</h2>
<ul>
<li>Ofender, assediar, enganar ou expor outras pessoas.</li>
<li>Publicar conteúdo ilegal, sexual, violento ou de ódio.</li>
<li>Tentar entrar em contas ou igrejas de outras pessoas, ou atrapalhar o serviço.</li>
</ul>
<p>Uma música da comunidade com problema pode ser denunciada na própria tela dela. Podemos remover o conteúdo e encerrar a conta de quem descumprir estes termos.</p>
<h2>Rede de músicos</h2>
<ul>
<li>É só para maiores de 18 anos. Diga a verdade sobre a sua idade, o que você toca e o que oferece.</li>
<li>O MyGospelBand só aproxima as pessoas. O convite, o cachê e o serviço são combinados e pagos direto entre elas; não recebemos, guardamos nem garantimos esse dinheiro, e não somos empregador de ninguém.</li>
<li>Não conferimos antecedentes. Antes de ir ou de receber alguém, confirme quem é a pessoa e o lugar, e prefira não pagar adiantado.</li>
<li>Avalie com verdade e respeito, e só o que aconteceu entre vocês. Não troque nota por favor nem por dinheiro. Tiramos da média e da leitura as avaliações de quem for suspenso.</li>
<li>Dá para bloquear e denunciar qualquer pessoa na busca, na vaga e no convite. Podemos tirar da rede quem descumprir estes termos.</li>
</ul>
<h2>Ensino e inteligência artificial</h2>
<p>As notas dos exercícios e as respostas do professor de IA ajudam no estudo, mas podem errar. Elas não substituem um professor nem servem como avaliação oficial.</p>
<h2>O serviço</h2>
<p>Fazemos o possível para o app estar sempre no ar, mas ele pode falhar. No culto, tenha um plano B para o que for essencial. Podemos mudar o app e estes termos; mudança importante é avisada no app ou por e-mail.</p>
<h2>Sair</h2>
<p>Você pode <a href="/excluir-conta">excluir sua conta</a> quando quiser. Para falar com a gente, ${contato}. Valem as leis do Brasil.</p>
<p><a href="/privacidade">Política de privacidade</a></p>`;

  for (const [url, titulo, corpo] of [['/privacidade', 'Política de privacidade', PRIVACIDADE], ['/termos', 'Termos de uso', TERMOS]] as const) {
    const html = pagina(titulo, corpo, ESTILO);
    app.get(url, { schema: { hide: true } }, async (_req, res) => res.type('text/html; charset=utf-8').send(html));
  }
};
