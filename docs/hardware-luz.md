# Placa de luz: o que ela precisa fazer

Guia para montar o hardware que solta os pacotes DMX no cabo. O programa `apps/luz` já faz o resto: músicas, cores, movings, cadastro e segurança. O palco simulado (`simular`) cumpre a parte de rede desta lista e serve de modelo para comparar.

```
app e culto  ->  computador da igreja (apps/luz)  ->  rede, Art-Net  ->  placa  ->  cabo DMX  ->  luzes
```

Nada disto foi testado ainda com uma placa ou com um refletor de verdade. Os números do DMX são os da norma ANSI E1.11 e os do Art-Net são os da especificação Art-Net 4: confira nos dois documentos antes de fabricar.

## 1. Receber a luz

UDP, porta 6454. O programa manda um pacote ArtDmx de 530 bytes por universo.

| Bytes | Conteúdo |
|---|---|
| 0 a 7 | `Art-Net` e um byte zero |
| 8 e 9 | `00 50`, que é o código 0x5000 com o byte menor primeiro |
| 10 e 11 | versão, `00 0E` |
| 12 | sequência, de 1 a 255; pacote mais velho que o último deve ser descartado |
| 13 | porta física, sempre 0 |
| 14 e 15 | universo, byte menor primeiro |
| 16 e 17 | quantidade de canais, byte maior primeiro: `02 00` (512) |
| 18 a 529 | valor dos canais 1 a 512 |

- Com a luz mudando, chega um pacote a cada 40 ms. Com ela parada, um a cada 800 ms.
- Sem pacote, a placa deve manter o último quadro no cabo. Se o computador cair, o palco não apaga.
- Ao ligar, antes do primeiro pacote, a placa manda tudo em zero.

## 2. Soltar no cabo DMX

- RS-485, 250 mil bits por segundo, 8 bits, sem paridade, 2 bits de parada.
- Cada quadro: pausa (break) de pelo menos 92 µs, marca de pelo menos 12 µs, um byte zero e os 512 canais. Um quadro cheio leva perto de 23 ms, o que dá até 44 por segundo.
- A placa repete o quadro sem parar, mesmo sem novidade da rede. Muito refletor apaga ou entra em modo automático se o DMX some.
- Nunca troque os valores no meio de um quadro: copie o pacote inteiro entre um quadro e outro.
- Conector XLR de 5 pinos pela norma; os aparelhos baratos usam o de 3. Pino 1 é a malha, 2 é o negativo (Data-) e 3 é o positivo (Data+).
- Resistor de 120 ohms entre os pinos 2 e 3 na última luz da linha. Até 32 aparelhos por linha.
- Isole a saída da placa (transceptor RS-485 isolado): um refletor com defeito pode mandar tensão pelo cabo.

## 3. Aparecer na busca

O botão "Procurar conversores na rede" manda um ArtPoll (código 0x2000) em broadcast. A placa responde com ArtPollReply (código 0x2100), de 239 bytes, com o IP, o nome e os universos que solta. A função `resposta`, em `apps/luz/src/rede.ts`, monta esse pacote byte a byte.

## 4. Contar que luzes tem (opcional)

Se a placa souber o que está ligado nela, responde `GET /mgb/luz` e a igreja não escolhe modelo nenhum. O formato está no [ADR 0006](adr/0006-controlador-de-luz-por-art-net.md). Sem isso, a placa funciona como qualquer conversor de mercado, e a pessoa cadastra as luzes na página.

## 5. Conferir a placa

1. Rode `iniciar`, abra "Cadastrar as luzes" e toque em "Procurar conversores na rede": a placa deve aparecer com o nome dela.
2. Cadastre uma luz genérica no canal 1 e teste branco, vermelho, verde e azul.
3. Feche o programa: a luz deve ficar como estava.
4. Cadastre uma luz que termine no canal 512 e teste de novo: erros de contagem aparecem ali.
