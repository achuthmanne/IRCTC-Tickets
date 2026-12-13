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

export async function fetchWithTimeout(url, options = {}, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerReachable() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    const res = await fetchWithTimeout('/api/health', { cache: 'no-store' }, 2200);
    return res.ok;
  } catch {
    return false;
  }
}

export async function syncManifestFromServer(trainNumber = 'ALL') {
  const qs = encodeURIComponent(trainNumber || 'ALL');
  const res = await fetchWithTimeout(`/api/tte/manifest?trainNumber=${qs}`, {}, 4000);
  if (!res.ok) {
    throw new Error(`Manifest sync failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  const db = await getDb();

  const outbox = await db.getAll('outbox');
  const pendingIds = new Set(outbox.map((e) => e.ticketId));
  const existingChecked = (await db.get('manifest', 'checkedInMap')) || {};
  const mergedChecked = { ...(data.checkedInMap || {}) };
  for (const [tid, val] of Object.entries(existingChecked)) {
    if (pendingIds.has(tid) && data.ticketsById?.[tid] && !mergedChecked[tid]) {
      mergedChecked[tid] = val;
    }
  }

  await db.put('meta', data.publicKeyHex, 'publicKeyHex');
  await db.put('meta', data.keyId, 'keyId');
  await db.put('meta', data.trainNumber || trainNumber, 'syncedTrainNumber');
  await db.put('meta', new Date().toISOString(), 'lastSyncedAt');
  await db.put('manifest', data.cancelledIds || [], 'cancelledIds');
  await db.put('manifest', mergedChecked, 'checkedInMap');
  await db.put('manifest', data.trainDelays || {}, 'trainDelays');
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

export async function getCachedManifestTickets() {
  const db = await getDb();
  const tickets = await db.get('manifest', 'tickets');
  return Array.isArray(tickets) ? tickets : [];
}

async function appendOfflineTimeline(db, ticketsById, parsedTicket, eventData, ticketPatch = {}) {
  const existing = parsedTicket.scanTimeline || [];
  const replaceTop =
    existing[0]?.tte_id === eventData.tteId &&
    (existing[0]?.verdict === 'DUPLICATE' ||
      existing[0]?.verdict === 'IMPERSONATION' ||
      eventData.verdict === 'IMPERSONATION');
  const priorTimeline = replaceTop ? existing.slice(1) : existing;

  const newEntry = {
    id: `offline-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ticket_id: parsedTicket.id,
    tte_id: eventData.tteId,
    coach: eventData.coach,
    mode: 'OFFLINE',
    verdict: eventData.verdict,
    notes: eventData.notes,
    scanned_at: eventData.scannedAt,
  };
  const savedTicket = {
    ...parsedTicket,
    ...ticketPatch,
    scanTimeline: [newEntry, ...priorTimeline],
  };
  if (ticketsById && parsedTicket.id) {
    ticketsById[parsedTicket.id] = savedTicket;
    await db.put('manifest', ticketsById, 'ticketsById');
  }
  return {
    ...savedTicket,
    scanTimeline: priorTimeline,
  };
}

function getIstDateString(dateLike) {
  const d = new Date(dateLike);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

export async function verifyOffline({
  qrString,
  manualTicketId,
  tteId,
  coach,
  dutyTrainNumber = 'ALL',
  recheckConfirmed = false,
  impersonationFlag = false,
  passengerIndices = null,
}) {
  const db = await getDb();
  const [
    publicKeyHex,
    cancelledIds = [],
    checkedInMap = {},
    ticketsById = {},
    trainDelays = {},
  ] = await Promise.all([
    db.get('meta', 'publicKeyHex'),
    db.get('manifest', 'cancelledIds'),
    db.get('manifest', 'checkedInMap'),
    db.get('manifest', 'ticketsById'),
    db.get('manifest', 'trainDelays'),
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

    if (!ticketsById[ticketId] && parts[2] === 'RESERVED' && parts[11]) {
      const compactPax = parts[11].split(',').map((entry) => {
        const [pName, pAgeSex = '', pSeat = ''] = entry.split(':');
        const seatStr = pSeat.includes('-')
          ? `CNF/${pSeat.replace('-', '/')}`
          : pSeat || parts[10] || 'CNF';
        return {
          name: pName || 'PASSENGER',
          age: pAgeSex.slice(0, -1) || '—',
          gender: pAgeSex.slice(-1) || '—',
          status: seatStr,
        };
      });
      parsedTicket = {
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
        chart_state:
          parts[10] === 'WL' || parts[10] === 'RAC'
            ? 'CHART_PENDING'
            : 'CHARTED',
        paxSummary: parts[11],
        total_fare: Number(parts[12]),
        issued_at: new Date(Number(parts[13]) * 1000).toISOString(),
        expires_at: new Date(Number(parts[14]) * 1000).toISOString(),
        passengers: compactPax,
        allotment: compactPax.map((p) => ({
          bookingStatus: p.status,
          currentStatus: p.status,
        })),
        paxCheckins: {},
        state: 'ISSUED',
      };
    } else if (!ticketsById[ticketId] && parts[2] === 'SEASON' && parts[11]) {
      const [pName, pAgeSex = '', pIdMask = ''] = parts[11].split(':');
      parsedTicket = {
        id: ticketId,
        ticket_type: parts[2],
        pnr: parts[3],
        train_number: parts[4],
        journey_date: parts[5],
        from_code: parts[6],
        to_code: parts[7],
        travel_class: parts[8],
        quota: parts[9],
        season_duration: parts[10],
        paxSummary: parts[11],
        total_fare: Number(parts[12]),
        issued_at: new Date(Number(parts[13]) * 1000).toISOString(),
        expires_at: new Date(Number(parts[14]) * 1000).toISOString(),
        passengers: [
          {
            name: pName || 'COMMUTER',
            age: pAgeSex.slice(0, -1) || '—',
            gender: pAgeSex.slice(-1) || '—',
            idMask: pIdMask || '',
          },
        ],
        allotment: [],
        paxCheckins: {},
        state: 'ISSUED',
      };
    } else {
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
        issued_at: new Date(Number(parts[13]) * 1000).toISOString(),
        expires_at: new Date(Number(parts[14]) * 1000).toISOString(),
        passengers: [],
        allotment: [],
        paxCheckins: {},
        state: 'ISSUED',
      };
    }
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

  const scannedIstDate = getIstDateString(nowIso);
  const enforcesJourneyDate =
    parsedTicket.ticket_type === 'RESERVED' ||
    parsedTicket.ticket_type === 'SEASON' ||
    (parsedTicket.ticket_type === 'GENERAL' &&
      Number(parsedTicket.distance_km || 0) >= 200);

  if (
    enforcesJourneyDate &&
    parsedTicket.journey_date &&
    parsedTicket.journey_date > scannedIstDate
  ) {
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      dutyTrainNumber,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: 'NOT_YET_VALID',
      reason: `Future Journey Date (${parsedTicket.journey_date}) — not valid for travel today (${scannedIstDate}).`,
      ticketId,
      ticket: parsedTicket,
      offline: true,
    };
  }

  const delayMinutes =
    parsedTicket.ticket_type === 'RESERVED' && parsedTicket.train_number
      ? Number(trainDelays?.[parsedTicket.train_number]?.delayMinutes || 0)
      : 0;
  const baseExpiryMs = new Date(parsedTicket.expires_at).getTime();
  const effectiveExpiryMs = baseExpiryMs + delayMinutes * 60 * 1000;
  const nowMs = Date.now();
  const delayExtendedMins =
    delayMinutes > 0 && baseExpiryMs < nowMs && effectiveExpiryMs >= nowMs
      ? delayMinutes
      : 0;

  if (effectiveExpiryMs < nowMs) {
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      dutyTrainNumber,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: 'EXPIRED',
      reason:
        delayMinutes > 0
          ? `Validity expired even after +${delayMinutes} min NTES train delay extension.`
          : `Ticket validity expired at ${parsedTicket.expires_at}.`,
      ticketId,
      ticket: parsedTicket,
      offline: true,
    };
  }

  if (dutyTrainNumber !== 'ALL') {
    if (
      parsedTicket.ticket_type === 'RESERVED' &&
      parsedTicket.train_number !== dutyTrainNumber
    ) {
      await db.add('outbox', {
        ticketId,
        qrString: qrString || null,
        tteId,
        coach,
        dutyTrainNumber,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: false,
      });
      return {
        verdict: 'WRONG_TRAIN',
        reason: `Wrong Train! Ticket is booked for Train ${parsedTicket.train_number}, but TTE is on duty on Train ${dutyTrainNumber}.`,
        ticketId,
        ticket: parsedTicket,
        offline: true,
      };
    }

    if (parsedTicket.ticket_type === 'PLATFORM') {
      await db.add('outbox', {
        ticketId,
        qrString: qrString || null,
        tteId,
        coach,
        dutyTrainNumber,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: false,
      });
      return {
        verdict: 'WRONG_TRAIN',
        reason: `Platform Ticket is valid only on station platforms, not onboard Train ${dutyTrainNumber}.`,
        ticketId,
        ticket: parsedTicket,
        offline: true,
      };
    }
  }

  if (impersonationFlag) {
    checkedInMap[ticketId] = {
      state: 'IMPERSONATION',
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
      dutyTrainNumber,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      impersonationFlag: true,
    });
    const updatedTicket = await appendOfflineTimeline(
      db,
      ticketsById,
      parsedTicket,
      {
        tteId,
        coach,
        verdict: 'IMPERSONATION',
        notes: `Govt ID mismatch flagged offline by ${tteId} (Coach ${coach})`,
        scannedAt: nowIso,
      },
      {
        state: 'IMPERSONATION',
        checked_in_at: nowIso,
        checked_in_by: tteId,
        checked_in_coach: coach,
      }
    );
    return {
      verdict: 'IMPERSONATION',
      reason:
        'Govt ID mismatch flagged offline — suspected Season Pass sharing / impersonation.',
      ticketId,
      ticket: updatedTicket,
      offline: true,
    };
  }

  if (parsedTicket.state === 'IMPERSONATION') {
    if (recheckConfirmed) {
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
        dutyTrainNumber,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: true,
      });
      const updatedTicket = await appendOfflineTimeline(
        db,
        ticketsById,
        parsedTicket,
        {
          tteId,
          coach,
          verdict: 'VALID',
          notes: `Identity re-verified offline by ${tteId} (${coach}) — flag cleared`,
          scannedAt: nowIso,
        },
        {
          state: 'CHECKED_IN',
          checked_in_at: nowIso,
          checked_in_by: tteId,
          checked_in_coach: coach,
        }
      );
      return {
        verdict: 'VALID',
        reason: 'Original Pass Holder Govt ID verified offline — flag cleared.',
        ticketId,
        ticket: updatedTicket,
        offline: true,
      };
    }

    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      dutyTrainNumber,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    const updatedTicket = await appendOfflineTimeline(
      db,
      ticketsById,
      parsedTicket,
      {
        tteId,
        coach,
        verdict: 'IMPERSONATION',
        notes: `Blocked due to prior impersonation flag (scanned offline by ${tteId})`,
        scannedAt: nowIso,
      },
      { state: 'IMPERSONATION' }
    );
    return {
      verdict: 'IMPERSONATION',
      reason:
        'Season Pass was flagged for Govt ID mismatch — verify original holder ID or block travel.',
      ticketId,
      ticket: updatedTicket,
      offline: true,
    };
  }

  const firstAllot = parsedTicket.allotment?.[0] || {};
  const origStatus = String(
    firstAllot.bookingStatus || parsedTicket.booking_status || ''
  );
  const currStatus = String(
    firstAllot.currentStatus || parsedTicket.passengers?.[0]?.status || origStatus
  );
  const isStillWaitlisted =
    parsedTicket.ticket_type === 'RESERVED' &&
    !currStatus.startsWith('CNF') &&
    !currStatus.startsWith('RAC') &&
    (currStatus.includes('WL') || parsedTicket.booking_status === 'WL');

  if (isStillWaitlisted) {
    const isPending = parsedTicket.chart_state !== 'CHARTED';
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      dutyTrainNumber,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    return {
      verdict: isPending ? 'WAITLIST' : 'WL_DENIED',
      reason: isPending
        ? `Offline Waitlisted (${currStatus}) — Chart pending or manifest needs sync to check WL→CNF upgrade.`
        : `Counter PRS stayed Waitlisted (${origStatus}) after Chart Preparation — NOT permitted in Reserved Coaches.`,
      ticketId,
      ticket: parsedTicket,
      offline: true,
    };
  }

  const prevCheck = checkedInMap[ticketId];
  const paxCount = parsedTicket.passengers?.length || 1;
  const isMultiPaxReserved =
    parsedTicket.ticket_type === 'RESERVED' && paxCount > 1;

  if (isMultiPaxReserved) {
    const paxCheckins = {
      ...(parsedTicket.paxCheckins || {}),
      ...(prevCheck?.paxCheckins || {}),
    };
    const boardedCount = Object.keys(paxCheckins).length;

    if (!Array.isArray(passengerIndices)) {
      if (boardedCount >= paxCount && !recheckConfirmed) {
        await db.add('outbox', {
          ticketId,
          qrString: qrString || null,
          tteId,
          coach,
          dutyTrainNumber,
          mode: 'OFFLINE_SYNC',
          scannedAt: nowIso,
          recheckConfirmed: false,
        });
        const nextState =
          prevCheck?.checkedInCoach !== coach || prevCheck?.checkedInBy !== tteId
            ? 'CONFLICT'
            : parsedTicket.state;
        const updatedTicket = await appendOfflineTimeline(
          db,
          ticketsById,
          parsedTicket,
          {
            tteId,
            coach,
            verdict: 'DUPLICATE',
            notes: `Re-scanned offline in Coach ${coach} by ${tteId}`,
            scannedAt: nowIso,
          },
          { paxCheckins, state: nextState }
        );
        return {
          verdict: 'DUPLICATE',
          reason: `All ${paxCount}/${paxCount} passengers already checked in — see Inspection Timeline below.`,
          ticketId,
          ticket: updatedTicket,
          offline: true,
        };
      }

      if (boardedCount >= paxCount && recheckConfirmed) {
        checkedInMap[ticketId] = {
          state: 'CHECKED_IN',
          checkedInAt: nowIso,
          checkedInBy: tteId,
          checkedInCoach: coach,
          paxCheckins,
        };
        await db.put('manifest', checkedInMap, 'checkedInMap');
        await db.add('outbox', {
          ticketId,
          qrString: qrString || null,
          tteId,
          coach,
          dutyTrainNumber,
          mode: 'OFFLINE_SYNC',
          scannedAt: nowIso,
          recheckConfirmed: true,
        });
        const updatedTicket = await appendOfflineTimeline(
          db,
          ticketsById,
          parsedTicket,
          {
            tteId,
            coach,
            verdict: 'VALID',
            notes: `Multi-pax shift re-check confirmed by ${tteId} (${coach})`,
            scannedAt: nowIso,
          },
          {
            paxCheckins,
            state: 'CHECKED_IN',
            checked_in_at: nowIso,
            checked_in_by: tteId,
            checked_in_coach: coach,
          }
        );
        return {
          verdict: 'VALID',
          reason: `Offline Shift Re-Check confirmed for all ${paxCount} passengers.`,
          ticketId,
          ticket: updatedTicket,
          offline: true,
        };
      }

      return {
        verdict: 'VALID',
        pendingAttendance: true,
        reason:
          boardedCount === 0
            ? `Authentic ${paxCount}-passenger ticket! Tick present passengers below to record boarding.`
            : `${boardedCount}/${paxCount} passenger(s) boarded. Tick remaining passengers in Coach ${coach}.`,
        ticketId,
        ticket: { ...parsedTicket, paxCheckins },
        offline: true,
      };
    }

    const alreadyCheckedRequested = passengerIndices.filter(
      (idx) => paxCheckins[String(idx)]
    );
    if (alreadyCheckedRequested.length > 0 && !recheckConfirmed) {
      const firstIdx = alreadyCheckedRequested[0];
      const prev = paxCheckins[String(firstIdx)];
      const paxName = parsedTicket.passengers[firstIdx]?.name || `Pax #${firstIdx + 1}`;
      await db.add('outbox', {
        ticketId,
        qrString: qrString || null,
        tteId,
        coach,
        dutyTrainNumber,
        passengerIndices,
        mode: 'OFFLINE_SYNC',
        scannedAt: nowIso,
        recheckConfirmed: false,
      });
      return {
        verdict: 'DUPLICATE',
        reason: `Passenger ${paxName} was already boarded in Coach ${prev.coach} by ${prev.tteId}.`,
        ticketId,
        ticket: { ...parsedTicket, paxCheckins },
        offline: true,
      };
    }

    for (const idx of passengerIndices) {
      if (idx >= 0 && idx < paxCount) {
        paxCheckins[String(idx)] = {
          checkedInAt: nowIso,
          tteId,
          coach,
        };
      }
    }
    const nextBoarded = Object.keys(paxCheckins).length;
    const nextState = nextBoarded >= paxCount ? 'CHECKED_IN' : 'PARTIAL_CHECKIN';
    checkedInMap[ticketId] = {
      state: nextState,
      checkedInAt: nowIso,
      checkedInBy: tteId,
      checkedInCoach: coach,
      paxCheckins,
    };
    await db.put('manifest', checkedInMap, 'checkedInMap');
    await db.add('outbox', {
      ticketId,
      qrString: qrString || null,
      tteId,
      coach,
      dutyTrainNumber,
      passengerIndices,
      mode: 'OFFLINE_SYNC',
      scannedAt: nowIso,
      recheckConfirmed: false,
    });
    const updatedTicket = await appendOfflineTimeline(
      db,
      ticketsById,
      parsedTicket,
      {
        tteId,
        coach,
        verdict: 'VALID',
        notes: `Boarded ${passengerIndices.length} pax (${nextBoarded}/${paxCount} total) in Coach ${coach}`,
        scannedAt: nowIso,
      },
      {
        state: nextState,
        paxCheckins,
        checked_in_at: nowIso,
        checked_in_by: tteId,
        checked_in_coach: coach,
      }
    );
    return {
      verdict: 'VALID',
      reason: `Offline attendance recorded: ${nextBoarded}/${paxCount} passenger(s) boarded (Coach ${coach}).`,
      ticketId,
      ticket: updatedTicket,
      offline: true,
    };
  }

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
      const updatedTicket = await appendOfflineTimeline(
        db,
        ticketsById,
        parsedTicket,
        {
          tteId,
          coach,
          verdict: 'VALID',
          notes: `Unlimited-trip Season Pass check by ${tteId} (${coach})`,
          scannedAt: nowIso,
        },
        {
          checked_in_at: nowIso,
          checked_in_by: tteId,
          checked_in_coach: coach,
        }
      );
      return {
        verdict: 'VALID',
        reason:
          'Offline Verified: Active Season Pass (Unlimited Trips) — check holder original Govt ID.',
        ticketId,
        ticket: updatedTicket,
        offline: true,
      };
    }

    if (recheckConfirmed) {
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
        recheckConfirmed: true,
      });
      const updatedTicket = await appendOfflineTimeline(
        db,
        ticketsById,
        parsedTicket,
        {
          tteId,
          coach,
          verdict: 'VALID',
          notes: `Shift re-check confirmed by ${tteId} in Coach ${coach}`,
          scannedAt: nowIso,
        },
        {
          state: 'CHECKED_IN',
          checked_in_at: nowIso,
          checked_in_by: tteId,
          checked_in_coach: coach,
        }
      );
      return {
        verdict: 'VALID',
        reason: `Offline Shift Re-Check confirmed (previous check by ${prevCheck.checkedInBy} in ${prevCheck.checkedInCoach}).`,
        ticketId,
        ticket: updatedTicket,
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
    const nextState =
      prevCheck.checkedInCoach !== coach || prevCheck.checkedInBy !== tteId
        ? 'CONFLICT'
        : parsedTicket.state;
    const updatedTicket = await appendOfflineTimeline(
      db,
      ticketsById,
      parsedTicket,
      {
        tteId,
        coach,
        verdict: 'DUPLICATE',
        notes: `Re-scanned offline in Coach ${coach} by ${tteId}`,
        scannedAt: nowIso,
      },
      { state: nextState }
    );
    return {
      verdict: 'DUPLICATE',
      reason: 'Ticket already checked in — review Inspection Timeline below.',
      ticketId,
      ticket: updatedTicket,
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
    dutyTrainNumber,
    mode: 'OFFLINE_SYNC',
    scannedAt: nowIso,
    recheckConfirmed: false,
  });

  const updatedTicket = await appendOfflineTimeline(
    db,
    ticketsById,
    parsedTicket,
    {
      tteId,
      coach,
      verdict: 'VALID',
      notes: qrString
        ? `Offline QR verified in Coach ${coach}`
        : `Offline Manual ID verified in Coach ${coach}`,
      scannedAt: nowIso,
    },
    {
      state: 'CHECKED_IN',
      checked_in_at: nowIso,
      checked_in_by: tteId,
      checked_in_coach: coach,
    }
  );

  return {
    verdict: 'VALID',
    delayExtendedMins,
    reason:
      delayExtendedMins > 0
        ? `Offline Verified (within +${delayExtendedMins} min NTES train delay extension).`
        : 'Offline Ed25519 signature verified! Queued in IndexedDB outbox for central sync.',
    ticketId,
    ticket: updatedTicket,
    offline: true,
  };
}

export async function flushOutboxToServer(trainNumber = 'ALL') {
  const db = await getDb();
  const events = await db.getAll('outbox');
  if (events.length === 0) {
    return { synced: 0, results: [] };
  }

  const res = await fetchWithTimeout(
    '/api/tickets/verify',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }),
    },
    4500
  );

  if (!res.ok) {
    throw new Error(`Sync failed (HTTP ${res.status})`);
  }
  const data = await res.json();
  await db.clear('outbox');
  await syncManifestFromServer(trainNumber);
  return data;
}
