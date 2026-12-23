# Luz do culto

Programa que roda no computador da igreja e leva a luz de cada música do MyGospelBand para fitas LED com [WLED](https://kno.wled.ge) e refletores DMX ligados num conversor Art-Net. A luz segue sozinha a faixa guia do app; sem ela, quem opera abre uma página no celular e toca em "Próxima parte". O mesmo programa passa a letra no Holyrics.

## Usar

Precisa de Node 22 no computador, ligado na mesma rede das fitas.

```bash
pnpm install && pnpm --filter @mgb/contratos build && pnpm --filter @mgb/luz build
node apps/luz/dist/mgb-luz.mjs entrar              # e-mail e código, como no app
node apps/luz/dist/mgb-luz.mjs fita 192.168.0.50   # IP da fita
node apps/luz/dist/mgb-luz.mjs refletor 192.168.0.60 1 drgbw--   # refletor DMX
node apps/luz/dist/mgb-luz.mjs controlador 192.168.0.70   # controlador do MyGospelBand
node apps/luz/dist/mgb-luz.mjs iniciar             # mostra o endereço e a senha da página
```

As luzes também se cadastram pela página, sem o terminal. Sem `entrar`, o `iniciar` abre do mesmo jeito, só com a luz geral: dá para cadastrar e testar tudo antes.

O arquivo `dist/mgb-luz.mjs` funciona sozinho: dá para copiar só ele para o computador da igreja.

## Cadastrar as luzes pela página

Na página de quem opera, toque em "Cadastrar as luzes":

1. Escolha o aparelho: um genérico, um de marca pela busca ou os canais pelo manual.
2. Escolha o modo que está no visor do aparelho e diga quantas iguais existem. A página acha canais livres e mostra o endereço, e as chavinhas, de cada uma.
3. Diga o IP do conversor Art-Net, ou toque em "Procurar conversores na rede".
4. Salve e teste as cores. Se saírem trocadas, troque o modo ou monte pelo manual.

O mapa no fim da página mostra que canais de cada universo estão em uso. Mudar o canal de uma luz leva junto o lugar dela na foto e a mira do moving. Enquanto o programa estiver aberto, cadastre só pela página: o que o terminal mudar ele não vê, e pode apagar.

Os modelos de marca vêm da [Open Fixture Library](https://open-fixture-library.org) (licença MIT, ver o [ADR 0009](../../docs/adr/0009-modelos-de-luz-da-open-fixture-library.md)). Para atualizar a lista, veja o começo de `ferramentas/converter-ofl.mjs`.

## Refletor DMX

Precisa de um conversor de rede para DMX que aceite Art-Net. No refletor, escolha o modo de canais e o canal inicial (endereço DMX) e veja no manual o que cada canal faz. No cadastro vai uma letra para cada canal, na ordem: `d` dimmer, `r` vermelho, `g` verde, `b` azul, `w` branco, `a` âmbar, `u` ultravioleta, `c`, `m` e `y` para os filtros ciano, magenta e amarelo, e `-` para qualquer outro (estrobo, programa, cor pronta). Um canal que só serve em parte leva a faixa: `d(8-134)`. Os canais com `-` ficam sempre em zero, para o estrobo do aparelho nunca disparar. Ao cadastrar, o refletor acende vermelho, verde e azul para conferir.

O Art-Net não confirma a chegada: "recebendo" na página quer dizer só que o computador está enviando. Só um programa deve mandar luz para o mesmo universo: feche o QLC+ ou a mesa antes de usar este.

## Luzes pela foto do palco

Na página de quem opera, toque em "Montar as luzes pela foto do palco". Tire a foto de frente. O programa acende uma luz por vez, em branco e sem piscar, e você toca nela na foto (numa fita, nas duas pontas). Marque fora do culto: as outras luzes se apagam enquanto isso.

Com os lugares marcados, as duas cores da cena se dividem pelo palco inteiro conforme o desenho dela (alternadas, lados e centro, de um lado ao outro, em cima e embaixo), e o "respirar" vai do centro para as pontas. Luz sem lugar marcado continua funcionando, alternando as cores na ordem do cadastro. A mesma página mostra a prévia de cada parte em cima da foto.

A foto fica em `palco.jpg`, na pasta de configuração deste computador, e não vai para o servidor. O celular a reduz antes de mandar, e com isso ela perde a localização gravada pela câmera. Foto nova apaga as marcas.

## Testar sem nenhuma luz

`simular` abre um palco de mentira neste computador. Em outra janela, rode `controlador 127.0.0.1:4720` e depois `iniciar`: o que acenderia na igreja acende na página do simulado. São 8 refletores e 2 movings; `simular fita` acrescenta uma fita no chão.

## Controlador do MyGospelBand

Ainda não existe a placa, só o simulado. O que ela precisa fazer está em [docs/hardware-luz.md](../../docs/hardware-luz.md). Ela conta que luzes tem em `GET /mgb/luz` e recebe a luz por Art-Net, então ninguém digita canal. O formato está no [ADR 0006](../../docs/adr/0006-controlador-de-luz-por-art-net.md) e em `src/controlador.ts`.

## Moving head

No cadastro, `p` é o giro, `t` a inclinação, `P` e `T` o ajuste fino de cada um. Um número entre colchetes deixa o canal sempre nesse valor, para o que o aparelho precisa para acender, como o obturador aberto: `refletor 192.168.0.60 20 pPtT[255]drgb--`. Veja o valor no manual e nunca use um que ligue o estrobo. O disco de cores (`C`) só funciona escolhendo o modelo na página, porque a lista de cores vem com ele: o programa usa a mais parecida com a da cena. Pelo terminal, moving sem vermelho, verde e azul acende só em branco.

Na página da foto, toque em "Mirar" e guarde dois pontos, um no palco e um no alto. Nas partes com movimento, ele anda devagar entre os dois, e em nenhum outro lugar. Nas outras, fica no palco. Sem pontos guardados, fica parado no meio do curso.

## Holyrics

A letra projetada pelo [Holyrics](https://holyrics.com.br) segue a faixa guia do app. No Holyrics, em Arquivo, Configurações, API Server: ligue o acesso local e, em "gerenciar permissões", crie um token que permita `GetSongPlaylist`, `SearchSong`, `ShowSong`, `GetCurrentPresentation` e `ActionGoToIndex`. Depois:

```bash
node mgb-luz.mjs holyrics 127.0.0.1:8091 TOKEN   # o endereço e a porta aparecem na mesma tela do Holyrics
```

- Quando alguém começa a música no app para a banda toda, o Holyrics abre a música de mesmo título, na contagem, e troca o slide um tempo antes de cada parte.
- A parte de cada slide vem da descrição do slide ("Verse 1", "Chorus", "Refrão"). Se a música não tem nenhuma, vale a letra guardada no app, comparada pelo texto.
- Se quem opera põe outra coisa na tela, o programa não mexe mais até a próxima música.
- Para levar as letras do app ao Holyrics sem digitar de novo, use "Baixar as letras deste culto para o Holyrics", em Ensaiar, e abra o arquivo no Holyrics em Músicas, Importar, Outros, "Holyrics File JSON". O título vai igual ao do app, que é o que este programa procura.
- O programa não cria nem altera músicas no Holyrics. A página de quem opera diz quais músicas do culto não foram achadas.
- O token vai por HTTP comum. Se o Holyrics estiver em outro computador, use a rede da equipe.

## Como funciona

- A luz segue quem comanda a música no app, em "Para a banda toda". Sem internet no meio da música, segue pelo último plano. Tocar numa parte na página vale até a próxima música.

- Baixa os cultos a cada 5 minutos e guarda uma cópia. Sem internet, usa a última cópia. A escala (nomes e contatos) não é guardada.
- Trocar de culto ou de música é sempre de quem opera. O programa só escolhe o culto ao abrir ou quando o atual já passou.
- Com o **Automático** ligado, a parte passa sozinha pelo BPM e pelos compassos do mapa. O programa não ouve a banda: toque na parte bem no começo dela para acertar o tempo. Na última parte ele espera. Parte sem compassos também espera o toque.
- O movimento é feito daqui, só com o brilho, e nunca passa de 2 piscadas por segundo, para proteger quem é fotossensível. Os efeitos prontos do WLED não são usados.
- A fita que cai ou reinicia recebe de novo a cena da vez. Se o programa parar, a fita continua na última luz; com refletor DMX, isso depende do conversor.
- O programa muda a luz do momento, sem gravar nada na configuração da fita.
- A página pede uma senha de seis números, com trava depois de dez erros. Ela usa HTTP comum: use na rede da equipe, não na dos visitantes.

## Pastas e portas

| Variável | Padrão | Para quê |
|---|---|---|
| `MGB_LUZ_PASTA` | `~/.mygospelband-luz` | configuração, acesso à conta, cópia dos cultos, foto e lugar das luzes |
| `MGB_LUZ_PORTA` | `4700` | página de quem opera |

Outro tipo de luz entra implementando `Aparelho`, em `src/motor.ts`.
