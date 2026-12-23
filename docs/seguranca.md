# Segurança

Como o MyGospelBand protege os dados das igrejas e o que manter ao mudar o código.
O banco está em [banco.md](banco.md).

**Achou uma falha?** Não abra issue nem PR contando o problema: o repositório é público. Fale direto com o mantenedor.

## Entrada

- Sem senha: código de 6 números por e-mail, vale 10 minutos, morre na 5ª tentativa errada, no máximo 5 por hora para cada e-mail.
- O código é guardado com HMAC e o segredo do servidor; o token da sessão, só como hash. Uma cópia do banco não abre conta nenhuma.
- A sessão dura 30 dias. A resposta é a mesma exista ou não a conta.
- As rotas abertas (login, links assinados, pedido de retirada) têm limite por IP. O IP usado é o que o proxy ligado na API
  anotou por último. **Se um segundo proxy entrar na frente, ajuste `UM_PROXY` em `app.ts`**, senão todos dividem o mesmo limite.

## Permissões

1. A rota confere login, igreja e papel (`exigirIgreja`). Quem não é da igreja recebe 404, e não 403, para não saber que ela existe.
2. O banco isola as igrejas de novo com RLS, mesmo que a rota erre.
3. O MCP usa as mesmas consultas e permissões da API e não escreve nada.

## Links sem login

Avisos da escala, agenda (.ics), repertório do convidado e autorização do responsável usam links assinados com o segredo do servidor.
Abrir o link só mostra; mudar algo exige apertar o botão (POST), porque leitores de e-mail abrem links sozinhos.

## No navegador

`services/api/src/protecoes.ts` põe os cabeçalhos em todas as respostas:

- **Content-Security-Policy**: só roda script do próprio endereço ou conhecido (por hash). Texto digitado não vira código.
  Script, fonte, imagem ou chamada de outro site é barrado de propósito: para liberar um, mude a regra e diga o motivo no PR.
- **WebAssembly** só roda no que vem de `/escuta/` (o trabalhador que ouve a música). A página do app continua sem poder.
  Só `/ouvir-musica` fica isolada de outros sites (COOP e COEP), para usar vários núcleos do computador.
- **HSTS**, `nosniff`, proibido abrir dentro de outro site, endereço da página não vai para outros sites,
  microfone, MIDI e localização só para o próprio app, câmera desligada. A localização só é lida quando a pessoa
  toca em "Usar onde estou", na rede de músicos ([ADR 0009](adr/0009-rede-de-musicos.md)).
- Dados (`/v1`) respondem `no-store`. As cópias para usar sem internet são do app, que as apaga ao sair da conta.

## Entrada de dados

- Todo corpo e parâmetro passa pelo contrato zod (`packages/contratos`), com tamanho máximo.
- Links precisam ser `https`. O servidor só busca endereços fixos: YouTube, Spotify, MusicBrainz, Stripe e os serviços de notificação dos navegadores.
- Arquivos têm tipo conferido pelo conteúdo, tamanho e quantidade limitados.
- HTML gerado no servidor escapa tudo; na planilha, texto que pareceria fórmula sai como texto.
- Erro interno vai para o log. Quem pediu recebe só uma mensagem genérica.

## Servidor

- A API roda sem root e sem a senha do dono do banco; ela só existe durante as migrações.
- Senhas e chaves ficam no servidor, nunca no repositório, que é público.
- Só o túnel chega na API: o firewall fecha 80 e 443. Cada publicação faz cópia do banco antes e volta sozinha se `/saude` falhar.

## Conferir antes de um PR

- [ ] Rota nova chama `exigirIgreja` com o papel certo e tem teste com alguém de outra igreja.
- [ ] Tabela ou função nova segue as regras de [banco.md](banco.md).
- [ ] Rota aberta tem limite de pedidos.
- [ ] Nada de e-mail, contato ou letra em log, auditoria ou mensagem de erro.
- [ ] `pnpm audit --prod` sem alerta novo no que roda no servidor.
