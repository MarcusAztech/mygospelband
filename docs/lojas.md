# Publicar nas lojas

Conferido em 22/12/2026. As regras mudam: confira os links antes de enviar.

## Antes de enviar (bloqueia)

1. **Conferir som e microfone num celular de verdade.** O app nativo já toca (metrônomo, aulas, banda de apoio, faixa guia) e ouve (afinador, canto, instrumentos), mas isso só foi compilado, nunca ouvido num aparelho. Teclado MIDI, partituras, faixas separadas, notificações e o modo sem internet continuam só no navegador.
2. **Contas nas lojas** (abaixo).
3. **Responsável e contato** no servidor: `RESPONSAVEL_NOME` e `CONTATO_EMAIL`. Aparecem em `/privacidade` e `/termos`.
4. **Revisão do advogado** nos dois textos (`services/api/src/rotas/legal.ts`).
5. **Teste em celular de verdade**, com o APK do workflow *App nativo*.

## Contas

| | Google Play | Apple |
|---|---|---|
| Conta de empresa | Precisa do número D-U-N-S, grátis, até 30 dias para sair | Precisa do número D-U-N-S |
| Conta de pessoa física | Teste fechado com 12 pessoas por 14 dias seguidos antes de publicar | Seu nome aparece como vendedor |
| Fica público | Nome legal, endereço, e-mail e telefone (empresa) | Nome do vendedor |

Recomendado: conta de empresa nas duas.
Fontes: [dados da conta do Google](https://support.google.com/googleplay/android-developer/answer/13628312), [teste fechado](https://support.google.com/googleplay/android-developer/answer/14151465), [inscrição na Apple](https://developer.apple.com/programs/enroll/).

Também é preciso uma conta grátis no [Expo](https://expo.dev/signup), que gera e assina os apps na nuvem.

## Gerar e enviar

O identificador `br.dev.aztech.mygospelband` não pode mudar depois da primeira publicação.

```bash
cd apps/mobile
npx eas-cli login
npx eas-cli init                                        # só na primeira vez; grava o projeto no app.json
npx eas-cli build --profile previa --platform android   # APK para testar
npx eas-cli build --profile producao --platform all     # arquivos das lojas; o número da versão sobe sozinho
npx eas-cli submit --profile producao --platform android  # vai para o teste interno, como rascunho
npx eas-cli submit --profile producao --platform ios      # vai para o TestFlight
```

O primeiro envio ao Google costuma precisar ser feito à mão na Play Console. Guarde as chaves de assinatura no EAS, que as cria no primeiro build.

Depois das contas criadas, falta ligar os links do convite ao app (`associatedDomains` e `assetlinks.json`): eles usam o Team ID da Apple e a impressão da chave do Google.

## Conta para quem revisa

O login é por código no e-mail, e quem revisa não tem acesso a ele. No servidor, defina `REVISAO_EMAIL` e `REVISAO_CODIGO` (6 números) e reinicie a API: essa conta entra com o código fixo. Crie nela uma igreja só com dados de exemplo. Tire as variáveis quando a revisão terminar.

## Pagamento dentro do app

- Apple [3.1.3(c)](https://developer.apple.com/app-store/review/guidelines/): plano vendido direto para organizações pode ser contratado fora do app. Plano de pessoa física precisa da compra da Apple.
- No app não pode haver preço com botão, link ou convite para pagar em outro lugar. No Brasil a Apple [permite link externo](https://developer.apple.com/support/payment-options-on-the-app-store-in-brazil/) com autorização especial, comissão e a compra dela ao lado.
- Google: [política de pagamentos](https://support.google.com/googleplay/android-developer/answer/9858738) na mesma linha.
- Decisão para a primeira versão: contratar e ver preço só na web.

## Ficha

**Nome:** MyGospelBand
**Subtítulo (Apple, até 30):** Escala e cifra para o louvor
**Descrição curta (Google, até 80):** Escala, repertório e cifra do ministério de louvor, num app só.
**Palavras-chave (Apple, até 100):** `louvor,igreja,escala,cifra,ministerio,banda,repertorio,musica,ensaio,culto,gospel,letra`
**Categoria:** Música. **Idioma:** português (Brasil). **Preço:** grátis.

**Descrição:**

> O MyGospelBand organiza o ministério de louvor da sua igreja.
>
> ESCALA
> • Monte a escala de cada culto e ensaio e veja quem confirmou.
> • Cada músico responde pelo app, marca os dias em que não pode e pede troca.
> • O rodízio sugere quem escalar.
>
> REPERTÓRIO E CIFRA
> • Guarde as músicas da igreja com tom, andamento e versão.
> • Acompanhe a cifra no culto, no tom do dia e com capotraste.
> • Toque num acorde para ver como se faz.
>
> MINISTÉRIO
> • Roteiro do culto, tarefas, recados e chegada num lugar só.
> • Convide a banda com um link.
>
> Entre com o seu e-mail, sem senha.

Depois de conferir o som num celular, acrescente as aulas, o afinador e o metrônomo à descrição e às imagens.

**Endereços:** privacidade `https://mygospelband.aztech.dev.br/privacidade`, termos `/termos`, excluir conta `/excluir-conta`, suporte: o e-mail de contato.

## Respostas dos formulários

**Rede de músicos.** Liga adultos de igrejas diferentes: só para maiores de 18 dos dois lados, perfil desligado até a pessoa salvar, bloquear e denunciar na busca, na vaga e no convite, e a denúncia chega a quem mantém o app (tela Avisos e pedidos). Depois de tocar, os dois se avaliam; a denúncia leva a avaliação junto, e suspender a conta tira as avaliações dela. O cachê é por serviço presencial entre pessoas e é pago fora do app, então não usa a compra da loja (Apple 3.1.3(e)). Declare no questionário de classificação que há contato entre usuários.

**Dados coletados (Apple e Google).** Ligados à pessoa, só para o app funcionar, sem rastreamento e sem anúncio: nome, e-mail, conteúdo criado (músicas, letras, recados, mensagens, perguntas ao professor de IA, pedidos de oração), uso do app (aulas e treinos), identificador da conta. Nascimento só para o professor de IA e para a rede de músicos (maiores de 18). Contato de convidados, do responsável e, se a pessoa quiser, o próprio WhatsApp na rede. **Localização aproximada**, opcional: na rede de músicos, só na versão web, quem toca em "Usar onde estou" e salva o perfil guarda um quadrado de uns 2 km; no app nativo a pessoa só escolhe a cidade. **Dado sensível:** o pedido de oração, opcional, pode falar de saúde e de fé. Na Apple, marque *Sensitive Info*; no Google, *Crenças políticas ou religiosas* e *Informações de saúde*, as duas como opcionais. É um app de igreja, então participar já indica religião: confirmar com o advogado. Não coletamos localização exata, agenda de contatos, áudio nem foto. Transmissão criptografada: sim. A pessoa pode pedir a exclusão: sim.

**Compartilhamento:** a pergunta ao professor de IA vai para a Anthropic, se ele estiver ligado.

**Classificação etária:** sem violência, sexo, apostas ou drogas. Há conteúdo criado por usuários (recados e conversa na igreja e músicas da comunidade), com denúncia. Há inteligência artificial que responde por texto, com autorização do responsável para menores de 16.

**Público-alvo (Google):** 13 anos ou mais. Marcar crianças abaixo disso leva às regras do programa para famílias. Confirmar com o advogado junto com o ECA Digital.

**Criptografia (Apple):** só HTTPS padrão; já declarado no `app.json`.

**Permissões:** câmera e fotos, só para o avatar. Microfone, para afinar e dar nota nos exercícios; o som é analisado no aparelho e não é gravado nem enviado.

## Imagens

Ficam na pasta `lojas` dos arquivos do projeto: iPhone 1320×2868, iPad 2064×2752, Android 1080×1920, ícone 512 e destaque 1024×500 do Google. Foram feitas na versão web com dados inventados; refaça no app nativo antes de enviar.
