import 'server-only';
import nodemailer from 'nodemailer';
import { env } from './env';
import { logError } from './log';

export const mailReady = () => !!env.smtpUrl;

/** Restituisce false se l'email non è configurata o non è partita: chi chiama mostra il link da copiare. */
export async function sendMail(to: string, subject: string, text: string): Promise<boolean> {
  if (!env.smtpUrl) return false;
  try {
    await nodemailer.createTransport(env.smtpUrl).sendMail({ from: env.mailFrom, to, subject, text });
    return true;
  } catch (e) {
    logError('mail', e);
    return false;
  }
}
