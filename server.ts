import express from 'express';
import cors from 'cors';
import compression from 'compression';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';
import helmet from 'helmet';
import xss from 'xss';
import hpp from 'hpp';
import mongoSanitize from 'express-mongo-sanitize';
import multer from 'multer';

dotenv.config();



const app = express();
app.use(compression());
app.set('trust proxy', 1); // Trust first proxy (AI Studio infrastructure)
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// Security: Fail startup if JWT_SECRET is missing in production
if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  console.error('FATAL ERROR: JWT_SECRET environment variable is missing in production.');
  process.exit(1);
}
const JWT_SECRET = process.env.JWT_SECRET || 'sanskriti-boutique-secret-key';

// Initialize Gemini AI
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Database Setup
const db = new Database('database.sqlite');

// Data Integrity: Enable foreign keys
db.pragma('foreign_keys = ON');

// Check for database integrity
try {
  const check = db.prepare('PRAGMA integrity_check').get() as any;
  if (check.integrity_check !== 'ok') {
    console.error('DATABASE CORRUPTION DETECTED:', check);
    process.exit(1);
  }
} catch (err) {
  console.error('Failed to perform integrity check:', err);
}

// Initialize Tables
function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'employee', 'customer')) NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      gender_category TEXT DEFAULT 'Women',
      sub_category TEXT,
      size TEXT DEFAULT 'Free Size',
      age_group TEXT,
      description TEXT,
      price REAL CHECK(price >= 0) NOT NULL,
      stock INTEGER CHECK(stock >= 0) NOT NULL,
      image_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Safe migrations for existing databases
  const existingCols = (db.pragma('table_info(products)') as any[]).map((c: any) => c.name);
  const migrate = (col: string, def: string) => {
    if (!existingCols.includes(col)) {
      db.exec(`ALTER TABLE products ADD COLUMN ${col} ${def}`);
      console.log(`✅ Migrated: products.${col}`);
    }
  };
  migrate('gender_category', "TEXT DEFAULT 'Women'");
  migrate('sub_category',    'TEXT');
  migrate('size',            "TEXT DEFAULT 'Free Size'");
  migrate('age_group',       'TEXT');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      customer_name TEXT NOT NULL,
      items TEXT NOT NULL,
      total REAL NOT NULL,
      status TEXT CHECK(status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')) DEFAULT 'pending',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (product_id) REFERENCES products(id),
      UNIQUE(user_id, product_id)
    )
  `);

  db.exec(`
    CREATE TABLE IF NOT EXISTS otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL,
      otp_hash TEXT NOT NULL,
      attempts INTEGER DEFAULT 0,
      expires_at DATETIME NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  // Add indexing to products search/filter fields
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_gender_category ON products(gender_category)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_category ON products(category)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_price ON products(price)');
  db.exec('CREATE INDEX IF NOT EXISTS idx_products_name ON products(name)');
}

initDb();

// In-memory Query Cache for products list requests
class QueryCache {
  private cache = new Map<string, { data: any; expiry: number }>();
  private ttl = 60 * 1000; // 1 minute cache TTL

  get(key: string) {
    const cached = this.cache.get(key);
    if (!cached) return null;
    if (Date.now() > cached.expiry) {
      this.cache.delete(key);
      return null;
    }
    return cached.data;
  }

  set(key: string, data: any) {
    this.cache.set(key, { data, expiry: Date.now() + this.ttl });
  }

  clear() {
    this.cache.clear();
    console.log('🧹 Cache invalidated.');
  }
}
const productsCache = new QueryCache();

// --- GLOBAL SECURITY MIDDLEWARE ---

// Set security HTTP headers
app.use(helmet({
  contentSecurityPolicy: false, // Disabled for local Vite dev server inline scripts
  crossOriginEmbedderPolicy: false
}));

// ── Static file serving for locally uploaded product images ──────────────────
const UPLOADS_ROOT = path.join(process.cwd(), 'uploads', 'products');
// Ensure upload directories exist at startup
['women', 'men', 'kids', 'accessories'].forEach(cat => {
  const dir = path.join(UPLOADS_ROOT, cat);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads'), {
  maxAge: '7d',
  etag: true,
  index: false,
  dotfiles: 'deny',
  // Security: prevent directory traversal
  fallthrough: false,
}));
// Catch 404s from the static middleware specifically
app.use('/uploads', (err: any, req: any, res: any, next: any) => {
  if (err && err.status === 404) return res.status(404).json({ error: 'Image not found' });
  next(err);
});

// CORS Configuration
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? process.env.FRONTEND_URL : '*',
  credentials: true,
}));

// Body parsers with size limits
app.use(express.json({ limit: '10mb' })); // Increased to support visual search base64 uploads
app.use(express.urlencoded({ limit: '1mb', extended: true }));

// Data Sanitization against NoSQL query injection / Object injection
app.use(mongoSanitize());

// Custom XSS Sanitization Middleware
app.use((req, res, next) => {
  if (req.body) {
    for (const key in req.body) {
      if (typeof req.body[key] === 'string') {
        req.body[key] = xss(req.body[key]);
      }
    }
  }
  next();
});

// Prevent HTTP Parameter Pollution
app.use(hpp());

// Global Rate Limiting
const globalLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 1000, // Limit each IP to 1000 requests per windowMs
  message: { error: 'Too many requests from this IP.' }
});
app.use('/api', globalLimiter);

// Rate Limiting for Auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  message: { error: 'Too many requests from this IP, please try again later.' },
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false,
  }
});

// Zod Schemas
const registerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(6)
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

// Auth Middleware
const authenticate = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const authorize = (roles: string[]) => {
  return (req: any, res: any, next: any) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    next();
  };
};

// --- AUTH ROUTES ---

app.post('/api/auth/register', authLimiter, async (req, res) => {
  try {
    const { name, email, password } = registerSchema.parse(req.body);
    
    let user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (user && user.is_active) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    
    const hashedPassword = await bcrypt.hash(password, 10);
    
    if (!user) {
      db.prepare(
        'INSERT INTO users (name, email, password, role, is_active) VALUES (?, ?, ?, ?, ?)'
      ).run(name, email, hashedPassword, 'customer', 0);
    } else {
      db.prepare('UPDATE users SET name = ?, password = ? WHERE email = ?').run(name, hashedPassword, email);
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    
    db.prepare('DELETE FROM otps WHERE email = ?').run(email);
    db.prepare('INSERT INTO otps (email, otp_hash, expires_at) VALUES (?, ?, ?)').run(email, otpHash, expiresAt);
    
    console.log(`\n========================================`);
    console.log(`🔐 REGISTRATION OTP for ${email}: ${otp}`);
    console.log(`========================================\n`);

    res.status(201).json({ message: 'OTP sent to email', requireOtp: true });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: (err as any).errors });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !user.is_active) {
      return res.status(403).json({ error: 'Invalid credentials or inactive account' });
    }

    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      return res.status(403).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ message: 'Login successful', requireOtp: false, token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: (err as any).errors });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

const verifyOtpSchema = z.object({
  email: z.string().email(),
  otp: z.string().length(6)
});

const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 5, // 5 attempts per IP
  message: { error: 'Too many OTP attempts, please try again later.' },
  validate: {
    xForwardedForHeader: false,
    forwardedHeader: false,
  }
});

app.post('/api/auth/verify-otp', otpLimiter, async (req, res) => {
  try {
    const { email, otp } = verifyOtpSchema.parse(req.body);
    
    const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(403).json({ error: 'Invalid user' });
    }

    const otpRecord: any = db.prepare('SELECT * FROM otps WHERE email = ?').get(email);
    
    if (!otpRecord) {
      return res.status(400).json({ error: 'No OTP requested or OTP expired' });
    }

    // Check expiry
    if (new Date() > new Date(otpRecord.expires_at)) {
      db.prepare('DELETE FROM otps WHERE id = ?').run(otpRecord.id);
      return res.status(400).json({ error: 'OTP has expired. Please login again.' });
    }

    // Check attempts
    if (otpRecord.attempts >= 3) {
      db.prepare('DELETE FROM otps WHERE id = ?').run(otpRecord.id);
      return res.status(403).json({ error: 'Maximum OTP attempts exceeded. Please login again.' });
    }

    // Verify OTP
    const valid = await bcrypt.compare(otp, otpRecord.otp_hash);
    
    if (!valid) {
      db.prepare('UPDATE otps SET attempts = attempts + 1 WHERE id = ?').run(otpRecord.id);
      return res.status(400).json({ error: 'Invalid OTP' });
    }

    // OTP Valid - Clean up and activate user
    db.prepare('DELETE FROM otps WHERE id = ?').run(otpRecord.id);
    db.prepare('UPDATE users SET is_active = 1 WHERE email = ?').run(email);
    user.is_active = 1;

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      return res.status(400).json({ error: 'Invalid input', details: (err as any).errors });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/auth/resend-otp', otpLimiter, async (req, res) => {
  try {
    const { email } = req.body;
    
    const user: any = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user || !user.is_active) {
      return res.status(403).json({ error: 'Invalid user' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpHash = await bcrypt.hash(otp, 10);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
    
    db.prepare('DELETE FROM otps WHERE email = ?').run(email);
    db.prepare('INSERT INTO otps (email, otp_hash, expires_at) VALUES (?, ?, ?)').run(email, otpHash, expiresAt);
    
    console.log(`\n========================================`);
    console.log(`🔄 RESEND OTP for ${email}: ${otp}`);
    console.log(`⏳ Expires in 5 minutes`);
    console.log(`========================================\n`);

    res.json({ message: 'New OTP sent to your email/mobile' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/auth/me', authenticate, async (req: any, res) => {
  try {
    const user: any = db.prepare('SELECT id, name, email, role, is_active FROM users WHERE id = ?').get(req.user.id);
    if (!user || !user.is_active) {
      return res.status(403).json({ error: 'Account inactive or not found' });
    }
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- ADMIN ROUTES ---

app.get('/api/admin/employees', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const employees = db.prepare('SELECT id, name, email, role, is_active, created_at FROM users').all();
    res.json(employees);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/admin/employees', authenticate, authorize(['admin']), async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.prepare(
      'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)'
    ).run(name, email, hashedPassword, role);
    res.status(201).json({ message: 'Employee created successfully' });
  } catch (err: any) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/admin/employees/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { name, email, role, is_active } = req.body;
  const { id } = req.params;
  try {
    db.prepare(
      'UPDATE users SET name = ?, email = ?, role = ?, is_active = ? WHERE id = ?'
    ).run(name, email, role, is_active ? 1 : 0, id);
    res.json({ message: 'Employee updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/admin/employees/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('UPDATE users SET is_active = 0 WHERE id = ?').run(id);
    res.json({ message: 'Employee deactivated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/admin/employees/:id/reset-password', authenticate, authorize(['admin']), async (req, res) => {
  const { password } = req.body;
  const { id } = req.params;
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, id);
    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- PRODUCT MANAGEMENT (Admin) ---

app.post('/api/admin/products', authenticate, authorize(['admin']), async (req, res) => {
  const { name, category, gender_category, sub_category, size, age_group, description, price, stock, image_url } = req.body;
  try {
    db.prepare(
      'INSERT INTO products (name, category, gender_category, sub_category, size, age_group, description, price, stock, image_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(name, category, gender_category || 'Women', sub_category || null, size || 'Free Size', age_group || null, description, price, stock, image_url);
    productsCache.clear();
    res.status(201).json({ message: 'Product created successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/admin/products/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { name, category, gender_category, sub_category, size, age_group, description, price, stock, image_url } = req.body;
  const { id } = req.params;
  try {
    db.prepare(
      'UPDATE products SET name=?, category=?, gender_category=?, sub_category=?, size=?, age_group=?, description=?, price=?, stock=?, image_url=? WHERE id=?'
    ).run(name, category, gender_category || 'Women', sub_category || null, size || 'Free Size', age_group || null, description, price, stock, image_url, id);
    productsCache.clear();
    res.json({ message: 'Product updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/admin/products/:id', authenticate, authorize(['admin']), async (req, res) => {
  const { id } = req.params;
  try {
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    productsCache.clear();
    res.json({ message: 'Product deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STORE ROUTES (Public) ---

app.get('/api/products', async (req, res) => {
  try {
    const { gender, category, sub_category, size, age_group, search, min_price, max_price, occasion, full, page, limit } = req.query as Record<string, string>;

    // Check query cache
    const cacheKey = JSON.stringify(req.query);
    const cached = productsCache.get(cacheKey);
    if (cached) return res.json(cached);

    // Payload reduction: Select specific fields, omit large description field for card views
    const selectFields = full === 'true'
      ? '*'
      : 'id, name, category, gender_category, sub_category, size, age_group, price, stock, image_url, created_at';

    let sqlWhere = ' WHERE 1=1';
    const params: any[] = [];

    if (gender)       { sqlWhere += ' AND gender_category = ?';   params.push(gender); }
    if (category)     { sqlWhere += ' AND category = ?';          params.push(category); }
    if (sub_category) { sqlWhere += ' AND sub_category = ?';      params.push(sub_category); }
    if (size)         { sqlWhere += ' AND (size = ? OR size = \'Free Size\')'; params.push(size); }
    if (age_group)    { sqlWhere += ' AND age_group = ?';         params.push(age_group); }
    if (search)       { sqlWhere += ' AND name LIKE ?';           params.push(`%${search}%`); }
    if (min_price)    { sqlWhere += ' AND price >= ?';            params.push(Number(min_price)); }
    if (max_price)    { sqlWhere += ' AND price <= ?';            params.push(Number(max_price)); }
    if (occasion)     { sqlWhere += ' AND description LIKE ?';    params.push(`%${occasion}%`); }

    const orderSql = ' ORDER BY created_at DESC';

    let responseData: any;

    // Optional pagination support
    if (page) {
      const pNum = Math.max(1, Number(page));
      const lNum = Math.max(1, Number(limit || 12));
      const offset = (pNum - 1) * lNum;

      const countRow = db.prepare(`SELECT COUNT(*) as count FROM products${sqlWhere}`).get(...params) as { count: number };
      const total = countRow.count;
      const totalPages = Math.ceil(total / lNum);

      const paginatedSql = `SELECT ${selectFields} FROM products${sqlWhere}${orderSql} LIMIT ? OFFSET ?`;
      const products = db.prepare(paginatedSql).all(...params, lNum, offset);

      responseData = { products, total, page: pNum, limit: lNum, totalPages };
    } else {
      // Default to limiting output to 40 items if page is not explicitly requested, preventing crashes on catalog dump
      const plainSql = `SELECT ${selectFields} FROM products${sqlWhere}${orderSql} LIMIT 40`;
      responseData = db.prepare(plainSql).all(...params);
    }

    productsCache.set(cacheKey, responseData);
    res.json(responseData);
  } catch (err) {
    console.error('Failed to get products:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });
    res.json(product);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/orders', async (req: any, res) => {
  const { items, total, customer_name, customerName, phone } = req.body;
  const name = customer_name || customerName;

  let userId = null;
  let userName = name;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      userId = decoded.id;
      if (!name) userName = decoded.name;
    } catch (err) {
      // Ignore invalid token for public checkout
    }
  }

  if (!userName) {
    return res.status(400).json({ error: 'Customer name is required' });
  }

  try {
    const insert = db.prepare('INSERT INTO orders (user_id, customer_name, items, total, status) VALUES (?, ?, ?, ?, ?)');
    const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    const getStock = db.prepare('SELECT id, name, stock FROM products WHERE id = ?');
    
    let lowStockItems: any[] = [];
    let result: any;

    db.transaction(() => {
      result = insert.run(userId, userName, JSON.stringify(items), total, 'pending');
      for (const item of items) {
        updateStock.run(item.quantity, item.id);
        const product = getStock.get(item.id) as any;
        if (product && product.stock < 5) {
          lowStockItems.push(product);
        }
      }
    })();

    const orderId = result.lastInsertRowid;

    // Webhook 1: Order Confirmation (For WhatsApp/Email nodes in n8n)
    triggerN8n('order-confirmation', {
      orderId,
      customerName: userName,
      phone: phone || '+1234567890',
      total,
      items
    });

    // Webhook 2: Low Stock Alert
    if (lowStockItems.length > 0) {
      triggerN8n('low-stock-alert', { lowStockItems });
    }

    // Invalidate product list query cache since stocks have changed
    productsCache.clear();

    res.status(201).json({ success: true, orderId, message: 'Order placed! Confirmation sent via WhatsApp.' });
  } catch (error) {
    console.error('Failed to process order:', error);
    res.status(500).json({ error: 'Failed to process order' });
  }
});

// --- CUSTOMER ROUTES ---

app.get('/api/customer/orders', authenticate, authorize(['customer']), async (req: any, res) => {
  try {
    const orders: any = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(req.user.id);
    res.json(orders.map((o: any) => ({ ...o, items: JSON.parse(o.items) })));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- WISHLIST ROUTES ---

app.get('/api/wishlist', authenticate, async (req: any, res) => {
  try {
    const wishlist = db.prepare(`
      SELECT p.* FROM products p
      JOIN wishlist w ON p.id = w.product_id
      WHERE w.user_id = ?
      ORDER BY w.created_at DESC
    `).all(req.user.id);
    res.json(wishlist);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/api/wishlist', authenticate, async (req: any, res) => {
  const { product_id } = req.body;
  try {
    db.prepare('INSERT OR IGNORE INTO wishlist (user_id, product_id) VALUES (?, ?)').run(req.user.id, product_id);
    res.status(201).json({ message: 'Added to wishlist' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/api/wishlist/:productId', authenticate, async (req: any, res) => {
  try {
    db.prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?').run(req.user.id, req.params.productId);
    res.json({ message: 'Removed from wishlist' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- ORDER MANAGEMENT (Admin & Employee) ---

app.get('/api/orders', authenticate, authorize(['admin', 'employee']), async (req, res) => {
  try {
    const orders: any = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    res.json(orders.map((o: any) => ({ ...o, items: JSON.parse(o.items) })));
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/orders/:id', authenticate, authorize(['admin', 'employee']), async (req, res) => {
  try {
    const order: any = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ ...order, items: JSON.parse(order.items) });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.put('/api/orders/:id/status', authenticate, authorize(['admin', 'employee']), async (req, res) => {
  const { status } = req.body;
  const { id } = req.params;
  try {
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
    res.json({ message: 'Order status updated successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- STATS (Admin) ---

app.get('/api/admin/stats', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const employeeCount: any = db.prepare('SELECT COUNT(*) as count FROM users').get();
    const productCount: any = db.prepare('SELECT COUNT(*) as count FROM products').get();
    const orderCount: any = db.prepare('SELECT COUNT(*) as count FROM orders').get();
    res.json({
      employees: employeeCount.count,
      products: productCount.count,
      orders: orderCount.count
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// --- ML ANALYTICS (Admin) ---

app.get('/api/admin/analytics/segments', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const FLASK = process.env.FLASK_URL || 'http://localhost:5000';
    const flaskRes = await fetch(`${FLASK}/api/ai/analytics/segments`);
    if (!flaskRes.ok) throw new Error('Flask error');
    const data = await flaskRes.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch segment analytics' });
  }
});

app.get('/api/admin/analytics/forecast', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const FLASK = process.env.FLASK_URL || 'http://localhost:5000';
    const flaskRes = await fetch(`${FLASK}/api/ai/analytics/forecast`);
    if (!flaskRes.ok) throw new Error('Flask error');
    const data = await flaskRes.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch inventory forecast' });
  }
});

// --- SECURE FILE UPLOAD CONFIG (Multer) ---

// Memory storage for transient operations (image-search proxy → Flask)
const memoryStorage = multer.memoryStorage();
const uploadMemory = multer({
  storage: memoryStorage,
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB for search
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    allowedMimes.includes(file.mimetype) ? cb(null, true) : cb(new Error('Invalid file type.'));
  }
});

// Disk storage for permanent product images → /uploads/products/{category}/
const diskStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const category = (req.body.gender_category || 'women').toLowerCase();
    const allowed   = ['women', 'men', 'kids', 'accessories'];
    const safeCategory = allowed.includes(category) ? category : 'women';
    const dest = path.join(UPLOADS_ROOT, safeCategory);
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    cb(null, dest);
  },
  filename: (_req, file, cb) => {
    // Sanitize original name, append timestamp to prevent collisions
    const ext  = path.extname(file.originalname).toLowerCase();
    const base = path.basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .substring(0, 60);
    cb(null, `${base}_${Date.now()}${ext}`);
  }
});
const uploadDisk = multer({
  storage: diskStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB for product images
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedMimes.includes(file.mimetype)) {
      return cb(new Error('Invalid file type. Only JPG, PNG, and WEBP allowed.'));
    }
    // Check magic bytes later; for now accept
    cb(null, true);
  }
});

// Legacy alias used by older routes
const upload = uploadMemory;

// ─── MODULE 1: IMAGE FETCHING (Google Custom Search + eBay) ─────────────────
const imageFetchLimiter = rateLimit({ windowMs: 60_000, max: 30, message: { error: 'Too many image requests.' } });

// GET /api/images?query=Red+Bridal+Lehenga&count=9&source=google
app.get('/api/images', imageFetchLimiter, async (req, res) => {
  const query  = String(req.query.query  || '').trim();
  const count  = Math.min(Number(req.query.count  || 9), 20);
  const source = String(req.query.source || 'google');

  if (!query) return res.status(400).json({ error: 'Missing query parameter' });

  const unsplashFallback = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      url: `https://source.unsplash.com/400x500/?${encodeURIComponent(query)}&sig=${i}`,
      title: `${query} – Style ${i + 1}`,
      source: 'unsplash-fallback',
    }));

  try {
    if (source === 'google') {
      const KEY = process.env.GOOGLE_API_KEY;
      const CX  = process.env.GOOGLE_CSE_ID;
      if (!KEY || !CX) return res.json({ images: unsplashFallback(count), fallback: true });

      const r = await fetch(`https://www.googleapis.com/customsearch/v1?key=${KEY}&cx=${CX}&q=${encodeURIComponent(query)}&searchType=image&num=${count}&imgSize=large&safe=active`);
      if (!r.ok) throw new Error(`Google ${r.status}`);
      const d: any = await r.json();
      const images = (d.items || []).map((x: any) => ({ url: x.link, title: x.title, thumb: x.image?.thumbnailLink, source: 'google' }));

      // Cache first result back to DB
      if (images[0]) {
        const row: any = db.prepare('SELECT id FROM products WHERE name LIKE ? LIMIT 1').get(`%${query}%`);
        if (row) db.prepare('UPDATE products SET image_url = ? WHERE id = ?').run(images[0].url, row.id);
      }
      return res.json({ images });
    }

    if (source === 'ebay') {
      const KEY = process.env.EBAY_API_KEY;
      if (!KEY) return res.json({ images: [], fallback: true, message: 'EBAY_API_KEY not set' });
      const r = await fetch(`https://api.ebay.com/buy/browse/v1/item_summary/search?q=${encodeURIComponent(query)}&limit=${count}&filter=categoryIds:{11450}`, {
        headers: { Authorization: `Bearer ${KEY}` }
      });
      if (!r.ok) throw new Error(`eBay ${r.status}`);
      const d: any = await r.json();
      const images = (d.itemSummaries || []).filter((x: any) => x.image?.imageUrl)
        .map((x: any) => ({ url: x.image.imageUrl, title: x.title, price: x.price?.value, source: 'ebay' }));
      return res.json({ images });
    }

    return res.status(400).json({ error: 'source must be google or ebay' });
  } catch (err: any) {
    console.error('Image fetch error:', err.message);
    res.json({ images: unsplashFallback(count), fallback: true });
  }
});





// ─── PRODUCT IMAGE UPLOAD (Admin) ────────────────────────────────────────────
// POST /api/admin/products/upload-image
// Field: image (multipart), Body: gender_category (women|men|kids|accessories)
app.post('/api/admin/products/upload-image',
  authenticate,
  authorize(['admin']),
  (req: any, res: any, next: any) => {
    // Run disk uploader — gender_category must be in body before this runs
    uploadDisk.single('image')(req, res, (err) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Image exceeds 5MB limit' });
        return res.status(400).json({ error: err.message });
      }
      next();
    });
  },
  (req: any, res: any) => {
    if (!req.file) return res.status(400).json({ error: 'No image file received' });

    // Build the public URL path
    const relativePath = req.file.path
      .replace(process.cwd(), '')
      .replace(/\\/g, '/');  // normalize Windows backslashes

    return res.status(201).json({
      message: 'Image uploaded successfully',
      image_url: relativePath,       // e.g. /uploads/products/women/red_lehenga_1234.jpg
      filename:  req.file.filename,
      size:      req.file.size,
    });
  }
);

// ─── AI CHAT ─────────────────────────────────────────────────────────────────
app.post('/api/ai/chat', async (req, res) => {
  try {
    const { message } = req.body;
    
    // Fallback if API key is not configured or still a placeholder
    const isPlaceholder = !process.env.GEMINI_API_KEY || 
                         process.env.GEMINI_API_KEY.includes('REPLACE_WITH_YOUR') || 
                         process.env.GEMINI_API_KEY === 'MY_GEMINI_API_KEY';

    if (isPlaceholder) {
      const lower = message.toLowerCase();
      let reply = "Namaste! I am the Sanskriti AI Stylist (running in Mock Mode without an API key). How can I help you find the perfect outfit today?";
      
      if (lower.includes("hi") || lower.includes("hello")) {
        reply = "Namaste! Welcome to Sanskriti Boutique. Are you looking for something specific today, like a saree, lehenga, or suit?";
      } else if (lower.includes("wedding") || lower.includes("bridal") || lower.includes("lehenga")) {
        reply = "For weddings, our Red Bridal Lehenga collection is absolutely stunning! I recommend pairing it with traditional Kundan jewelry. Would you like to see our top bridal picks?";
      } else if (lower.includes("party") || lower.includes("suit")) {
        reply = "Our Pink Party Suits are perfect for celebrations. They are lightweight yet elegant. You might also like our Georgette Anarkali suits!";
      } else if (lower.includes("saree") || lower.includes("silk")) {
        reply = "A classic Banarasi Silk Saree is a timeless choice. We have a beautiful Blue Banarasi Saree in our new arrivals that offers a royal look. Shall I add it to your wishlist?";
      } else {
        reply = `That's a great question about "${message}". While I am in Mock Mode, I suggest browsing our "New Arrivals" section to see the latest trends!`;
      }
      
      return res.json({ reply });
    }
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: message,
      config: {
        systemInstruction: "You are an AI Personal Stylist for Sanskriti Boutique. You help customers find ethnic wear like sarees, lehengas, and suits. Be polite, helpful, and concise.",
      }
    });
    res.json({ reply: response.text });
  } catch (err) {
    console.error('AI Chat Error:', err);
    res.status(500).json({ error: 'Failed to generate AI response' });
  }
});


// ─── DELETE PRODUCT IMAGE (Admin) ────────────────────────────────────────────
// DELETE /api/admin/products/:id/image
app.delete('/api/admin/products/:id/image', authenticate, authorize(['admin']), (req: any, res: any) => {
  try {
    const product: any = db.prepare('SELECT image_url FROM products WHERE id = ?').get(req.params.id);
    if (!product) return res.status(404).json({ error: 'Product not found' });

    if (product.image_url && product.image_url.startsWith('/uploads/')) {
      const filePath = path.join(process.cwd(), product.image_url);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }

    db.prepare('UPDATE products SET image_url = NULL WHERE id = ?').run(req.params.id);
    productsCache.clear();
    return res.json({ message: 'Product image deleted' });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/ai/recommend', async (req, res) => {
  const { product_id, productId, description } = req.body;
  const pid = product_id || productId;

  // Try Flask recommendation API first (uses local TF-IDF + ResNet Cosine Similarity)
  if (pid) {
    try {
      const flaskUrl = `${process.env.FLASK_URL || 'http://localhost:5000'}/api/ai/recommend?product_id=${pid}`;
      const flaskRes = await fetch(flaskUrl);
      if (flaskRes.ok) {
        const data = await flaskRes.json();
        if (data.recommendations && data.recommendations.length > 0) {
          // Fetch details from SQLite for the recommended product IDs
          const recIds = data.recommendations.map((r: any) => r.id);
          const placeholders = recIds.map(() => '?').join(',');
          const products = db.prepare(`SELECT id, name, category, gender_category, price, stock, image_url, description FROM products WHERE id IN (${placeholders})`).all(...recIds);
          
          // Sort by similarity order
          const sorted = products.sort((a: any, b: any) => recIds.indexOf(a.id) - recIds.indexOf(b.id));
          return res.json({ recommendations: sorted });
        }
      }
    } catch (err) {
      console.warn('Flask recommendation failed, falling back to SQLite:', err);
    }
  }

  // SQLite DB Fallback (fast, non-blocking, no Gemini dependency)
  try {
    let query = 'SELECT id, name, category, gender_category, price, stock, image_url, description FROM products WHERE 1=1';
    const params: any[] = [];

    // If we have product details, match by category/gender
    let currentProduct: any = null;
    if (pid) {
      currentProduct = db.prepare('SELECT category, gender_category FROM products WHERE id = ?').get(pid);
      query += ' AND id != ?';
      params.push(pid);
    }

    if (currentProduct) {
      query += ' AND (category = ? OR gender_category = ?)';
      params.push(currentProduct.category, currentProduct.gender_category);
    } else if (description) {
      const keywords = description.split(' ').filter((w: string) => w.length > 3).slice(0, 3);
      if (keywords.length > 0) {
        query += ' AND (' + keywords.map(() => 'description LIKE ?').join(' OR ') + ')';
        keywords.forEach((k: string) => params.push(`%${k}%`));
      }
    }

    query += ' ORDER BY stock DESC LIMIT 3';
    const recommendations = db.prepare(query).all(...params);
    res.json({ recommendations });
  } catch (fallbackErr) {
    console.error('All recommendation options failed:', fallbackErr);
    res.status(500).json({ error: 'Failed to fetch recommendations' });
  }
});

app.post('/api/ai/image-search', async (req, res) => {
  try {
    const { imageBase64 } = req.body;
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      return res.status(400).json({ error: 'Valid image string required' });
    }

    // Security: Validate file type and size (max payload approx 5MB)
    // base64 size is approx (characters * 3) / 4
    const sizeInBytes = (imageBase64.length * 3) / 4;
    if (sizeInBytes > 5 * 1024 * 1024) {
      return res.status(413).json({ error: 'Image size exceeds 5MB limit' });
    }

    // Security: Ensure the image is JPEG, PNG, or WEBP
    const mimeMatch = imageBase64.match(/^data:image\/(jpeg|png|webp);base64,/);
    if (!mimeMatch) {
      return res.status(415).json({ error: 'Unsupported media type. Only JPG, PNG, and WEBP are allowed.' });
    }

    const mimeType = `image/${mimeMatch[1]}`;
    const base64Data = imageBase64.split(',')[1];

    const buffer = Buffer.from(base64Data, 'base64');
    const formData = new FormData();
    formData.append('image', new Blob([buffer], { type: mimeType }), 'upload.jpg');

    const FLASK_API_KEY = process.env.FLASK_API_KEY || 'super-secret-key';
    const mlRes = await fetch('http://127.0.0.1:5001/api/ml/image-search', { 
       method: 'POST',
       body: formData,
       headers: {
         'Authorization': `Bearer ${FLASK_API_KEY}`
       }
    });
    
    if (!mlRes.ok) {
       let errorMsg = `Flask API error: ${mlRes.status}`;
       try {
         const errorData = await mlRes.json();
         if (errorData.error) errorMsg = errorData.error;
       } catch (e) {}
       return res.status(mlRes.status).json({ error: errorMsg });
    }
    
    const mlData = await mlRes.json();
    
    if (mlData.matches && mlData.matches.length > 0) {
      const imageUrls = mlData.matches.map((m: any) => m.image_url);
      const normalizedPaths = imageUrls.map((url: string) => {
        return url.replace(/\\/g, '/').replace(/^\//, '');
      });
      const likeConditions = normalizedPaths.map(() => `REPLACE(image_url, '\\', '/') LIKE '%' || ?`).join(' OR ');
      const recommendedProducts: any = db.prepare(`SELECT * FROM products WHERE ${likeConditions}`).all(...normalizedPaths);
      
      // Sort by similarity score (which is the order in imageUrls)
      const sortedRecommendations = recommendedProducts.sort((a: any, b: any) => {
          const aPath = a.image_url.replace(/\\/g, '/').replace(/^\//, '');
          const bPath = b.image_url.replace(/\\/g, '/').replace(/^\//, '');
          const aIdx = normalizedPaths.findIndex((p: string) => aPath.endsWith(p) || p.endsWith(aPath));
          const bIdx = normalizedPaths.findIndex((p: string) => bPath.endsWith(p) || p.endsWith(bPath));
          return aIdx - bIdx;
      });

      let genderCategory = 'Women';
      if (sortedRecommendations.length > 0) {
         genderCategory = sortedRecommendations[0].gender_category || 'Women';
      }
      
      res.json({ genderCategory, recommendations: sortedRecommendations });
    } else {
      res.json({ genderCategory: 'Women', recommendations: [] });
    }

  } catch (err: any) {
    console.error('AI Image Search Error:', err);
    res.status(500).json({ error: err.message || 'Failed to search by image' });
  }
});

// ─── N8N Webhook Integration & Order Management ──────────────────────────────

// Helper to safely trigger n8n webhooks without blocking the main thread
const triggerN8n = async (webhookName: string, payload: any) => {
  const N8N_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook';
  try {
    // We intentionally don't await this so it doesn't slow down the Express response
    fetch(`${N8N_URL}/${webhookName}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => { /* silent fail for n8n dev environment */ });
    console.log(`✅ n8n Webhook Payload Queued: ${webhookName}`);
  } catch (err) {
    console.error(`❌ n8n Webhook Failed (${webhookName}):`, err);
  }
};

// 1 & 2: Order Confirmation & Low Stock Alert - Integrated into the main /api/orders route above.

// 3: Daily Sales Report (n8n CRON calls this every midnight to send to Admin WhatsApp)
app.get('/api/reports/daily-sales', async (req, res) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const sales = db.prepare("SELECT * FROM orders WHERE date(created_at) = date('now')").all() as any[];
    
    const totalRevenue = sales.reduce((sum, order) => sum + order.total, 0);
    const totalOrders = sales.length;

    res.json({ date: today, totalOrders, totalRevenue, sales });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// 4: WhatsApp Customer Support Reply (n8n Webhook calls this when a user texts the WhatsApp bot "Track order #123")
app.get('/api/n8n/orders/:id', async (req, res) => {
  try {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json({ success: true, order });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch order details' });
  }
});

// Vite Middleware & Static Serving
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      configFile: false,
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          '@': path.resolve(process.cwd(), '.'),
        },
      },
      define: {
        'process.env.GEMINI_API_KEY': JSON.stringify(process.env.GEMINI_API_KEY || ""),
      },
      server: { 
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
