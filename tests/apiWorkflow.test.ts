import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Duplex } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import type { Express } from 'express';
import { initSchema } from '../server/db';
import { createApp } from '../server/index';

class MockSocket extends Duplex {
  chunks: Buffer[] = [];
  remoteAddress = '127.0.0.1';
  _read() {}
  _write(chunk: Buffer | string, _enc: BufferEncoding, cb: (error?: Error | null) => void) {
    this.chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    cb();
  }
}

async function callExpress(
  app: Express,
  method: string,
  url: string,
  body?: unknown,
  cookie?: string,
): Promise<{ status: number; headers: http.OutgoingHttpHeaders; json: unknown }> {
  const socket = new MockSocket();
  const req = new http.IncomingMessage(socket as never);
  req.method = method;
  req.url = url;
  const payload = body !== undefined ? JSON.stringify(body) : '';
  req.headers = {
    host: 'localhost',
    'content-type': 'application/json',
    'content-length': String(Buffer.byteLength(payload)),
    ...(cookie ? { cookie } : {}),
  };
  if (payload) {
    req.push(payload);
  }
  req.push(null);

  return new Promise((resolve, reject) => {
    const res = new http.ServerResponse(req);
    res.assignSocket(socket as never);
    const bodyParts: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: unknown, ...args: unknown[]) => {
      if (chunk) bodyParts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return (origWrite as (...a: unknown[]) => boolean)(chunk, ...args);
    }) as typeof res.write;

    res.end = ((chunk?: unknown, ...args: unknown[]) => {
      if (chunk && typeof chunk !== 'function') {
        bodyParts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const ret = (origEnd as (...a: unknown[]) => http.ServerResponse)(chunk, ...args);
      const raw = Buffer.concat(bodyParts).toString('utf8');
      let parsed: unknown = raw;
      try {
        parsed = raw ? JSON.parse(raw) : {};
      } catch {
        // leave raw
      }
      resolve({ status: res.statusCode, headers: res.getHeaders(), json: parsed });
      return ret;
    }) as typeof res.end;

    app(req as never, res as never, (err: unknown) => {
      if (err) reject(err);
    });
  });
}

test('End-to-end auth, onboarding, voice billing with stock deduction & field invoice workflow', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vaaniflow-test-'));
  const dbPath = path.join(tmpDir, 'test.db');
  const db = new DatabaseSync(dbPath);
  initSchema(db);
  const app = createApp(db);

  try {
    // 1. Register user with phone & password
    const regRes = await callExpress(app, 'POST', '/api/auth/register', {
      name: 'Test Trader',
      phone: '9900112233',
      password: 'secret123',
    });
    assert.equal(regRes.status, 201);
    const setCookie = regRes.headers['set-cookie'];
    const rawCookie = Array.isArray(setCookie) ? setCookie[0] : String(setCookie ?? '');
    const cookie = rawCookie.split(';')[0];
    assert.ok(cookie.startsWith('vf_session='));

    // 2. Complete onboarding as shopkeeper
    const onbRes = await callExpress(
      app,
      'PUT',
      '/api/profile',
      {
        role: 'shopkeeper',
        trade: 'Kirana',
        language: 'Hinglish',
        businessName: 'Test Kirana Mart',
        onboardingCompleted: true,
      },
      cookie,
    );
    assert.equal(onbRes.status, 200);
    const onbData = onbRes.json as { user: { onboardingCompleted: boolean } };
    assert.equal(onbData.user.onboardingCompleted, true);

    // 3. Check seeded starter inventory & run voice pipeline on server
    const invRes = await callExpress(app, 'GET', '/api/inventory', undefined, cookie);
    const invData = invRes.json as { items: Array<{ id: string; name: string; stock: number }> };
    assert.ok(invData.items.length >= 3);
    const aata = invData.items.find((i) => i.name.includes('Aata'))!;
    const stockBefore = aata.stock;

    const voiceRes = await callExpress(
      app,
      'POST',
      '/api/voice/process',
      {
        text: '2 kilo aata, Rameshwar ke udhaar mein 88 rupaye likh do.',
        source: 'manual-text',
      },
      cookie,
    );
    assert.equal(voiceRes.status, 200);
    const voiceParsed = voiceRes.json as {
      intent: string;
      draft: { bill: { customerName: string; paymentMode: 'udhaar'; items: Array<unknown>; udhaarAmount: number } };
    };
    assert.equal(voiceParsed.intent, 'CREATE_BILL');

    // 4. Confirm & Save bill -> verifies atomic stock deduction & customer udhaar balance
    const billRes = await callExpress(app, 'POST', '/api/transactions/bill', voiceParsed.draft.bill, cookie);
    assert.equal(billRes.status, 201);

    const invAfterRes = await callExpress(app, 'GET', '/api/inventory', undefined, cookie);
    const invAfterData = invAfterRes.json as { items: Array<{ id: string; stock: number }> };
    const aataAfter = invAfterData.items.find((i) => i.id === aata.id)!;
    assert.equal(aataAfter.stock, stockBefore - 2);

    const custRes = await callExpress(app, 'GET', '/api/customers', undefined, cookie);
    const custData = custRes.json as { customers: Array<{ name: string; balanceUdhaar: number }> };
    const rameshwar = custData.customers.find((c) => c.name === 'Rameshwar')!;
    assert.equal(rameshwar.balanceUdhaar, 88);

    // 5. Switch to field worker demo and test field job invoice creation
    const demoRes = await callExpress(app, 'POST', '/api/auth/demo', { demoType: 'field_worker' });
    assert.equal(demoRes.status, 200);
    const demoSetCookie = demoRes.headers['set-cookie'];
    const demoCookie = (Array.isArray(demoSetCookie) ? demoSetCookie[0] : String(demoSetCookie ?? '')).split(';')[0];

    const jobRes = await callExpress(
      app,
      'POST',
      '/api/field-jobs',
      {
        siteName: 'Andheri West Site',
        customerName: 'Rajesh Sharma',
        englishDescription: 'Split AC capacitor replacement',
        labourCharge: 850,
        materials: [{ name: 'Run Capacitor', quantity: 1, unit: 'pcs', rate: 450 }],
      },
      demoCookie,
    );
    assert.equal(jobRes.status, 201);
    const jobData = jobRes.json as { job: { totalAmount: number; invoiceNumber: string } };
    assert.equal(jobData.job.totalAmount, 1300);
    assert.ok(jobData.job.invoiceNumber.startsWith('VF-'));
  } finally {
    db.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
