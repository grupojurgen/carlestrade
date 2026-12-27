export type RouteName =
  | 'home'
  | 'studio'
  | 'bank'
  | 'academy'
  | 'incoterms'
  | 'valuation'
  | 'clearance'
  | 'glossary'
  | 'tools'
  | 'callao'
  | 'control'
  | 'progress'
  | 'system';

export interface RouteMatch {
  name: RouteName;
  param?: string;
}

const VALID_ROUTES: readonly RouteName[] = [
  'home',
  'studio',
  'bank',
  'academy',
  'incoterms',
  'valuation',
  'clearance',
  'glossary',
  'tools',
  'callao',
  'control',
  'progress',
  'system',
];

export function parseHash(hash: string): RouteMatch {
  const clean = hash.replace(/^#\/?/, '').trim();
  if (!clean) return { name: 'home' };
  const [head, ...rest] = clean.split('/');
  if (VALID_ROUTES.includes(head as RouteName)) {
    return {
      name: head as RouteName,
      param: rest.length ? decodeURIComponent(rest.join('/')) : undefined,
    };
  }
  return { name: 'home' };
}

export function onRouteChange(cb: (match: RouteMatch) => void): () => void {
  const handler = () => cb(parseHash(window.location.hash));
  window.addEventListener('hashchange', handler);
  handler();
  return () => window.removeEventListener('hashchange', handler);
}
