# Protocolo das placas

O que o módulo de controle e o app dizem um ao outro, em MIDI 1.0 (ADR 0003).

- `mensagens.ts`: o significado (tocar corda 3, acender tecla, andamento). É só isto que o resto do código usa.
- `midi.ts`: os bytes. Trocar de protocolo é trocar este arquivo.

```ts
escrever({ tipo: 'toca', origem: { instrumento: 'corda', corda: 3 }, nota: 55, forca: 100 }); // 93 37 64
ler([0x93, 0x37, 0x64]);
```

| Canal | Uso |
|---|---|
| 1 | mensagens para todas as cordas (MPE) |
| 2 a 7 | cordas 1 (mais aguda) a 6 |
| 8 | teclado |
| 10 | bateria, notas do General MIDI |
| 11 e 12 | luzes da mão direita e da esquerda |
| 13 | caixinhas |

Comandos vão em SysEx: `F0 7D "MGB" versão código JSON F7`. O id `7D` é só para protótipos: **antes de vender qualquer placa é preciso um id de fabricante da MIDI Association**. Quem não conhece um comando o ignora.
