import sharp from 'sharp';
import { beforeAll, describe, expect, it } from 'vitest';
import { changePlanAction, cancelSubscriptionAction } from '@/server/actions/admin';
import { checkoutAction, portalAction } from '@/server/actions/venue';
import { system } from '@/server/db';
import { deleteMedia, readImage, saveImage } from '@/server/storage';
import { admin, as, ownerOf, venue, venueNow } from './helpers/world';

/**
 * Prove contro i simulatori dei servizi esterni. Si attivano solo se i simulatori sono accesi:
 *   stripe-mock -http-port 12111   e   STRIPE_API_BASE=http://127.0.0.1:12111
 *   moto_server -p 5555            e   TEST_S3=http://127.0.0.1:5555
 */
describe.skipIf(!process.env.STRIPE_API_BASE)('Stripe (stripe-mock)', () => {
  beforeAll(() => { process.env.STRIPE_SECRET_KEY = 'sk_test_123'; });
  it('crea la pagina di pagamento e il portale', async () => {
    const v = await venue({ billing: 'stripe' }); await ownerOf(v);
    expect(await checkoutAction(v.rid)).toMatchObject({ ok: true, data: expect.stringMatching(/^https:/) });
    expect((await venueNow(v.rid)).sub.stripe_customer_id).toMatch(/^cus_/);
    expect(await portalAction(v.rid)).toMatchObject({ ok: true, data: expect.stringMatching(/^https:/) });
  });
  it('cambio piano e disdetta passano da Stripe', async () => {
    const v = await venue({ billing: 'stripe' }); await system((sql) => sql`update subscriptions set stripe_subscription_id = ${`sub_${v.rid}`}, stripe_customer_id = ${`cus_${v.rid}`}, status = 'active' where restaurant_id = ${v.rid}`);
    await as({ user_id: await admin() });
    expect(await changePlanAction(v.rid, { plan_id: 'advance', monthly_cents: 3000 })).toMatchObject({ ok: true });
    expect(await cancelSubscriptionAction(v.rid)).toMatchObject({ ok: true });
    expect((await venueNow(v.rid)).sub).toMatchObject({ plan_id: 'advance', cancel_at_period_end: true });
  });
});

describe.skipIf(!process.env.TEST_S3)('archivio S3 (moto)', () => {
  beforeAll(async () => {
    Object.assign(process.env, { STORAGE_DRIVER: 's3', S3_ENDPOINT: process.env.TEST_S3, S3_BUCKET: 'menu', S3_REGION: 'us-east-1', S3_ACCESS_KEY_ID: 'x', S3_SECRET_ACCESS_KEY: 'y' });
    await fetch(`${process.env.TEST_S3}/menu`, { method: 'PUT' });
  });
  it('salva, rilegge ed elimina solo le immagini del locale', async () => {
    const img = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#c33' } }).jpeg().toBuffer();
    const [a, b] = [crypto.randomUUID(), crypto.randomUUID()], [ka, kb] = [await saveImage(a, 'photo', img), await saveImage(b, 'photo', img)];
    expect((await sharp((await readImage(ka, true))!).metadata()).width).toBe(480);
    await deleteMedia(a);
    expect(await readImage(ka)).toBeNull(); expect(await readImage(kb)).not.toBeNull();
  });
});
