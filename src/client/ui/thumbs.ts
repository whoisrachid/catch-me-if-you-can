/** Vraies captures de chaque map. */
const files = import.meta.glob('../assets/map-*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
export const THUMBS: Record<string, string> = Object.fromEntries(Object.entries(files).map(([k, v]) => [/map-(\w+)\.webp/.exec(k)![1], v]));
