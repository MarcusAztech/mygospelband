# Luz do culto

Programa que roda no computador da igreja e leva a luz de cada música do MyGospelBand para fitas LED com [WLED](https://kno.wled.ge) e refletores DMX ligados num conversor Art-Net. Quem opera abre uma página no celular e toca em "Próxima parte".

## Usar

Precisa de Node 22 no computador, ligado na mesma rede das fitas.

```bash
pnpm install && pnpm --filter @mgb/contratos build && pnpm --filter @mgb/luz build
node apps/luz/dist/mgb-luz.mjs entrar              # e-mail e código, como no app
node apps/luz/dist/mgb-luz.mjs fita 192.168.0.50   # IP da fita
node apps/luz/dist/mgb-luz.mjs refletor 192.168.0.60 1 drgbw--   # refletor DMX
node apps/luz/dist/mgb-luz.mjs iniciar             # mostra o endereço e a senha da página
```

O arquivo `dist/mgb-luz.mjs` funciona sozinho: dá para copiar só ele para o computador da igreja.

## Refletor DMX

Precisa de um conversor de rede para DMX que aceite Art-Net. No refletor, escolha o modo de canais e o canal inicial (endereço DMX) e veja no manual o que cada canal faz. No cadastro vai uma letra para cada canal, na ordem: `d` dimmer, `r` vermelho, `g` verde, `b` azul, `w` branco e `-` para qualquer outro (estrobo, programa, cor pronta). Os canais com `-` ficam sempre em zero, para o estrobo do aparelho nunca disparar. Ao cadastrar, o refletor acende vermelho, verde e azul para conferir.

O Art-Net não confirma a chegada: "recebendo" na página quer dizer só que o computador está enviando. Só um programa deve mandar luz para o mesmo universo: feche o QLC+ ou a mesa antes de usar este.

## Como funciona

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
| `MGB_LUZ_PASTA` | `~/.mygospelband-luz` | configuração, acesso à conta e cópia dos cultos |
| `MGB_LUZ_PORTA` | `4700` | página de quem opera |

Outro tipo de luz entra implementando `Aparelho`, em `src/motor.ts`.
