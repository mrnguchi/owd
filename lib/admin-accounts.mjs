import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { db } from './db.mjs';

const derive = promisify(scrypt);

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await derive(password, salt, 64);
  return salt.toString('hex') + ':' + hash.toString('hex');
}

export async function checkAccount(email, password) {
  const account = db().prepare('SELECT email, password, active FROM admins WHERE email = ?').get(email);
  const [salt, hash] = (account?.password || ('0'.repeat(32) + ':' + '0'.repeat(128))).split(':');
  const candidate = await derive(password, Buffer.from(salt, 'hex'), 64);
  const valid = timingSafeEqual(candidate, Buffer.from(hash, 'hex'));
  return valid && account?.active ? account.email : null;
}
