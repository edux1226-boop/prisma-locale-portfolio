import 'server-only';

const read = (name: string) => process.env[name]?.trim() || undefined;
function need(name: string): string {
  const v = read(name);
  if (!v) throw new Error(`Manca la variabile d'ambiente ${name}: vedi .env.example`);
  return v;
}

/** Letture pigre: la build non ha bisogno di nessun segreto. */
export const env = {
  get databaseUrl() { return need('DATABASE_URL'); },
  get secret() {
    const s = need('APP_SECRET');
    if (s.length < 32) throw new Error('APP_SECRET deve avere almeno 32 caratteri');
    return s;
  },
  get appUrl() { return (read('APP_URL') ?? 'http://localhost:3000').replace(/\/+$/, ''); },
  get storage() {
    return {
      driver: read('STORAGE_DRIVER') === 's3' ? ('s3' as const) : ('local' as const),
      dir: read('STORAGE_DIR') ?? './.data/media',
      endpoint: read('S3_ENDPOINT'), bucket: read('S3_BUCKET'), region: read('S3_REGION') ?? 'auto',
      accessKeyId: read('S3_ACCESS_KEY_ID'), secretAccessKey: read('S3_SECRET_ACCESS_KEY'),
    };
  },
  get aiKey() { return read('ANTHROPIC_API_KEY'); },
  get aiModel() { return read('AI_MODEL') ?? 'claude-opus-5-6'; },
  get stripeKey() { return read('STRIPE_SECRET_KEY'); },
  get stripeWebhookSecret() { return read('STRIPE_WEBHOOK_SECRET'); },
  get smtpUrl() { return read('SMTP_URL'); },
  get mailFrom() { return read('MAIL_FROM') ?? 'MenuFlow <no-reply@localhost>'; },
  get cronSecret() { return read('CRON_SECRET'); },
};
export const isStripeTest = () => !!env.stripeKey && /^(sk|rk)_test_/.test(env.stripeKey);
