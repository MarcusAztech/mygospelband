import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { criarFila, fraseDaFila, oQueFazer, type Nota } from './por-enviar';

class Respondeu extends Error { constructor(readonly status: number) { super(`${status}`); } }
const semRede = () => { throw new TypeError('Failed to fetch'); };
const AGORA = new Date('2026-12-23T12:00:00Z').getTime();

function montar(aoEnviar: (n: Nota) => unknown, inicial: string | null = null) {
  const m = { dono: null as string | null, valor: inicial, enviadas: [] as Nota[], relogio: AGORA, aoEnviar };
  const fila = criarFila({
    ler: async () => m.valor, gravar: async (v) => { m.valor = v; }, lerDono: async () => m.dono, gravarDono: async (v) => { m.dono = v; }, agora: () => m.relogio, esperaMs: 20,
    enviar: async (_, n) => { m.enviadas.push(n); return m.aoEnviar(n); },
  });
  return { m, fila };
}
const guardadas = (m: { valor: string | null }): Nota[] => JSON.parse(m.valor ?? '[]');

describe('o que fazer quando o envio falha', () => {
  it('guarda quando não houve resposta que valha, desiste quando a API recusou', () => {
    expect(oQueFazer(new TypeError('Failed to fetch'))).toBe('guardar');
    expect([500, 502, 408, 429].map((s) => oQueFazer(new Respondeu(s)))).toEqual(['guardar', 'guardar', 'guardar', 'guardar']);
    expect([400, 404].map((s) => oQueFazer(new Respondeu(s)))).toEqual(['desistir', 'desistir']);
    expect(oQueFazer(new Respondeu(401))).toBe('entrar');
  });
});

describe('fila de notas', () => {
  it('com internet, envia com código e hora e não guarda nada', async () => {
    const { m, fila } = montar(() => ({ melhorNota: 80 }));
    expect(await fila.enviarOuGuardar('t', 'aula', ['baixo-1-1'], { nota: 80 })).toEqual({ melhorNota: 80 });
    expect(m.enviadas[0]).toMatchObject({ tipo: 'aula', ids: ['baixo-1-1'], corpo: { nota: 80, feitoEm: '2026-12-23T12:00:00.000Z' } });
    expect(z.uuid().safeParse(m.enviadas[0]!.corpo.envioId).success).toBe(true);
    expect([guardadas(m), fila.quantas()]).toEqual([[], 0]);
  });

  it('diz de quais aulas são as notas que esperam, e a lista só troca quando a fila muda', async () => {
    const { m, fila } = montar(semRede);
    await fila.enviarOuGuardar('t', 'aula', ['baixo-1-2'], { nota: 80 });
    await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 });
    expect(fila.aulasEsperando()).toEqual(['baixo-1-2']);
    expect(fila.aulasEsperando()).toBe(fila.aulasEsperando());
    m.aoEnviar = () => ({});
    await fila.enviarTudo('t');
    expect(fila.aulasEsperando()).toEqual([]);
  });

  it('sem internet, guarda; quando volta, envia a mesma nota com o mesmo código e a hora de quando foi feita', async () => {
    const { m, fila } = montar(semRede);
    expect(await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 })).toBeNull();
    expect(fila.quantas()).toBe(1);
    const [nota] = guardadas(m);
    m.relogio += 86_400_000;
    expect(await fila.enviarTudo('t')).toBe(0);
    expect(fila.quantas()).toBe(1);
    m.aoEnviar = () => ({});
    expect(await fila.enviarTudo('t')).toBe(1);
    expect(m.enviadas.at(-1)).toEqual(nota);
    expect([guardadas(m), fila.quantas()]).toEqual([[], 0]);
  });

  it('sinal que não responde também guarda', async () => {
    const { fila } = montar(() => new Promise(() => undefined));
    expect(await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 })).toBeNull();
    expect(fila.quantas()).toBe(1);
  });

  it('recusa da API aparece para a pessoa e não vai para a fila', async () => {
    const { fila } = montar(() => { throw new Respondeu(400); });
    await expect(fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 })).rejects.toThrow('400');
    expect(fila.quantas()).toBe(0);
  });

  it('duas notas ao mesmo tempo ficam as duas', async () => {
    const { m, fila } = montar(semRede);
    await Promise.all([60, 70].map((nota) => fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota })));
    expect(guardadas(m).map((n) => n.corpo.nota)).toEqual([60, 70]);
  });

  it('ao enviar: a recusada sai, o erro do servidor não segura as outras, e sem rede ou sem sessão para ali', async () => {
    const { m, fila } = montar(semRede);
    for (const nota of [1, 2, 3]) await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota });
    m.aoEnviar = (n) => { if (n.corpo.nota === 1) throw new Respondeu(404); if (n.corpo.nota === 2) throw new Respondeu(500); return {}; };
    expect(await fila.enviarTudo('t')).toBe(1);
    expect(guardadas(m).map((n) => n.corpo.nota)).toEqual([2]);
    await fila.esquecer();
    for (const nota of [1, 2]) await (m.aoEnviar = semRede, fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota }));
    m.enviadas = [];
    m.aoEnviar = () => { throw new Respondeu(401); };
    expect(await fila.enviarTudo('t')).toBe(0);
    expect([m.enviadas.length, fila.quantas()]).toEqual([1, 2]);
  });

  it('dois pedidos de envio juntos mandam cada nota uma vez só', async () => {
    const { m, fila } = montar(semRede);
    await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 1 });
    m.enviadas = [];
    m.aoEnviar = () => ({});
    await Promise.all([fila.enviarTudo('t'), fila.enviarTudo('t')]);
    expect(m.enviadas).toHaveLength(1);
  });

  it('ao sair da conta apaga tudo, e a nota que ainda tentava ir não sobra para a próxima pessoa', async () => {
    const { m, fila } = montar(() => new Promise(() => undefined));
    const indo = fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 });
    await fila.esquecer();
    await expect(indo).rejects.toThrow();
    expect([guardadas(m), fila.quantas()]).toEqual([[], 0]);
  });

  it('abre com o que ficou de antes, ignora guardado estragado e larga o que passou de 30 dias', async () => {
    const nota = (feitoEm: string) => ({ tipo: 'livre', ids: [], corpo: { nota: 60, envioId: 'x', feitoEm } });
    const { fila } = montar(() => ({}), JSON.stringify([nota('2026-10-01T10:00:00Z'), nota('2026-12-20T10:00:00Z')]));
    await fila.abrir();
    expect(fila.quantas()).toBe(1);
    const ruim = montar(() => ({}), '{oi').fila;
    await ruim.abrir();
    expect(ruim.quantas()).toBe(0);
  });

  it('se a sessão venceu, a mesma pessoa entra de novo e a nota continua; outra pessoa não a recebe', async () => {
    const { m, fila } = montar(semRede);
    await fila.deQuem('ana');
    await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 60 });
    await fila.deQuem('ana');
    expect(fila.quantas()).toBe(1);
    await fila.deQuem('bia');
    expect([guardadas(m), fila.quantas(), m.dono]).toEqual([[], 0, 'bia']);
    await fila.esquecer();
    expect(m.dono).toBe('');
  });

  it('avisa quem está olhando quando a quantidade muda', async () => {
    const { fila } = montar(semRede);
    const vistas: number[] = [];
    const parar = fila.assinar(() => vistas.push(fila.quantas()));
    await fila.enviarOuGuardar('t', 'livre', [], { tipo: 'graus', nota: 1 });
    parar();
    await fila.esquecer();
    expect(vistas).toEqual([1]);
  });

  it('diz quantas esperam', () => {
    expect(fraseDaFila(1)).toBe('Sem conexão agora. Sua nota ficou guardada neste aparelho e vai sozinha quando a internet voltar, sem perder o dia.');
    expect(fraseDaFila(3)).toBe('Sem conexão agora. Suas 3 notas ficaram guardadas neste aparelho e vão sozinhas quando a internet voltar, sem perder o dia.');
  });
});
