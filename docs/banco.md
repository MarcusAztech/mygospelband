# Mapa do banco

PostgreSQL 17. O esquema em TypeScript fica em `services/api/src/db/esquema`, e o histórico, em `db/migrations`
(numeradas, aplicadas em ordem quando a API sobe). Este mapa diz para que serve cada tabela e quem a enxerga.

**Criou, mudou o uso ou apagou uma tabela? Atualize este arquivo no mesmo PR.**

## Quem acessa

| Usuário do banco | Para quê | Limites |
|---|---|---|
| `mgb_dono` | Dono das tabelas: aplica as migrações | Só é usado ao subir; o processo da API não recebe a senha dele |
| `mgb_app` | A API, em todos os pedidos | Não é dono, não ignora o RLS, não cria tabela |

Todas as tabelas têm RLS (Row Level Security). A cada transação, a API diz de quem é o pedido
(`app.usuario_id` e `app.igreja_id`, em `comContexto`), e o banco só devolve o que essa pessoa pode ver ali.
Um filtro esquecido no código não mostra dados de outra igreja.

Colunas comuns: `id` (UUID v7, cresce com o tempo), `criado_em` e `alterado_em` (o banco preenche).

**Quem enxerga**, nas tabelas abaixo:

- **Igreja**: só com o contexto daquela igreja. Quem pode *mudar* é conferido na rota (`exigirIgreja`).
- **Igreja, liderança escreve**: o próprio banco também recusa a escrita de quem não é líder ou admin.
- **Própria pessoa**: nem a liderança vê.
- **Fechada**: a API não lê nem escreve direto; só por funções `mgb_*` que fazem uma coisa cada.

## Contas e acesso

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `usuarios` | Conta: nome, e-mail, avatar, aniversário, extensão da voz, preferências | A própria pessoa e quem é da mesma igreja (a API não devolve o e-mail dos colegas) |
| `codigos_login` | Códigos de entrada, só o hash | Fechada |
| `sessoes` | Aparelhos conectados, só o hash do token | Fechada |
| `consentimentos` | Autorização do responsável de quem é menor | Própria pessoa (só lê) |
| `tokens_api` | Reservada para chaves de acesso próprias (sem uso ainda) | Própria pessoa |
| `inscricoes_push` | Aparelhos que recebem notificação | Própria pessoa |
| `push_chaves` | Par de chaves do serviço de notificações | Fechada |

## Igreja e ministérios

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `igrejas` | Nome, cor, plano, link da agenda | Quem é da igreja |
| `membros` | Quem é de qual igreja, papel, instrumentos, limite por mês | Igreja |
| `convites` | Códigos para entrar na igreja, com validade | Igreja |
| `ministerios` | Cadastro, encontros, vagas e tarefas padrão | Igreja |
| `ministerio_membros` | Quem participa de cada ministério | Igreja |
| `igreja_instrumentos` | Instrumentos que a igreja tem | Igreja |
| `recados` | Mural | Igreja, liderança escreve |
| `conversa_mensagens` | Conversa do ministério | Quem é do ministério e a liderança |
| `conversa_denuncias` | Mensagens denunciadas | Quem denunciou vê a sua; a liderança vê todas, menos as contra a própria mensagem |
| `conversa_silenciados` | Quem cada um silenciou na conversa | Só a própria pessoa |
| `pedidos_oracao` | Pedidos de oração (dado sensível; apagados depois de 30 dias) | Quem é do ministério, ou só quem pediu e a liderança |
| `oracoes_feitas` | Quem marcou que orou | Quem vê o pedido |
| `auditoria` | Quem fez o quê; não dá para mudar nem apagar pela API | Igreja (só lê e acrescenta) |
| `assinaturas` | Plano da igreja e situação no Stripe; nenhum dado de cartão | Igreja (só lê) |

## Encontros e escala

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `cultos` | Cultos, ensaios e eventos | Igreja |
| `escalas` | Quem toca o quê, resposta, troca, presença e rascunho (só a liderança lê a linha até publicar). Convidado de fora não tem conta (`membro_id` nulo) | Igreja |
| `equipes` | Times fixos para escalar de uma vez | Igreja, liderança escreve |
| `indisponibilidades` | Dias em que a pessoa não pode | Igreja |
| `pedidos_disponibilidade` | Pedido do mês | Igreja, liderança escreve |
| `respostas_disponibilidade` | Quem já respondeu | Igreja; cada um escreve a sua |
| `tarefas_culto` | Tarefas do encontro | Igreja, liderança escreve; marcar é por função |
| `roteiro_momentos` | Roteiro e textos do telão | Igreja, liderança escreve |
| `avisos` | E-mails de escala já enviados | Fechada |
| `resumos_semanais` | Resumos da semana já enviados | Fechada |

## Músicas

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `musicas` | Cadastro. `igreja_id` nulo = catálogo público | Todos leem o catálogo; as demais, só a igreja |
| `musica_versoes` | Tom, andamento, links e mapa de cada versão | Igual a `musicas` |
| `musicas_igreja` | Situação da música em cada igreja: aprendendo ou guardada | A igreja |
| `versao_letras` | Letra e cifra privadas da igreja, com a origem declarada | Igreja |
| `versao_letras_anteriores` | As 10 últimas versões de cada letra, para voltar atrás. Somem com a letra e na retirada | Igreja (só leitura; o gatilho escreve) |
| `versao_partituras` | PDF ou foto da partitura | Igreja |
| `repertorios`, `repertorio_itens` | Repertórios prontos e de cada encontro, com o arranjo (ordem das partes) quando for diferente do da versão | Igreja |
| `preparos` | Se cada um já sabe a música | Igreja |
| `sugestoes_musica` | Músicas pedidas pela equipe | Igreja; cada um escreve a sua |
| `anotacoes_musica` | Anotação pessoal na música | Própria pessoa |
| `telao_imagens` | Fundos do telão | Igreja |
| `publicacoes` | O que a igreja mandou para a comunidade e quem autorizou | Igreja (só lê) |
| `denuncias` | Avisos de problema em música da comunidade | Fechada |
| `pedidos_retirada` | Pedidos de direito autoral, com contato de quem pediu | Fechada |
| `revisores` | Contas que decidem os dois acima | Fechada |

## Ensino

O conteúdo das aulas fica no repositório ([ADR 0002](adr/0002-conteudo-das-aulas-no-repositorio.md)); o banco guarda só o andamento.

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `nivelamentos` | Respostas e nível por instrumento | Própria pessoa |
| `perfis_musicais` | Nível atual por instrumento | Própria pessoa |
| `progresso_aulas` | Melhor nota e próxima revisão | Própria pessoa |
| `praticas` | Minutos e notas por dia; `envio_id` evita contar duas vezes a nota enviada depois | Própria pessoa |
| `trocas_acordes` | Recorde de trocas em um minuto, por par de acordes | Própria pessoa |
| `metas_pratica` | Meta diária e hora do lembrete | Própria pessoa |
| `anotacoes_aula` | O caderno: anotação pessoal na aula | Própria pessoa |
| `treinos_musica` | Treinos com as músicas da igreja | Própria pessoa |
| `avisos_aula` | "Esta aula tem um erro" | Quem avisou e os revisores |
| `aulas_indicadas` | Aulas que a liderança indicou | A pessoa lê a sua, a liderança escreve; marcar como feita é por função |
| `batidas_combinadas` | Batida de cada música, por instrumento | Membros da igreja; só a liderança escreve |
| `professor_usos` | Quantas perguntas à IA por dia (sem o texto) | Própria pessoa |

## Rede de músicos

Liga pessoas de igrejas diferentes ([ADR 0010](adr/0010-rede-de-musicos.md)). O que um estranho vê sai só das funções `mgb_rede_*`, nunca da tabela.

| Tabela | O que guarda | Quem enxerga |
|---|---|---|
| `rede_perfis` | O que a pessoa toca, cidade, lugar arredondado (uns 2 km), raio, cachê mínimo, WhatsApp | Própria pessoa; a busca devolve só o que é público |
| `rede_vagas` | Vaga aberta ("preciso de um baterista domingo"): data, cidade, local, valor | Quem abriu; os outros leem pela função, sem o endereço |
| `rede_convites` | Convite para tocar: data, local, valor, situação e de quem é a vez; `escala_id` liga à escala da igreja | As duas pessoas |
| `rede_mensagens` | A conversa de cada convite | As duas pessoas |
| `rede_avaliacoes` | Nota, texto e resposta de cada lado depois de tocar | Fechada; as funções mostram quando os dois avaliaram ou depois de 14 dias. Média para todos a partir de 3 pessoas; texto para as partes e para quem lidera uma igreja |
| `rede_bloqueios` | Quem bloqueou quem | Quem bloqueou |
| `rede_denuncias` | Denúncia com cópia do perfil e da conversa | Fechada; os revisores decidem |
| `rede_suspensos` | Contas tiradas da rede por um revisor | Fechada |

## Reservadas, sem uso no app hoje

`arranjos`, `bandas`, `contestacoes`, `sessoes_pratica` e `tentativas` vieram do
primeiro desenho do banco. Já têm RLS. `sessoes_pratica` só é tocada ao juntar músicas repetidas.

## Regras para mexer

1. Migração nova pega o próximo número livre do `main`: `pnpm --filter @mgb/api db:gerar`.
2. Tabela nova precisa de RLS, política e `GRANT` só do necessário. O teste de isolamento falha sem RLS.
3. Função que roda como dono (`SECURITY DEFINER`) precisa de `SET search_path = public, pg_temp`,
   `REVOKE ALL ... FROM PUBLIC` e `GRANT EXECUTE ... TO mgb_app`. O teste `protecoes.test.ts` confere.
4. Chave estrangeira não passa pelo RLS: antes de gravar um id que veio do pedido, confira que ele é da igreja.
