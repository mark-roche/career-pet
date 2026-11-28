// Injected by vite.config.js at build time. Falls back for Node (smoke test).
export const BUILD = typeof __BUILD_INFO__ !== 'undefined'
  ? __BUILD_INFO__
  : { files: 0, lines: 0, three: 'dev', vite: 'dev', built: 'today' };
