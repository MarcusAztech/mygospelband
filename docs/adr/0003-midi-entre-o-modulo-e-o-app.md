# ADR 0003: MIDI 1.0 entre o módulo e o app

- Situação: aceita (21/12/2026)

## Contexto

O hardware tem um módulo de controle no centro: captador, caixinhas, fita e teclado falam com ele, e só ele fala com o app.
Teclados e baterias eletrônicas já usam MIDI, e as aulas já leem MIDI pelo navegador.

## Decisão

- Módulo e app trocam MIDI 1.0, por USB-C ou Bluetooth. Cada instrumento tem seu canal e cada corda tem o dela (MPE).
- O que o MIDI não prevê (placas ligadas, calibração, andamento, roteiro de luzes) vai em SysEx com JSON.
- O significado fica separado dos bytes em `packages/protocolo`.
- O módulo é dono do relógio. As luzes de uma música são mandadas antes, para o atraso do Bluetooth não aparecer.
- `apps/modulo` simula o módulo no computador.

## Consequências

- No iPhone o módulo só funciona com o app nativo: o Safari não tem Web MIDI.
- MIDI não leva som. Áudio, atualização do módulo e arquivos grandes irão pelo Wi-Fi.
- O app separa os canais só quando o aparelho é o módulo; teclado e bateria comuns valem em qualquer canal (`apps/mobile/src/lib/ensino/midi-eventos.ts`).
- O app manda luzes e andamento só ao módulo (`apps/mobile/src/lib/ensino/modulo.ts`). Os comandos próprios exigem a permissão de SysEx, pedida só quando o módulo aparece.
- A luz do palco (WLED e Art-Net) não muda.
