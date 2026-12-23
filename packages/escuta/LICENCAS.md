# O que a escuta usa de outras pessoas

Vai junto com o app em `/escuta/LICENCAS.md`.

| O quê | De quem | Licença | Para quê |
| --- | --- | --- | --- |
| `acordes.onnx` | [lv-chordia 1.1.0](https://github.com/music-x-lab/ISMIR2019-Large-Vocabulary-Chord-Recognition), Music X Lab (Jiang e outros, ISMIR 2019) | MIT | acordes |
| `notas.onnx` | [Basic Pitch 0.4.0](https://github.com/spotify/basic-pitch), Spotify | Apache 2.0 | notas dos solos e do baixo |
| `piano.onnx` e `piano-notas.onnx` | [Transkun 2.0.1](https://github.com/Yujia-Yan/Transkun), Yujia Yan | MIT | notas do piano e do violão, para a partitura |
| `scnet/scnet.int8.onnx` | [SCNet](https://github.com/starrytong/SCNet) (Tong e outros, ICASSP 2024), no formato de [audiojs/scnet](https://huggingface.co/audiojs/scnet) | MIT | separar os instrumentos |
| `@audio/neural-separate` 0.7.1 | Dmitry Iv. e audiojs | MIT | corta a música em pedaços e junta de volta |
| `onnxruntime-web` 1.31.1 | Microsoft | MIT | roda os modelos no navegador |
| `abcjs` 6.7.3 (no app, fora desta pasta) | Paul Rosen e Gregory Dyke | MIT | desenha a partitura |

O SCNet foi treinado com o MUSDB18-HQ, um conjunto de músicas liberado para pesquisa. O autor confirmou por escrito
que os pesos são MIT e podem ser repassados, também convertidos ([starrytong/SCNet#35](https://github.com/starrytong/SCNet/issues/35)).
Se a licença das músicas do treino alcança os pesos é discussão aberta: **confirmar com um advogado antes de cobrar por esta função.**

O Transkun foi treinado com o MAESTRO, um conjunto de gravações de piano liberado para uso não comercial (CC BY-NC-SA 4.0). O
código e os pesos são MIT. Vale o mesmo cuidado: **confirmar com um advogado antes de cobrar pela partitura.**

Ficaram de fora por causa da licença: HTDemucs (pesos só para uso pessoal e pesquisa), madmom (pesos sem uso comercial),
Essentia (AGPL), e na partitura PTify, ADTOF, MuScriptor e GAME (pesos sem uso comercial).

`acordes.onnx` é o modelo original em outro formato, feito por [ferramentas/converter-acordes.py](ferramentas/converter-acordes.py):
três das cinco redes, com a média das respostas, em meia precisão. A diferença para o original ficou abaixo de 0,001 na chance de cada acorde.
`notas.onnx` é o arquivo original, sem mudança.
`piano.onnx` e `piano-notas.onnx` são o modelo original em dois pedaços e em meia precisão, feitos por
[ferramentas/converter-piano.py](ferramentas/converter-piano.py). O retrato do som e a escolha das notas foram reescritos em `src/piano.ts`.

## lv-chordia

```
MIT License

Copyright (c) 2023 Music X Lab

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Transkun

```
MIT License

Copyright (c) 2021 Yujia Yan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## abcjs

```
Copyright (c) 2009-2026 Paul Rosen and Gregory Dyke

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
```

## Basic Pitch

Licença Apache 2.0: <https://www.apache.org/licenses/LICENSE-2.0>

```
Basic Pitch
Copyright 2022 Spotify AB

This product includes software developed at
Spotify AB (http://www.spotify.com/).

This product includes software from Librosa (ISC).
* Copyright (C) 2013--2017, librosa development team.

This product includes software from mir_eval (MIT)
* Copyright (C) 2014 Colin Raffel

This product includes software from numpy (BSD)
* Copyright (C) 2005-2022, NumPy Developers.

This product includes software from pretty-midi (MIT)
* Copyright (C) 2014 Colin Raffel

This product includes software from resampy (ISC)
* Copyright (C) 2016, Brian McFee

This product includes software from scipy (BSD)
* Copyright (C) 2001-2002 Enthought, Inc. 2003-2022, SciPy Developers

This product includes software from tensorflow (Apache 2.0)
* Copyright (C) 2019 Google, LLC <packages@tensorflow.org>

The tests for `basic-pitch` include audio files from the
Vocadito dataset liscened under Creative Commons
Attribution 4.0 International. The dataset can be found at:
https://zenodo.org/record/5578807#.YnRm5vPMKDU
```

## SCNet

```
MIT License. Copyright (c) 2024 starrytong
```

## @audio/neural-separate

```
@audio/neural-separate
Copyright 2026 Dmitry Iv. and audiojs contributors

This product includes a JavaScript translation of parts of open-unmix-pytorch
(https://github.com/sigsep/open-unmix-pytorch) and norbert (https://github.com/sigsep/norbert):
filtering.py's multichannel Wiener filter and its expectation-maximization, with their defaults,
and model.Separator's 300-frame windowing, into separate.js. Both under the MIT License:

    Copyright (c) 2019 Inria (Fabian-Robert Stöter, Antoine Liutkus)

This product includes a JavaScript translation of parts of Demucs
(https://github.com/facebookresearch/demucs): apply.apply_model's segment overlap-add and
htdemucs.py's spectrogram framing, into separate.js. Under the MIT License:

    Copyright (c) Meta Platforms, Inc. and affiliates.

This product includes a JavaScript translation of parts of Music-Source-Separation-Training
(https://github.com/ZFTurbo/Music-Source-Separation-Training): utils/model_utils.py's demix(),
its segments, fades and reflection, into separate.js. Under the MIT License:

    Copyright (c) 2024 Roman Solovyev (ZFTurbo)

This product includes a JavaScript translation of parts of cocktail-fork-separation
(https://github.com/merlresearch/cocktail-fork-separation): mrx.py's three STFTs, masks and iSTFTs, and
separate.py's input loudness, into separate.js. Under the MIT License:

    Copyright (c) 2023 Mitsubishi Electric Research Laboratories (MERL)

This product includes a JavaScript translation of parts of TIGER (https://github.com/JusperLee/TIGER):
look2hear/models/tiger_dnr.py's TIGERDNR.wav_chunk_inference, its segments and their sum, into separate.js.
Under the MIT License:

    Copyright (c) 2026 Kai Li

This product includes a JavaScript translation of parts of pyloudnorm
(https://github.com/csteinmetz1/pyloudnorm): meter.py's integrated loudness and iirfilter.py's K-weighting
coefficients, into separate.js. Under the MIT License:

    Copyright (c) 2018 Christian Steinmetz

The MIT License, for each notice above:

    Permission is hereby granted, free of charge, to any person obtaining a copy of this
    software and associated documentation files (the "Software"), to deal in the Software
    without restriction, including without limitation the rights to use, copy, modify, merge,
    publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons
    to whom the Software is furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in all copies or
    substantial portions of the Software.

    THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
    INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR
    PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE
    FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
    OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
    DEALINGS IN THE SOFTWARE.

No model weights are included. The export scripts write them to the local cache, and the compact
files of SCNet-large, SCNet, MRX and TIGER are fetched from huggingface.co/audiojs (scnet-large, scnet,
mrx, tiger-dnr, each with its licence and model card); their terms are their authors' (Open-Unmix
umxhq: MIT; SCNet and SCNet-large: MIT, Copyright (c) 2024 starrytong, redistributable converted with
attribution, github.com/starrytong/SCNet/issues/35; Demucs htdemucs
weights: see the README; MRX: MIT, Copyright 2023 Mitsubishi Electric Research Laboratories (MERL), the
repository's .reuse/dep5 naming each checkpoint; TIGER's DnR model: Apache 2.0, its model card,
huggingface.co/JusperLee/TIGER-DnR).
```
