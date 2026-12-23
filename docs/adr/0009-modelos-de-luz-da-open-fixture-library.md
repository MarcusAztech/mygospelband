# ADR 0009: modelos de luz vêm da Open Fixture Library

- Situação: aceita
- Data: 23/12/2026

## Contexto

Cada refletor e cada moving usa os canais DMX numa ordem própria. Pedir essa ordem à igreja, letra por letra, não serve para quem não é técnico. O Marcus pediu o protocolo comum de mercado, com aparelhos genéricos e escolha de modelo, aproveitando um projeto aberto se houvesse.

## Decisão

- O protocolo continua sendo DMX512 por Art-Net.
- Os modelos de marca vêm da [Open Fixture Library](https://open-fixture-library.org), de licença MIT. O aviso da licença vai no arquivo de dados, no programa pronto e na tela.
- `apps/luz/ferramentas/converter-ofl.mjs` transforma a biblioteca em `src/modelos/ofl.json`, guardando só o que o programa usa: o papel de cada canal, o valor em que os outros canais descansam e as cores do disco.
- Os genéricos são escritos à mão em `src/modelos.ts`.
- O cadastro copia os canais do modelo. Atualizar a lista nunca muda uma luz que já funciona.

QLC+ e Open Lighting Architecture foram deixados de lado como dependência: seriam mais um programa para instalar e manter aberto no computador da igreja.

## Consequências

- Canal de estrobo, programa, som e reinício nunca é usado; o obturador fica no valor em que o modelo diz "aberto".
- Laser, máquina de fumaça e ventilador ficam de fora: não são luz de cena, e laser pode ferir os olhos.
- Modo que não dá para manter aceso sem piscar também fica de fora.
- Os modelos são feitos por voluntários e podem ter erro. Por isso todo cadastro termina num teste de cores, e sempre dá para montar os canais pelo manual.
