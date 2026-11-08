// Fake data shared by all pages. All names, numbers and trends are invented.

export const PERSONAS = {
  ana: { name: 'Ana Robles', handle: '@ana.robles', img: 'ana-1', pos: '50% 22%', bio: 'Bienestar y rutinas de mañana', canales: ['Instagram @ana.robles', 'TikTok @ana.robles'], seg: '48.2 K', delta: '+3.1%', eng: '5.4%', posts: 9, spark: [31, 33, 32, 36, 38, 41, 44] },
  val: { name: 'Valeria Cruz', handle: '@valeria.cruz', img: 'val-1', pos: '50% 48%', bio: 'Cocina fácil y cuidado de la piel', canales: ['Instagram @valeria.cruz'], seg: '31.7 K', delta: '+1.8%', eng: '4.1%', posts: 7, spark: [22, 21, 24, 23, 25, 26, 27] },
  leo: { name: 'Leo Marín', handle: '@leo.marin', img: 'leo-1', pos: '50% 25%', bio: 'Gimnasio, café y trabajo remoto', canales: ['Instagram @leo.marin', 'YouTube Shorts'], seg: '22.9 K', delta: '-0.6%', eng: '3.7%', posts: 7, spark: [28, 27, 29, 27, 26, 27, 26] },
};

export const MARCAS = ['Perfect Genlabs', 'Nomada Run', 'Lumi Skin'];

// paso: idea gen edi rev prog pub
export const POSTS = [
  { id: 1, t: 'Rutina de yoga al amanecer', p: 'ana', f: 'Carrusel', paso: 'rev', time: '4 h 10 min', cost: 1.84, img: 'yoga', b: 1, w: 1, ok: 6, brand: 'Perfect Genlabs' },
  { id: 2, t: 'Cinco looks de oficina', p: 'ana', f: 'Reel', paso: 'edi', time: '1 h 20 min', cost: 2.4, img: 'ana-2', b: 0, w: 0, ok: 0, brand: 'Perfect Genlabs', dur: '0:18' },
  { id: 3, t: 'Café de la mañana', p: 'ana', f: 'Imagen', paso: 'prog', time: 'Hoy 18:30', cost: 0.62, img: 'ana-4', b: 0, w: 0, ok: 8, brand: 'Perfect Genlabs' },
  { id: 4, t: 'Pierna en 20 minutos', p: 'leo', f: 'Reel', paso: 'gen', time: '12 min', cost: 3.1, img: 'fit', state: 'running', brand: 'Perfect Genlabs', dur: '0:24' },
  { id: 5, t: 'Playlist de domingo', p: 'leo', f: 'Historia', paso: 'pub', time: 'Hoy 12:00', cost: 0.41, img: 'leo-2', b: 0, w: 0, ok: 5, brand: 'Perfect Genlabs' },
  { id: 6, t: 'Nomada Run: primeras zapatillas', p: 'leo', f: 'Carrusel', paso: 'rev', time: '9 h 05 min', cost: 2.05, img: 'shoe', b: 0, w: 2, ok: 5, brand: 'Nomada Run' },
  { id: 7, t: 'Skincare nocturno en 4 pasos', p: 'val', f: 'Carrusel', paso: 'rev', time: '1 d 3 h', cost: 1.55, img: 'skin', b: 1, w: 0, ok: 7, brand: 'Lumi Skin' },
  { id: 8, t: 'Meal prep del domingo', p: 'val', f: 'Historia', paso: 'prog', time: 'Hoy 21:00', cost: 0.74, img: 'food-1', b: 0, w: 0, ok: 6, brand: 'Perfect Genlabs' },
  { id: 9, t: 'Look de lluvia', p: 'val', f: 'Imagen', paso: 'pub', time: 'Hoy 09:30', cost: 0.58, img: 'val-2', b: 0, w: 0, ok: 8, brand: 'Perfect Genlabs' },
  { id: 10, t: 'Detrás de cámara', p: 'ana', f: 'Historia', paso: 'pub', time: 'Jue 12:00', cost: 0.35, img: 'ana-1', pos: '50% 22%', b: 0, w: 0, ok: 5, brand: 'Perfect Genlabs' },
  { id: 11, t: 'Ensalada de proteína', p: 'val', f: 'Reel', paso: 'gen', time: '6 min', cost: 0, img: 'food-2', state: 'failed', brand: 'Perfect Genlabs', dur: '0:15' },
  { id: 12, t: 'Lanzamiento de Lumi Serum', p: 'val', f: 'Carrusel', paso: 'idea', time: '2 d 1 h', cost: null, img: 'val-1', brand: 'Lumi Skin' },
  { id: 13, t: 'Café y trabajo remoto', p: 'leo', f: 'Imagen', paso: 'idea', time: '5 h', cost: null, img: 'leo-1', pos: '50% 25%', brand: 'Perfect Genlabs' },
  { id: 14, t: 'Mi primer día en el gimnasio', p: 'leo', f: 'Reel', paso: 'pub', time: 'Mié 18:00', cost: 2.88, img: 'leo-3', b: 0, w: 0, ok: 8, brand: 'Perfect Genlabs', dur: '0:21' },
];
export const post = (id) => POSTS.find((p) => p.id === id);
export const money = (n) => (n === null || n === undefined ? '—' : '$' + n.toFixed(2));

export const FUNNEL = [
  { k: 'idea', n: 14, t: '6 h', h: 6 },
  { k: 'gen', n: 9, t: '18 min', h: 0.3 },
  { k: 'edi', n: 6, t: '1 h 20 min', h: 1.3 },
  { k: 'rev', n: 11, t: '1 d 3 h', h: 27, slow: true },
  { k: 'prog', n: 8, t: '14 h', h: 14 },
  { k: 'pub', n: 23, t: 'Esta semana', h: 0 },
];

export const TRENDS = [
  { t: 'Rutinas de 5 minutos', d: '+212%', who: 'Ana Robles', s: [10, 12, 15, 22, 31, 46, 60], tag: 'Bienestar' },
  { t: 'Matcha frío con espuma', d: '+64%', who: 'Valeria Cruz', s: [20, 22, 21, 26, 30, 33, 34], tag: 'Comida' },
  { t: 'Outfit para días de lluvia', d: '+48%', who: 'Valeria Cruz', s: [8, 9, 14, 13, 18, 20, 22], tag: 'Moda' },
  { t: 'Escritorio minimalista', d: '+31%', who: 'Leo Marín', s: [14, 15, 15, 17, 16, 19, 20], tag: 'Trabajo' },
  { t: 'Glass skin en 3 pasos', d: '-12%', who: 'Valeria Cruz', s: [40, 38, 36, 35, 33, 31, 30], tag: 'Piel' },
];

export const COSTS = {
  days: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'],
  now: [6.2, 8.9, 7.1, 9.8, 8.4, 6.5, 7.2],
  prev: [5.8, 7.4, 8.0, 8.6, 7.9, 5.9, 6.4],
  providers: [
    { l: 'Flux 1.1 Pro', s: 'fal.ai', v: 21.6 },
    { l: 'Veo 3', s: 'Google', v: 19.8 },
    { l: 'Voz v3', s: 'ElevenLabs', v: 4.9 },
    { l: 'Claude', s: 'Anthropic', v: 3.7 },
    { l: 'Ideogram 3', s: 'Ideogram', v: 4.1 },
  ],
};
export const NAV = [
  ['inicio', 'Inicio', 'home'], ['contenido', 'Contenido', 'grid'], ['estudio', 'Estudio', 'brush'], ['revision', 'Revisión', 'review'],
  ['x-cal', 'Calendario', 'calendar'], ['x-tend', 'Tendencias', 'trend'], ['x-pers', 'Personas', 'users'], ['x-marc', 'Marcas', 'tag'],
  ['x-met', 'Métricas', 'chart'], ['componentes', 'Componentes', 'cube'],
];
