import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import os from 'node:os';
import QRCode from 'qrcode';
import db from './db.js';
import {
  getPublicKeyInfo,
  generateTicketId,
  generatePnr,
  buildCompactPayload,
  signCompactPayload,
  verifyCompactPayload,
  createGuillocheSeed,
} from './crypto.js';

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const COACH_PREFIX = {
  '1A': 'H1',
  '2A': 'A2',
  '3A': 'B4',
  '3E': 'M1',
  SL: 'S4',
  CC: 'C2',
  EC: 'E1',
  '2S': 'D3',
  II: 'GEN',
  FC: 'FC',
  PLT: 'PLT',
};

const BERTH_NAMES = {
  LB: 'LOWER',
  MB: 'MIDDLE',
  UB: 'UPPER',
  SL: 'SIDE LOWER',
  SU: 'SIDE UPPER',
  NP: 'LOWER',
};

function computeAllotment(booking) {
  if (booking.ticketType !== 'RESERVED') {
    return [];
  }
  const coach = COACH_PREFIX[booking.travelClass] || 'B2';
  const startSeat = crypto.randomInt(8, 56);
  const statusPrefix = booking.bookingStatus === 'RAC' ? 'RAC' : 'CNF';
  const isChair = ['CC', 'EC', '2S'].includes(booking.travelClass);

  return (booking.passengers || []).map((p, idx) => {
    const seatNo = startSeat + idx;
    const berth = isChair
      ? seatNo % 3 === 0
        ? 'WINDOW'
        : 'AISLE'
      : BERTH_NAMES[p.berthPref] || ['LOWER', 'MIDDLE', 'UPPER'][seatNo % 3];
    const display =
      statusPrefix === 'RAC'
        ? `RAC/${seatNo}/${coach}/${seatNo}`
        : `CNF/${coach}/${seatNo}/${berth}`;
    return {
      coach,
      seatNo,
      berth,
      bookingStatus: display,
      currentStatus: display,
    };
  });
}

function computeExpiryIso(booking, issuedDate) {
  if (booking.ticketType === 'PLATFORM') {
    return new Date(issuedDate.getTime() + 2 * 60 * 60 * 1000).toISOString();
  }
  if (booking.ticketType === 'GENERAL') {
    const dist = Number(booking.distanceKm) || 120;
    if (dist < 200) {
      return new Date(issuedDate.getTime() + 3 * 60 * 60 * 1000).toISOString();
    }
    const end = new Date(`${booking.journeyDate}T23:59:59+05:30`);
    end.setDate(end.getDate() + 1);
    return end.toISOString();
  }
  if (booking.ticketType === 'SEASON') {
    const days = booking.seasonDuration === 'QUARTERLY' ? 90 : 30;
    const end = new Date(`${booking.journeyDate}T23:59:59+05:30`);
    end.setDate(end.getDate() + days);
    return end.toISOString();
  }
  const end = new Date(`${booking.journeyDate}T23:59:59+05:30`);
  end.setDate(end.getDate() + 1);
  return end.toISOString();
}

function formatRowTicket(row) {
  if (!row) return null;
  return {
    ...row,
    passengers: JSON.parse(row.passengers_json),
    allotment: JSON.parse(row.allotment_json),
  };
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'TktGuard Central Security Engine',
    crypto: getPublicKeyInfo().algorithm,
    keyId: getPublicKeyInfo().keyId,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/keys/public', (_req, res) => {
  res.json(getPublicKeyInfo());
});

app.get('/api/network/info', async (req, res) => {
  const nets = os.networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal) {
        candidates.push({
          iface: name,
          ip: net.address,
          priority: /^wi-?fi|wlan/i.test(name) ? 0 : 1,
        });
      }
    }
  }
  candidates.sort((a, b) => a.priority - b.priority);
  const clientPort = req.query.port || 5173;
  const proto = req.query.proto === 'https' ? 'https' : 'http';

  const endpoints = await Promise.all(
    candidates.map(async (c) => {
      const tteUrl = `${proto}://${c.ip}:${clientPort}/tte`;
      const qrDataUrl = await QRCode.toDataURL(tteUrl, {
        errorCorrectionLevel: 'M',
        margin: 2,
        width: 240,
      });
      return {
        iface: c.iface,
        ip: c.ip,
        tteUrl,
        qrDataUrl,
      };
    })
  );

  res.json({
    primaryIp: endpoints[0]?.ip || 'localhost',
    tteUrl: endpoints[0]?.tteUrl || `${proto}://localhost:${clientPort}/tte`,
    qrDataUrl: endpoints[0]?.qrDataUrl || '',
    endpoints,
    allIps: endpoints.map((e) => e.tteUrl),
  });
});

app.post('/api/tickets/issue', async (req, res) => {
  try {
    const b = req.body || {};
    const ticketType = b.ticketType || 'RESERVED';
    const printMode =
      ticketType === 'RESERVED' ? (b.printMode === 'PRS' ? 'PRS' : 'ERS') : 'UTS';

    const id = generateTicketId();
    const pnr =
      ticketType === 'RESERVED'
        ? generatePnr()
        : `UTS${crypto.randomInt(1000000, 9999999)}`;

    const fromCode =
      ticketType === 'PLATFORM' ? b.platformStation || 'SC' : b.fromCode || 'SC';
    const toCode =
      ticketType === 'PLATFORM' ? b.platformStation || 'SC' : b.toCode || 'BZA';

    const travelClass =
      ticketType === 'PLATFORM'
        ? 'PLT'
        : ticketType === 'GENERAL'
        ? 'II'
        : ticketType === 'SEASON'
        ? b.seasonClass || 'II'
        : b.travelClass || '3A';

    const issuedDate = new Date();
    const issuedAt = issuedDate.toISOString();
    const expiresAt = computeExpiryIso(b, issuedDate);

    const allotment = computeAllotment({ ...b, ticketType, travelClass });
    const paxList =
      ticketType === 'RESERVED'
        ? (b.passengers || []).map((p, i) => ({
            ...p,
            coach: allotment[i]?.coach || '',
            seatNo: allotment[i]?.seatNo || '',
            berth: allotment[i]?.berth || '',
            status: allotment[i]?.currentStatus || 'CNF',
          }))
        : ticketType === 'SEASON'
        ? [b.passengers?.[0] || { name: 'Commuter', age: '25', gender: 'M' }]
        : [{ adults: b.adults || 1, children: b.children || 0 }];

    const paxSummary =
      ticketType === 'RESERVED'
        ? paxList
            .map(
              (p) =>
                `${p.name.trim().toUpperCase().slice(0, 18)}:${p.age}${p.gender}:${p.coach}-${p.seatNo}`
            )
            .join(',')
        : ticketType === 'SEASON'
        ? `${(paxList[0]?.name || 'PASS').trim().toUpperCase().slice(0, 18)}:${paxList[0]?.age || 25}${paxList[0]?.gender || 'M'}`
        : `A${b.adults || 1}C${b.children || 0}`;

    const totalFare = Number(b.totalFare) || 10;
    const compactBody = buildCompactPayload({
      id,
      ticketType,
      pnr,
      trainNumber: ticketType === 'RESERVED' ? b.trainNumber : '-',
      journeyDate: b.journeyDate || issuedAt.slice(0, 10),
      fromCode,
      toCode,
      travelClass,
      quota: ticketType === 'RESERVED' ? b.quota || 'GN' : '-',
      bookingStatus:
        ticketType === 'RESERVED'
          ? b.bookingStatus || 'CNF'
          : ticketType === 'SEASON'
          ? b.seasonDuration || 'MONTHLY'
          : b.utsJourneyType || 'SINGLE',
      paxSummary,
      totalFare,
      issuedAtUnix: Math.floor(issuedDate.getTime() / 1000),
      expiresAtUnix: Math.floor(new Date(expiresAt).getTime() / 1000),
    });

    const signature = signCompactPayload(compactBody);
    const fullQrString = `${compactBody}|${signature}`;
    const guillocheSeed = createGuillocheSeed(id, signature);

    const qrDataUrl = await QRCode.toDataURL(fullQrString, {
      errorCorrectionLevel: 'Q',
      margin: 3,
      width: 340,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });

    const transactionId = `100005${crypto.randomInt(100000000, 999999999)}`;
    const invoiceNumber = `PS26${pnr}${crypto.randomInt(10, 99)}`;

    const stmt = db.prepare(`
      INSERT INTO tickets (
        id, pnr, ticket_type, print_mode, quota, train_number, train_name,
        from_code, to_code, journey_date, travel_class, booking_status,
        uts_train_type, uts_journey_type, via_station, season_duration,
        distance_km, total_fare, transaction_id, invoice_number,
        passengers_json, allotment_json, qr_payload, qr_signature,
        guilloche_seed, state, issued_at, expires_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, ?, ?, ?,
        ?, 'ISSUED', ?, ?
      )
    `);

    stmt.run(
      id,
      pnr,
      ticketType,
      printMode,
      ticketType === 'RESERVED' ? b.quota || 'GN' : null,
      ticketType === 'RESERVED' ? b.trainNumber || '12728' : null,
      ticketType === 'RESERVED' ? b.trainName || 'Godavari Superfast Exp' : null,
      fromCode,
      toCode,
      b.journeyDate || issuedAt.slice(0, 10),
      travelClass,
      ticketType === 'RESERVED' ? b.bookingStatus || 'CNF' : null,
      ticketType === 'GENERAL' ? b.utsTrainType || 'MAIL_EXP' : null,
      ticketType === 'GENERAL' ? b.utsJourneyType || 'SINGLE' : null,
      ticketType === 'GENERAL' ? b.viaStation || 'DIRECT' : null,
      ticketType === 'SEASON' ? b.seasonDuration || 'MONTHLY' : null,
      Number(b.distanceKm) || 351,
      totalFare,
      transactionId,
      invoiceNumber,
      JSON.stringify(paxList),
      JSON.stringify(allotment),
      fullQrString,
      signature,
      guillocheSeed,
      issuedAt,
      expiresAt
    );

    const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
    res.status(201).json({
      ticket: formatRowTicket(row),
      qrDataUrl,
      keyId: getPublicKeyInfo().keyId,
    });
  } catch (err) {
    console.error('Issue ticket failed:', err);
    res.status(500).json({ error: 'Failed to issue cryptographic ticket' });
  }
});

app.get('/api/tickets', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM tickets ORDER BY issued_at DESC LIMIT 100')
    .all();
  res.json({ tickets: rows.map(formatRowTicket) });
});

app.get('/api/tickets/:id', async (req, res) => {
  const id = String(req.params.id || '').trim().toUpperCase();
  const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!row) {
    return res.status(404).json({ error: 'Ticket ID not found' });
  }
  const scans = db
    .prepare('SELECT * FROM scan_events WHERE ticket_id = ? ORDER BY scanned_at DESC')
    .all(id);
  const qrDataUrl = await QRCode.toDataURL(row.qr_payload, {
    errorCorrectionLevel: 'Q',
    margin: 3,
    width: 340,
  });
  res.json({ ticket: formatRowTicket(row), scans, qrDataUrl });
});

app.post('/api/tickets/revoke', (req, res) => {
  const id = String(req.body?.ticketId || '').trim().toUpperCase();
  if (!id) return res.status(400).json({ error: 'ticketId is required' });

  const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Ticket not found' });

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE tickets SET state = 'CANCELLED', cancelled_at = ? WHERE id = ?`
  ).run(now, id);

  const updated = db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
  res.json({ ticket: formatRowTicket(updated) });
});

app.get('/api/tte/manifest', (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM tickets ORDER BY issued_at DESC LIMIT 500')
    .all();

  const cancelledIds = [];
  const checkedInMap = {};
  const ticketsById = {};

  for (const r of rows) {
    const formatted = formatRowTicket(r);
    ticketsById[r.id] = formatted;
    if (r.state === 'CANCELLED') {
      cancelledIds.push(r.id);
    }
    if (r.state === 'CHECKED_IN' || r.state === 'CONFLICT') {
      checkedInMap[r.id] = {
        state: r.state,
        checkedInAt: r.checked_in_at,
        checkedInBy: r.checked_in_by,
        checkedInCoach: r.checked_in_coach,
      };
    }
  }

  res.json({
    ...getPublicKeyInfo(),
    serverTime: new Date().toISOString(),
    cancelledIds,
    checkedInMap,
    tickets: rows.map(formatRowTicket),
    ticketsById,
  });
});

function processSingleVerification(evt) {
  const now = new Date().toISOString();
  const tteId = String(evt.tteId || 'TTE-104');
  const coach = String(evt.coach || 'S4');
  const mode = evt.mode === 'OFFLINE_SYNC' ? 'OFFLINE_SYNC' : 'ONLINE';
  const scannedAt = evt.scannedAt || now;
  const recheckConfirmed = Boolean(evt.recheckConfirmed);

  let ticketId = String(evt.ticketId || '').trim().toUpperCase();
  let signatureValid = true;
  let parsedCompact = null;

  if (evt.qrString) {
    const parts = String(evt.qrString).trim().split('|');
    if (parts.length !== 16 || parts[0] !== 'v1') {
      signatureValid = false;
    } else {
      const sig = parts[15];
      const body = parts.slice(0, 15).join('|');
      signatureValid = verifyCompactPayload(body, sig);
      ticketId = parts[1].toUpperCase();
      parsedCompact = {
        id: parts[1],
        ticketType: parts[2],
        pnr: parts[3],
        trainNumber: parts[4],
        journeyDate: parts[5],
        fromCode: parts[6],
        toCode: parts[7],
        travelClass: parts[8],
        quota: parts[9],
        bookingStatus: parts[10],
        paxSummary: parts[11],
        totalFare: Number(parts[12]),
        expiresAtUnix: Number(parts[14]),
      };
    }
  }

  if (!signatureValid) {
    db.prepare(
      `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
       VALUES (?, ?, ?, ?, 'TAMPERED', 'Ed25519 signature verification failed', ?, ?)`
    ).run(ticketId || 'UNKNOWN', tteId, coach, mode, scannedAt, now);

    return {
      verdict: 'TAMPERED',
      reason: 'Invalid Ed25519 digital signature — forged or altered QR payload.',
      ticketId: ticketId || 'UNKNOWN',
      ticket: null,
    };
  }

  const row = db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId);
  if (!row) {
    db.prepare(
      `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
       VALUES (?, ?, ?, ?, 'TAMPERED', 'Ticket ID missing from central CRIS registry', ?, ?)`
    ).run(ticketId || 'UNKNOWN', tteId, coach, mode, scannedAt, now);

    return {
      verdict: 'TAMPERED',
      reason: 'Ticket ID not found in Central Registry.',
      ticketId,
      ticket: null,
    };
  }

  const ticket = formatRowTicket(row);

  if (row.state === 'CANCELLED') {
    db.prepare(
      `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
       VALUES (?, ?, ?, ?, 'CANCELLED', 'Attempted travel on cancelled/refunded ticket', ?, ?)`
    ).run(ticketId, tteId, coach, mode, scannedAt, now);

    return {
      verdict: 'CANCELLED',
      reason: `Ticket was cancelled on ${row.cancelled_at}. Refunded ticket cannot be used.`,
      ticketId,
      ticket,
    };
  }

  if (new Date(row.expires_at).getTime() < new Date(scannedAt).getTime()) {
    db.prepare(
      `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
       VALUES (?, ?, ?, ?, 'EXPIRED', 'Ticket validity window expired', ?, ?)`
    ).run(ticketId, tteId, coach, mode, scannedAt, now);

    return {
      verdict: 'EXPIRED',
      reason: `Validity expired at ${row.expires_at}.`,
      ticketId,
      ticket,
    };
  }

  if (row.state === 'CHECKED_IN' || row.state === 'CONFLICT') {
    if (row.ticket_type === 'SEASON') {
      db.prepare(
        `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
         VALUES (?, ?, ?, ?, 'VALID', ?, ?, ?)`
      ).run(
        ticketId,
        tteId,
        coach,
        mode,
        `Unlimited-trip Season Pass check by ${tteId} (${coach}) — verify holder Govt ID`,
        scannedAt,
        now
      );

      return {
        verdict: 'VALID',
        reason:
          'Active Season Pass (Unlimited Trips) — verify passenger matches holder name + original Govt ID.',
        ticketId,
        ticket,
      };
    }

    if (recheckConfirmed) {
      db.prepare(
        `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
         VALUES (?, ?, ?, ?, 'VALID', ?, ?, ?)`
      ).run(
        ticketId,
        tteId,
        coach,
        mode,
        `Shift re-check confirmed by ${tteId} in Coach ${coach}`,
        scannedAt,
        now
      );

      return {
        verdict: 'VALID',
        reason: `Shift re-check confirmed (originally checked by ${row.checked_in_by} in ${row.checked_in_coach}).`,
        ticketId,
        ticket,
      };
    }

    const diffCoachOrTte =
      row.checked_in_coach !== coach || row.checked_in_by !== tteId;

    if (diffCoachOrTte) {
      db.prepare(`UPDATE tickets SET state = 'CONFLICT' WHERE id = ?`).run(
        ticketId
      );
    }

    db.prepare(
      `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
       VALUES (?, ?, ?, ?, 'DUPLICATE', ?, ?, ?)`
    ).run(
      ticketId,
      tteId,
      coach,
      mode,
      `Duplicate scan after ${row.checked_in_by} (${row.checked_in_coach}) at ${row.checked_in_at}`,
      scannedAt,
      now
    );

    const updated = formatRowTicket(
      db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId)
    );

    return {
      verdict: 'DUPLICATE',
      reason: `Already verified at Coach ${row.checked_in_coach} by ${row.checked_in_by} at ${row.checked_in_at}.`,
      ticketId,
      ticket: updated,
      previousCheckIn: {
        tteId: row.checked_in_by,
        coach: row.checked_in_coach,
        checkedInAt: row.checked_in_at,
      },
    };
  }

  // First Valid Check-In!
  db.prepare(
    `UPDATE tickets
     SET state = 'CHECKED_IN', checked_in_at = ?, checked_in_by = ?, checked_in_coach = ?
     WHERE id = ?`
  ).run(scannedAt, tteId, coach, ticketId);

  db.prepare(
    `INSERT INTO scan_events (ticket_id, tte_id, coach, mode, verdict, notes, scanned_at, synced_at)
     VALUES (?, ?, ?, ?, 'VALID', ?, ?, ?)`
  ).run(
    ticketId,
    tteId,
    coach,
    mode,
    parsedCompact
      ? `QR verified (${mode}) in Coach ${coach}`
      : `Manual ID verified (${mode}) in Coach ${coach}`,
    scannedAt,
    now
  );

  const updated = formatRowTicket(
    db.prepare('SELECT * FROM tickets WHERE id = ?').get(ticketId)
  );

  return {
    verdict: 'VALID',
    reason: 'Authentic Ed25519 signature & active registry status confirmed.',
    ticketId,
    ticket: updated,
  };
}

app.post('/api/tickets/verify', (req, res) => {
  try {
    const body = req.body || {};
    if (Array.isArray(body.events)) {
      const results = body.events.map((evt) => processSingleVerification(evt));
      return res.json({ synced: results.length, results });
    }
    const result = processSingleVerification(body);
    res.json(result);
  } catch (err) {
    console.error('Verify error:', err);
    res.status(500).json({ error: 'Verification failed' });
  }
});

app.get('/api/central/audit', (_req, res) => {
  const tickets = db
    .prepare('SELECT * FROM tickets ORDER BY issued_at DESC LIMIT 200')
    .all()
    .map(formatRowTicket);
  const events = db
    .prepare('SELECT * FROM scan_events ORDER BY id DESC LIMIT 200')
    .all();

  const stats = {
    totalIssued: tickets.length,
    checkedIn: tickets.filter((t) => t.state === 'CHECKED_IN').length,
    cancelled: tickets.filter((t) => t.state === 'CANCELLED').length,
    conflicts: tickets.filter((t) => t.state === 'CONFLICT').length,
    fraudOrBlockedScans: events.filter((e) =>
      ['TAMPERED', 'CANCELLED', 'DUPLICATE', 'EXPIRED'].includes(e.verdict)
    ).length,
    offlineSyncedScans: events.filter((e) => e.mode === 'OFFLINE_SYNC').length,
  };

  res.json({ stats, tickets, events, keyInfo: getPublicKeyInfo() });
});

app.listen(PORT, () => {
  console.log(`TktGuard Security Server running on http://localhost:${PORT}`);
});
