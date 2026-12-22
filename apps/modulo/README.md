# Módulo simulado

Faz no computador o papel do módulo de controle, sem placa nenhuma. Serve para preparar o app antes de o hardware existir. O que ele diz e entende está em `packages/protocolo`.

## Usar

Precisa de Node 22, no Linux ou no Mac.

```bash
pnpm install && pnpm --filter @mgb/protocolo build
pnpm --filter @mgb/modulo start      # página em http://localhost:4710
```

Com o módulo ligado, abra uma aula no Chrome ou no Edge do mesmo computador: ele aparece como "MyGospelBand Módulo", do mesmo jeito que um teclado. Na página do módulo dá para tocar com a mão ou deixar tocando sozinho, com o erro de tempo que você quiser, para ver o app corrigir.

O app ouve o módulo, e cada aula aceita só o seu instrumento. Nas aulas de teclado e bateria ele também manda as luzes e o andamento, que aparecem na página do módulo. Para isso o navegador pede uma segunda permissão de MIDI; quem negar continua com a aula, só que sem luz.

Nas aulas de violão, guitarra e baixo, o app ouve as cordas pelo módulo no lugar do microfone e diz qual corda faltou ou saiu errada. As aulas de notas e acordes no braço não pedem permissão de MIDI: só acham o módulo se ela já foi dada, por exemplo numa aula de batida. Quem negar a segunda permissão segue pelo microfone.

`MGB_MODULO_PORTA` troca a porta da página, que só abre neste computador.

## Sem porta

- **Windows:** esta biblioteca não cria porta MIDI lá. A página abre, mas o app não enxerga o módulo.
- **Linux:** precisa do sequenciador do ALSA (`/dev/snd/seq`). Se faltar, `sudo modprobe snd-seq`.
