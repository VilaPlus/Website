import { handle } from '../server/app.js';

/** Ponto de entrada na Vercel: todos os /api/… chegam aqui (ver vercel.json). */
export default { fetch: (request) => handle(request) };

export const config = { maxDuration: 30 };
