import { app } from './app.js';
import { env } from './config/env.js';

// En Vercel la app se sirve como función; localmente levanta el servidor HTTP.
if (!process.env.VERCEL) {
  app.listen(env.PORT, () => console.log(`Agente IA escuchando en http://localhost:${env.PORT}`));
}

export default app;
