# ADR 0011: ouvir a música, cifrar e separar os instrumentos no aparelho da pessoa

- Situação: aceita (23/12/2026)

## Contexto

O Marcus pediu para o app ouvir uma música, separar os instrumentos, cifrar e achar os solos. Serviços prontos cobram por
minuto, e um servidor nosso com placa de vídeo custa por mês. Nos dois casos a gravação, que quase sempre tem dono, sairia
do aparelho, contra o ADR 0005.

## Decisão

- Tudo roda no navegador de quem usa, num trabalhador à parte (`packages/escuta`). O áudio não é enviado: não há rota na
  API nem ferramenta no MCP, de propósito, como nas faixas separadas. O custo por música é zero.
- Dois passos. **Cifrar** (tom, BPM, compassos, acordes e partes) leva segundos e serve em celular. **Separar** (voz,
  bateria, baixo e outros) só em computador com 8 GB ou mais, porque pede uns 3 GB de memória. Com os instrumentos
  separados o app dá nome às partes, diz quem toca em cada uma e acha os solos.
- Modelos: lv-chordia nos acordes, Basic Pitch nas notas, SCNet na separação, todos de licença livre
  (`packages/escuta/LICENCAS.md`). Andamento, compassos, partes e solos são contas nossas, sem modelo.
- Os modelos vêm do nosso servidor. Os dois pequenos ficam no repositório; o SCNet (13 MB) entra na construção da imagem,
  com revisão fixa e conferência do arquivo.
- A bateria também é conta nossa. Dos modelos prontos, o ADTOF e o LarsNet não permitem uso comercial, e o STRUM aprendeu com
  material da comunidade sem licença clara. O do Magenta (Onsets and Frames, treinado no E-GMD) foi medido nas mesmas 98
  gravações sintéticas: errou mais em bumbo, caixa e chimbal, e ganhou nos tambores, que passaram a ser achados pela altura do som.
- WebAssembly só é liberado para a pasta `/escuta/`, e só a página `/ouvir-musica` fica isolada, para usar vários núcleos.
- O resultado é rascunho. Vai para o editor da cifra, e só vale depois que a pessoa confere, diz a origem e salva.

## Consequências

- Medido em seis músicas sintéticas, com a resposta certa conhecida: acorde certo em 97% do tempo ou mais (medido em quatro), solos com perto
  de 9 em cada 10 notas certas, partes certas em cinco das seis. **Gravação de verdade é mais difícil e ainda não foi medida.**
- "Outros" junta guitarra, violão e teclado: o app não diz qual deles faz o solo.
- O andamento pode sair em dobro ou pela metade. A tela deixa trocar, e usa o BPM do cadastro quando existe. Em 6/8 a
  contagem de compassos pode não bater com a do cadastro, então o mapa não é preenchido.
- Acorde com sétima maior costuma sair simples, e o baixo separado tem notas a mais.
- A partitura veio depois, no [ADR 0012](0012-partitura-a-partir-do-som.md).
- Se um dia a separação precisar rodar em servidor (para o celular, por exemplo), é outra decisão, com custo e direitos.
