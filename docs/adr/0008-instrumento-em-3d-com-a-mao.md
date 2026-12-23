# ADR 0008: o instrumento em 3D, com a mão na posição

- Situação: aceita (23/12/2026)

## Contexto

O Marcus viu a guitarra em 3D de Mahesh Natamai (natamai.com/guitar) e pediu o conceito: a forma de mostrar o
instrumento, e não uma área de solos. Aquela página não traz licença, então nada dela entra aqui: nem código, nem
modelo, nem música. O desenho do braço diz onde apertar, mas não mostra que dedo vai em cada corda nem a pestana.

## Decisão

- Violão, guitarra e contrabaixo em 3D, com a mão que faz as notas, em `apps/mobile/src/lib/ensino/em-3d`. São formas
  nossas, desenhadas com three.js (MIT).
- `Instrumento3D` envolve o desenho do braço e põe a chave "Desenho / Em 3D". O desenho continua sendo o padrão, porque
  cada casa é um botão com nome para o leitor de tela. A escolha fica guardada no navegador.
- Os dedos do acorde saem da própria forma (`pose.ts`), com pestana quando cabe. O teste passa por todos os acordes do
  app e confere que a mão faz soar exatamente a forma pedida.
- Entra em Acordes, nos Exercícios de dedo e nos exercícios de nota e de acorde das aulas. No acorde aberto por cima da
  música, durante o culto, fica só o desenho.

## Consequências

- O arquivo do 3D tem cerca de 890 KB sem compressão, só carrega para quem escolhe o 3D e vem do próprio app.
- No aplicativo nativo fica só o desenho por enquanto.
- O dedilhado é calculado por regra: um professor ainda precisa revisar. Teclado e bateria ainda não têm 3D.
