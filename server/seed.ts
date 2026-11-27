import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth';
import { ROLE_META } from '../shared/tradeConfig';
import type { UserRole } from '../shared/types';

function daysAgoIso(daysAgo: number, hour = 11): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

function daysAheadDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

export function ensureDemoAccounts(db: DatabaseSync) {
  seedShopkeeperDemo(db);
  seedFieldWorkerDemo(db);
}

function seedShopkeeperDemo(db: DatabaseSync) {
  const demoId = 'demo-shopkeeper-ramesh';
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(demoId);
  if (existing) return;

  const { hash, salt } = hashPassword('demo1234');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (
      id, name, phone, email, password_hash, salt, role, trade, language, modules_json,
      business_name, business_phone, business_address, gstin, onboarding_completed, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    demoId,
    'Ramesh Agrawal',
    '9820112233',
    'ramesh@vaaniflow.demo',
    hash,
    salt,
    'shopkeeper',
    'Kirana',
    'Hinglish',
    JSON.stringify(ROLE_META.shopkeeper.defaultModules),
    'Agrawal Super Kirana & Wholesale',
    '+91 98201 12233',
    'Shop 14, Dadar Market Road, Mumbai 400014',
    '27AABCA9021D1Z5',
    1,
    1,
    now,
  );

  // Inventory items
  const invItems = [
    { id: 'inv-aata', name: 'Whole Wheat Flour (Aata)', aliases: 'aata,atta,gehu aata,flour', cat: 'Grains', sku: 'KIR-001', unit: 'kg', stock: 48, thresh: 15, cost: 36, sell: 44 },
    { id: 'inv-jeera', name: 'Cumin Seeds (Jeera)', aliases: 'jeera,jira,cumin', cat: 'Spices', sku: 'KIR-002', unit: 'kg', stock: 6.5, thresh: 3, cost: 280, sell: 360 },
    { id: 'inv-chawal', name: 'Basmati Rice (Chawal)', aliases: 'chawal,rice,basmati,tandul', cat: 'Grains', sku: 'KIR-003', unit: 'kg', stock: 34, thresh: 12, cost: 68, sell: 85 },
    { id: 'inv-tel', name: 'Sunflower Cooking Oil (Tel)', aliases: 'tel,oil,cooking oil', cat: 'Oils', sku: 'KIR-004', unit: 'L', stock: 9, thresh: 10, cost: 128, sell: 148 },
    { id: 'inv-cheeni', name: 'Refined Sugar (Cheeni)', aliases: 'cheeni,chini,sugar,sakkar', cat: 'Essentials', sku: 'KIR-005', unit: 'kg', stock: 4, thresh: 10, cost: 39, sell: 46 },
    { id: 'inv-dal', name: 'Toor Dal', aliases: 'dal,daal,toor,toor dal', cat: 'Pulses', sku: 'KIR-006', unit: 'kg', stock: 22, thresh: 8, cost: 132, sell: 162 },
    { id: 'inv-chai', name: 'Assam Tea Leaves (Chai Patti)', aliases: 'chai,chai patti,tea', cat: 'Beverages', sku: 'KIR-007', unit: 'pkt', stock: 3, thresh: 6, cost: 110, sell: 135 },
    { id: 'inv-namak', name: 'Iodised Salt (Namak)', aliases: 'namak,salt,mith', cat: 'Essentials', sku: 'KIR-008', unit: 'pkt', stock: 45, thresh: 10, cost: 18, sell: 24 },
  ];

  const insInv = db.prepare(
    `INSERT INTO inventory (id, user_id, name, local_aliases, category, sku, unit, stock, low_stock_threshold, cost_price, selling_price, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const item of invItems) {
    insInv.run(item.id, demoId, item.name, item.aliases, item.cat, item.sku, item.unit, item.stock, item.thresh, item.cost, item.sell, now);
  }

  // Khata customers
  const customers = [
    { id: 'cust-rameshwar', name: 'Rameshwar', phone: '9819001122', addr: 'Dadar West Chawl 4', bal: 840 },
    { id: 'cust-suresh', name: 'Suresh', phone: '9821223344', addr: 'Shivaji Park Lane 2', bal: 1450 },
    { id: 'cust-priya', name: 'Priya Sharma', phone: '9833445566', addr: 'Matunga East Bldg 9', bal: 320 },
    { id: 'cust-annapurna', name: 'Annapurna Tiffin', phone: '9845556677', addr: 'Parel Station Road', bal: 2150 },
  ];

  const insCust = db.prepare(
    `INSERT INTO customers (id, user_id, name, phone, address, balance_udhaar, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const c of customers) {
    insCust.run(c.id, demoId, c.name, c.phone, c.addr, c.bal, now);
  }

  // Transactions across recent days + today
  const txRows = [
    {
      id: 'tx-demo-1',
      type: 'sale',
      cid: 'cust-priya',
      cname: 'Priya Sharma',
      mode: 'upi',
      total: 616,
      profit: 112,
      note: '4 kg Rice, 2 L Cooking Oil',
      voice: '4 kilo chawal aur 2 litre tel ka UPI bill banao',
      src: 'demo-sample',
      at: daysAgoIso(0, 10),
      items: [
        { iid: 'inv-chawal', name: 'Basmati Rice (Chawal)', qty: 4, unit: 'kg', rate: 85, cost: 68, sb: 38, sa: 34 },
        { iid: 'inv-tel', name: 'Sunflower Cooking Oil (Tel)', qty: 2, unit: 'L', rate: 148, cost: 128, sb: 11, sa: 9 },
      ],
    },
    {
      id: 'tx-demo-2',
      type: 'udhaar',
      cid: 'cust-rameshwar',
      cname: 'Rameshwar',
      mode: 'udhaar',
      total: 404,
      profit: 74,
      note: '5 kg Aata, 1 kg Toor Dal, 1 pkt Salt on Udhaar',
      voice: '5 kilo aata 1 kilo dal aur 1 packet namak Rameshwar ke udhaar mein likho',
      src: 'demo-sample',
      at: daysAgoIso(0, 12),
      items: [
        { iid: 'inv-aata', name: 'Whole Wheat Flour (Aata)', qty: 5, unit: 'kg', rate: 44, cost: 36, sb: 53, sa: 48 },
        { iid: 'inv-dal', name: 'Toor Dal', qty: 1, unit: 'kg', rate: 162, cost: 132, sb: 23, sa: 22 },
        { iid: 'inv-namak', name: 'Iodised Salt (Namak)', qty: 1, unit: 'pkt', rate: 24, cost: 18, sb: 46, sa: 45 },
      ],
    },
    {
      id: 'tx-demo-3',
      type: 'payment_received',
      cid: 'cust-suresh',
      cname: 'Suresh',
      mode: 'upi',
      total: 500,
      profit: 0,
      note: 'Payment received via UPI from Suresh',
      voice: 'Suresh se 500 rupaye payment mila UPI se',
      src: 'demo-sample',
      at: daysAgoIso(0, 14),
      items: [],
    },
    {
      id: 'tx-demo-4',
      type: 'expense',
      cid: null,
      cname: 'Shop Expense',
      mode: 'cash',
      total: 250,
      profit: -250,
      note: 'Staff tea & transport loading expense',
      voice: '250 rupaye loading aur chai kharcha likh do',
      src: 'demo-sample',
      at: daysAgoIso(0, 15),
      items: [],
    },
    {
      id: 'tx-demo-5',
      type: 'sale',
      cid: 'cust-annapurna',
      cname: 'Annapurna Tiffin',
      mode: 'cash',
      total: 1850,
      profit: 340,
      note: 'Bulk 20 kg Rice, 5 kg Sugar',
      voice: '20 kilo chawal aur 5 kilo cheeni cash bill',
      src: 'demo-sample',
      at: daysAgoIso(1, 16),
      items: [],
    },
    {
      id: 'tx-demo-6',
      type: 'sale',
      cid: null,
      cname: 'Walk-in Customer',
      mode: 'cash',
      total: 1420,
      profit: 260,
      note: 'Counter retail sales',
      voice: '',
      src: 'form',
      at: daysAgoIso(2, 18),
      items: [],
    },
    {
      id: 'tx-demo-7',
      type: 'sale',
      cid: null,
      cname: 'Walk-in Customer',
      mode: 'upi',
      total: 2140,
      profit: 410,
      note: 'Evening grocery sales',
      voice: '',
      src: 'form',
      at: daysAgoIso(3, 19),
      items: [],
    },
  ];

  const insTx = db.prepare(
    `INSERT INTO transactions (id, user_id, type, customer_id, customer_name, payment_mode, total_amount, profit_amount, note, voice_raw, source_mode, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insTxItem = db.prepare(
    `INSERT INTO transaction_items (id, transaction_id, inventory_id, item_name, quantity, unit, rate, cost_rate, line_total, stock_before, stock_after, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const t of txRows) {
    insTx.run(t.id, demoId, t.type, t.cid, t.cname, t.mode, t.total, t.profit, t.note, t.voice, t.src, t.at);
    for (const it of t.items) {
      insTxItem.run(
        crypto.randomUUID(),
        t.id,
        it.iid,
        it.name,
        it.qty,
        it.unit,
        it.rate,
        it.cost,
        Math.round(it.qty * it.rate),
        it.sb,
        it.sa,
        t.at,
      );
    }
  }
}

function seedFieldWorkerDemo(db: DatabaseSync) {
  const demoId = 'demo-field-vikram';
  const existing = db.prepare('SELECT id FROM users WHERE id = ?').get(demoId);
  if (existing) return;

  const { hash, salt } = hashPassword('demo1234');
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO users (
      id, name, phone, email, password_hash, salt, role, trade, language, modules_json,
      business_name, business_phone, business_address, gstin, onboarding_completed, is_demo, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    demoId,
    'Vikram Solanki',
    '9876543210',
    'vikram@vaaniflow.demo',
    hash,
    salt,
    'field_worker',
    'AC Mechanic',
    'Hinglish',
    JSON.stringify(ROLE_META.field_worker.defaultModules),
    'Solanki Cooling & MEP Services',
    '+91 98765 43210',
    'Gala 7, Andheri East Industrial Estate, Mumbai 400069',
    '27BFPPS4412K1Z2',
    1,
    1,
    now,
  );

  const sites = [
    { id: 'site-andheri', name: 'Andheri West Site', addr: '402 Crystal Plaza, Veera Desai Rd, Andheri West', client: 'Rajesh Sharma', phone: '9820998877', status: 'Active' },
    { id: 'site-bandra', name: 'Bandra Villa Site', addr: '14 Pali Hill Lane, Bandra West', client: 'Neha Kapoor', phone: '9811223344', status: 'Active' },
    { id: 'site-powai', name: 'Powai Tech Office', addr: 'Floor 5, Hiranandani Business Park, Powai', client: 'Arjun Mehta', phone: '9833112200', status: 'Completed' },
  ];

  const insSite = db.prepare(
    `INSERT INTO sites (id, user_id, name, address, client_name, client_phone, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const s of sites) {
    insSite.run(s.id, demoId, s.name, s.addr, s.client, s.phone, s.status, now);
  }

  const mats = [
    { id: 'mat-1', sid: 'site-andheri', sname: 'Andheri West Site', name: 'Copper Pipe (3/8 inch)', qty: 2, unit: 'pcs', cost: 900, date: daysAheadDate(1), status: 'Needed', voice: 'Andheri site pe 2 copper pipes kal mangwana hai' },
    { id: 'mat-2', sid: 'site-andheri', sname: 'Andheri West Site', name: 'Run Capacitor (45 MFD)', qty: 1, unit: 'pcs', cost: 450, date: daysAheadDate(1), status: 'To Order', voice: 'Andheri site pe 1 capacitor kal mangwana hai' },
    { id: 'mat-3', sid: 'site-bandra', sname: 'Bandra Villa Site', name: 'PVC Drain Pipe', qty: 4, unit: 'm', cost: 320, date: daysAheadDate(0), status: 'Purchased', voice: 'Bandra site ke liye 4 meter drain pipe khareed liya' },
  ];

  const insMat = db.prepare(
    `INSERT INTO site_materials (id, user_id, site_id, site_name, material_name, quantity, unit, estimated_cost, delivery_date, status, voice_raw, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const m of mats) {
    insMat.run(m.id, demoId, m.sid, m.sname, m.name, m.qty, m.unit, m.cost, m.date, m.status, m.voice, now);
  }

  const jobs = [
    {
      id: 'job-1',
      sid: 'site-andheri',
      sname: 'Andheri West Site',
      cname: 'Rajesh Sharma',
      cphone: '9820998877',
      saddr: '402 Crystal Plaza, Veera Desai Rd, Andheri West',
      orig: 'Andheri West site pe Rajesh Sharma ka split AC capacitor badla aur gas top up kiya',
      eng: 'Split AC run capacitor replacement, compressor testing, and R32 refrigerant gas top-up completed.',
      labour: 850,
      mats: [
        { name: 'Run Capacitor (45 MFD)', quantity: 1, unit: 'pcs', rate: 450, total: 450 },
        { name: 'R32 Refrigerant Top-Up', quantity: 1, unit: 'pcs', rate: 950, total: 950 },
      ],
      mTotal: 1400,
      total: 2250,
      status: 'Invoiced',
      inv: 'VF-2026-1041',
      at: daysAgoIso(0, 13),
    },
    {
      id: 'job-2',
      sid: 'site-powai',
      sname: 'Powai Tech Office',
      cname: 'Arjun Mehta',
      cphone: '9833112200',
      saddr: 'Floor 5, Hiranandani Business Park, Powai',
      orig: 'Powai office mein 2 cassette AC chemical wash aur drain line cleaning kiya',
      eng: 'Preventive jet-pump chemical servicing and drain line flushing for 2 Cassette AC units.',
      labour: 1600,
      mats: [
        { name: 'Coil Cleaning Foam', quantity: 2, unit: 'pcs', rate: 300, total: 600 },
      ],
      mTotal: 600,
      total: 2200,
      status: 'Completed',
      inv: 'VF-2026-1040',
      at: daysAgoIso(1, 17),
    },
  ];

  const insJob = db.prepare(
    `INSERT INTO field_jobs (id, user_id, site_id, site_name, customer_name, customer_phone, site_address, original_description, english_description, labour_charge, materials_json, materials_total, total_amount, status, invoice_number, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const j of jobs) {
    insJob.run(j.id, demoId, j.sid, j.sname, j.cname, j.cphone, j.saddr, j.orig, j.eng, j.labour, JSON.stringify(j.mats), j.mTotal, j.total, j.status, j.inv, j.at);
  }
}

export function seedStarterWorkspaceForNewUser(db: DatabaseSync, userId: string, role: UserRole) {
  const now = new Date().toISOString();
  if (role === 'field_worker') {
    const siteCount = (db.prepare('SELECT COUNT(*) as c FROM sites WHERE user_id = ?').get(userId) as { c: number }).c;
    if (siteCount === 0) {
      db.prepare(
        `INSERT INTO sites (id, user_id, name, address, client_name, client_phone, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(crypto.randomUUID(), userId, 'Primary Job Site', 'Mumbai Metro Region', 'Walk-in Client', '', 'Active', now);
    }
    return;
  }

  // Shopkeeper / Wholesaler starter catalog if empty
  const invCount = (db.prepare('SELECT COUNT(*) as c FROM inventory WHERE user_id = ?').get(userId) as { c: number }).c;
  if (invCount === 0) {
    const starter = [
      { name: 'Whole Wheat Flour (Aata)', aliases: 'aata,atta,flour', unit: 'kg', stock: 25, thresh: 10, cost: 36, sell: 44 },
      { name: 'Cumin Seeds (Jeera)', aliases: 'jeera,jira,cumin', unit: 'kg', stock: 5, thresh: 2, cost: 280, sell: 360 },
      { name: 'Rice (Chawal)', aliases: 'chawal,rice', unit: 'kg', stock: 30, thresh: 10, cost: 60, sell: 75 },
    ];
    const ins = db.prepare(
      `INSERT INTO inventory (id, user_id, name, local_aliases, category, sku, unit, stock, low_stock_threshold, cost_price, selling_price, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );
    starter.forEach((s, idx) => {
      ins.run(crypto.randomUUID(), userId, s.name, s.aliases, 'Essentials', `VF-00${idx + 1}`, s.unit, s.stock, s.thresh, s.cost, s.sell, now);
    });
  }
}
