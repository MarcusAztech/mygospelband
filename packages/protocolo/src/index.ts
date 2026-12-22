/**
 * O que o módulo de controle e o app dizem um ao outro.
 * `mensagens.ts` tem o significado e `midi.ts` tem os bytes: quem usa o pacote só lida com o significado,
 * e trocar de protocolo é trocar `midi.ts`.
 */
export * from './mensagens.js';
export { configurarCordas, escrever, ler } from './midi.js';
