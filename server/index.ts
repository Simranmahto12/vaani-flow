import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { createDatabaseBackup, getDb } from './db';
import {
  SESSION_COOKIE_NAME,
  clearSessionCookie,
  createSession,
  getUserFromRequest,
  hashPassword,
  hashSessionToken,
  mapUserRow,
  parseCookies,
  requireAuth,
  setSessionCookie,
  verifyPassword,
} from './auth';
import { ensureDemoAccounts, seedStarterWorkspaceForNewUser } from './seed';
import { ROLE_META } from '../shared/tradeConfig';
import { processVoiceCommand } from '../shared/voice/pipeline';
import type { InventoryItem, Site, UserProfile, UserRole } from '../shared/types';

export function createApp(customDb?: DatabaseSync) {
  const db = customDb ?? getDb();
  ensureDemoAccounts(db);

  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const authMiddleware = requireAuth(db);

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'vaani-flow', timestamp: new Date().toISOString() });
  });

  // ── AUTH ROUTES ──────────────────────────────────────────────
  app.post('/api/auth/register', (req, res) => {
    const { name, phone = '', email = '', password, role = 'shopkeeper', trade = 'Kirana', language = 'Hinglish' } = req.body ?? {};
    const cleanPhone = String(phone).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanName = String(name ?? '').trim();

    if (!cleanName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!cleanPhone && !cleanEmail) {
      res.status(400).json({ error: 'Please provide a phone number or email address.' });
      return;
    }
    if (!password || String(password).length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (cleanPhone) {
      const dupPhone = db.prepare("SELECT id FROM users WHERE phone = ? AND phone != ''").get(cleanPhone);
      if (dupPhone) {
        res.status(409).json({ error: 'An account with this phone number already exists.' });
        return;
      }
    }
    if (cleanEmail) {
      const dupEmail = db.prepare("SELECT id FROM users WHERE email = ? AND email != ''").get(cleanEmail);
      if (dupEmail) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
    }

    const validRole: UserRole = role in ROLE_META ? role : 'shopkeeper';
    const userId = crypto.randomUUID();
    const { hash, salt } = hashPassword(String(password));
    const now = new Date().toISOString();
    const modules = ROLE_META[validRole].defaultModules;

    db.prepare(
      `INSERT INTO users (
        id, name, phone, email, password_hash, salt, role, trade, language, modules_json,
        business_name, business_phone, business_address, gstin, onboarding_completed, is_demo, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId,
      cleanName,
      cleanPhone,
      cleanEmail,
      hash,
      salt,
      validRole,
      String(trade),
      String(language),
      JSON.stringify(modules),
      `${cleanName}'s Business`,
      cleanPhone,
      '',
      '',
      0,
      0,
      now,
    );

    const { rawToken, expiresAt } = createSession(db, userId);
    setSessionCookie(res, rawToken, expiresAt);

    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
    res.status(201).json({ user: mapUserRow(row) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    const cleanId = String(identifier ?? '').trim();
    if (!cleanId || !password) {
      res.status(400).json({ error: 'Phone/email and password are required.' });
      return;
    }

    const row = db
      .prepare("SELECT * FROM users WHERE (phone = ? AND phone != '') OR (lower(email) = lower(?) AND email != '')")
      .get(cleanId, cleanId) as Record<string, unknown> | undefined;

    if (!row || !verifyPassword(String(password), String(row.password_hash), String(row.salt))) {
      res.status(401).json({ error: 'Invalid phone/email or password.' });
      return;
    }

    const { rawToken, expiresAt } = createSession(db, String(row.id));
    setSessionCookie(res, rawToken, expiresAt);
    res.json({ user: mapUserRow(row) });
  });

  app.post('/api/auth/demo', (req, res) => {
    const { demoType = 'shopkeeper' } = req.body ?? {};
    const targetId = demoType === 'field_worker' ? 'demo-field-vikram' : 'demo-shopkeeper-ramesh';
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Demo account unavailable.' });
      return;
    }
    const { rawToken, expiresAt } = createSession(db, targetId);
    setSessionCookie(res, rawToken, expiresAt);
    res.json({ user: mapUserRow(row) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const cookies = parseCookies(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(rawToken));
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getUserFromRequest(db, req);
    if (!user) {
      res.status(401).json({ user: null });
      return;
    }
    res.json({ user });
  });

  // ── PROFILE, ONBOARDING & SETTINGS ───────────────────────────
  app.put('/api/profile', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const body = req.body ?? {};

    const nextRole: UserRole = body.role && body.role in ROLE_META ? body.role : user.role;
    const nextTrade = body.trade ? String(body.trade) : user.trade;
    const nextLang = body.language ? String(body.language) : user.language;
    const nextModules = Array.isArray(body.modules) ? body.modules : user.modules;
    const nextBizName = body.businessName !== undefined ? String(body.businessName) : user.businessName;
    const nextBizPhone = body.businessPhone !== undefined ? String(body.businessPhone) : user.businessPhone;
    const nextBizAddr = body.businessAddress !== undefined ? String(body.businessAddress) : user.businessAddress;
    const nextGstin = body.gstin !== undefined ? String(body.gstin) : user.gstin ?? '';
    const onboardingCompleted =
      body.onboardingCompleted !== undefined ? (body.onboardingCompleted ? 1 : 0) : user.onboardingCompleted ? 1 : 0;

    db.prepare(
      `UPDATE users SET
        role = ?, trade = ?, language = ?, modules_json = ?,
        business_name = ?, business_phone = ?, business_address = ?, gstin = ?,
        onboarding_completed = ?
       WHERE id = ?`,
    ).run(
      nextRole,
      nextTrade,
      nextLang,
      JSON.stringify(nextModules),
      nextBizName,
      nextBizPhone,
      nextBizAddr,
      nextGstin,
      onboardingCompleted,
      user.id,
    );

    if (onboardingCompleted === 1) {
      seedStarterWorkspaceForNewUser(db, user.id, nextRole);
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>;
    res.json({ user: mapUserRow(updated) });
  });

  // ── UNIFIED VOICE PIPELINE ENDPOINT ──────────────────────────
  app.post('/api/voice/process', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { text, source = 'manual-text' } = req.body ?? {};
    if (!text || !String(text).trim()) {
      res.status(400).json({ error: 'Command text is required.' });
      return;
    }

    const invRows = db.prepare('SELECT * FROM inventory WHERE user_id = ?').all(user.id) as Record<string, unknown>[];
    const siteRows = db.prepare('SELECT * FROM sites WHERE user_id = ?').all(user.id) as Record<string, unknown>[];

    const inventory: InventoryItem[] = invRows.map(mapInventoryRow);
    const sites: Site[] = siteRows.map(mapSiteRow);

    const result = processVoiceCommand(String(text), source, {
      role: user.role,
      inventory,
      sites,
    });

    res.json(result);
  });

  // ── INVENTORY ROUTES ─────────────────────────────────────────
  app.get('/api/inventory', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const rows = db.prepare('SELECT * FROM inventory WHERE user_id = ? ORDER BY name ASC').all(user.id) as Record<string, unknown>[];
    res.json({ items: rows.map(mapInventoryRow) });
  });

  app.post('/api/inventory', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { name, localAliases = '', category = 'General', sku = '', unit = 'pcs', stock = 0, lowStockThreshold = 5, costPrice = 0, sellingPrice = 0 } =
      req.body ?? {};
    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'Product name is required.' });
      return;
    }

    const cleanName = String(name).trim();
    const existing = db
      .prepare('SELECT * FROM inventory WHERE user_id = ? AND lower(name) = lower(?)')
      .get(user.id, cleanName) as Record<string, unknown> | undefined;
    const now = new Date().toISOString();

    if (existing) {
      const nextStock = Number(existing.stock) + Number(stock || 0);
      db.prepare(
        `UPDATE inventory SET stock = ?, unit = ?, selling_price = ?, cost_price = ?, low_stock_threshold = ?, updated_at = ? WHERE id = ?`,
      ).run(
        nextStock,
        String(unit || existing.unit),
        Number(sellingPrice || existing.selling_price),
        Number(costPrice || existing.cost_price),
        Number(lowStockThreshold ?? existing.low_stock_threshold),
        now,
        String(existing.id),
      );
      const updated = db.prepare('SELECT * FROM inventory WHERE id = ?').get(String(existing.id)) as Record<string, unknown>;
      res.json({ item: mapInventoryRow(updated), merged: true });
      return;
    }

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO inventory (id, user_id, name, local_aliases, category, sku, unit, stock, low_stock_threshold, cost_price, selling_price, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      user.id,
      cleanName,
      String(localAliases),
      String(category),
      String(sku || `VF-${Math.floor(100 + Math.random() * 900)}`),
      String(unit),
      Number(stock || 0),
      Number(lowStockThreshold ?? 5),
      Number(costPrice || 0),
      Number(sellingPrice || 0),
      now,
    );
    const created = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ item: mapInventoryRow(created) });
  });

  app.put('/api/inventory/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM inventory WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    const b = req.body ?? {};
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE inventory SET name = ?, local_aliases = ?, category = ?, unit = ?, stock = ?, low_stock_threshold = ?, cost_price = ?, selling_price = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    ).run(
      String(b.name !== undefined ? b.name : existing.name),
      String(b.localAliases !== undefined ? b.localAliases : existing.local_aliases),
      String(b.category !== undefined ? b.category : existing.category),
      String(b.unit !== undefined ? b.unit : existing.unit),
      Number(b.stock !== undefined ? b.stock : existing.stock),
      Number(b.lowStockThreshold !== undefined ? b.lowStockThreshold : existing.low_stock_threshold),
      Number(b.costPrice !== undefined ? b.costPrice : existing.cost_price),
      Number(b.sellingPrice !== undefined ? b.sellingPrice : existing.selling_price),
      now,
      id,
      user.id,
    );
    const updated = db.prepare('SELECT * FROM inventory WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ item: mapInventoryRow(updated) });
  });

  app.delete('/api/inventory/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    db.prepare('DELETE FROM inventory WHERE id = ? AND user_id = ?').run(String(req.params.id), user.id);
    res.json({ ok: true });
  });

  // ── CUSTOMERS & KHATABOOK ────────────────────────────────────
  app.get('/api/customers', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const rows = db.prepare('SELECT * FROM customers WHERE user_id = ? ORDER BY balance_udhaar DESC, name ASC').all(user.id) as Record<string, unknown>[];
    res.json({ customers: rows.map(mapCustomerRow) });
  });

  app.post('/api/customers', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { name, phone = '', address = '', balanceUdhaar = 0 } = req.body ?? {};
    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'Customer name is required.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO customers (id, user_id, name, phone, address, balance_udhaar, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, user.id, String(name).trim(), String(phone), String(address), Number(balanceUdhaar || 0), now);
    const row = db.prepare('SELECT * FROM customers WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ customer: mapCustomerRow(row) });
  });

  // ── TRANSACTIONS, VOICE BILLING & ANALYTICS ──────────────────
  app.get('/api/transactions', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { from, to, type } = req.query;

    let sql = 'SELECT * FROM transactions WHERE user_id = ?';
    const params: Array<string | number> = [user.id];

    if (from && typeof from === 'string') {
      sql += ' AND substr(created_at, 1, 10) >= ?';
      params.push(from);
    }
    if (to && typeof to === 'string') {
      sql += ' AND substr(created_at, 1, 10) <= ?';
      params.push(to);
    }
    if (type && typeof type === 'string' && type !== 'all') {
      sql += ' AND type = ?';
      params.push(type);
    }
    sql += ' ORDER BY created_at DESC';

    const txRows = db.prepare(sql).all(...params) as Record<string, unknown>[];
    const itemRows = db
      .prepare(
        `SELECT ti.* FROM transaction_items ti
         JOIN transactions t ON t.id = ti.transaction_id
         WHERE t.user_id = ?
         ORDER BY ti.created_at DESC`,
      )
      .all(user.id) as Record<string, unknown>[];

    const itemsByTx = new Map<string, ReturnType<typeof mapTxItemRow>[]>();
    for (const r of itemRows) {
      const tid = String(r.transaction_id);
      const list = itemsByTx.get(tid) ?? [];
      list.push(mapTxItemRow(r));
      itemsByTx.set(tid, list);
    }

    const transactions = txRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      type: String(r.type),
      customerId: r.customer_id ? String(r.customer_id) : null,
      customerName: String(r.customer_name ?? ''),
      paymentMode: String(r.payment_mode),
      totalAmount: Number(r.total_amount),
      profitAmount: Number(r.profit_amount),
      note: String(r.note ?? ''),
      voiceRaw: String(r.voice_raw ?? ''),
      sourceMode: String(r.source_mode ?? 'form'),
      createdAt: String(r.created_at),
      items: itemsByTx.get(String(r.id)) ?? [],
    }));

    res.json({ transactions, itemLogs: itemRows.map(mapTxItemRow) });
  });

  app.post('/api/transactions/bill', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const {
      customerName = '',
      paymentMode = 'cash',
      items = [],
      udhaarAmount = 0,
      note = '',
      voiceRaw = '',
      sourceMode = 'form',
    } = req.body ?? {};

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'At least one item is required to create a bill.' });
      return;
    }

    const now = new Date().toISOString();
    const txId = crypto.randomUUID();
    const isUdhaar = paymentMode === 'udhaar' || Number(udhaarAmount) > 0;
    const cleanCustomer = String(customerName ?? '').trim();

    let computedTotal = 0;
    let computedProfit = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      let customerId: string | null = null;
      if (cleanCustomer) {
        const custRow = db
          .prepare('SELECT * FROM customers WHERE user_id = ? AND lower(name) = lower(?)')
          .get(user.id, cleanCustomer) as Record<string, unknown> | undefined;
        if (custRow) {
          customerId = String(custRow.id);
        } else {
          customerId = crypto.randomUUID();
          db.prepare(
            `INSERT INTO customers (id, user_id, name, phone, address, balance_udhaar, updated_at) VALUES (?, ?, ?, '', '', 0, ?)`,
          ).run(customerId, user.id, cleanCustomer, now);
        }
      }

      const itemRecords: Array<{
        id: string;
        invId: string | null;
        name: string;
        qty: number;
        unit: string;
        rate: number;
        costRate: number;
        lineTotal: number;
        stockBefore: number | null;
        stockAfter: number | null;
      }> = [];

      for (const rawItem of items) {
        const qty = Number(rawItem.quantity || 0);
        const rate = Number(rawItem.rate || 0);
        const costRate = Number(rawItem.costRate ?? Math.round(rate * 0.82 * 100) / 100);
        const lineTotal = Math.round(qty * rate * 100) / 100;
        const lineProfit = Math.round((rate - costRate) * qty * 100) / 100;
        computedTotal += lineTotal;
        computedProfit += lineProfit;

        let invId: string | null = rawItem.inventoryId ? String(rawItem.inventoryId) : null;
        let stockBefore: number | null = null;
        let stockAfter: number | null = null;

        if (invId) {
          const inv = db
            .prepare('SELECT * FROM inventory WHERE id = ? AND user_id = ?')
            .get(invId, user.id) as Record<string, unknown> | undefined;
          if (inv) {
            stockBefore = Number(inv.stock);
            const deductQty = convertDeductionQty(qty, String(rawItem.unit || inv.unit), String(inv.unit));
            stockAfter = Math.max(0, Math.round((stockBefore - deductQty) * 1000) / 1000);
            db.prepare('UPDATE inventory SET stock = ?, updated_at = ? WHERE id = ?').run(stockAfter, now, invId);
          } else {
            invId = null;
          }
        }

        itemRecords.push({
          id: crypto.randomUUID(),
          invId,
          name: String(rawItem.itemName || 'Item'),
          qty,
          unit: String(rawItem.unit || 'pcs'),
          rate,
          costRate,
          lineTotal,
          stockBefore,
          stockAfter,
        });
      }

      computedTotal = Math.round(computedTotal * 100) / 100;
      computedProfit = Math.round(computedProfit * 100) / 100;
      const finalUdhaar = isUdhaar ? (Number(udhaarAmount) > 0 ? Number(udhaarAmount) : computedTotal) : 0;

      db.prepare(
        `INSERT INTO transactions (id, user_id, type, customer_id, customer_name, payment_mode, total_amount, profit_amount, note, voice_raw, source_mode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        txId,
        user.id,
        isUdhaar ? 'udhaar' : 'sale',
        customerId,
        cleanCustomer || 'Walk-in Customer',
        isUdhaar ? 'udhaar' : String(paymentMode),
        computedTotal,
        computedProfit,
        String(note || `${items.length} item(s) billed`),
        String(voiceRaw || ''),
        String(sourceMode),
        now,
      );

      const insItem = db.prepare(
        `INSERT INTO transaction_items (id, transaction_id, inventory_id, item_name, quantity, unit, rate, cost_rate, line_total, stock_before, stock_after, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const r of itemRecords) {
        insItem.run(r.id, txId, r.invId, r.name, r.qty, r.unit, r.rate, r.costRate, r.lineTotal, r.stockBefore, r.stockAfter, now);
      }

      if (customerId && finalUdhaar > 0) {
        db.prepare('UPDATE customers SET balance_udhaar = balance_udhaar + ?, updated_at = ? WHERE id = ?').run(
          finalUdhaar,
          now,
          customerId,
        );
      }

      db.exec('COMMIT');
      res.status(201).json({ transactionId: txId, totalAmount: computedTotal, udhaarAdded: finalUdhaar });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/transactions/khata', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const {
      customerName = 'Walk-in Customer',
      entryType = 'udhaar',
      amount = 0,
      paymentMode = 'cash',
      note = '',
      voiceRaw = '',
      sourceMode = 'form',
    } = req.body ?? {};

    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      res.status(400).json({ error: 'Amount must be greater than 0.' });
      return;
    }

    const now = new Date().toISOString();
    const txId = crypto.randomUUID();
    const cleanCustomer = String(customerName).trim() || 'Walk-in Customer';

    db.exec('BEGIN IMMEDIATE');
    try {
      let customerId: string | null = null;
      if (entryType !== 'expense') {
        const custRow = db
          .prepare('SELECT * FROM customers WHERE user_id = ? AND lower(name) = lower(?)')
          .get(user.id, cleanCustomer) as Record<string, unknown> | undefined;
        if (custRow) {
          customerId = String(custRow.id);
        } else {
          customerId = crypto.randomUUID();
          db.prepare(
            `INSERT INTO customers (id, user_id, name, phone, address, balance_udhaar, updated_at) VALUES (?, ?, ?, '', '', 0, ?)`,
          ).run(customerId, user.id, cleanCustomer, now);
        }

        const delta = entryType === 'payment_received' ? -numAmount : numAmount;
        db.prepare('UPDATE customers SET balance_udhaar = MAX(0, balance_udhaar + ?), updated_at = ? WHERE id = ?').run(
          delta,
          now,
          customerId,
        );
      }

      const profitAmount = entryType === 'expense' ? -numAmount : 0;
      db.prepare(
        `INSERT INTO transactions (id, user_id, type, customer_id, customer_name, payment_mode, total_amount, profit_amount, note, voice_raw, source_mode, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        txId,
        user.id,
        String(entryType),
        customerId,
        cleanCustomer,
        String(paymentMode),
        numAmount,
        profitAmount,
        String(note),
        String(voiceRaw),
        String(sourceMode),
        now,
      );

      db.exec('COMMIT');
      res.status(201).json({ transactionId: txId });
    } catch (err) {
      db.exec('ROLLBACK');
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/analytics', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const todayStr = new Date().toISOString().slice(0, 10);

    const txs = db
      .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at ASC')
      .all(user.id) as Record<string, unknown>[];
    const custs = db.prepare('SELECT * FROM customers WHERE user_id = ?').all(user.id) as Record<string, unknown>[];
    const invs = db.prepare('SELECT * FROM inventory WHERE user_id = ?').all(user.id) as Record<string, unknown>[];

    let todaySales = 0;
    let todayProfit = 0;
    let totalExpenses = 0;
    const dailyMap = new Map<string, { date: string; sales: number; profit: number; expenses: number }>();

    for (const t of txs) {
      const dateKey = String(t.created_at).slice(0, 10);
      const bucket = dailyMap.get(dateKey) ?? { date: dateKey, sales: 0, profit: 0, expenses: 0 };
      const amt = Number(t.total_amount);
      const prof = Number(t.profit_amount);
      const type = String(t.type);

      if (type === 'sale' || type === 'udhaar') {
        bucket.sales += amt;
        bucket.profit += prof;
        if (dateKey === todayStr) {
          todaySales += amt;
          todayProfit += prof;
        }
      } else if (type === 'expense') {
        bucket.expenses += amt;
        bucket.profit -= amt;
        totalExpenses += amt;
        if (dateKey === todayStr) {
          todayProfit -= amt;
        }
      }
      dailyMap.set(dateKey, bucket);
    }

    const pendingUdhaar = custs.reduce((s, c) => s + Number(c.balance_udhaar || 0), 0);
    const lowStockItems = invs.filter((i) => Number(i.stock) <= Number(i.low_stock_threshold)).map(mapInventoryRow);

    res.json({
      kpis: {
        todaySales: Math.round(todaySales),
        pendingUdhaar: Math.round(pendingUdhaar),
        todayProfit: Math.round(todayProfit),
        lowStockCount: lowStockItems.length,
        totalExpenses: Math.round(totalExpenses),
      },
      lowStockItems,
      dailySeries: Array.from(dailyMap.values()),
    });
  });

  // ── FIELD WORKER: SITES, MATERIALS & ENGLISH INVOICES ────────
  app.get('/api/sites', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const rows = db.prepare('SELECT * FROM sites WHERE user_id = ? ORDER BY created_at DESC').all(user.id) as Record<string, unknown>[];
    res.json({ sites: rows.map(mapSiteRow) });
  });

  app.post('/api/sites', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { name, address = '', clientName = '', clientPhone = '', status = 'Active' } = req.body ?? {};
    if (!name || !String(name).trim()) {
      res.status(400).json({ error: 'Site name is required.' });
      return;
    }
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO sites (id, user_id, name, address, client_name, client_phone, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, user.id, String(name).trim(), String(address), String(clientName), String(clientPhone), String(status), now);
    const row = db.prepare('SELECT * FROM sites WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ site: mapSiteRow(row) });
  });

  app.put('/api/sites/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM sites WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Site not found.' });
      return;
    }
    const b = req.body ?? {};
    db.prepare(
      `UPDATE sites SET name = ?, address = ?, client_name = ?, client_phone = ?, status = ? WHERE id = ? AND user_id = ?`,
    ).run(
      String(b.name ?? existing.name),
      String(b.address ?? existing.address),
      String(b.clientName ?? existing.client_name),
      String(b.clientPhone ?? existing.client_phone),
      String(b.status ?? existing.status),
      id,
      user.id,
    );
    const updated = db.prepare('SELECT * FROM sites WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ site: mapSiteRow(updated) });
  });

  app.get('/api/site-materials', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const rows = db
      .prepare('SELECT * FROM site_materials WHERE user_id = ? ORDER BY created_at DESC')
      .all(user.id) as Record<string, unknown>[];
    res.json({ materials: rows.map(mapSiteMaterialRow) });
  });

  app.post('/api/site-materials', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const { siteName = 'Primary Site', deliveryDate = '', status = 'Needed', items = [], voiceRaw = '' } = req.body ?? {};
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'At least one material item is required.' });
      return;
    }
    const now = new Date().toISOString();

    let siteRow = db
      .prepare('SELECT * FROM sites WHERE user_id = ? AND lower(name) = lower(?)')
      .get(user.id, String(siteName).trim()) as Record<string, unknown> | undefined;

    let siteId: string;
    if (!siteRow) {
      siteId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO sites (id, user_id, name, address, client_name, client_phone, status, created_at) VALUES (?, ?, ?, '', '', '', 'Active', ?)`,
      ).run(siteId, user.id, String(siteName).trim(), now);
    } else {
      siteId = String(siteRow.id);
    }

    const created: ReturnType<typeof mapSiteMaterialRow>[] = [];
    const ins = db.prepare(
      `INSERT INTO site_materials (id, user_id, site_id, site_name, material_name, quantity, unit, estimated_cost, delivery_date, status, voice_raw, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    for (const item of items) {
      const id = crypto.randomUUID();
      ins.run(
        id,
        user.id,
        siteId,
        String(siteName).trim(),
        String(item.materialName || 'Material'),
        Number(item.quantity || 1),
        String(item.unit || 'pcs'),
        Number(item.estimatedCost || 0),
        String(deliveryDate || now.slice(0, 10)),
        String(status),
        String(voiceRaw || ''),
        now,
      );
      const row = db.prepare('SELECT * FROM site_materials WHERE id = ?').get(id) as Record<string, unknown>;
      created.push(mapSiteMaterialRow(row));
    }

    res.status(201).json({ materials: created });
  });

  app.patch('/api/site-materials/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM site_materials WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Material item not found.' });
      return;
    }
    const b = req.body ?? {};
    db.prepare(
      `UPDATE site_materials SET status = ?, quantity = ?, delivery_date = ?, estimated_cost = ? WHERE id = ? AND user_id = ?`,
    ).run(
      String(b.status ?? existing.status),
      Number(b.quantity !== undefined ? b.quantity : existing.quantity),
      String(b.deliveryDate ?? existing.delivery_date),
      Number(b.estimatedCost !== undefined ? b.estimatedCost : existing.estimated_cost),
      id,
      user.id,
    );
    const updated = db.prepare('SELECT * FROM site_materials WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ material: mapSiteMaterialRow(updated) });
  });

  app.delete('/api/site-materials/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    db.prepare('DELETE FROM site_materials WHERE id = ? AND user_id = ?').run(String(req.params.id), user.id);
    res.json({ ok: true });
  });

  app.get('/api/field-jobs', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const rows = db
      .prepare('SELECT * FROM field_jobs WHERE user_id = ? ORDER BY created_at DESC')
      .all(user.id) as Record<string, unknown>[];
    res.json({ jobs: rows.map(mapFieldJobRow) });
  });

  app.post('/api/field-jobs', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const {
      siteName = 'Client Site',
      customerName = 'Customer',
      customerPhone = '',
      siteAddress = '',
      originalDescription = '',
      englishDescription = '',
      labourCharge = 0,
      materials = [],
      status = 'Completed',
    } = req.body ?? {};

    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    const materialsArr = Array.isArray(materials)
      ? materials.map((m) => ({
          name: String(m.name || 'Material'),
          quantity: Number(m.quantity || 1),
          unit: String(m.unit || 'pcs'),
          rate: Number(m.rate || 0),
          total: Math.round(Number(m.quantity || 1) * Number(m.rate || 0)),
        }))
      : [];
    const materialsTotal = materialsArr.reduce((s, m) => s + m.total, 0);
    const labour = Number(labourCharge || 0);
    const totalAmount = Math.round(labour + materialsTotal);
    const invoiceNumber = `VF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    let siteRow = db
      .prepare('SELECT * FROM sites WHERE user_id = ? AND lower(name) = lower(?)')
      .get(user.id, String(siteName).trim()) as Record<string, unknown> | undefined;
    let siteId: string;
    if (!siteRow) {
      siteId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO sites (id, user_id, name, address, client_name, client_phone, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'Active', ?)`,
      ).run(siteId, user.id, String(siteName).trim(), String(siteAddress), String(customerName), String(customerPhone), now);
    } else {
      siteId = String(siteRow.id);
    }

    db.prepare(
      `INSERT INTO field_jobs (
        id, user_id, site_id, site_name, customer_name, customer_phone, site_address,
        original_description, english_description, labour_charge, materials_json,
        materials_total, total_amount, status, invoice_number, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      user.id,
      siteId,
      String(siteName).trim(),
      String(customerName).trim(),
      String(customerPhone),
      String(siteAddress || siteName),
      String(originalDescription),
      String(englishDescription || originalDescription),
      labour,
      JSON.stringify(materialsArr),
      materialsTotal,
      totalAmount,
      String(status),
      invoiceNumber,
      now,
    );

    const row = db.prepare('SELECT * FROM field_jobs WHERE id = ?').get(id) as Record<string, unknown>;
    res.status(201).json({ job: mapFieldJobRow(row) });
  });

  app.put('/api/field-jobs/:id', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM field_jobs WHERE id = ? AND user_id = ?').get(id, user.id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    const b = req.body ?? {};
    const materialsArr = Array.isArray(b.materials) ? b.materials : JSON.parse(String(existing.materials_json || '[]'));
    const materialsTotal = materialsArr.reduce((s: number, m: { total?: number; quantity?: number; rate?: number }) => s + Number(m.total ?? Number(m.quantity || 1) * Number(m.rate || 0)), 0);
    const labour = b.labourCharge !== undefined ? Number(b.labourCharge) : Number(existing.labour_charge);
    const totalAmount = Math.round(labour + materialsTotal);

    db.prepare(
      `UPDATE field_jobs SET
        site_name = ?, customer_name = ?, customer_phone = ?, site_address = ?,
        english_description = ?, labour_charge = ?, materials_json = ?,
        materials_total = ?, total_amount = ?, status = ?
       WHERE id = ? AND user_id = ?`,
    ).run(
      String(b.siteName ?? existing.site_name),
      String(b.customerName ?? existing.customer_name),
      String(b.customerPhone ?? existing.customer_phone),
      String(b.siteAddress ?? existing.site_address),
      String(b.englishDescription ?? existing.english_description),
      labour,
      JSON.stringify(materialsArr),
      materialsTotal,
      totalAmount,
      String(b.status ?? existing.status),
      id,
      user.id,
    );
    const updated = db.prepare('SELECT * FROM field_jobs WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ job: mapFieldJobRow(updated) });
  });

  // ── BACKUP & DATA EXPORT ─────────────────────────────────────
  app.post('/api/backup', authMiddleware, async (_req, res) => {
    try {
      const result = await createDatabaseBackup(db);
      res.json({ ok: true, filename: result.filename, createdAt: new Date().toISOString() });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.get('/api/export', authMiddleware, (req, res) => {
    const user = (req as express.Request & { user: UserProfile }).user;
    const payload = {
      exportedAt: new Date().toISOString(),
      profile: user,
      inventory: db.prepare('SELECT * FROM inventory WHERE user_id = ?').all(user.id),
      customers: db.prepare('SELECT * FROM customers WHERE user_id = ?').all(user.id),
      transactions: db.prepare('SELECT * FROM transactions WHERE user_id = ?').all(user.id),
      sites: db.prepare('SELECT * FROM sites WHERE user_id = ?').all(user.id),
      siteMaterials: db.prepare('SELECT * FROM site_materials WHERE user_id = ?').all(user.id),
      fieldJobs: db.prepare('SELECT * FROM field_jobs WHERE user_id = ?').all(user.id),
    };
    res.setHeader('Content-Disposition', `attachment; filename="vaaniflow-backup-${user.id.slice(0, 8)}.json"`);
    res.json(payload);
  });

  // Serve built frontend in production
  const distDir = path.resolve(process.cwd(), 'dist');
  if (process.env.NODE_ENV === 'production' && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

function convertDeductionQty(qty: number, requestedUnit: string, inventoryUnit: string): number {
  const r = requestedUnit.toLowerCase();
  const i = inventoryUnit.toLowerCase();
  if (i === 'kg' && r === 'g') return qty / 1000;
  if (i === 'l' && r === 'ml') return qty / 1000;
  return qty;
}

function mapInventoryRow(r: Record<string, unknown>): InventoryItem {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    localAliases: String(r.local_aliases ?? ''),
    category: String(r.category ?? 'General'),
    sku: String(r.sku ?? ''),
    unit: String(r.unit ?? 'pcs'),
    stock: Number(r.stock),
    lowStockThreshold: Number(r.low_stock_threshold),
    costPrice: Number(r.cost_price),
    sellingPrice: Number(r.selling_price),
    updatedAt: String(r.updated_at),
  };
}

function mapCustomerRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    phone: String(r.phone ?? ''),
    address: String(r.address ?? ''),
    balanceUdhaar: Number(r.balance_udhaar),
    updatedAt: String(r.updated_at),
  };
}

function mapTxItemRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    transactionId: String(r.transaction_id),
    inventoryId: r.inventory_id ? String(r.inventory_id) : null,
    itemName: String(r.item_name),
    quantity: Number(r.quantity),
    unit: String(r.unit),
    rate: Number(r.rate),
    costRate: Number(r.cost_rate),
    lineTotal: Number(r.line_total),
    stockBefore: r.stock_before !== null && r.stock_before !== undefined ? Number(r.stock_before) : null,
    stockAfter: r.stock_after !== null && r.stock_after !== undefined ? Number(r.stock_after) : null,
    createdAt: String(r.created_at),
  };
}

function mapSiteRow(r: Record<string, unknown>): Site {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    name: String(r.name),
    address: String(r.address ?? ''),
    clientName: String(r.client_name ?? ''),
    clientPhone: String(r.client_phone ?? ''),
    status: (r.status as Site['status']) || 'Active',
    createdAt: String(r.created_at),
  };
}

function mapSiteMaterialRow(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    siteId: r.site_id ? String(r.site_id) : null,
    siteName: String(r.site_name),
    materialName: String(r.material_name),
    quantity: Number(r.quantity),
    unit: String(r.unit),
    estimatedCost: Number(r.estimated_cost),
    deliveryDate: String(r.delivery_date ?? ''),
    status: String(r.status) as 'Needed' | 'To Order' | 'Purchased',
    voiceRaw: String(r.voice_raw ?? ''),
    createdAt: String(r.created_at),
  };
}

function mapFieldJobRow(r: Record<string, unknown>) {
  let materials = [];
  try {
    materials = JSON.parse(String(r.materials_json ?? '[]'));
  } catch {
    materials = [];
  }
  return {
    id: String(r.id),
    userId: String(r.user_id),
    siteId: r.site_id ? String(r.site_id) : null,
    siteName: String(r.site_name),
    customerName: String(r.customer_name),
    customerPhone: String(r.customer_phone ?? ''),
    siteAddress: String(r.site_address ?? ''),
    originalDescription: String(r.original_description ?? ''),
    englishDescription: String(r.english_description ?? ''),
    labourCharge: Number(r.labour_charge),
    materials,
    materialsTotal: Number(r.materials_total),
    totalAmount: Number(r.total_amount),
    status: String(r.status) as 'Completed' | 'In Progress' | 'Invoiced',
    invoiceNumber: String(r.invoice_number),
    createdAt: String(r.created_at),
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const port = Number(process.env.PORT || 4000);
  const app = createApp();
  app.listen(port, () => {
    console.log(`Vaani Flow API server running at http://localhost:${port}`);
  });
}
