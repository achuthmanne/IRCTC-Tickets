import { openDB } from 'idb';
import * as ed from '@noble/ed25519';

const DB_NAME = 'tktguard-tte-db';
const DB_VERSION = 1;

function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('meta')) {
        db.createObjectStore('meta');
      }
      if (!db.objectStoreNames.contains('manifest')) {
        db.createObjectStore('manifest');
      }
      if (!db.objectStoreNames.contains('outbox')) {
        db.createObjectStore('outbox', { keyPath: 'localId', autoIncrement: true });
      }
    },
  });
}

function base64UrlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
  const bin = atob(b64 + pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function hexToBytes(hex) {
  const clean = hex.trim();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function saveTteSession(session) {
  const db = await getDb();
  await db.put('meta', session, 'tteSession');
}

export async function getTteSession() {
  const db = await getDb();
  return db.get('meta', 'tteSession');
}

export async function clearTteSession() {
  const db = await getDb();
  await db.delete('meta', 'tteSession');
}

export async function syncManifestFromServer() {
  const res = await fetch('/api/tte/manifest');
  if (!res.ok) {
    throw new Error(`Manifest sync failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const db = await getDb();

  // Preserve locally recorded offline check-ins until outbox flushes
  const existingChecked = (await db.get('manifest', 'checkedInMap')) || {};
  const mergedChecked = { ...existingChecked, ...(data.checkedInMap || {}) };

  await db.put('meta', data.publicKeyHex, 'publicKeyHex');
  await db.put('meta', data.keyId, 'keyId');
  await db.put('meta', new Date().toISOString(), 'lastSyncedAt');
  await db.put('manifest', data.cancelledIds || [], 'cancelledIds');
  await db.put('manifest', mergedChecked, 'checkedInMap');
  await db.put('manifest', data.ticketsById || {}, 'ticketsById');
  await db.put('manifest', data.tickets || [], 'tickets');

  return getOfflineStatus();
}

export async function getOfflineStatus() {
  const db = await getDb();
  const [publicKeyHex, keyId, lastSyncedAt, cancelledIds, checkedInMap, tickets, outbox] =
    await Promise.all([
      db.get('meta', 'publicKeyHex'),
      db.get('meta', 'keyId'),
      db.get('meta', 'lastSyncedAt'),
      db.get('manifest', 'cancelledIds'),
      db.get('manifest', 'checkedInMap'),
      db.get('manifest', 'tickets'),
      db.getAll('outbox'),
    ]);

  return {
    hasPublicKey: Boolean(publicKeyHex),
    keyId: keyId || 'NOT SYNCED',
    lastSyncedAt: lastSyncedAt || null,
    ticketCount: Array.isArray(tickets) ? tickets.length : 0,
    cancelledCount: Array.isArray(cancelledIds) ? cancelledIds.length : 0,
    checkedInCount: checkedInMap ? Object.keys(checkedInMap).length : 0,
    outboxCount: outbox.length,
    outbox,
  };
}

export async function verifyOffline({
  qrString,
  manualTicketId,
  tteId,
  coach,
  recheckConfirmed = false,
}) {
  const db = await getDb();
  const [publicKeyHex, cancelledIds = [], checkedInMap = {}, ticketsById = {}] =
    await Promise.all([
      db.get('meta', 'publicKeyHex'),
      db.get('manifest', 'cancelledIds'),
      db.get('manifest', 'checkedInMap'),
      db.get('manifest', 'ticketsById'),
    ]);

  const nowIso = new Date().toISOString();
  let ticketId = String(manualTicketId || '').trim().toUpperCase();
  let parsedTicket = null;

  if (qrString) {
    if (!publicKeyHex) {
      throw new Error(
        'Public Key not cached in HHT yet. Sync once online before going offline.'
      );
    }

    const parts = String(qrString).trim().split('|');
    if (parts.length !== 16 || parts[0] !== 'v1') {
      return {
        verdict: 'TAMPERED',
        reason: 'Malformed QR payload — not a valid TktGuard v1 seal.',
        ticketId: ticketId || 'UNKNOWN',
        ticket: null,
        offline: true,
      };
    }

    const body = parts.slice(0, 15).join('|');
    const sigB64 = parts[15];
    let sigOk = false;
    try {
      const msgBytes = new TextEncoder().encode(body);
      const sigBytes = base64UrlToBytes(sigB64);
      const pubBytes = hexToBytes(publicKeyHex);
      sigOk = await ed.verifyAsync(sigBytes, msgBytes, pubBytes);
    } catch {
      sigOk = false;
    }

    ticketId = parts[1].toUpperCase();
    if (!sigOk) {
      await db.add('outbox', {
        ticketId,
        qrString,
        tteId,
        coach,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: false,
      });
      return {
        verdict: 'TAMPERED',
        reason:
          'Offline Ed25519 signature verification FAILED — forged or modified QR.',
        ticketId,
        ticket: null,
        offline: true,
      };
    }

    parsedTicket = ticketsById[ticketId] || {
      id: ticketId,
      ticket_type: parts[2],
      pnr: parts[3],
      train_number: parts[4],
      journey_date: parts[5],
      from_code: parts[6],
      to_code: parts[7],
      travel_class: parts[8],
      quota: parts[9],
      booking_status: parts[10],
      paxSummary: parts[11],
      total_fare: Number(parts[12]),
      expires_at: new Date(Number(parts[14]) * 1000).toISOString(),
      passengers: [],
      allotment: [],
      state: 'ISSUED',
    };
  } else {
    parsedTicket = ticketsById[ticketId] || null;
    if (!parsedTicket) {
      return {
        verdict: 'TAMPERED',
        reason:
          'Ticket ID not found in offline pre-synced manifest. Go online to query CRIS central DB.',
        ticketId,
        ticket: null,
        offline: true,
      };
    }
  }

  if (cancelledIds.includes(ticketId) || parsedTicket.state === 'CANCELLED') {
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: 'CANCELLED',
      reason:
        'Ticket ID matched Offline Cancellation Revocation List (CRL) — ticket was cancelled/refunded.',
      ticketId,
      ticket: parsedTicket,
      offline: true,
    };
  }

  if (new Date(parsedTicket.expires_at).getTime() < Date.now()) {
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: 'EXPIRED',
      reason: `Ticket validity expired at ${parsedTicket.expires_at}.`,
      ticketId,
      ticket: parsedTicket,
      offline: true,
    };
  }

  const prevCheck = checkedInMap[ticketId];
  if (prevCheck) {
    if (parsedTicket.ticket_type === 'SEASON') {
      await db.add('outbox', {
        ticketId,
        qrString: qrString || null,
        tteId,
        coach,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: true,
      });
      return {
        verdict: 'VALID',
        reason:
          'Offline Verified: Active Season Pass (Unlimited Trips) — check holder original Govt ID.',
        ticketId,
        ticket: parsedTicket,
        offline: true,
      };
    }

    if (recheckConfirmed) {
      await db.add('outbox', {
        ticketId,
        qrString: qrString || null,
        tteId,
        coach,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: true,
      });
      return {
        verdict: 'VALID',
        reason: `Offline Shift Re-Check confirmed (previous check by ${prevCheck.checkedInBy} in ${prevCheck.checkedInCoach}).`,
        ticketId,
        ticket: parsedTicket,
        offline: true,
      };
    }

    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: 'DUPLICATE',
      reason: `Already verified in Coach ${prevCheck.checkedInCoach} by ${prevCheck.checkedInBy} at ${prevCheck.checkedInAt}.`,
      ticketId,
      ticket: parsedTicket,
      previousCheckIn: prevCheck,
      offline: true,
    };
  }

  // First valid offline check-in
  checkedInMap[ticketId] = {
    state: 'CHECKED_IN',
    checkedInAt: nowIso,
    checkedInBy: tteId,
    checkedInCoach: coach,
  };
  await db.put('manifest', checkedInMap, 'checkedInMap');
  await db.add('outbox', {
    ticketId,
    qrString: qrString || null,
    tteId,
    coach,
    mode: 'OFFLINE_SYNC',
    scannedAt: nowIso,
    recheckConfirmed: false,
  });

  return {
    verdict: 'VALID',
    reason:
      'Offline Ed25519 signature verified! Queued in IndexedDB outbox for central sync.',
    ticketId,
    ticket: { ...parsedTicket, state: 'CHECKED_IN' },
    offline: true,
  };
}

export async function flushOutboxToServer() {
  const db = await getDb();
  const events = await db.getAll('outbox');
  if (events.length === 0) {
    return { synced: 0, results: [] };
  }

  const res = await fetch('/api/tickets/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ events }),
  });

  if (!res.ok) {
    throw new Error(`Sync failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  await db.clear('outbox');
  await syncManifestFromServer();
  return data;
}
