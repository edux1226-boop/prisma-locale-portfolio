// Carica .env.local e .env come fa Next.js, senza sovrascrivere l'ambiente reale.
import { existsSync } from 'node:fs';
for (const file of ['.env.local', '.env']) if (existsSync(file)) process.loadEnvFile(file);
export function need(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`Manca la variabile ${name}. Copia .env.example in .env.local e compilala.`);
    process.exit(1);
  }
  return value;
}
