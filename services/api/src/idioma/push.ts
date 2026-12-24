import type { CargaPush } from '../servicos/push.js';
import { AVISOS } from './avisos.js';
import { AULAS } from './aulas.js';

/*
 * Os avisos são montados em português em vários lugares; na hora de enviar, cada um sai no idioma de quem
 * recebe. O que não casa com nenhuma frase (recado, nome, título) fica como foi escrito.
 */

const DIAS: Record<string, [string, string]> = {
  domingo: ['domingo', 'Sunday'], 'segunda-feira': ['lunes', 'Monday'], 'terça-feira': ['martes', 'Tuesday'], 'quarta-feira': ['miércoles', 'Wednesday'],
  'quinta-feira': ['jueves', 'Thursday'], 'sexta-feira': ['viernes', 'Friday'], sábado: ['sábado', 'Saturday'],
};
const MESES: Record<string, [string, string]> = {
  janeiro: ['enero', 'January'], fevereiro: ['febrero', 'February'], março: ['marzo', 'March'], abril: ['abril', 'April'], maio: ['mayo', 'May'], junho: ['junio', 'June'],
  julho: ['julio', 'July'], agosto: ['agosto', 'August'], setembro: ['septiembre', 'September'], outubro: ['octubre', 'October'], novembro: ['noviembre', 'November'], dezembro: ['diciembre', 'December'],
};
/** A data por extenso, sozinha ou depois da função ("Baixo, domingo, 27 de dezembro, às 19:00."). */
const DATA = new RegExp(`^(?:([^.?!]+?), )?(${Object.keys(DIAS).join('|')}), (\\d{1,2}) de (${Object.keys(MESES).join('|')}), às (\\d{2}:\\d{2})(\\.?)$`);

const SEMANA: Record<string, [string, string]> = {
  domingo: ['domingo', 'Sunday'], segunda: ['lunes', 'Monday'], terça: ['martes', 'Tuesday'], quarta: ['miércoles', 'Wednesday'],
  quinta: ['jueves', 'Thursday'], sexta: ['viernes', 'Friday'], sábado: ['sábado', 'Saturday'],
};
/** Lugar fixo, como `descreverRegraFixa` escreve: "Todo domingo", "Toda 2ª terça do mês", "Última sexta do mês". */
const REGRA = new RegExp(`^(tod[oa]|Tod[oa]|[ÚúÛ]ltim[oa])(?: (\\d)[ºª])? (${Object.keys(SEMANA).join('|')})( do mês)?$`);
const ORDEM: Record<string, [string, string]> = { 1: ['1.º', '1st'], 2: ['2.º', '2nd'], 3: ['3.º', '3rd'], 4: ['4.º', '4th'], 5: ['5.º', '5th'] };

function regraFixa(texto: string, coluna: 0 | 1): string | undefined {
  const r = REGRA.exec(texto);
  if (!r) return undefined;
  const [, abre, ordem, semana, mes] = r as unknown as [string, string, string | undefined, string, string | undefined];
  const ultima = /ltim/.test(abre);
  const dia = SEMANA[semana]![coluna];
  const frase = coluna === 0
    ? `${ultima ? 'Último' : ordem ? `Cada ${ORDEM[ordem]![0]}` : 'Cada'} ${dia}${mes ? ' del mes' : ''}`
    : `${ultima ? 'Last' : ordem ? `Every ${ORDEM[ordem]![1]}` : 'Every'} ${dia}${mes ? ' of the month' : ''}`;
  return abre[0] === abre[0]!.toLowerCase() ? frase[0]!.toLowerCase() + frase.slice(1) : frase;
}

const fixas = (frase: string) => frase.replace(/\{\d\}/g, '').length;

/** Um tradutor por modelos, sobre um dicionário "frase em português → [es, en]". */
export function criarTradutor(dicionario: Record<string, [string, string]>): (texto: string, coluna: 0 | 1) => string {
  /** Da mais específica (mais texto fixo) para a mais geral. */
  const modelos = Object.keys(dicionario)
    .filter((t) => /\{\d\}/.test(t))
    .sort((a, b) => fixas(b) - fixas(a))
    .map((chave) => ({
      chave,
      vaos: [...chave.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1])),
      // Frase com aspas em volta do vão traz o que alguém escreveu; "{0} e {1}" só vale entre palavras conhecidas.
      citados: [...chave.matchAll(/["“]\{(\d)\}["”]/g)].map((m) => Number(m[1])),
      soConhecidas: fixas(chave) <= 4,
      padrao: new RegExp(`^${chave.split(/\{\d\}/).map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.+?)')}$`, 's'),
    }));

function traduzirAviso(texto: string, coluna: 0 | 1): string {
  if (Object.hasOwn(dicionario, texto)) return dicionario[texto]![coluna];
  if (Object.hasOwn(AULAS, texto)) return AULAS[texto]![coluna];
  if (MESES[texto]) return MESES[texto][coluna];
  const regra = regraFixa(texto, coluna);
  if (regra !== undefined) return regra;
  // Primeiro frase por frase: assim um modelo não engole a frase vizinha. Sem nada traduzido, o texto
  // volta intacto (com as quebras de linha de quem escreveu).
  const frases = texto.split(/(?<=[.?!])\s+/);
  if (frases.length > 1) {
    const inteira = modelo(texto, coluna);
    const partes = frases.map((f) => traduzirAviso(f, coluna));
    if (inteira !== undefined && partes.some((p, i) => p === frases[i])) return inteira;
    return partes.some((p, i) => p !== frases[i]) ? partes.join(' ') : texto;
  }
  const data = DATA.exec(texto);
  if (data) {
    const [, antes, semana, dia, mes, hora, ponto] = data as unknown as [string, string | undefined, string, string, string, string, string];
    const quando = coluna === 0 ? `${DIAS[semana]![0]} ${dia} de ${MESES[mes]![0]}, a las ${hora}` : `${DIAS[semana]![1]}, ${MESES[mes]![1]} ${dia} at ${hora}`;
    return `${antes ? `${traduzirAviso(antes, coluna)}, ` : ''}${quando}${ponto}`;
  }
  const achado = modelo(texto, coluna);
  if (achado !== undefined) return achado;
  const pedacos = texto.split(' · ');
  return pedacos.length > 1 ? pedacos.map((p) => traduzirAviso(p, coluna)).join(' · ') : texto;
}

function modelo(texto: string, coluna: 0 | 1): string | undefined {
  for (const { chave, vaos, citados, soConhecidas, padrao } of modelos) {
    const partes = padrao.exec(texto);
    if (!partes || (soConhecidas && !partes.slice(1).every((p) => Object.hasOwn(dicionario, p)))) continue;
    return dicionario[chave]![coluna].replace(/\{(\d)\}/g, (_, n: string) => {
      const valor = partes[vaos.indexOf(Number(n)) + 1] ?? '';
      return citados.includes(Number(n)) ? valor : traduzirAviso(valor, coluna);
    });
  }
  return undefined;
}

  return traduzirAviso;
}

export const traduzirAviso = criarTradutor(AVISOS);

/** A notificação no idioma de quem recebe ("pt" ou desconhecido: como foi escrita). */
export function traduzirPush(carga: CargaPush, idioma: string | undefined): CargaPush {
  const coluna = idioma === 'es' ? 0 : idioma === 'en' ? 1 : undefined;
  if (coluna === undefined) return carga;
  const em = (t: string) => traduzirAviso(t, coluna);
  return {
    ...carga, titulo: em(carga.titulo), corpo: carga.escrito ? carga.corpo : em(carga.corpo),
    ...(carga.acoes ? { acoes: carga.acoes.map((a) => ({ ...a, titulo: em(a.titulo), ...(a.feito ? { feito: em(a.feito) } : {}) })) } : {}),
  };
}
