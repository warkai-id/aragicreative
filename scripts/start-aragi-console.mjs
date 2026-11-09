/** Aragi default port; inherited paid-provider gates remain disabled by default. */
process.env.PORT??='4284';
await import('./start-local-console.mjs');
