// "server-only" blocca l'import fuori da Next.js: negli script da terminale è già tutto lato server.
import { registerHooks } from 'node:module';
registerHooks({
  resolve: (name, ctx, next) => (name === 'server-only' ? { url: 'data:text/javascript,', format: 'module', shortCircuit: true } : next(name, ctx)),
});
