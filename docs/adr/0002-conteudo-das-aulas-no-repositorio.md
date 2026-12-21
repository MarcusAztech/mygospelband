# ADR 0002: conteúdo das aulas no repositório, progresso no banco

- Situação: aceita (21/12/2026)

## Contexto

A especificação (p11) prevê tabelas `trilhas`, `modulos`, `aulas` e `exercicios`. Na F1 só a equipe escreve aulas
(teclado pelo MIDI e canto pelo microfone), e as aulas têm licença CC BY-SA. Professores e comunidade publicam a partir da F3.

## Decisão

- Trilhas, módulos, aulas e exercícios da F1 ficam em `services/api/src/conteudo/`, versionados no Git, validados pelo
  contrato `Aula` em teste. A API serve esse conteúdo em `/v1/trilhas` e `/v1/aulas/:aulaId`, sem login.
- No banco fica só o que é de cada pessoa: `progresso_aulas` (melhor nota, tentativas, concluída) e `nivelamentos`,
  com RLS por `usuario_id`. O nível vai para `perfis_musicais.nivel`.
- Os ids das aulas são estáveis (`teclado-1-1`): o progresso é guardado por eles e nunca podem ser reaproveitados.
- A nota é calculada no app (o MIDI é exato) e enviada à API. Na F1 a nota é para o próprio aluno; quando ela valer
  para o selo de prontidão, a avaliação passa a ser conferida no servidor.

## Consequências

- Revisar e corrigir uma aula é um PR, com histórico e revisão, sem painel de edição na F1.
- Quando chegarem aulas de professores (F3), entram as tabelas de conteúdo; as aulas oficiais podem ser importadas
  para elas com os mesmos ids.

## Atualização (21/12/2026): cordas e bateria

- Violão, guitarra, baixo e bateria seguem a mesma decisão, com um arquivo por instrumento em `conteudo/`.
- Cordas são ouvidas pelo microfone, no próprio aparelho (`apps/mobile/src/lib/ensino/ouvido.ts`): altura por
  autocorrelação, ataque pelo aumento dos agudos e acorde por comparação das 12 notas com os acordes maiores e
  menores (ou só com power chords). Na dúvida, o app pede para tocar de novo e não desconta.
- No ritmo pelo microfone, o atraso constante de até 120 ms é descontado: é do aparelho, não do aluno. Sem fone, o
  clique toca só na contagem, para o microfone não contar o clique como golpe.
- Os testes usam cordas sintéticas. Os limites (clareza do acorde, ataque) precisam ser conferidos com instrumentos
  reais no piloto antes de a nota valer para o selo de prontidão.
