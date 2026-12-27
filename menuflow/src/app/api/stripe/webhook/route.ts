import { applyStripeEvent, verifyStripeEvent } from '@/server/stripe';
import { handle, json, readBody } from '@/server/http';

/** Stripe firma ogni notifica. Un errore 500 qui fa ritentare Stripe da solo. */
export async function POST(req: Request) {
  return handle('stripe.webhook', async () => {
    const event = verifyStripeEvent((await readBody(req, 1_000_000)).toString(), req.headers.get('stripe-signature') ?? '');
    await applyStripeEvent(event);
    return json({ received: true });
  });
}
