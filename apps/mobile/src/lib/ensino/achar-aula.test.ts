import type { InstrumentoEnsino, Trilha } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acharNaEscola } from './achar-aula';

const trilha = (instrumento: InstrumentoEnsino, titulo: string, modulos: [string, string[]][]): Trilha => ({
  id: instrumento, instrumento, titulo, descricao: '', entrada: 'microfone',
  modulos: modulos.map(([nome, aulas], m) => ({ id: `${instrumento}-${m + 1}`, titulo: nome, aulas: aulas.map((a, i) => ({ id: `${instrumento}-${m + 1}-${i + 1}`, titulo: a, minutos: 5 })) })) as Trilha['modulos'],
});
const trilhas = [
  trilha('violao', 'Violão na igreja', [['Primeiros sons', ['Afinar as seis cordas']], ['Pestana', ['Meia pestana', 'O Fá inteiro']]]),
  trilha('baixo', 'Baixo na igreja', [['Primeiros sons', ['Afinar o baixo', 'Dois dedos, som igual']]]),
];
const nomes = (busca: string, meus: InstrumentoEnsino[] = []) => acharNaEscola(trilhas, busca, meus).filter((a) => a.aulaId).map((a) => a.nome);

describe('achar uma aula na Escola', () => {
  it('acha pelo nome, sem ligar para acento nem maiúscula', () => {
    expect(nomes('FÁ')).toContain('O Fá inteiro');
    expect(nomes('fa inteiro')).toEqual(['O Fá inteiro']);
  });

  it('com menos de duas letras não procura', () => {
    expect(nomes('')).toEqual([]);
    expect(nomes(' f ')).toEqual([]);
  });

  it('quem tem a palavra no nome vem antes de quem só está no módulo', () => {
    expect(nomes('pestana')).toEqual(['Meia pestana', 'O Fá inteiro']);
  });

  it('todas as palavras contam, inclusive a do instrumento', () => {
    expect(nomes('afinar baixo')).toEqual(['Afinar o baixo']);
    expect(nomes('sons violão')).toEqual(['Afinar as seis cordas']);
    expect(nomes('afinar trompete')).toEqual([]);
  });

  it('o instrumento da pessoa vem na frente', () => {
    expect(nomes('afinar')).toEqual(['Afinar as seis cordas', 'Afinar o baixo']);
    expect(nomes('afinar', ['baixo'])).toEqual(['Afinar o baixo', 'Afinar as seis cordas']);
  });

  it('acha também os treinos rápidos, com a tela de cada um', () => {
    expect(acharNaEscola(trilhas, 'segurar o tempo', [])).toEqual([{ chave: 'pulso', nome: 'Segurar o tempo', onde: 'Treino rápido', rota: '/pulso', aulaId: null, pedeLogin: true }]);
    expect(acharNaEscola(trilhas, 'meia pestana', [])).toEqual([{ chave: 'violao-2-1', nome: 'Meia pestana', onde: 'Violão · Pestana · 5 min', rota: '/aula/violao-2-1', aulaId: 'violao-2-1', pedeLogin: false }]);
  });

  it('acha as ferramentas pelo que elas fazem, e elas não pedem login', () => {
    const rotas = (busca: string) => acharNaEscola([], busca, []).filter((a) => a.onde === 'Ferramenta').map((a) => a.rota);
    expect(rotas('afinador')).toEqual(['/ferramentas']);
    expect(rotas('metronomo')).toContain('/ferramentas');
    expect(rotas('acorde')).toContain('/acordes');
    expect(rotas('respirar')).toEqual(['/respirar']);
    expect(rotas('desafinar')).toEqual(['/ver-voz']);
    expect(rotas('paradiddle')).toEqual(['/maos']);
    expect(rotas('contrabaixo')).toEqual(['/linha-de-baixo']);
    expect(rotas('arpejo')).toEqual(['/acompanhar-no-teclado']);
    expect(rotas('backing')).toEqual(['/vozes-de-apoio']);
    expect(rotas('power chord')).toEqual(['/guitarra-nos-acordes?forma=power']);
    expect(rotas('triade')).toEqual(['/guitarra-nos-acordes']);
    expect(rotas('capotraste')).toEqual(['/violao-nos-acordes']);
    expect(rotas('estrutura')).toEqual(['/bateria-na-musica']);
    expect(rotas('virada')).toEqual(['/viradas']);
    expect(rotas('aranha')).toEqual(['/dedos']);
    expect(rotas('dicionário')).toEqual(['/dicionario']);
    expect(acharNaEscola([], 'afinador', [])[0]).toMatchObject({ nome: 'Afinador', pedeLogin: false });
  });

  it('a ferramenta fica no alto, mesmo quando só a explicação tem a palavra', () => {
    expect(acharNaEscola(trilhas, 'afinar', []).slice(0, 2).map((a) => a.nome)).toContain('Afinador');
  });
});
