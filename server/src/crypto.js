import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.DATA_DIR || path.resolve(__dirname, '../data');
const KEYS_FILE = path.join(DATA_DIR, 'keys.json');

function ensureKeys() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(KEYS_FILE)) {
    return JSON.parse(fs.readFileSync(KEYS_FILE, 'utf8'));
  }

  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' });

  const spkiDer = publicKey.export({ type: 'spki', format: 'der' });
  const publicKeyHex = spkiDer.subarray(spkiDer.length - 32).toString('hex');

  const keyBundle = {
    algorithm: 'Ed25519',
    keyId: 'CRIS-KEY-2026-01',
    privatePem,
    publicPem,
    publicKeyHex,
    createdAt: new Date().toISOString(),
  };

  fs.writeFileSync(KEYS_FILE, JSON.stringify(keyBundle, null, 2), 'utf8');
  return keyBundle;
}

const KEYS = ensureKeys();
const PRIVATE_KEY_OBJ = crypto.createPrivateKey(KEYS.privatePem);
const PUBLIC_KEY_OBJ = crypto.createPublicKey(KEYS.publicPem);

export function getPublicKeyInfo() {
  return {
    algorithm: KEYS.algorithm,
    keyId: KEYS.keyId,
    publicKeyHex: KEYS.publicKeyHex,
    publicPem: KEYS.publicPem,
  };
}

export function generateTicketId() {
  const bytes = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `IR-${bytes.slice(0, 4)}-${bytes.slice(4, 8)}`;
}

export function generatePnr() {
  const first = crypto.randomInt(2, 9);
  let rest = '';
  for (let i = 0; i < 9; i++) {
    rest += crypto.randomInt(0, 10).toString();
  }
  return `${first}${rest}`;
}

export function buildCompactPayload(fields) {
  return [
    'v1',
    fields.id,
    fields.ticketType,
    fields.pnr,
    fields.trainNumber || '-',
    fields.journeyDate,
    fields.fromCode,
    fields.toCode,
    fields.travelClass,
    fields.quota || '-',
    fields.bookingStatus || '-',
    fields.paxSummary,
    fields.totalFare,
    fields.issuedAtUnix,
    fields.expiresAtUnix,
  ].join('|');
}

export function signCompactPayload(message) {
  const sig = crypto.sign(null, Buffer.from(message, 'utf8'), PRIVATE_KEY_OBJ);
  return sig.toString('base64url');
}

export function verifyCompactPayload(message, sigBase64Url) {
  try {
    const sigBuf = Buffer.from(sigBase64Url, 'base64url');
    return crypto.verify(null, Buffer.from(message, 'utf8'), PUBLIC_KEY_OBJ, sigBuf);
  } catch {
    return false;
  }
}

export function createGuillocheSeed(ticketId, signature) {
  return crypto
    .createHash('sha256')
    .update(`${ticketId}:${signature}`)
    .digest('hex')
    .slice(0, 16);
}
