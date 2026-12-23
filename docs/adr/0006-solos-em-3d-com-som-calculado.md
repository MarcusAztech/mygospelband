# ADR 0006: solos em 3D, com o som calculado no aparelho

- Situação: aceita (23/12/2026)

## Contexto

O Marcus pediu para trazer o conceito de um solo jogável no navegador, como o que Mahesh Natamai publicou em
natamai.com/guitar: a mão tocando numa guitarra em 3D, com o som recriado. Aquela página usa solos famosos e não
traz licença, então nada dela entra aqui: nem código, nem modelo, nem tablatura, nem áudio.

## Decisão

- **Músicas:** só melodia em domínio público ou nossa, com arranjo escrito aqui (`services/api/src/conteudo/solos.ts`).
  O contrato guarda nota por nota: corda, casa, dedo e técnica. O teste confere compasso, tom e a melodia do hino.
- **Som:** corda por guia de onda digital (`lib/solo/sintese.ts`), sem gravação. Bend, ligado e deslize mudam a corda
  com ela soando. Cada velocidade é calculada de novo, por isso o tom não muda. Os pedais são da Web Audio.
- **Imagem:** three.js (MIT), num arquivo separado que só carrega ao abrir um solo. A guitarra e a mão são formas nossas.
  O relógio é o do som: a cena pergunta em que pulso ele está.
- **"Sua vez":** o app ouve o instrumento e só anda quando a nota sai certa. Não vale nota nem entra no histórico.

## Alternativas

- *Amostras gravadas:* soam melhor sem esforço, mas pesam, têm direitos próprios e não fazem bend contínuo.
- *Braço plano das aulas, sem 3D:* mais leve, mas não mostra a mão. Ficou como reserva para quem não tem WebGL.

## Consequências

- No app do celular (nativo) fica o braço plano com a nota simples: lá o motor interpreta o código e a síntese demoraria.
- O arquivo do 3D tem cerca de 880 KB sem compressão e entra na cópia para usar sem internet.
- Só foi conferido com som simulado. Timbre, dedilhado e escuta precisam de um guitarrista e de instrumento real.
