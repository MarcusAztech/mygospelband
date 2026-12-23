# ADR 0005: cobrança das igrejas pelo Stripe, em modo de teste

- Situação: aceita (22/12/2026)

## Contexto

Os planos e preços foram decididos em 20/12/2026 (Grupo R$ 80; Igreja Essencial R$ 150, Plus R$ 300, Premium R$ 600 e
Enterprise R$ 1.050 por mês), com pagamento pelo Stripe. Antes do piloto a estrutura precisa existir, sem cobrar ninguém.

## Decisão

- **Página do Stripe, não formulário nosso.** Pagar usa o Checkout; trocar de plano, forma de pagamento, faturas e
  cancelamento usam o portal do cliente. Cartão, CPF e CNPJ nunca passam pela nossa API. A alternativa, montar as telas de
  pagamento no app, traria mais código e responsabilidade sobre dados de cartão.
- **Planos no código** (`packages/contratos/src/planos.ts`). A API cria os preços que faltam no Stripe. Mudar um preço cria
  outro; quem já assina continua no antigo. Só dá para assinar plano com `aberto: true` (hoje, Grupo e Essencial): cada um
  abre na fase que entrega o que promete.
- **O aviso do Stripe não é usado como dado.** Ele chega repetido e fora de ordem, então só faz a API perguntar ao Stripe
  como está a assinatura e gravar a resposta, um pedido por vez para cada cliente.
- **Só chave de teste.** A API não sobe com chave real. Liberar cobrança real é outra decisão, com outro PR.
- **Contratar só na web.** As lojas da Apple e do Google restringem levar a pessoa a pagar fora do app; no nativo não há preço nem link.
- **Nada é bloqueado.** Passar do limite do plano mostra um aviso. O que acontece com a igreja que não assina, ou que passa
  do limite, é decidido antes da cobrança real.
- Troca de plano sem acerto no meio do mês: subir vale na hora, com o preço novo na próxima cobrança; descer vale na próxima.
- Quem contratou recebe um e-mail até 7 dias antes de cada renovação.

## Consequências

- Sem `STRIPE_SECRET_KEY` (self-host, comunidade), nada de cobrança aparece no app.
- Pix recorrente usa o Pix Automático, que depende de o Stripe liberar o Pix na conta (`STRIPE_PIX=1`). O banco avisa o
  pagador e a confirmação de cada renovação pode levar alguns dias. O valor autorizado é o do plano: quem subir de plano
  pagando por Pix precisa autorizar de novo.
- O plano Individual (R$ 20, incluído em 23/12/2026) é da pessoa: tabela própria (`assinaturas_pessoais`) e portal do Stripe
  sem troca de plano, para ninguém passar de um plano de pessoa para um de igreja. Quem é de uma igreja que assina não
  consegue contratar, porque já usa tudo por ela. Excluir a conta cancela a assinatura antes.
- O Individual ainda não libera nada a mais: na fase de testes tudo é aberto. Se um dia liberar recurso pago que também
  funciona no iPhone, a Apple exige oferecer a compra dela (3.1.3(b)); veja `docs/lojas.md`.
- Antes de cobrar de verdade: nota fiscal, termos com advogado, reembolso em 7 dias e a regra para quem não assina.
