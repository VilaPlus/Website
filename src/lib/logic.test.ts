import { describe, expect, it } from 'vitest';
import defaults from '../../shared/default-content.json';
import type { Content } from '../content/types';
import { groupWeek } from '../content/site';
import { cartReducer, orderMessage } from '../features/cart/cart';
import { FALLBACK_CLASSES, getClassStatus, layoutDay, parseClassRows } from './classes';
import { compareIsoDesc, formatEUR, parseHashtags, parseList, parsePrice, slugify } from './format';
import { assetUrl } from './media';
import { newsFromContent, parseNewsRows } from './news';
import { parseProductRows, pickFeatured } from './products';
import { getRecommendations } from './quiz';
import { addDays, getOpenStatus, lisbonClock } from './time';

const { hours: OPENING_HOURS, quiz } = defaults as unknown as Content;

/** Data em hora de Lisboa (novembro = UTC+0). */
const lisbon = (iso: string) => new Date(`${iso}Z`);

describe('hora de Lisboa', () => {
  it('converte para dia/minuto de Lisboa, mesmo no horário de verão', () => {
    // 1 de julho 2025, 06:30 UTC = 07:30 em Lisboa (UTC+1), terça-feira
    expect(lisbonClock(new Date('2025-07-01T06:30:00Z'))).toEqual({ day: 2, minutes: 7 * 60 + 30 });
  });
});

describe('linha do dia', () => {
  const at = (start: string, end: string, name: string) => ({ day: 2 as const, start, end, name });

  it('aulas seguidas ficam numa só faixa', () => {
    const out = layoutDay([at('19:15', '20:00', 'HIIT'), at('18:15', '19:00', 'Pilates')]);
    expect(out.map((s) => [s.name, s.lane, s.lanes])).toEqual([
      ['Pilates', 0, 1],
      ['HIIT', 0, 1],
    ]);
  });

  it('aulas sobrepostas dividem o espaço; a seguinte volta a ocupar tudo', () => {
    const out = layoutDay([at('18:15', '19:00', 'Pilates'), at('18:30', '19:15', 'Circuito'), at('19:15', '20:00', 'HIIT')]);
    expect(out.map((s) => [s.name, s.lane, s.lanes])).toEqual([
      ['Pilates', 0, 2],
      ['Circuito', 1, 2],
      ['HIIT', 0, 1],
    ]);
  });

  it('não perde aulas', () => {
    for (const day of [1, 2, 3, 4, 5, 6]) {
      const list = FALLBACK_CLASSES.filter((s) => s.day === day);
      expect(layoutDay(list)).toHaveLength(list.length);
    }
    expect(layoutDay([])).toEqual([]);
  });
});

describe('estado aberto/fechado', () => {
  it('aberto numa segunda às 10:00', () => {
    const s = getOpenStatus(lisbon('2025-11-24T10:00:00'), OPENING_HOURS);
    expect(s.open).toBe(true);
    expect(s.detail).toBe('Fecha às 13:00');
  });

  it('fechado ao almoço, abre às 16:00', () => {
    const s = getOpenStatus(lisbon('2025-11-24T14:00:00'), OPENING_HOURS);
    expect(s.open).toBe(false);
    expect(s.detail).toBe('Abre às 16:00');
  });

  it('domingo à noite abre amanhã às 07:00', () => {
    const s = getOpenStatus(lisbon('2025-11-23T20:00:00'), OPENING_HOURS);
    expect(s.open).toBe(false);
    expect(s.detail).toBe('Abre amanhã às 07:00');
  });

  it('sábado depois das 17h abre segunda', () => {
    const s = getOpenStatus(lisbon('2025-11-22T18:00:00'), OPENING_HOURS);
    expect(s.detail).toBe('Abre Segunda às 07:00');
  });
});

describe('dias especiais', () => {
  const natal = { week: OPENING_HOURS.week, closures: [{ date: '2025-12-25', label: 'Natal', ranges: [] }, { date: '2025-12-24', label: 'Véspera', ranges: [{ start: '09:00', end: '13:00' }] }] };

  it('um feriado fecha o ginásio e salta para o dia seguinte', () => {
    const s = getOpenStatus(lisbon('2025-12-25T10:00:00'), natal); // quinta-feira
    expect(s).toMatchObject({ open: false, label: 'Fechado hoje (Natal)', detail: 'Abre amanhã às 07:00' });
  });

  it('um horário reduzido ganha ao da semana', () => {
    expect(getOpenStatus(lisbon('2025-12-24T12:00:00'), natal).detail).toBe('Fecha às 13:00');
    expect(getOpenStatus(lisbon('2025-12-24T17:00:00'), natal)).toMatchObject({ open: false, detail: 'Abre Sexta às 07:00' });
  });

  it('não anuncia aulas em dias fechados', () => {
    const s = getClassStatus(lisbon('2025-12-24T21:30:00'), FALLBACK_CLASSES, natal.closures);
    expect(s?.detail).toBe('Sexta às 07:05');
  });

  it('soma dias ao passar o mês e a mudança da hora', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });
});

describe('horário resumido', () => {
  it('junta os dias seguidos com o mesmo horário', () => {
    expect(groupWeek(OPENING_HOURS.week).map((g) => [g.short, g.ranges.length])).toEqual([
      ['Seg–Sex', 2],
      ['Sábado', 1],
      ['Domingo', 0],
    ]);
  });
});

describe('notícias do backoffice', () => {
  it('separa parágrafos e ordena da mais recente para a mais antiga', () => {
    const out = newsFromContent([
      { slug: 'a', category: '', title: 'A', image: '', text: 'Um\n\nDois', hashtags: [], date: '2026-01-01' },
      { slug: 'b', category: 'Evento', title: 'B', image: '', text: 'x', hashtags: [], date: '2026-02-01' },
    ]);
    expect(out.map((n) => n.slug)).toEqual(['b', 'a']);
    expect(out[1].paragraphs).toEqual(['Um', 'Dois']);
    expect(out[1].category).toBe('Notícia');
  });
});

describe('aulas de grupo', () => {
  it('lê a folha "Aulas" ignorando linhas inativas ou inválidas', () => {
    const rows = parseClassRows([
      { dia: 'Terça', inicio: '19:15', fim: '20:00', aula: 'HIIT', ativo: 'SIM' },
      { dia: 'segunda', inicio: '9:00', fim: '9:45', aula: 'Circuito', ativo: 'sim' },
      { dia: 'quarta', inicio: '10:00', fim: '10:45', aula: 'Pilates', ativo: 'NAO' },
      { dia: 'xpto', inicio: '10:00', fim: '10:45', aula: 'Erro', ativo: 'SIM' },
    ]);
    expect(rows).toEqual([
      { day: 1, start: '09:00', end: '09:45', name: 'Circuito' },
      { day: 2, start: '19:15', end: '20:00', name: 'HIIT' },
    ]);
  });

  it('mostra aulas a decorrer em simultâneo', () => {
    const s = getClassStatus(lisbon('2025-11-24T18:20:00'), FALLBACK_CLASSES);
    expect(s?.label).toBe('A decorrer agora');
    expect(s?.classes).toEqual(['Circuito', 'Pilates Clínico']);
    expect(s?.detail).toBe('Termina às 19:00');
  });

  it('próxima aula ao domingo é segunda às 09:00', () => {
    const s = getClassStatus(lisbon('2025-11-23T12:00:00'), FALLBACK_CLASSES);
    expect(s?.label).toBe('Próxima aula');
    expect(s?.detail).toBe('Amanhã às 09:00');
  });
});

describe('quiz', () => {
  it('a 3.ª pergunta muda as recomendações (antes era ignorada)', () => {
    const pernas = getRecommendations(quiz, { goal: 'perder-peso', format: 'grupo', focus: 'inferiores' }).map((r) => r.label);
    const superior = getRecommendations(quiz, { goal: 'perder-peso', format: 'grupo', focus: 'superiores' }).map((r) => r.label);
    expect(pernas).toContain('GAP');
    expect(superior).not.toContain('GAP');
  });

  it('"sozinho" recomenda treino personalizado e "em grupo" recomenda aulas', () => {
    expect(getRecommendations(quiz, { goal: 'ganhar-massa', format: 'sozinho', focus: 'geral' })[0].label).toBe('Treino Personalizado');
    expect(getRecommendations(quiz, { goal: 'ganhar-massa', format: 'grupo', focus: 'geral' }).every((r) => r.label !== 'Treino Personalizado')).toBe(true);
  });
});

describe('formatação', () => {
  it('preços com vírgula', () => {
    expect(parsePrice('29,5')).toBe(29.5);
    expect(parsePrice('€ 7')).toBe(7);
    expect(parsePrice('')).toBe(0);
    expect(formatEUR(29.5).replace(/\s/g, ' ')).toBe('29,50 €');
  });

  it('listas e hashtags em vários formatos', () => {
    expect(parseList('XS, S;M | L')).toEqual(['XS', 'S', 'M', 'L']);
    expect(parseHashtags('#offseason#offseason26#gym')).toEqual(['#offseason', '#offseason26', '#gym']);
    expect(parseHashtags('#a, #b,#a')).toEqual(['#a', '#b']);
  });

  it('slugs', () => {
    expect(slugify('off season')).toBe('off-season');
    expect(slugify('Notícia Ação!')).toBe('noticia-acao');
  });

  it('datas inválidas vão para o fim', () => {
    expect(['', '2025-01-01', '2025-12-24'].sort(compareIsoDesc)).toEqual(['2025-12-24', '2025-01-01', '']);
  });

  it('caminhos de imagens da Google Sheet', () => {
    expect(assetUrl('../assets/shop/x.jpg')).toBe('/assets/shop/x.jpg');
    expect(assetUrl('/assets/noticias/a.png')).toBe('/assets/noticias/a.png');
    expect(assetUrl('https://imgur.com/a.jpeg')).toBe('https://imgur.com/a.jpeg');
    expect(assetUrl('')).toBe('/assets/brand/logo.png');
  });
});

describe('produtos e notícias', () => {
  const products = parseProductRows([
    { id: '1', categoria: 'vestuario', nome: 'T-shirt', preco: '5', imagem: '../assets/shop/c.jpg', tamanhos: 'S,M', cores: '', destaque: '', ativo: 'SIM' },
    { id: '2', categoria: 'Acessórios', nome: 'Toalha', preco: '7', imagem: '', tamanhos: '', cores: 'Preta,Rosa', destaque: 'SIM', ativo: 'SIM' },
    { id: '3', categoria: 'vestuario', nome: 'Antiga', preco: '1', imagem: '', ativo: 'NAO' },
  ]);

  it('filtra inativos e normaliza categorias', () => {
    expect(products.map((p) => p.name)).toEqual(['T-shirt', 'Toalha']);
    expect(products[1].category).toBe('acessorios');
    expect(products[0].image).toBe('/assets/shop/c.jpg');
  });

  it('destaque marcado na folha tem prioridade', () => {
    expect(pickFeatured(products, new Date())?.name).toBe('Toalha');
  });

  it('notícias: slugs seguros, ordenadas por data', () => {
    const news = parseNewsRows([
      { slug: 'off season', titulo: 'Off Season', texto: 'a\n\nb', data: '2026-05-05', hashtags: '#x#y' },
      { slug: 'natal', titulo: 'Natal', texto: 'Texto', data: '2025-12-24' },
      { slug: '', titulo: '', texto: 'sem título' },
    ]);
    expect(news.map((n) => n.slug)).toEqual(['off-season', 'natal']);
    expect(news[0].paragraphs).toEqual(['a', 'b']);
  });
});

describe('carrinho', () => {
  const tee = { productId: '1', name: 'T-shirt', price: 5, image: '', size: 'M', color: null };

  it('agrupa o mesmo produto/tamanho e separa tamanhos diferentes', () => {
    let items = cartReducer([], { type: 'add', item: tee });
    items = cartReducer(items, { type: 'add', item: tee });
    items = cartReducer(items, { type: 'add', item: { ...tee, size: 'L' } });
    expect(items.map((i) => [i.size, i.qty])).toEqual([
      ['M', 2],
      ['L', 1],
    ]);
  });

  it('remove quando a quantidade chega a zero', () => {
    const items = cartReducer([], { type: 'add', item: tee });
    expect(cartReducer(items, { type: 'qty', key: items[0].key, delta: -1 })).toEqual([]);
  });

  it('mensagem de WhatsApp com total', () => {
    const items = cartReducer(cartReducer([], { type: 'add', item: tee }), { type: 'add', item: tee });
    expect(orderMessage(items)).toContain('T-shirt (Tamanho M) × 2');
    expect(orderMessage(items).replace(/\s/g, ' ')).toContain('Total: 10,00 €');
  });
});
