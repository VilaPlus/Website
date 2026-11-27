/**
 * Esquema de todo o conteúdo editável do site.
 * É usado em dois sítios: o backoffice desenha os formulários a partir daqui e o servidor valida com as mesmas regras.
 * Para acrescentar um campo novo: junta-o aqui, em `default-content.json` e em `src/content/types.ts`.
 */

/* ================= Construtores de campos ================= */
const text = (name, label, o = {}) => ({ type: 'text', name, label, max: 200, ...o });
const area = (name, label, o = {}) => ({ type: 'textarea', name, label, max: 3000, rows: 3, ...o });
const bool = (name, label, o = {}) => ({ type: 'bool', name, label, ...o });
const number = (name, label, o = {}) => ({ type: 'number', name, label, min: 0, max: 1e6, ...o });
const select = (name, label, options, o = {}) => ({ type: 'select', name, label, options, ...o });
const from = (name, label, doc, path, o = {}) => ({ type: 'select', name, label, optionsFrom: { doc, path, value: 'id', label: 'label' }, ...o });
const image = (name, label, o = {}) => ({ type: 'image', name, label, ...o });
const link = (name, label, o = {}) => ({ type: 'link', name, label, max: 1000, ...o });
const lines = (name, label, o = {}) => ({ type: 'lines', name, label, max: 300, maxItems: 60, ...o });
const list = (name, label, fields, o = {}) => ({ type: 'list', name, label, fields, maxItems: 60, ...o });
const media = (name, label, o = {}) => ({ type: 'media', name, label, maxItems: 200, ...o });
const date = (name, label, o = {}) => ({ type: 'date', name, label, ...o });
const slug = (name, label, source, o = {}) => ({ type: 'slug', name, label, source, max: 80, advanced: true, ...o });
const section = (label, help) => ({ type: 'section', label, help });

const VISIBLE = bool('visible', 'Visível no site', { default: true });
const SEO = [
  section('Google e partilhas', 'O que aparece no Google e quando alguém partilha a página no WhatsApp ou Facebook.'),
  text('seoTitle', 'Título', { max: 80 }),
  area('seoDescription', 'Descrição', { max: 220, rows: 2, help: 'Ideal: até 160 letras.' }),
  image('seoImage', 'Imagem de partilha'),
];
const page = (key, label) => ({
  key,
  label,
  fields: [
    text('title', 'Título grande', { required: true, max: 60 }),
    area('lead', 'Texto de apoio', { max: 300, rows: 2 }),
    image('image', 'Fotografia do topo', { required: true }),
    { type: 'focus', name: 'focus', label: 'Zona da foto a manter visível', source: 'image' },
    ...SEO,
  ],
});

export const DAYS = [
  { id: 1, label: 'Segunda-feira' },
  { id: 2, label: 'Terça-feira' },
  { id: 3, label: 'Quarta-feira' },
  { id: 4, label: 'Quinta-feira' },
  { id: 5, label: 'Sexta-feira' },
  { id: 6, label: 'Sábado' },
  { id: 0, label: 'Domingo' },
];

export const HOME_SECTIONS = [
  { id: 'services', label: 'Serviços' },
  { id: 'about', label: 'Sobre (frase e história)' },
  { id: 'hours', label: 'Horários' },
  { id: 'team', label: 'Treinadores' },
  { id: 'contact', label: 'Contactos' },
];

/** Quem pode fazer o quê. */
export const ROLES = {
  admin: { label: 'Administrador', help: 'Faz tudo, incluindo contas e cópias de segurança.' },
  editor: { label: 'Editor', help: 'Edita e publica todo o conteúdo, vê mensagens e encomendas.' },
  rececao: { label: 'Receção', help: 'Mensagens, encomendas, aulas, horários e avisos.' },
};

const DESK = ['admin', 'editor', 'rececao'];
const STAFF = ['admin', 'editor'];

/* ================= Documentos ================= */
export const DOCS = [
  /* ---------- Dia a dia ---------- */
  {
    key: 'classes',
    group: 'Dia a dia',
    label: 'Aulas de grupo',
    icon: 'CalendarDays',
    help: 'O horário semanal das aulas. Aparece na página inicial e nos Serviços.',
    roles: DESK,
    preview: '/#horarios',
    editor: 'classes',
    collection: {
      noun: ['aula', 'aulas'],
      title: 'name',
      fields: [
        text('name', 'Aula', { required: true, max: 60 }),
        { type: 'day', name: 'day', label: 'Dia', required: true },
        { type: 'time', name: 'start', label: 'Início', required: true },
        { type: 'time', name: 'end', label: 'Fim', required: true },
        text('trainer', 'Treinador', { max: 60 }),
        text('room', 'Sala', { max: 60 }),
        bool('active', 'Ativa', { default: true }),
      ],
      max: 300,
    },
  },
  {
    key: 'hours',
    group: 'Dia a dia',
    label: 'Horário do ginásio',
    icon: 'Clock',
    help: 'Horas de abertura e dias especiais (feriados, férias). O “Aberto agora” do site segue isto.',
    roles: DESK,
    preview: '/#horarios',
    fields: [
      { type: 'week', name: 'week', label: 'Semana' },
      list('closures', 'Dias especiais', [
        date('date', 'Data', { required: true }),
        text('label', 'Motivo', { required: true, max: 60, placeholder: 'Natal' }),
        { type: 'ranges', name: 'ranges', label: 'Horário nesse dia', help: 'Sem horas = fechado o dia todo.' },
      ], { itemTitle: 'label', itemSubtitle: 'date', noun: 'dia especial', maxItems: 100 }),
      area('note', 'Nota por baixo do horário', { max: 300, rows: 2 }),
      text('sundayText', 'Frase quando está fechado o dia todo', { max: 80 }),
    ],
  },
  {
    key: 'news',
    group: 'Dia a dia',
    label: 'Notícias',
    icon: 'Newspaper',
    help: 'Cada notícia tem página própria. Com data futura, só aparece nesse dia.',
    preview: '/noticias',
    collection: {
      noun: ['notícia', 'notícias'],
      title: 'title',
      subtitle: ['category', 'date'],
      image: 'image',
      newFirst: true,
      sortBy: '-date',
      fields: [
        text('title', 'Título', { required: true, max: 120 }),
        text('category', 'Categoria', { max: 40, placeholder: 'Campanha, Evento, Programa…' }),
        date('date', 'Data', { required: true, default: 'today' }),
        image('image', 'Imagem'),
        area('text', 'Texto', { rows: 10, max: 12000, help: 'Linha em branco = parágrafo novo.' }),
        lines('hashtags', 'Hashtags', { max: 40, placeholder: '#vilaplus' }),
        VISIBLE,
        slug('slug', 'Endereço', 'title'),
      ],
    },
  },
  {
    key: 'products',
    group: 'Dia a dia',
    label: 'Loja',
    icon: 'ShoppingBag',
    help: 'Produtos, preços, tamanhos e textos da loja.',
    preview: '/loja',
    collection: {
      noun: ['produto', 'produtos'],
      title: 'name',
      subtitle: ['category', 'price'],
      image: 'image',
      fields: [
        text('name', 'Nome', { required: true, max: 100 }),
        number('price', 'Preço (€)', { required: true, step: 0.01, max: 10000 }),
        number('oldPrice', 'Preço antigo (€)', { step: 0.01, max: 10000, help: 'Se preencheres, aparece riscado (promoção).' }),
        from('category', 'Categoria', 'products', 'categories', { required: true }),
        image('image', 'Fotografia', { required: true }),
        area('description', 'Descrição', { max: 600 }),
        lines('sizes', 'Tamanhos', { max: 30, placeholder: 'S, M, L…' }),
        lines('colors', 'Cores', { max: 30 }),
        bool('featured', 'Produto da semana', { help: 'Fica em destaque no topo da loja.' }),
        bool('soldOut', 'Esgotado'),
        VISIBLE,
        slug('id', 'Código', 'name'),
      ],
    },
    fields: [
      text('title', 'Título da lista', { max: 60 }),
      list('categories', 'Categorias', [text('label', 'Nome', { required: true, max: 40 }), slug('id', 'Código', 'label')], { itemTitle: 'label', noun: 'categoria' }),
      section('Encomenda por formulário'),
      text('orderTitle', 'Título', { max: 80 }),
      area('orderLead', 'Texto', { max: 300, rows: 2 }),
      area('cartNote', 'Nota no carrinho', { max: 300, rows: 2 }),
    ],
  },
  {
    key: 'alert',
    group: 'Dia a dia',
    label: 'Barra de aviso',
    icon: 'Megaphone',
    help: 'A faixa escura no topo de todas as páginas.',
    roles: DESK,
    preview: '/',
    fields: [
      bool('enabled', 'Mostrar a barra'),
      text('text', 'Texto', { required: true, max: 90 }),
      text('cta', 'Texto do link', { max: 30 }),
      link('url', 'Para onde leva', { help: 'Vazio = marcação da aula grátis.' }),
    ],
  },
  {
    key: 'popup',
    group: 'Dia a dia',
    label: 'Popup de campanha',
    icon: 'Sparkles',
    help: 'Janela que aparece na página inicial, uma vez por visita.',
    roles: DESK,
    preview: '/',
    fields: [
      bool('enabled', 'Mostrar o popup'),
      date('start', 'A partir de', { help: 'Vazio = já.' }),
      date('end', 'Até', { help: 'Vazio = sem fim.' }),
      text('eyebrow', 'Linha pequena', { max: 40 }),
      text('title', 'Título', { required: true, max: 60 }),
      text('highlight', 'Destaque', { max: 60 }),
      area('text', 'Texto', { max: 400 }),
      image('image', 'Imagem'),
      text('cta', 'Botão', { required: true, max: 40 }),
      text('subject', 'Assunto que fica no formulário', { max: 60 }),
      text('id', 'Código da campanha', { required: true, max: 40, advanced: true, help: 'Muda-o quando a campanha for nova, para voltar a aparecer a quem já a fechou.' }),
    ],
  },

  /* ---------- Páginas ---------- */
  {
    key: 'home',
    group: 'Páginas',
    label: 'Página inicial',
    icon: 'House',
    help: 'Topo, textos, ordem das secções e fotos da página inicial.',
    preview: '/',
    fields: [
      section('Topo'),
      text('titleLine1', 'Título, linha 1', { required: true, max: 24 }),
      text('titleLine2', 'Título, linha 2', { max: 14 }),
      text('titleHighlight', 'Destaque a azul (linha 2)', { max: 18 }),
      text('titleLine3', 'Título, linha 3', { max: 24 }),
      area('lead', 'Texto', { max: 260 }),
      text('ctaPrimary', 'Botão dourado', { max: 24 }),
      text('ctaSecondary', 'Segundo botão', { max: 24 }),
      list('plates', 'Os oito discos', [
        { type: 'video', name: 'video', label: 'Vídeo (vertical, sem som)' },
        image('image', 'Fotografia ou capa do vídeo', { required: true }),
      ], { fixed: 8, itemImage: 'image', itemNames: ['Grande esquerdo', 'Grande direito', 'Médio esquerdo', 'Médio direito', 'Pequeno esquerdo', 'Pequeno direito', 'Ponta esquerda', 'Ponta direita'], help: 'Os dois grandes e os dois médios enchem o ecrã com o scroll: usa vídeos verticais leves (até 1 MB).' }),
      section('Secções', 'Arrasta para mudar a ordem. Desliga as que não queres mostrar.'),
      { type: 'sections', name: 'sections', label: 'Ordem das secções' },
      section('Serviços'),
      text('servicesTitle', 'Título', { max: 40 }),
      area('servicesLead', 'Texto', { max: 220, rows: 2 }),
      text('servicesLink', 'Link por baixo', { max: 40 }),
      list('servicesCards', 'Cartões do slider', [
        text('title', 'Título', { required: true, max: 40 }),
        area('text', 'Texto', { max: 160, rows: 2 }),
        image('photo', 'Fotografia', { required: true }),
        from('category', 'Categoria que abre', 'servicesPage', 'categories', { required: true }),
      ], { itemTitle: 'title', itemImage: 'photo', noun: 'cartão', min: 5, maxItems: 14 }),
      section('Sobre'),
      area('statement', 'Frase grande', { max: 240, help: 'Usa [1], [2] e [3] para meter as fotos no meio da frase.' }),
      { type: 'images', name: 'statementPhotos', label: 'Fotos da frase', maxItems: 6 },
      text('storyTitle', 'Título da história', { max: 40 }),
      area('story1', 'História, parte 1', { max: 600, help: '{ano} é trocado pelo ano de abertura.' }),
      area('story2', 'História, parte 2', { max: 600 }),
      text('storyLink', 'Link', { max: 40 }),
      section('Outros títulos'),
      text('hoursTitle', 'Horários', { max: 40 }),
      text('teamTitle', 'Treinadores', { max: 40 }),
      area('teamLead', 'Treinadores, texto', { max: 260, rows: 2 }),
      text('teamLink', 'Treinadores, link', { max: 40 }),
      text('contactTitle', 'Contactos', { max: 40 }),
      area('contactLead', 'Contactos, texto', { max: 260, rows: 2 }),
      ...SEO,
    ],
  },
  {
    key: 'pages',
    group: 'Páginas',
    label: 'Topos e Google',
    icon: 'PanelTop',
    help: 'Título, fotografia e textos do Google de cada página.',
    preview: '/servicos',
    tabs: [
      page('servicos', 'Serviços'),
      page('projetos', 'Projetos'),
      page('galeria', 'Galeria'),
      page('treinadores', 'Equipa'),
      page('parcerias', 'Parcerias'),
      page('loja', 'Loja'),
      page('noticias', 'Notícias'),
      page('contactos', 'Contactos'),
    ],
  },
  {
    key: 'servicesPage',
    group: 'Páginas',
    label: 'Textos dos serviços',
    icon: 'FileText',
    help: 'Categorias, planos, descontos e “porque escolher”.',
    preview: '/servicos',
    fields: [
      section('Catálogo'),
      text('catalogTitle', 'Título', { max: 60 }),
      area('catalogLead', 'Texto', { max: 200, rows: 2 }),
      list('categories', 'Categorias', [text('label', 'Nome', { required: true, max: 40 }), slug('id', 'Código', 'label')], { itemTitle: 'label', noun: 'categoria', help: 'O código liga os serviços à categoria: se o mudares, revê os serviços.' }),
      section('Cartão “Aulas de grupo”'),
      text('groupTitle', 'Título', { max: 60 }),
      area('groupText', 'Texto', { max: 400 }),
      image('groupImage', 'Fotografia'),
      section('Planos'),
      text('plansTitle1', 'Título, linha 1', { max: 40 }),
      text('plansTitle2', 'Título, linha 2', { max: 40 }),
      area('plansText1', 'Texto 1', { max: 600 }),
      area('plansText2', 'Texto 2', { max: 600 }),
      list('plans', 'Planos', [text('title', 'Nome', { required: true, max: 60 }), area('text', 'Descrição', { max: 260, rows: 2 }), text('price', 'Preço', { max: 30, placeholder: 'opcional, ex.: desde 25 €/mês' })], { itemTitle: 'title', noun: 'plano' }),
      text('discountsTitle', 'Título dos descontos', { max: 100 }),
      list('discounts', 'Descontos', [text('value', 'Valor', { required: true, max: 12 }), text('label', 'Para quem', { required: true, max: 100 })], { itemTitle: 'label', itemSubtitle: 'value', noun: 'desconto' }),
      area('plansCta', 'Texto final', { max: 400 }),
      section('Porque escolher'),
      text('whyTitle', 'Título', { max: 60 }),
      list('why', 'Razões', [text('title', 'Título', { required: true, max: 60 }), area('text', 'Texto', { max: 260, rows: 2 })], { itemTitle: 'title', noun: 'razão', maxItems: 8 }),
      section('Horário das aulas'),
      text('timetableTitle', 'Título', { max: 60 }),
      area('timetableLead', 'Texto', { max: 260, rows: 2 }),
      area('timetableNote', 'Nota', { max: 260, rows: 2 }),
    ],
  },
  {
    key: 'contactPage',
    group: 'Páginas',
    label: 'Textos dos contactos',
    icon: 'MapPin',
    preview: '/contactos',
    fields: [
      text('phoneNote', 'Nota do telefone', { max: 120 }),
      text('whatsappNote', 'Nota do WhatsApp', { max: 120 }),
      text('emailNote', 'Nota do email', { max: 120 }),
      text('locationTitle', 'Título da localização', { max: 60 }),
      area('locationLead', 'Texto da localização', { max: 200, rows: 2 }),
      image('locationImage', 'Foto antes do mapa'),
      area('classesNote', 'Nota das aulas de grupo', { max: 260, rows: 2 }),
      text('formTitle', 'Título do formulário', { max: 60 }),
      area('formLead', 'Texto do formulário', { max: 200, rows: 2 }),
    ],
  },
  {
    key: 'cta',
    group: 'Páginas',
    label: 'Faixa azul final',
    icon: 'RectangleHorizontal',
    help: 'A chamada antes do rodapé, em todas as páginas.',
    preview: '/galeria',
    fields: [
      text('title1', 'Linha 1', { required: true, max: 40 }),
      text('title2', 'Linha 2', { max: 40 }),
      text('text', 'Texto', { max: 120 }),
      text('button', 'Botão', { required: true, max: 40 }),
    ],
  },

  /* ---------- Conteúdo ---------- */
  {
    key: 'services',
    group: 'Conteúdo',
    label: 'Serviços',
    icon: 'Dumbbell',
    help: 'Treinos, aulas, fisioterapia, nutrição… O catálogo da página Serviços.',
    preview: '/servicos#catalogo',
    collection: {
      noun: ['serviço', 'serviços'],
      title: 'title',
      subtitle: ['category'],
      image: 'image',
      fields: [
        text('title', 'Nome', { required: true, max: 80 }),
        from('category', 'Categoria', 'servicesPage', 'categories', { required: true }),
        image('image', 'Fotografia', { required: true }),
        area('summary', 'Resumo', { required: true, max: 600 }),
        area('details', 'Detalhes', { max: 1200, rows: 4 }),
        text('benefitsLabel', 'Título da lista', { max: 40, default: 'Benefícios' }),
        lines('benefits', 'Lista', { max: 160 }),
        area('includes', 'Inclui', { max: 400, rows: 2 }),
        text('duration', 'Duração', { max: 60 }),
        media('media', 'Fotos e vídeos'),
        VISIBLE,
        slug('id', 'Código', 'title'),
      ],
    },
  },
  {
    key: 'trainers',
    group: 'Conteúdo',
    label: 'Equipa',
    icon: 'Users',
    preview: '/treinadores',
    collection: {
      noun: ['pessoa', 'pessoas'],
      title: 'name',
      subtitle: ['role'],
      image: 'photo',
      fields: [
        text('name', 'Nome', { required: true, max: 60 }),
        text('fullName', 'Nome completo', { max: 100 }),
        text('role', 'Função', { required: true, max: 80 }),
        image('photo', 'Fotografia', { required: true }),
        number('focusY', 'Altura da cara na foto (%)', { max: 100, default: 35, help: '0 = topo, 100 = fundo.' }),
        { type: 'checks', name: 'areas', label: 'Áreas', optionsFrom: { doc: 'trainersPage', path: 'filters', value: 'id', label: 'label' } },
        lines('tags', 'Etiquetas', { max: 60 }),
        area('bio', 'Apresentação', { max: 1200, rows: 4 }),
        lines('specialties', 'Especialidades', { max: 200 }),
        lines('education', 'Formação', { max: 200 }),
        VISIBLE,
        text('badge', 'Distintivo', { max: 30, advanced: true }),
        slug('id', 'Código', 'name'),
      ],
    },
  },
  {
    key: 'trainersPage',
    group: 'Conteúdo',
    label: 'Áreas e candidaturas',
    icon: 'UserPlus',
    preview: '/treinadores#candidatura',
    fields: [
      list('filters', 'Áreas da equipa', [text('label', 'Nome', { required: true, max: 40 }), slug('id', 'Código', 'label')], { itemTitle: 'label', noun: 'área' }),
      section('Candidaturas'),
      bool('careersEnabled', 'Aceitar candidaturas'),
      text('careersTitle', 'Título', { max: 60 }),
      area('careersLead', 'Texto', { max: 260, rows: 2 }),
      text('requirementsTitle', 'Título da lista', { max: 60 }),
      lines('requirements', 'O que procuram'),
    ],
  },
  {
    key: 'projects',
    group: 'Conteúdo',
    label: 'Projetos',
    icon: 'Flag',
    preview: '/projetos',
    collection: {
      noun: ['projeto', 'projetos'],
      title: 'title',
      subtitle: ['chip'],
      image: 'cover',
      fields: [
        text('title', 'Nome', { required: true, max: 60 }),
        text('chip', 'Tipo', { max: 40 }),
        image('cover', 'Fotografia', { required: true }),
        area('summary', 'Resumo', { max: 400 }),
        lines('features', 'Pontos principais', { max: 100 }),
        area('about', 'Sobre', { max: 800 }),
        list('facts', 'Informações', [text('label', 'Título', { required: true, max: 40 }), area('text', 'Texto', { max: 300, rows: 2 })], { itemTitle: 'label', noun: 'informação' }),
        { type: 'group', name: 'cta', label: 'Botão', fields: [text('label', 'Texto', { max: 40 }), link('to', 'Para onde leva', { help: '#proposta abre o formulário.' })] },
        media('media', 'Fotos e vídeos'),
        VISIBLE,
        slug('id', 'Código', 'title'),
      ],
    },
    fields: [text('formTitle', 'Título do formulário', { max: 60 }), area('formLead', 'Texto do formulário', { max: 260, rows: 2 })],
  },
  {
    key: 'albums',
    group: 'Conteúdo',
    label: 'Galeria',
    icon: 'Images',
    preview: '/galeria',
    collection: {
      noun: ['álbum', 'álbuns'],
      title: 'title',
      subtitle: ['category', 'date'],
      image: 'cover',
      imageFromMedia: 'media',
      newFirst: true,
      fields: [
        text('title', 'Título', { required: true, max: 80 }),
        date('date', 'Data', { required: true, default: 'today' }),
        text('dateLabel', 'Texto em vez da data', { max: 40, placeholder: 'ex.: A decorrer' }),
        { type: 'select', name: 'category', label: 'Categoria', required: true, optionsFrom: { doc: 'albums', path: 'categories' } },
        text('location', 'Local', { max: 80 }),
        area('description', 'Descrição', { max: 600 }),
        media('media', 'Fotos e vídeos', { maxItems: 400 }),
        image('cover', 'Capa', { help: 'Vazia = a primeira foto.' }),
        lines('tags', 'Etiquetas', { max: 40 }),
        VISIBLE,
        slug('id', 'Código', 'title'),
      ],
    },
    fields: [lines('categories', 'Categorias da galeria', { max: 40 })],
  },
  {
    key: 'partners',
    group: 'Conteúdo',
    label: 'Parcerias',
    icon: 'Handshake',
    preview: '/parcerias',
    collection: {
      noun: ['parceiro', 'parceiros'],
      title: 'name',
      subtitle: ['area'],
      image: 'logo',
      fields: [
        text('name', 'Nome', { required: true, max: 60 }),
        image('logo', 'Logótipo', { required: true }),
        text('area', 'Área', { max: 60 }),
        list('links', 'Links', [text('label', 'Texto', { required: true, max: 40 }), link('href', 'Endereço', { required: true })], { itemTitle: 'label', noun: 'link', maxItems: 6 }),
        VISIBLE,
      ],
    },
    fields: [
      section('Lista'),
      text('listTitle', 'Título', { max: 60 }),
      area('listLead', 'Texto', { max: 260, rows: 2 }),
      section('Destaque com formulário (Prozis)'),
      bool('promoEnabled', 'Mostrar'),
      image('promoLogo', 'Logótipo'),
      text('promoTitle', 'Título', { max: 80 }),
      area('promoText', 'Texto', { max: 500 }),
      text('promoLinkLabel', 'Texto do link', { max: 60 }),
      link('promoLink', 'Link'),
      section('Como ser parceiro'),
      text('stepsTitle', 'Título', { max: 60 }),
      area('stepsLead', 'Texto', { max: 260, rows: 2 }),
      list('steps', 'Passos', [text('title', 'Título', { required: true, max: 40 }), area('text', 'Texto', { max: 200, rows: 2 })], { itemTitle: 'title', noun: 'passo', maxItems: 6 }),
      section('Formulário'),
      text('formTitle', 'Título', { max: 60 }),
      area('formLead', 'Texto', { max: 260, rows: 2 }),
    ],
  },
  {
    key: 'faq',
    group: 'Conteúdo',
    label: 'Perguntas frequentes',
    icon: 'CircleQuestionMark',
    preview: '/contactos#faq',
    collection: {
      noun: ['pergunta', 'perguntas'],
      title: 'q',
      fields: [text('q', 'Pergunta', { required: true, max: 160 }), area('a', 'Resposta', { required: true, max: 1200, rows: 4 })],
    },
    fields: [text('title', 'Título', { max: 60 }), area('lead', 'Texto', { max: 200, rows: 2 })],
  },
  {
    key: 'quiz',
    group: 'Conteúdo',
    label: 'Quiz de serviços',
    icon: 'ListChecks',
    help: 'As três perguntas da página Serviços e o que se recomenda em cada caso.',
    preview: '/servicos#quiz',
    fields: [
      bool('enabled', 'Mostrar o quiz'),
      text('title', 'Título', { max: 60 }),
      area('lead', 'Texto', { max: 200, rows: 2 }),
      list('steps', 'Perguntas', [
        text('question', 'Pergunta', { required: true, max: 100 }),
        list('options', 'Respostas', [text('label', 'Texto', { required: true, max: 60 }), { type: 'hidden', name: 'value' }], { fixed: true, itemTitle: 'label' }),
        { type: 'hidden', name: 'key' },
      ], { fixed: true, itemTitle: 'question' }),
      list('results', 'Serviços que o quiz pode recomendar', [
        text('label', 'Nome', { required: true, max: 60 }),
        from('category', 'Categoria que abre', 'servicesPage', 'categories', { required: true }),
        slug('id', 'Código', 'label'),
      ], { itemTitle: 'label', noun: 'recomendação' }),
      { type: 'rules', name: 'rules', label: 'O que recomendar em cada caso' },
    ],
  },

  /* ---------- Definições ---------- */
  {
    key: 'settings',
    group: 'Definições',
    label: 'Ginásio',
    icon: 'Building2',
    preview: '/',
    fields: [
      text('name', 'Nome', { required: true, max: 40 }),
      text('legalName', 'Nome completo', { max: 80 }),
      text('tagline', 'Assinatura (3 palavras)', { max: 60 }),
      area('description', 'Descrição para o Google', { max: 220, rows: 2 }),
      number('foundedYear', 'Ano de abertura', { min: 1900, max: 2100 }),
      text('footerText', 'Frase do rodapé', { max: 120 }),
      image('ogImage', 'Imagem de partilha por omissão'),
      section('De onde vêm as aulas, os produtos e as notícias'),
      select('dataSource', 'Origem', [
        { value: 'backoffice', label: 'Deste backoffice' },
        { value: 'sheet', label: 'Da Google Sheet antiga' },
      ], { required: true }),
      text('sheetId', 'Código da Google Sheet', { max: 100, advanced: true }),
    ],
  },
  {
    key: 'contact',
    group: 'Definições',
    label: 'Contactos e redes',
    icon: 'Phone',
    preview: '/contactos',
    fields: [
      text('phone', 'Telefone', { required: true, max: 30 }),
      text('whatsapp', 'Número do WhatsApp', { required: true, max: 20, pattern: '^\\d{9,15}$', help: 'Só números, com indicativo: 351931999690.' }),
      text('whatsappMessage', 'Mensagem inicial do WhatsApp', { max: 200 }),
      { type: 'email', name: 'email', label: 'Email', required: true, max: 120 },
      text('street', 'Rua', { required: true, max: 120 }),
      text('postalCode', 'Código postal', { required: true, max: 12 }),
      text('locality', 'Localidade', { required: true, max: 60 }),
      link('mapsUrl', 'Link do Google Maps', { required: true }),
      link('mapsEmbedUrl', 'Link do mapa incorporado', { advanced: true }),
      section('Redes sociais'),
      link('instagram', 'Instagram'),
      text('instagramLabel', 'Instagram, texto', { max: 40 }),
      link('facebook', 'Facebook'),
      text('facebookLabel', 'Facebook, texto', { max: 40 }),
      section('Marcações'),
      link('trialUrl', 'Link da aula experimental (Regyfit)', { required: true }),
    ],
  },
  {
    key: 'menu',
    group: 'Definições',
    label: 'Menu',
    icon: 'Menu',
    preview: '/',
    fields: [
      list('items', 'Páginas do menu', [text('label', 'Texto', { required: true, max: 24 }), link('to', 'Página', { required: true }), bool('visible', 'Visível', { default: true })], { itemTitle: 'label', itemSubtitle: 'to', noun: 'página', maxItems: 12 }),
      text('cta', 'Botão dourado', { max: 24 }),
    ],
  },
  {
    key: 'forms',
    group: 'Definições',
    label: 'Formulários',
    icon: 'Mail',
    preview: '/contactos#formulario',
    fields: [
      lines('subjects', 'Assuntos do formulário de contacto', { max: 60 }),
      area('privacy', 'Nota de privacidade', { max: 300, rows: 2 }),
      area('success', 'Mensagem depois de enviar', { max: 300, rows: 2 }),
      section('Aviso por email', 'As mensagens ficam sempre no backoffice. Com estes endereços do Formspree chegam também por email.'),
      link('general', 'Formulários gerais'),
      link('careers', 'Candidaturas'),
    ],
  },
  {
    key: 'theme',
    group: 'Definições',
    label: 'Cores',
    icon: 'Palette',
    preview: '/',
    fields: [
      { type: 'color', name: 'navy', label: 'Azul do logótipo', required: true },
      { type: 'color', name: 'wall', label: 'Azul das paredes (destaques e faixa final)', required: true },
      { type: 'color', name: 'gold', label: 'Dourado (botões de marcação)', required: true },
      { type: 'color', name: 'ink', label: 'Azul-escuro (textos e rodapé)', required: true },
    ],
  },
];

export const DOC = Object.fromEntries(DOCS.map((d) => [d.key, d]));
export const docRoles = (d) => d.roles ?? STAFF;
export const canEdit = (role, key) => !!DOC[key] && docRoles(DOC[key]).includes(role);

/** Permissões fora dos documentos. */
export const CAN = {
  inbox: DESK,
  orders: DESK,
  media: DESK,
  mediaDelete: STAFF,
  history: STAFF,
  users: ['admin'],
  backup: ['admin'],
  sheet: STAFF,
};

/* ================= Validação ================= */
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;
/** Só endereços seguros: nada de javascript:, data:, //outro-site, etc. */
const LINK = /^(https?:\/\/[^\s]+|mailto:[^\s]+|tel:[+\d\s()-]+|\/(?!\/)[^\s]*|#[\w-]*)$/i;
const FILE = /^(https?:\/\/[^"<>]+|\/(?!\/)[^"<>]*)$/i;

export function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// eslint-disable-next-line no-control-regex
const cleanText = (v, multiline) => String(v ?? '').replace(/\r\n?/g, '\n').replace(multiline ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]/g, ' ').trim();

function cleanRanges(value, path, errors) {
  const out = [];
  for (const r of Array.isArray(value) ? value.slice(0, 6) : []) {
    const start = String(r?.start ?? '');
    const end = String(r?.end ?? '');
    if (!HHMM.test(start) || !HHMM.test(end)) errors.push({ path, message: 'Hora inválida (usa HH:MM).' });
    else if (start >= end) errors.push({ path, message: 'A hora de fecho tem de ser depois da de abertura.' });
    else out.push({ start, end });
  }
  out.sort((a, b) => (a.start < b.start ? -1 : 1));
  for (let i = 1; i < out.length; i++) if (out[i].start < out[i - 1].end) errors.push({ path, message: 'Há horas sobrepostas.' });
  return out;
}

function cleanMedia(value, path, f, errors) {
  const out = [];
  (Array.isArray(value) ? value : []).slice(0, f.maxItems).forEach((m, i) => {
    const src = cleanText(m?.src);
    if (!FILE.test(src)) return void errors.push({ path: `${path}.${i}`, message: 'Ficheiro inválido.' });
    const item = { type: m?.type === 'video' ? 'video' : 'image', src };
    const alt = cleanText(m?.alt).slice(0, 160);
    const poster = cleanText(m?.poster);
    if (alt) item.alt = alt;
    if (poster && FILE.test(poster)) item.poster = poster;
    out.push(item);
  });
  return out;
}

function cleanField(f, raw, path, errors) {
  const fail = (message) => errors.push({ path, message });
  const str = (multiline) => {
    const s = cleanText(raw, multiline);
    if (f.required && !s) fail('Campo obrigatório.');
    if (f.max && s.length > f.max) fail(`Máximo de ${f.max} letras (tens ${s.length}).`);
    return s;
  };
  switch (f.type) {
    case 'text': {
      const s = str(false);
      if (s && f.pattern && !new RegExp(f.pattern).test(s)) fail('Formato inválido.');
      return s;
    }
    case 'hidden':
      return cleanText(raw).slice(0, 80);
    case 'textarea':
      return str(true);
    case 'email': {
      const s = str(false);
      if (s && !EMAIL.test(s)) fail('Email inválido.');
      return s;
    }
    case 'link': {
      const s = str(false);
      if (s && !LINK.test(s)) fail('Endereço inválido. Começa por https://, /, #, mailto: ou tel:.');
      return s;
    }
    case 'image':
    case 'video': {
      const s = cleanText(raw);
      if (f.required && !s) fail('Escolhe um ficheiro.');
      if (s && (!FILE.test(s) || s.length > 1000)) fail('Ficheiro inválido.');
      return s;
    }
    case 'slug': {
      const s = slugify(raw);
      if (!s) fail('Código em falta.');
      return s;
    }
    case 'bool':
      return raw === true || raw === 'true';
    case 'number': {
      if (raw === '' || raw === null || raw === undefined) {
        if (f.required) fail('Campo obrigatório.');
        return f.default ?? 0;
      }
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
      if (!Number.isFinite(n)) return void fail('Número inválido.');
      if (n < (f.min ?? -Infinity) || n > (f.max ?? Infinity)) fail(`Tem de ficar entre ${f.min} e ${f.max}.`);
      return f.step ? Math.round(n * 100) / 100 : n;
    }
    case 'day': {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 6) fail('Dia inválido.');
      return n;
    }
    case 'time': {
      const s = cleanText(raw);
      if (!HHMM.test(s)) fail('Hora inválida (usa HH:MM).');
      return s;
    }
    case 'date': {
      const s = cleanText(raw);
      if (!s) {
        if (f.required) fail('Escolhe uma data.');
        return '';
      }
      if (!ISO.test(s) || Number.isNaN(Date.parse(s))) fail('Data inválida.');
      return s;
    }
    case 'color': {
      const s = cleanText(raw).toLowerCase();
      if (!HEX.test(s)) fail('Cor inválida.');
      return s;
    }
    case 'focus': {
      const s = cleanText(raw) || '50% 50%';
      if (!/^\d{1,3}% \d{1,3}%$/.test(s)) fail('Posição inválida.');
      return s;
    }
    case 'select': {
      const s = cleanText(raw).slice(0, 80);
      if (f.required && !s) fail('Escolhe uma opção.');
      if (s && f.options && !f.options.some((o) => o.value === s)) fail('Opção inválida.');
      return s;
    }
    case 'checks':
      return [...new Set((Array.isArray(raw) ? raw : []).map((v) => cleanText(v).slice(0, 80)).filter(Boolean))].slice(0, 40);
    case 'lines': {
      const out = (Array.isArray(raw) ? raw : []).map((v) => cleanText(v)).filter(Boolean);
      if (out.length > f.maxItems) fail(`Máximo de ${f.maxItems} linhas.`);
      out.forEach((v, i) => v.length > f.max && errors.push({ path: `${path}.${i}`, message: `Máximo de ${f.max} letras.` }));
      return out;
    }
    case 'images': {
      const out = (Array.isArray(raw) ? raw : []).map((v) => cleanText(v)).filter(Boolean).slice(0, f.maxItems);
      out.forEach((v, i) => !FILE.test(v) && errors.push({ path: `${path}.${i}`, message: 'Imagem inválida.' }));
      return out;
    }
    case 'media':
      return cleanMedia(raw, path, f, errors);
    case 'group':
      return cleanFields(f.fields, raw, path, errors);
    case 'list': {
      const arr = Array.isArray(raw) ? raw : [];
      if (arr.length > f.maxItems) fail(`Máximo de ${f.maxItems}.`);
      if (f.min && arr.length < f.min) fail(`Precisas de pelo menos ${f.min}.`);
      if (typeof f.fixed === 'number' && arr.length !== f.fixed) fail(`Têm de ser ${f.fixed}.`);
      return uniqueIds(arr.slice(0, f.maxItems).map((v, i) => cleanFields(f.fields, v, `${path}.${i}`, errors)), f.fields);
    }
    case 'week': {
      const out = {};
      for (const { id } of DAYS) out[id] = cleanRanges(raw?.[id], `${path}.${id}`, errors);
      return out;
    }
    case 'ranges':
      return cleanRanges(raw, path, errors);
    case 'sections': {
      const seen = new Set();
      const out = [];
      for (const s of Array.isArray(raw) ? raw : []) {
        if (!HOME_SECTIONS.some((h) => h.id === s?.id) || seen.has(s.id)) continue;
        seen.add(s.id);
        out.push({ id: s.id, visible: s.visible !== false });
      }
      for (const h of HOME_SECTIONS) if (!seen.has(h.id)) out.push({ id: h.id, visible: true });
      return out;
    }
    case 'rules': {
      const out = {};
      for (const [k, v] of Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(0, 200)) {
        if (/^[a-z0-9-]+\|[a-z0-9-]+\|[a-z0-9-]+$/.test(k) && Array.isArray(v)) out[k] = v.map((x) => slugify(x)).filter(Boolean).slice(0, 12);
      }
      return out;
    }
    default:
      return undefined;
  }
}

/** Códigos repetidos ganham um número no fim. */
function uniqueIds(items, fields) {
  for (const f of fields.filter((x) => x.type === 'slug')) {
    const seen = new Set();
    for (const it of items) {
      const base = it[f.name] || 'item';
      let id = base;
      for (let n = 2; seen.has(id); n++) id = `${base}-${n}`;
      seen.add(id);
      it[f.name] = id;
    }
  }
  return items;
}

function cleanFields(fields, raw, path, errors) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const f of fields) {
    if (f.type === 'section') continue;
    let value = src[f.name];
    if (f.type === 'slug' && !String(value ?? '').trim()) value = src[f.source];
    out[f.name] = cleanField(f, value, path ? `${path}.${f.name}` : f.name, errors);
  }
  return out;
}

/**
 * Valida e limpa um documento. Campos desconhecidos são descartados.
 * Devolve `{ value, errors }` — cada erro tem o caminho do campo (ex.: "items.3.title").
 */
export function validateDoc(key, data) {
  const d = DOC[key];
  if (!d) return { value: null, errors: [{ path: '', message: 'Documento desconhecido.' }] };
  const errors = [];
  let value = {};
  if (d.tabs) {
    for (const t of d.tabs) value[t.key] = cleanFields(t.fields, data?.[t.key], t.key, errors);
  } else {
    value = cleanFields(d.fields ?? [], data, '', errors);
    if (d.collection) {
      const items = Array.isArray(data?.items) ? data.items : [];
      const max = d.collection.max ?? 500;
      if (items.length > max) errors.push({ path: 'items', message: `Máximo de ${max}.` });
      value.items = uniqueIds(items.slice(0, max).map((v, i) => cleanFields(d.collection.fields, v, `items.${i}`, errors)), d.collection.fields);
    }
  }
  if (key === 'classes') {
    value.items.forEach((c, i) => c.start >= c.end && errors.push({ path: `items.${i}.end`, message: 'A aula tem de acabar depois de começar.' }));
    value.items.sort((a, b) => ((a.day + 6) % 7) - ((b.day + 6) % 7) || (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  }
  return { value, errors };
}

/** Data de hoje em Portugal (AAAA-MM-DD). */
export const lisbonToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Lisbon' }).format(new Date());

/** Objeto novo com os valores por omissão dos campos. */
export function emptyItem(fields, today = lisbonToday()) {
  const out = {};
  for (const f of fields) {
    if (f.type === 'section') continue;
    if (f.default !== undefined) out[f.name] = f.default === 'today' ? today : f.default;
    else if (['lines', 'list', 'media', 'images', 'checks', 'ranges'].includes(f.type)) out[f.name] = [];
    else if (f.type === 'bool') out[f.name] = false;
    else if (f.type === 'number') out[f.name] = '';
    else if (f.type === 'day') out[f.name] = 1;
    else if (f.type === 'group') out[f.name] = emptyItem(f.fields, today);
    else out[f.name] = '';
  }
  return out;
}

/* ================= Conteúdo público ================= */
/** Tira o que não é para mostrar: escondidos, inativos, com data futura. */
export function publicContent(content, today = lisbonToday()) {
  const visible = (doc) => ({ ...doc, items: (doc?.items ?? []).filter((x) => x.visible !== false) });
  return {
    ...content,
    services: visible(content.services),
    trainers: visible(content.trainers),
    projects: visible(content.projects),
    albums: visible(content.albums),
    partners: visible(content.partners),
    products: visible(content.products),
    news: { ...content.news, items: (content.news?.items ?? []).filter((n) => n.visible !== false && (!n.date || n.date <= today)) },
    classes: { ...content.classes, items: (content.classes?.items ?? []).filter((c) => c.active !== false) },
    menu: { ...content.menu, items: (content.menu?.items ?? []).filter((m) => m.visible !== false) },
  };
}

/** Junta o guardado aos valores por omissão (campos novos no código ganham sempre um valor). */
export function withDefaults(defaults, stored) {
  const out = {};
  for (const key of Object.keys(defaults)) {
    const s = stored?.[key];
    if (key === 'pages') out[key] = Object.fromEntries(Object.entries(defaults.pages).map(([k, v]) => [k, { ...v, ...(s?.[k] ?? {}) }]));
    else out[key] = s ? { ...defaults[key], ...s } : defaults[key];
  }
  return out;
}
