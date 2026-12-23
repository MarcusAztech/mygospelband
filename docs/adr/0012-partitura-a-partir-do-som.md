# ADR 0012: partitura a partir do som, para todos os instrumentos

- Situação: aceita (23/12/2026)

## Contexto

O Marcus pediu para o app escrever a partitura de uma gravação, não ao vivo, para todos os instrumentos. O programa que ele
viu num vídeo (DeepPiano) é fechado e pago. As regras do ADR 0011 continuam: o som não sai do aparelho e o custo por
música é zero.

## Decisão

- Cada instrumento é ouvido sozinho: a faixa separada, quando há, ou a gravação inteira, quando ela é só dele. As notas que
  a escuta já achou (voz, baixo, solos e bateria) são usadas como estão, com as correções da pessoa.
- Piano e violão usam o Transkun 2 (MIT), convertido para o navegador em `piano.onnx`. Voz, solo e baixo usam o Basic Pitch
  com as contas de `notas.ts`. A bateria é a de `bateria.ts`.
- `partitura.ts` transforma notas em partitura, por contas nossas: compassos e tempos da escuta, semicolcheia ou tercina,
  mãos do piano pelo caminho mais cômodo, armadura e sinais pelo tom. `braco.ts` escolhe corda e casa da tablatura.
- O desenho é do abcjs (MIT), carregado só quando alguém abre uma partitura. Para corrigir, a pessoa baixa MusicXML, que o
  MuseScore abre: não vamos fazer um editor de partitura.
- Instrumento que lê noutro tom (sax, trompete, trompa) recebe a partitura já transposta.
- Meia precisão nos pesos, e não inteiros de 8 bits: com 8 bits o modelo inventava de 4% a 30% de notas.

## Consequências

- Medido com amostras de instrumentos de verdade tocando músicas montadas por nós. Piano, seis músicas: de 98 a 100% das notas
  achadas, e todas as que saíram estavam certas. Violão, três: 94 a 99% achadas, e 84 a 96% das que saíram estavam certas.
  **Gravação de verdade é mais difícil e ainda não foi medida.**
- Piano e violão demoram perto da duração da música num computador de 4 núcleos. Os outros levam segundos.
- "Outros" junta violão, guitarra e teclado: com os três tocando, a partitura sai misturada.
- O ritmo é arredondado. Não há dinâmica, ligadura de expressão, dedilhado nem repetição escrita.
- Os modelos do piano somam 26 MB no repositório e só são baixados por quem pede piano ou violão.
- A comparar: os modelos próprios de violão, baixo e sax de `xavriley/hf_midi_transcription` (MIT).
