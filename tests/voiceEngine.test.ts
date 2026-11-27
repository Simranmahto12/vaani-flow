import test from 'node:test';
import assert from 'node:assert/strict';
import { processVoiceCommand } from '../shared/voice/pipeline';
import type { InventoryItem, Site } from '../shared/types';

const sampleInventory: InventoryItem[] = [
  {
    id: 'inv-aata',
    userId: 'u1',
    name: 'Whole Wheat Flour (Aata)',
    localAliases: 'aata,atta,flour',
    category: 'Grains',
    sku: 'KIR-001',
    unit: 'kg',
    stock: 48,
    lowStockThreshold: 10,
    costPrice: 36,
    sellingPrice: 44,
    updatedAt: '',
  },
  {
    id: 'inv-jeera',
    userId: 'u1',
    name: 'Cumin Seeds (Jeera)',
    localAliases: 'jeera,jira,cumin',
    category: 'Spices',
    sku: 'KIR-002',
    unit: 'kg',
    stock: 6,
    lowStockThreshold: 2,
    costPrice: 280,
    sellingPrice: 360,
    updatedAt: '',
  },
];

const sampleSites: Site[] = [
  {
    id: 'site-1',
    userId: 'u2',
    name: 'Andheri West Site',
    address: 'Andheri West, Mumbai',
    clientName: 'Rajesh Sharma',
    clientPhone: '9820998877',
    status: 'Active',
    createdAt: '',
  },
];

test('Shopkeeper Hinglish bill + udhaar command parses items, units, customer and credit amount', () => {
  const res = processVoiceCommand(
    '2 kilo aata, 250 gram jeera, Rameshwar ke udhaar mein 140 rupaye likh do.',
    'manual-text',
    { role: 'shopkeeper', inventory: sampleInventory, sites: [] },
  );

  assert.equal(res.detectedLanguage, 'Hinglish');
  assert.equal(res.intent, 'CREATE_BILL');
  assert.ok(res.draft.bill);
  assert.equal(res.draft.bill.customerName, 'Rameshwar');
  assert.equal(res.draft.bill.paymentMode, 'udhaar');
  assert.equal(res.draft.bill.udhaarAmount, 140);
  assert.equal(res.draft.bill.items.length, 2);
  assert.equal(res.draft.bill.items[0].quantity, 2);
  assert.equal(res.draft.bill.items[0].unit, 'kg');
  assert.equal(res.draft.bill.items[1].quantity, 250);
  assert.equal(res.draft.bill.items[1].unit, 'g');
});

test('Field worker Hinglish site material command parses site, items, and tomorrow delivery date', () => {
  const fixedNow = new Date('2026-11-27T10:00:00.000Z');
  const res = processVoiceCommand(
    'Andheri site pe 2 copper pipes aur 1 capacitor kal mangwana hai.',
    'manual-text',
    { role: 'field_worker', inventory: [], sites: sampleSites, now: fixedNow },
  );

  assert.equal(res.intent, 'SITE_MATERIAL');
  assert.ok(res.draft.siteMaterial);
  assert.equal(res.draft.siteMaterial.siteName, 'Andheri West Site');
  assert.equal(res.draft.siteMaterial.deliveryDate, '2026-11-28');
  assert.equal(res.draft.siteMaterial.status, 'To Order');
  assert.equal(res.draft.siteMaterial.items.length, 2);
});

test('Field worker job command generates English invoice summary, labour & material line items', () => {
  const res = processVoiceCommand(
    'Andheri West site pe Rajesh Sharma ka split AC capacitor badla aur gas top up kiya, labour 850 rupaye, 1 capacitor 450 ka.',
    'manual-text',
    { role: 'field_worker', inventory: [], sites: sampleSites },
  );

  assert.equal(res.intent, 'FIELD_JOB_INVOICE');
  assert.ok(res.draft.fieldJob);
  assert.equal(res.draft.fieldJob.customerName, 'Rajesh Sharma');
  assert.equal(res.draft.fieldJob.labourCharge, 850);
  assert.equal(res.draft.fieldJob.materials.length, 1);
  assert.equal(res.draft.fieldJob.materials[0].total, 450);
  assert.match(res.draft.fieldJob.englishDescription, /Split AC/i);
});

test('Voice calculator evaluates spoken Hindi-English arithmetic safely', () => {
  const res = processVoiceCommand('18 guna 45 plus 120 kitna hua?', 'manual-text', {
    role: 'shopkeeper',
    inventory: [],
    sites: [],
  });
  assert.equal(res.intent, 'CALCULATION');
  assert.equal(res.draft.calculation?.result, 930);
});

test('Detects Devanagari Hindi script accurately', () => {
  const res = processVoiceCommand('2 किलो आटा और 1 लीटर तेल का बिल बनाओ', 'live-mic', {
    role: 'shopkeeper',
    inventory: sampleInventory,
    sites: [],
  });
  assert.equal(res.detectedLanguage, 'Hindi');
  assert.equal(res.source, 'live-mic');
  assert.equal(res.intent, 'CREATE_BILL');
});
