/** Vale até fechar o app: quem tem voz aguda não precisa escolher a cada exercício. */
let aguda = false;
export const vozAguda = () => aguda;
export const escolherVozAguda = (v: boolean) => { aguda = v; };
