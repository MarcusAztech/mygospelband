/** Escreve por extenso o que a voz do aparelho leria errado: cifras, sustenidos, compassos e graus. */

const NOTAS: Record<string, string> = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
const TIPOS: Record<string, string> = { m: ' menor', 7: ' com sétima', m7: ' menor com sétima', maj7: ' com sétima maior', 5: ' com quinta', sus4: ' com quarta', add9: ' com nona' };
const GRAUS: Record<string, string> = { i: 'um', ii: 'dois', iii: 'três', iv: 'quatro', v: 'cinco', vi: 'seis', vii: 'sete' };

const nota = (letra: string, acidente = '') => `${NOTAS[letra]}${acidente === '#' ? ' sustenido' : acidente === 'b' ? ' bemol' : ''}`;
const ACORDE = /(?<![\p{L}\d#"“])([A-G])([#b]?)(maj7|m7|m|7|5|sus4|add9)?(?:\/([A-G])([#b]?))?(?![\p{L}\d#"”])/gu;
/** "A", "E" e "Em" também são palavras: no começo da frase e sem pontuação logo depois, são palavra. */
const PALAVRAS = ['A', 'E', 'Em'];

export function paraFalar(texto: string): string {
  return texto
    .replace(/\b[iv]+(?:–[iv]+)+\b/gi, (graus) => graus.split('–').map((g) => GRAUS[g.toLowerCase()] ?? g).join(', '))
    // A contagem: "dois i e A", com o A só para dar força.
    .replace(/(?<=\bi e )"?A"?(?=[.,])/g, 'a').replace(/"A"/g, '"a"')
    // "Lá menor (Am)": em voz alta, seria dizer duas vezes a mesma coisa.
    .replace(/ \([A-G][#b]?(?:maj7|m7|m|7|5|sus4|add9)?\)/g, '')
    .replace(ACORDE, (inteiro: string, letra: string, acidente: string, tipo: string | undefined, baixo: string | undefined, acidenteDoBaixo: string | undefined, onde: number, frase: string) => {
      const abreFrase = /(^|[.!?:]["”)]?\s+)$/.test(frase.slice(0, onde));
      if (PALAVRAS.includes(inteiro) && abreFrase && frase[onde + inteiro.length] === ' ') return inteiro;
      const resto = frase.slice(onde + inteiro.length);
      const ensinaALetra = (resto.startsWith(` é ${NOTAS[letra]}`) && (!tipo || tipo === 'm')) || resto.startsWith(' na cifra') || frase.includes('do computador');
      if (ensinaALetra && !acidente && !baixo) return `${letra}${tipo ? TIPOS[tipo] : ''}`;
      return `${nota(letra, acidente)}${tipo ? TIPOS[tipo] : ''}${baixo ? ` com baixo em ${nota(baixo, acidenteDoBaixo)}` : ''}`;
    })
    .replace(/\bsus4\b/g, 'acorde com quarta')
    .replace(/(Dó|Ré|Fá|Sol|Lá)#/g, '$1 sustenido')
    .replace(/(\d)\/(\d)/g, '$1 por $2')
    .replace(/(?<=\d)-(?=\d)/g, ', ')
    .replace(/(?<!\p{L})\p{Lu}{2,}(?!\p{L})/gu, (p) => p.toLowerCase());
}
