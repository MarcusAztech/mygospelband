# ADR 0010: rede de músicos por perto, com cachê combinado entre as pessoas

- Situação: aceita (23/12/2026)

## Contexto

O Marcus pediu uma rede de músicos com busca por perto e cachê: a igreja acha quem toca, e quem toca acha igreja.
É a primeira parte do app que liga pessoas de igrejas diferentes, então o isolamento por igreja não basta.

## Decisão

- **Só maiores de 18 anos, dos dois lados.** A data de nascimento é dita uma vez e não aparece para ninguém.
- **O dinheiro não passa pelo app.** O cachê é combinado no convite (com contraproposta) e pago direto. A taxa por
  contratação (R$ 10 no Individual até R$ 2 no Enterprise, 10% sem assinatura, nada no voluntário; quem assina paga sempre o menor entre a taxa do plano e os 10%, decisão do Marcus em 23/12) só é calculada e
  mostrada a quem contrata, com `cobrada: false`. Cobrar depende da cobrança real estar ligada.
- **Lugar.** A cidade vem de uma lista no código (IBGE, 5.571 municípios), sem serviço de mapa. Quem quiser, no
  navegador, manda onde está; o servidor arredonda para um quadrado de uns 2 km antes de guardar e nunca devolve. A
  distância sai em faixas. No desenho em anéis a direção é sorteada. Quem insistir em buscar de vários pontos chega, no
  máximo, ao quadrado.
- **O que um estranho vê** sai só de funções do banco: "Ana S.", instrumento, cidade, faixa, texto do perfil. Nome
  inteiro e WhatsApp só depois do aceite.
- **Conversa só dentro de um convite**, com até 3 mensagens antes da primeira resposta e até 15 convites em aberto.
- **Bloquear, denunciar e suspender desde o começo.** A denúncia leva cópia do perfil e da conversa para os revisores,
  porque nenhuma liderança de igreja responde por gente de fora.
- **Convite de um encontro** só pela liderança. O aceite põe a pessoa na escala como convidada, já confirmada; tirar da
  escala, cancelar o encontro ou desistir desfaz os dois lados, e mudar a data avisa quem aceitou.
- **Avaliação dos dois lados** (migração 0102), só em convite aceito, de 2 horas a 14 dias depois do horário, uma por
  pessoa e sem edição. Uma só lê a da outra quando as duas avaliaram ou o prazo acabou, para ninguém devolver nota. A
  média aparece a partir de 3 pessoas diferentes e, de cada uma, vale a última nota. De quem convida por uma igreja, a
  nota é da igreja. Os textos ficam entre as partes e quem lidera alguma igreja. Suspender alguém tira as avaliações dele.
- **Vaga aberta** (migração 0103). Quem precisa de músico publica instrumento, data, cidade e valor; o app avisa até 40
  pessoas por perto que tocam aquilo, topam ir e aceitam o valor. Quem se oferece ganha um convite comum, com a vez de
  quem abriu, então conversa, contraproposta, escala, bloqueio e avaliação são os mesmos. Aceitar um fecha a vaga e
  dispensa os outros. O endereço só aparece para quem se oferece. Até 5 vagas abertas por pessoa.

## Consequências

- Idade e perfil são declarados: o app não confere documento nem antecedentes, e os termos dizem isso.
- No aplicativo nativo a busca é só pela cidade, para não pedir permissão de localização por enquanto.
- Excluir a conta apaga as avaliações que a pessoa escreveu e as que recebeu, então a média dos outros pode mudar.
