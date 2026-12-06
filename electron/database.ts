import { app } from 'electron'
import initSqlJs from 'sql.js'
import type { Database as SqlJsDatabase, SqlValue } from 'sql.js'
import bcrypt from 'bcryptjs'
import { join } from 'node:path'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import type {
  BusinessSettings,
  CheckoutInput,
  CheckoutResult,
  Customer,
  DashboardData,
  InventoryBatch,
  InventoryMovement,
  Product,
  Sale,
  SaleLine,
  Supplier,
  User,
} from '../src/types'

type ProductRow = {
  id: number; name: string; sku: string; category: string; brand: string
  purchase_price: number; wholesale_price: number; retail_price: number; mrp: number
  quantity: number; unit: string; gst_rate: number; barcode: string
  supplier: string; reorder_level: number; image: string | null
}

type SaleRow = {
  id: number; invoice_number: string; customer_name: string; created_at: string
  subtotal: number; discount: number; cgst: number; sgst: number; igst: number
  total: number; payment_method: Sale['paymentMethod']; payment_status: Sale['paymentStatus']
  cashier_name: string; item_count: number
}

const demoProducts = [
  ['India Gate Basmati Rice 5kg', 'RICE-001', 'Staples', 'India Gate', 425, 480, 525, 599, 84, 'bag', 5, '8901725110012', 12],
  ['Fortune Chakki Atta 10kg', 'ATTA-002', 'Staples', 'Fortune', 355, 390, 425, 475, 62, 'bag', 5, '8906007910029', 10],
  ['Tata Salt 1kg', 'SALT-003', 'Staples', 'Tata', 18, 21, 24, 28, 240, 'pack', 5, '8904043900030', 40],
  ['Madhur Sugar 5kg', 'SUGR-004', 'Staples', 'Madhur', 205, 225, 245, 275, 97, 'bag', 5, '8901725120042', 15],
  ['Fortune Sunflower Oil 1L', 'OIL-005', 'Cooking Oil', 'Fortune', 112, 121, 132, 145, 118, 'bottle', 5, '8906007910050', 20],
  ['Amul Gold Milk 1L', 'DAIR-006', 'Dairy', 'Amul', 63, 67, 72, 76, 48, 'pack', 5, '8901262010067', 12],
  ['Amul Butter 500g', 'DAIR-007', 'Dairy', 'Amul', 242, 260, 275, 290, 36, 'pack', 12, '8901262010074', 8],
  ['Maggi 2-Minute Noodles 70g', 'SNCK-008', 'Snacks', 'Nestle', 12, 13, 14, 15, 360, 'pack', 12, '8901058800080', 60],
  ['Parle-G Biscuits 800g', 'BISC-009', 'Biscuits', 'Parle', 68, 74, 80, 90, 130, 'pack', 18, '8901719100098', 24],
  ['Britannia Good Day 200g', 'BISC-010', 'Biscuits', 'Britannia', 27, 30, 33, 35, 185, 'pack', 18, '8901063100100', 30],
  ['Sunfeast Dark Fantasy 300g', 'BISC-011', 'Biscuits', 'ITC', 78, 85, 92, 100, 54, 'pack', 18, '8901725110111', 12],
  ['Haldiram Aloo Bhujia 400g', 'SNCK-012', 'Snacks', 'Haldiram', 82, 90, 98, 110, 67, 'pack', 12, '8904063200125', 12],
  ['Tata Tea Gold 500g', 'TEA-013', 'Beverages', 'Tata', 230, 250, 275, 300, 41, 'pack', 5, '8901050000137', 8],
  ['Nescafe Classic 100g', 'BEV-014', 'Beverages', 'Nestle', 285, 310, 340, 365, 27, 'jar', 18, '8901057500144', 6],
  ['Coca-Cola 750ml', 'BEV-015', 'Beverages', 'Coca-Cola', 32, 36, 40, 45, 92, 'bottle', 28, '8901764000151', 18],
  ['Thums Up 2L', 'BEV-016', 'Beverages', 'Coca-Cola', 77, 84, 92, 100, 24, 'bottle', 28, '8901764000168', 8],
  ['Bisleri Water 1L', 'BEV-017', 'Beverages', 'Bisleri', 15, 17, 20, 20, 210, 'bottle', 18, '8906017290175', 36],
  ['Dove Beauty Bar 100g', 'SOAP-018', 'Personal Care', 'Dove', 48, 53, 58, 65, 75, 'bar', 18, '8901030910182', 15],
  ['Lifebuoy Total Soap 125g', 'SOAP-019', 'Personal Care', 'Lifebuoy', 28, 31, 35, 38, 140, 'bar', 18, '8901030810199', 24],
  ['Lux Soft Glow Soap 100g', 'SOAP-020', 'Personal Care', 'Lux', 25, 28, 32, 35, 112, 'bar', 18, '8901030710205', 20],
  ['Surf Excel Easy Wash 1kg', 'HOME-021', 'Home Care', 'Surf Excel', 142, 155, 170, 185, 49, 'pack', 18, '8901030620214', 10],
  ['Vim Dishwash Bar 300g', 'HOME-022', 'Home Care', 'Vim', 22, 25, 28, 30, 96, 'bar', 18, '8901030520223', 18],
  ['Colgate Strong Teeth 200g', 'CARE-023', 'Personal Care', 'Colgate', 92, 102, 112, 125, 68, 'tube', 18, '8901314020231', 12],
  ['Clinic Plus Shampoo 340ml', 'CARE-024', 'Personal Care', 'Clinic Plus', 132, 145, 160, 175, 31, 'bottle', 18, '8901030420248', 6],
  ['Head & Shoulders 340ml', 'CARE-025', 'Personal Care', 'P&G', 255, 280, 305, 330, 18, 'bottle', 18, '8901014020255', 5],
  ['Fogg Scent Impressio 100ml', 'PERF-026', 'Personal Care', 'Fogg', 245, 270, 295, 325, 14, 'bottle', 18, '8901304020262', 4],
  ['Kissan Mixed Fruit Jam 500g', 'FOOD-027', 'Packaged Food', 'Kissan', 105, 115, 128, 140, 38, 'jar', 12, '8901030320279', 8],
  ['Kelloggs Corn Flakes 500g', 'FOOD-028', 'Packaged Food', 'Kelloggs', 175, 192, 210, 230, 22, 'box', 18, '8901493020286', 5],
  ['Hersheys Cocoa Syrup 200g', 'FOOD-029', 'Packaged Food', 'Hersheys', 95, 105, 115, 125, 29, 'bottle', 18, '8901493020293', 6],
  ['Red Label Natural Care 250g', 'TEA-030', 'Beverages', 'Brooke Bond', 125, 138, 150, 165, 44, 'pack', 5, '8901030220309', 8],
  ['Aashirvaad Salt 1kg', 'SALT-031', 'Staples', 'Aashirvaad', 19, 22, 25, 28, 156, 'pack', 5, '8901725120318', 25],
  ['Patanjali Mustard Oil 1L', 'OIL-032', 'Cooking Oil', 'Patanjali', 142, 155, 170, 185, 33, 'bottle', 5, '8904109420325', 8],
  ['Dettol Antiseptic Liquid 500ml', 'CARE-033', 'Personal Care', 'Dettol', 152, 168, 185, 200, 21, 'bottle', 18, '8901393020332', 5],
  ['Cadbury Dairy Milk 150g', 'CHOC-034', 'Confectionery', 'Cadbury', 82, 90, 99, 110, 48, 'bar', 18, '8901234020349', 10],
  ['Paper Boat Aamras 200ml', 'BEV-035', 'Beverages', 'Paper Boat', 28, 31, 35, 40, 61, 'pack', 12, '8906013020356', 12],
  ['MTR Ready to Eat Rajma 300g', 'FOOD-036', 'Packaged Food', 'MTR', 78, 86, 95, 105, 26, 'pack', 12, '8901043020363', 6],
]

const defaultSettings: BusinessSettings = {
  businessName: 'StockMart Wholesale & Supermarket',
  address: 'Market Road, Bengaluru, Karnataka',
  gstin: '29AABCS1234F1Z5',
  phone: '+91 98765 43210',
  stateCode: '29',
  taxMode: 'intra',
  demoMode: true,
  labelWidth: 50,
  labelHeight: 30,
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id, name: row.name, sku: row.sku, category: row.category, brand: row.brand,
    purchasePrice: row.purchase_price, wholesalePrice: row.wholesale_price,
    retailPrice: row.retail_price, mrp: row.mrp, quantity: row.quantity,
    unit: row.unit, gstRate: row.gst_rate, barcode: row.barcode, supplier: row.supplier,
    reorderLevel: row.reorder_level, image: row.image,
  }
}

function mapSale(row: SaleRow): Sale {
  return {
    id: row.id, invoiceNumber: row.invoice_number, customerName: row.customer_name,
    createdAt: row.created_at, subtotal: row.subtotal, discount: row.discount,
    cgst: row.cgst, sgst: row.sgst, igst: row.igst, total: row.total,
    paymentMethod: row.payment_method, paymentStatus: row.payment_status,
    cashierName: row.cashier_name, itemCount: row.item_count,
  }
}

class PersistentSqlite {
  private transactionDepth = 0

  constructor(private readonly database: SqlJsDatabase, private readonly path: string) {}

  prepare(sql: string) {
    return {
      get: <T = unknown>(...parameters: SqlValue[]): T | undefined => {
        const statement = this.database.prepare(sql)
        try {
          if (parameters.length) statement.bind(parameters)
          return statement.step() ? statement.getAsObject() as T : undefined
        } finally {
          statement.free()
        }
      },
      all: <T = unknown>(...parameters: SqlValue[]): T[] => {
        const statement = this.database.prepare(sql)
        const rows: T[] = []
        try {
          if (parameters.length) statement.bind(parameters)
          while (statement.step()) rows.push(statement.getAsObject() as T)
          return rows
        } finally {
          statement.free()
        }
      },
      run: (...parameters: SqlValue[]) => {
        this.database.run(sql, parameters.length ? parameters : undefined)
        const changes = this.database.getRowsModified()
        const lastInsertRowid = Number(this.database.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0] ?? 0)
        this.persist()
        return { changes, lastInsertRowid }
      },
    }
  }

  exec(sql: string) {
    this.database.exec(sql)
    this.persist()
  }

  pragma(sql: string) {
    return this.prepare(`PRAGMA ${sql}`).all()
  }

  transaction<TArgs extends unknown[], TResult>(callback: (...args: TArgs) => TResult) {
    return ((...args: TArgs): TResult => {
      const outermost = this.transactionDepth === 0
      if (outermost) this.database.run('BEGIN')
      this.transactionDepth += 1
      let result: TResult
      try {
        result = callback(...args)
        if (outermost) this.database.run('COMMIT')
      } catch (error) {
        this.transactionDepth -= 1
        if (outermost) this.database.run('ROLLBACK')
        throw error
      }
      this.transactionDepth -= 1
      if (outermost) this.persist()
      return result
    }) as (...args: TArgs) => TResult
  }

  export() {
    return this.database.export()
  }

  private persist() {
    if (this.transactionDepth > 0 || this.path === ':memory:') return
    const temporaryPath = `${this.path}.${process.pid}.tmp`
    writeFileSync(temporaryPath, this.database.export())
    renameSync(temporaryPath, this.path)
  }

  close() {
    this.database.close()
  }
}

export class PosDatabase {
  private db: PersistentSqlite
  private readonly dbPath: string

  private constructor(databasePath: string, database: SqlJsDatabase) {
    this.dbPath = databasePath
    this.db = new PersistentSqlite(database, databasePath)
    this.migrate()
    this.seed()
  }

  static async create(databasePath?: string) {
    const path = databasePath ?? join(app.getPath('userData'), 'stockmart.sqlite')
    const wasmPath = join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm')
    const SQL = await initSqlJs({ locateFile: () => wasmPath })
    const database = existsSync(path) ? new SQL.Database(readFileSync(path)) : new SQL.Database()
    database.run('PRAGMA foreign_keys = ON')
    return new PosDatabase(path, database)
  }

  private migrate() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','cashier')),
        active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, sku TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
        brand TEXT NOT NULL DEFAULT '', purchase_price REAL NOT NULL DEFAULT 0,
        wholesale_price REAL NOT NULL DEFAULT 0, retail_price REAL NOT NULL DEFAULT 0, mrp REAL NOT NULL DEFAULT 0,
        quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity >= 0), unit TEXT NOT NULL DEFAULT 'unit',
        gst_rate REAL NOT NULL DEFAULT 0, barcode TEXT UNIQUE, supplier TEXT NOT NULL DEFAULT '',
        reorder_level INTEGER NOT NULL DEFAULT 10, image TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE TABLE IF NOT EXISTS suppliers (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, contact TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', gstin TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', gstin TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY, transaction_id TEXT NOT NULL UNIQUE, invoice_number TEXT NOT NULL UNIQUE,
        customer_name TEXT NOT NULL DEFAULT 'Walk-in customer', user_id INTEGER NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')), subtotal REAL NOT NULL,
        discount REAL NOT NULL, cgst REAL NOT NULL, sgst REAL NOT NULL, igst REAL NOT NULL,
        total REAL NOT NULL, payment_method TEXT NOT NULL CHECK(payment_method IN ('cash','upi','card')),
        payment_status TEXT NOT NULL CHECK(payment_status IN ('simulated','recorded')), item_count INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY, sale_id INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
        product_id INTEGER NOT NULL REFERENCES products(id), product_name TEXT NOT NULL,
        sku TEXT NOT NULL, quantity INTEGER NOT NULL, unit_price REAL NOT NULL,
        gst_rate REAL NOT NULL, line_total REAL NOT NULL, cost_price REAL NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS inventory_movements (
        id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
        type TEXT NOT NULL, quantity INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '',
        user_id INTEGER NOT NULL REFERENCES users(id), created_at TEXT NOT NULL DEFAULT (datetime('now','localtime')),
        batch_code TEXT NOT NULL DEFAULT '', expiry_date TEXT
      );
      CREATE TABLE IF NOT EXISTS inventory_batches (
        id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id),
        batch_code TEXT NOT NULL, expiry_date TEXT, quantity INTEGER NOT NULL CHECK(quantity >= 0),
        UNIQUE(product_id, batch_code)
      );
      CREATE TABLE IF NOT EXISTS held_bills (
        id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS activity_log (
        id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),
        action TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now','localtime'))
      );
      CREATE INDEX IF NOT EXISTS idx_sales_created_at ON sales(created_at);
      CREATE INDEX IF NOT EXISTS idx_movements_created_at ON inventory_movements(created_at);
    `)
    if (!this.db.prepare('SELECT version FROM schema_migrations WHERE version = 1').get()) {
      this.db.prepare("INSERT INTO schema_migrations(version, applied_at) VALUES (1, datetime('now','localtime'))").run()
    }
    if (!this.db.prepare('SELECT version FROM schema_migrations WHERE version = 2').get()) {
      const columns = this.db.pragma('table_info(sale_items)') as { name: string }[]
      if (!columns.some((column) => column.name === 'cost_price')) {
        this.db.exec('ALTER TABLE sale_items ADD COLUMN cost_price REAL NOT NULL DEFAULT 0')
      }
      this.db.prepare("INSERT INTO schema_migrations(version, applied_at) VALUES (2, datetime('now','localtime'))").run()
    }
    if (!this.db.prepare('SELECT version FROM schema_migrations WHERE version = 3').get()) {
      const columns = this.db.pragma('table_info(inventory_movements)') as { name: string }[]
      if (!columns.some((column) => column.name === 'batch_code')) this.db.exec("ALTER TABLE inventory_movements ADD COLUMN batch_code TEXT NOT NULL DEFAULT ''")
      if (!columns.some((column) => column.name === 'expiry_date')) this.db.exec('ALTER TABLE inventory_movements ADD COLUMN expiry_date TEXT')
      this.db.prepare("INSERT INTO schema_migrations(version, applied_at) VALUES (3, datetime('now','localtime'))").run()
    }
  }

  private seed() {
    const seed = this.db.transaction(() => {
      if (!this.db.prepare('SELECT id FROM users LIMIT 1').get()) {
        this.db.prepare('INSERT INTO users(name, username, password_hash, role) VALUES (?, ?, ?, ?)').run('Store Admin', 'admin', bcrypt.hashSync('admin123', 10), 'admin')
        this.db.prepare('INSERT INTO users(name, username, password_hash, role) VALUES (?, ?, ?, ?)').run('Demo Cashier', 'cashier', bcrypt.hashSync('cash1234', 10), 'cashier')
      }
      if (!this.db.prepare('SELECT id FROM products LIMIT 1').get()) {
        const insert = this.db.prepare(`INSERT INTO products
          (name, sku, category, brand, purchase_price, wholesale_price, retail_price, mrp, quantity, unit, gst_rate, barcode, reorder_level, supplier)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Metro Wholesale Distributors')`)
        for (const [name, sku, category, brand, purchase, wholesale, retail, mrp, quantity, unit, gst, barcode, reorder] of demoProducts) {
          insert.run(name, sku, category, brand, purchase, wholesale, retail, mrp, quantity, unit, gst, barcode, reorder)
        }
      }
      if (!this.db.prepare('SELECT key FROM settings LIMIT 1').get()) {
        const insert = this.db.prepare('INSERT INTO settings(key, value) VALUES (?, ?)')
        for (const [key, value] of Object.entries(defaultSettings)) insert.run(key, String(value))
      }
      if (!this.db.prepare('SELECT id FROM suppliers LIMIT 1').get()) {
        this.db.prepare('INSERT INTO suppliers(name, contact, email, address, gstin) VALUES (?, ?, ?, ?, ?)').run('Metro Wholesale Distributors', '+91 98760 12345', 'orders@metrowholesale.in', 'Yeshwanthpur, Bengaluru', '29AABCM1234D1Z2')
      }
      if (!this.db.prepare('SELECT id FROM customers LIMIT 1').get()) {
        this.db.prepare('INSERT INTO customers(name, phone, email, address, gstin) VALUES (?, ?, ?, ?, ?)').run('Fresh Basket Stores', '+91 98450 12345', 'accounts@freshbasket.in', 'Indiranagar, Bengaluru', '29AABCF1234E1Z6')
      }
    })
    seed()
  }

  login(username: string, password: string): User {
    const row = this.db.prepare('SELECT id, name, username, password_hash, role FROM users WHERE username = ? AND active = 1').get(username) as
      { id: number; name: string; username: string; password_hash: string; role: User['role'] } | undefined
    if (!row || !bcrypt.compareSync(password, row.password_hash)) throw new Error('Invalid username or password')
    this.db.prepare('INSERT INTO activity_log(user_id, action) VALUES (?, ?)').run(row.id, 'Signed in')
    return { id: row.id, name: row.name, username: row.username, role: row.role }
  }

  dashboard(): DashboardData {
    const today = this.db.prepare(`SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS revenue FROM sales
      WHERE date(created_at) = date('now','localtime')`).get() as { count: number; revenue: number }
    const inventory = this.db.prepare(`SELECT COUNT(*) AS products, COALESCE(SUM(quantity), 0) AS units,
      SUM(CASE WHEN quantity <= reorder_level THEN 1 ELSE 0 END) AS low FROM products`).get() as
      { products: number; units: number; low: number }
    const lowStockProducts = this.db.prepare(`SELECT id,name,sku,quantity,reorder_level AS reorderLevel
      FROM products WHERE quantity<=reorder_level ORDER BY quantity,reorder_level DESC LIMIT 6`).all() as DashboardData['lowStockProducts']
    const recent = this.db.prepare(`SELECT s.*, u.name AS cashier_name FROM sales s JOIN users u ON u.id=s.user_id
      ORDER BY s.id DESC LIMIT 8`).all() as SaleRow[]
    const daily = this.db.prepare(`SELECT strftime('%w', created_at) AS weekday, SUM(total) AS sales
      FROM sales WHERE date(created_at) >= date('now','localtime','-6 days')
      GROUP BY date(created_at) ORDER BY date(created_at)`).all() as { weekday: string; sales: number }[]
    const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    const dailySales = Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setDate(date.getDate() - (6 - index))
      const weekday = date.getDay()
      const match = daily.find((row) => Number(row.weekday) === weekday)
      return { label: weekdayLabels[weekday], sales: Number(match?.sales ?? 0) }
    })
    const monthly = this.db.prepare(`SELECT strftime('%Y-%m', created_at) AS month, SUM(total) AS sales
      FROM sales WHERE date(created_at) >= date('now','localtime','-5 months','start of month')
      GROUP BY month ORDER BY month`).all() as { month: string; sales: number }[]
    const monthlySales = Array.from({ length: 6 }, (_, index) => {
      const date = new Date()
      date.setDate(1)
      date.setMonth(date.getMonth() - (5 - index))
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
      return { label: date.toLocaleString('en-IN', { month: 'short' }), sales: Number(monthly.find((row) => row.month === key)?.sales ?? 0) }
    })
    const topProducts = this.db.prepare(`SELECT product_name AS name, SUM(quantity) AS quantity, SUM(line_total) AS revenue
      FROM sale_items GROUP BY product_id ORDER BY quantity DESC LIMIT 5`).all() as DashboardData['topProducts']
    const profit = this.db.prepare(`SELECT
      COALESCE(SUM(CASE WHEN date(s.created_at)=date('now','localtime') THEN
        si.quantity * (si.unit_price-si.cost_price) - CASE WHEN s.subtotal > 0 THEN s.discount * (si.quantity*si.unit_price/s.subtotal) ELSE 0 END
        ELSE 0 END), 0) AS today,
      COALESCE(SUM(si.quantity * (si.unit_price-si.cost_price) -
        CASE WHEN s.subtotal > 0 THEN s.discount * (si.quantity*si.unit_price/s.subtotal) ELSE 0 END), 0) AS total
      FROM sale_items si JOIN sales s ON s.id=si.sale_id`).get() as { today: number; total: number }
    return {
      todaySales: today.count, todayRevenue: today.revenue, totalProducts: inventory.products,
      stockUnits: inventory.units, lowStockCount: inventory.low ?? 0, lowStockProducts,
      profitToday: roundMoney(profit.today), profitTotal: roundMoney(profit.total), recentSales: recent.map(mapSale),
      dailySales, monthlySales, topProducts,
    }
  }

  products(search = ''): Product[] {
    const pattern = `%${search.trim()}%`
    return (this.db.prepare(`SELECT * FROM products WHERE name LIKE ? OR sku LIKE ? OR category LIKE ? OR barcode LIKE ?
      ORDER BY name`).all(pattern, pattern, pattern, pattern) as ProductRow[]).map(mapProduct)
  }

  saveProduct(input: Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>, userId: number): Product {
    const save = this.db.transaction(() => {
      const previous = input.id
        ? this.db.prepare('SELECT id,quantity FROM products WHERE id=?').get(input.id) as { id: number; quantity: number } | undefined
        : undefined
      let barcode = input.barcode?.trim() || ''
      if (!barcode) {
        do {
          barcode = `SM${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 7).toUpperCase()}`
        } while (this.db.prepare('SELECT id FROM products WHERE barcode=? AND id != ?').get(barcode, input.id ?? -1))
      }
      const quantity = input.quantity ?? 0
      const values = [
        input.name.trim(), input.sku.trim(), input.category.trim(), input.brand ?? '',
        input.purchasePrice ?? 0, input.wholesalePrice ?? 0, input.retailPrice ?? 0, input.mrp ?? 0,
        quantity, input.unit ?? 'unit', input.gstRate ?? 0, barcode,
        input.supplier ?? '', input.reorderLevel ?? 10, input.image ?? null,
      ]
      if (previous) {
        this.db.prepare(`UPDATE products SET name=?, sku=?, category=?, brand=?, purchase_price=?, wholesale_price=?,
          retail_price=?, mrp=?, quantity=?, unit=?, gst_rate=?, barcode=?, supplier=?, reorder_level=?, image=? WHERE id=?`)
          .run(...values, previous.id)
      } else {
        this.db.prepare(`INSERT INTO products(name,sku,category,brand,purchase_price,wholesale_price,retail_price,mrp,quantity,unit,gst_rate,barcode,supplier,reorder_level,image)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...values)
      }
      const saved = mapProduct(this.db.prepare('SELECT * FROM products WHERE sku=?').get(input.sku.trim()) as ProductRow)
      const previousQuantity = previous?.quantity ?? 0
      const difference = quantity - previousQuantity
      if (!previous || difference !== 0) {
        const type = difference >= 0 ? 'stock-in' : 'stock-out'
        const moved = previous ? Math.abs(difference) : quantity
        if (previous && difference < 0) this.consumeBatches(saved.id, moved)
        if (moved > 0) this.db.prepare('INSERT INTO inventory_movements(product_id,type,quantity,note,user_id) VALUES(?,?,?,?,?)')
          .run(saved.id, type, moved, previous ? 'Quantity changed in product details' : 'Opening stock', userId)
      }
      this.db.prepare('INSERT INTO activity_log(user_id,action) VALUES(?,?)').run(userId, `${previous ? 'Updated' : 'Added'} product ${saved.sku}`)
      return saved
    })
    return save()
  }

  saveProducts(inputs: (Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>)[], userId: number) {
    const saveBatch = this.db.transaction((rows: Array<Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>>) => {
      for (const input of rows) this.saveProduct(input, userId)
      return rows.length
    })
    return saveBatch(inputs)
  }

  deleteProduct(id: number) {
    const used = this.db.prepare('SELECT id FROM sale_items WHERE product_id=? LIMIT 1').get(id)
    if (used) throw new Error('Products with sales history cannot be deleted. Set the stock to zero instead.')
    this.db.prepare('DELETE FROM products WHERE id=?').run(id)
  }

  checkout(input: CheckoutInput): CheckoutResult {
    const execute = this.db.transaction(() => {
      const cashier = this.db.prepare('SELECT name FROM users WHERE id=? AND active=1').get(input.userId) as { name: string } | undefined
      if (!cashier) throw new Error('Your session is no longer valid. Sign in again.')
      if (!input.items.length) throw new Error('Add at least one product before checkout.')
      const normalized: SaleLine[] = input.items.map((item) => {
        if (!Number.isInteger(item.quantity) || item.quantity <= 0) throw new Error('Item quantities must be positive whole numbers.')
        const row = this.db.prepare('SELECT * FROM products WHERE id=?').get(item.productId) as ProductRow | undefined
        if (!row) throw new Error(`Product "${item.name}" is no longer available.`)
        if (row.quantity < item.quantity) throw new Error(`Only ${row.quantity} ${row.unit}(s) of ${row.name} are in stock.`)
        return {
          productId: row.id, name: row.name, sku: row.sku, quantity: item.quantity,
          unitPrice: input.saleMode === 'wholesale' ? row.wholesale_price : row.retail_price,
          gstRate: row.gst_rate,
        }
      })
      const subtotal = roundMoney(normalized.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0))
      if (!Number.isFinite(input.discount) || input.discount < 0 || input.discount > subtotal) throw new Error('Discount must be between zero and the subtotal.')
      const discount = roundMoney(input.discount)
      const taxes = roundMoney(normalized.reduce((sum, item) => {
        const gross = item.quantity * item.unitPrice
        const itemDiscount = subtotal ? discount * gross / subtotal : 0
        return sum + (gross - itemDiscount) * item.gstRate / 100
      }, 0))
      const settings = this.settings()
      const cgst = settings.taxMode === 'intra' ? roundMoney(taxes / 2) : 0
      const sgst = settings.taxMode === 'intra' ? roundMoney(taxes - cgst) : 0
      const igst = settings.taxMode === 'inter' ? taxes : 0
      const total = roundMoney(subtotal - discount + cgst + sgst + igst)
      const now = new Date()
      const day = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
      const count = this.db.prepare(`SELECT COUNT(*) AS count FROM sales WHERE invoice_number LIKE ?`).get(`SM-${day}-%`) as { count: number }
      const invoiceNumber = `SM-${day}-${String(count.count + 1).padStart(4, '0')}`
      const paymentStatus = settings.demoMode ? 'simulated' : 'recorded'
      const result = this.db.prepare(`INSERT INTO sales(transaction_id,invoice_number,customer_name,user_id,subtotal,discount,cgst,sgst,igst,total,payment_method,payment_status,item_count)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
        input.transactionId, invoiceNumber, input.customerName.trim() || 'Walk-in customer', input.userId,
        subtotal, discount, cgst, sgst, igst, total, input.paymentMethod, paymentStatus,
        normalized.reduce((sum, item) => sum + item.quantity, 0),
      )
      const saleId = Number(result.lastInsertRowid)
      const lineInsert = this.db.prepare(`INSERT INTO sale_items(sale_id,product_id,product_name,sku,quantity,unit_price,gst_rate,line_total,cost_price)
        VALUES(?,?,?,?,?,?,?,?,?)`)
      const cost = this.db.prepare('SELECT purchase_price FROM products WHERE id=?')
      const stockUpdate = this.db.prepare('UPDATE products SET quantity=quantity-? WHERE id=? AND quantity>=?')
      const movement = this.db.prepare('INSERT INTO inventory_movements(product_id,type,quantity,note,user_id) VALUES(?,?,?,?,?)')
      for (const item of normalized) {
        const purchasePrice = (cost.get(item.productId) as { purchase_price: number }).purchase_price
        lineInsert.run(saleId, item.productId, item.name, item.sku, item.quantity, item.unitPrice, item.gstRate, item.quantity * item.unitPrice, purchasePrice)
        const changed = stockUpdate.run(item.quantity, item.productId, item.quantity)
        if (!changed.changes) throw new Error(`Stock changed during checkout for ${item.name}. Try again.`)
        this.consumeBatches(item.productId, item.quantity)
        movement.run(item.productId, 'sale', item.quantity, `Invoice ${invoiceNumber}`, input.userId)
      }
      this.db.prepare('INSERT INTO activity_log(user_id, action) VALUES (?, ?)').run(input.userId, `Completed ${invoiceNumber}`)
      const row = this.db.prepare(`SELECT s.*, u.name AS cashier_name FROM sales s JOIN users u ON u.id=s.user_id WHERE s.id=?`).get(saleId) as SaleRow
      return { sale: mapSale(row), lines: normalized }
    })
    return execute()
  }

  holdBill(input: { id: string; items: SaleLine[]; discount: number; customerName: string; saleMode: string }) {
    this.db.prepare(`INSERT INTO held_bills(id,data) VALUES(?,?)
      ON CONFLICT(id) DO UPDATE SET data=excluded.data, created_at=datetime('now','localtime')`)
      .run(input.id, JSON.stringify(input))
  }

  heldBills() {
    return (this.db.prepare('SELECT id,data,created_at AS createdAt FROM held_bills ORDER BY created_at DESC').all() as
      { id: string; data: string; createdAt: string }[]).map((row) => ({ ...JSON.parse(row.data), createdAt: row.createdAt }))
  }

  removeHeldBill(id: string) { this.db.prepare('DELETE FROM held_bills WHERE id=?').run(id) }

  adjustStock(input: { productId: number; quantity: number; type: InventoryMovement['type']; note: string; batchCode: string; expiryDate?: string; userId: number }) {
    const allowed = ['stock-in', 'stock-out', 'adjustment', 'damage', 'expiry']
    if (!allowed.includes(input.type)) throw new Error('Invalid stock movement type.')
    if (!Number.isInteger(input.quantity) || input.quantity <= 0) throw new Error('Quantity must be a positive whole number.')
    const batchCode = input.batchCode.trim()
    if (input.expiryDate) {
      const expiry = new Date(`${input.expiryDate}T00:00:00.000Z`)
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expiryDate) || !Number.isFinite(expiry.getTime()) || expiry.toISOString().slice(0, 10) !== input.expiryDate) {
        throw new Error('Expiry date must be a valid calendar date.')
      }
    }
    if (input.type === 'expiry' && !batchCode) throw new Error('A batch code is required to record expired stock.')
    if (input.type === 'stock-in' && input.expiryDate && !batchCode) throw new Error('A batch code is required when recording an expiry date.')
    const run = this.db.transaction(() => {
      const product = this.db.prepare('SELECT quantity FROM products WHERE id=?').get(input.productId) as { quantity: number } | undefined
      if (!product) throw new Error('Product not found.')
      const delta = input.type === 'stock-in' ? input.quantity : -input.quantity
      if (product.quantity + delta < 0) throw new Error('Stock-out quantity cannot exceed available stock.')
      if (input.type === 'stock-in' && batchCode) {
        this.db.prepare(`INSERT INTO inventory_batches(product_id,batch_code,expiry_date,quantity) VALUES(?,?,?,?)
          ON CONFLICT(product_id,batch_code) DO UPDATE SET
          quantity=inventory_batches.quantity+excluded.quantity,
          expiry_date=COALESCE(excluded.expiry_date,inventory_batches.expiry_date)`)
          .run(input.productId, batchCode, input.expiryDate ?? null, input.quantity)
      } else if (delta < 0) {
        if (batchCode) {
          const batch = this.db.prepare('SELECT quantity FROM inventory_batches WHERE product_id=? AND batch_code=?').get(input.productId, batchCode) as { quantity: number } | undefined
          if (!batch || batch.quantity < input.quantity) throw new Error('The selected batch does not have enough tracked stock.')
          this.db.prepare('UPDATE inventory_batches SET quantity=quantity-? WHERE product_id=? AND batch_code=?')
            .run(input.quantity, input.productId, batchCode)
        } else {
          this.consumeBatches(input.productId, input.quantity)
        }
      }
      this.db.prepare('UPDATE products SET quantity=quantity+? WHERE id=?').run(delta, input.productId)
      this.db.prepare('INSERT INTO inventory_movements(product_id,type,quantity,note,user_id,batch_code,expiry_date) VALUES(?,?,?,?,?,?,?)')
        .run(input.productId, input.type, input.quantity, input.note.trim(), input.userId, batchCode, input.expiryDate ?? null)
      this.db.prepare('INSERT INTO activity_log(user_id, action) VALUES (?, ?)').run(input.userId, `${input.type} stock`)
    })
    run()
  }

  inventoryHistory(): InventoryMovement[] {
    return this.db.prepare(`SELECT m.id,p.name AS productName,p.sku,m.type,m.quantity,m.note,m.batch_code AS batchCode,m.expiry_date AS expiryDate,m.created_at AS createdAt,u.name AS userName
      FROM inventory_movements m JOIN products p ON p.id=m.product_id JOIN users u ON u.id=m.user_id
      ORDER BY m.id DESC LIMIT 100`).all() as InventoryMovement[]
  }

  inventoryBatches(): InventoryBatch[] {
    return this.db.prepare(`SELECT b.id,p.name AS productName,p.sku,b.batch_code AS batchCode,b.expiry_date AS expiryDate,b.quantity
      FROM inventory_batches b JOIN products p ON p.id=b.product_id
      ORDER BY CASE WHEN b.expiry_date IS NULL THEN 1 ELSE 0 END,b.expiry_date,p.name`).all() as InventoryBatch[]
  }

  private consumeBatches(productId: number, quantity: number) {
    const batches = this.db.prepare(`SELECT id,quantity FROM inventory_batches
      WHERE product_id=? AND quantity>0 ORDER BY CASE WHEN expiry_date IS NULL THEN 1 ELSE 0 END,expiry_date,id`)
      .all(productId) as { id: number; quantity: number }[]
    let remaining = quantity
    for (const batch of batches) {
      if (!remaining) break
      const used = Math.min(remaining, batch.quantity)
      this.db.prepare('UPDATE inventory_batches SET quantity=quantity-? WHERE id=?').run(used, batch.id)
      remaining -= used
    }
  }

  suppliers(): Supplier[] {
    return this.db.prepare('SELECT id,name,contact,email,address,gstin FROM suppliers ORDER BY name').all() as Supplier[]
  }
  customers(): Customer[] {
    return this.db.prepare('SELECT id,name,phone,email,address,gstin FROM customers ORDER BY name').all() as Customer[]
  }
  addSupplier(input: Omit<Supplier, 'id'>) {
    this.db.prepare('INSERT INTO suppliers(name,contact,email,address,gstin) VALUES(?,?,?,?,?)')
      .run(input.name.trim(), input.contact, input.email, input.address, input.gstin)
  }
  addCustomer(input: Omit<Customer, 'id'>) {
    this.db.prepare('INSERT INTO customers(name,phone,email,address,gstin) VALUES(?,?,?,?,?)')
      .run(input.name.trim(), input.phone, input.email, input.address, input.gstin)
  }

  sales(): Sale[] {
    return (this.db.prepare('SELECT s.*, u.name AS cashier_name FROM sales s JOIN users u ON u.id=s.user_id ORDER BY s.id DESC LIMIT 500').all() as SaleRow[]).map(mapSale)
  }

  invoice(id: number): CheckoutResult {
    const row = this.db.prepare('SELECT s.*, u.name AS cashier_name FROM sales s JOIN users u ON u.id=s.user_id WHERE s.id=?').get(id) as SaleRow | undefined
    if (!row) throw new Error('Invoice not found.')
    const lines = this.db.prepare(`SELECT product_id AS productId,product_name AS name,sku,quantity,unit_price AS unitPrice,gst_rate AS gstRate
      FROM sale_items WHERE sale_id=? ORDER BY id`).all(id) as SaleLine[]
    return { sale: mapSale(row), lines }
  }

  settings(): BusinessSettings {
    const raw = Object.fromEntries((this.db.prepare('SELECT key,value FROM settings').all() as { key: string; value: string }[]).map((row) => [row.key, row.value]))
    return {
      businessName: raw.businessName ?? defaultSettings.businessName, address: raw.address ?? '',
      gstin: raw.gstin ?? '', phone: raw.phone ?? '', stateCode: raw.stateCode ?? '29',
      taxMode: raw.taxMode === 'inter' ? 'inter' : 'intra', demoMode: raw.demoMode !== 'false',
      labelWidth: Number(raw.labelWidth ?? 50), labelHeight: Number(raw.labelHeight ?? 30),
    }
  }
  saveSettings(settings: BusinessSettings) {
    const set = this.db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    for (const [key, value] of Object.entries(settings)) set.run(key, String(value))
  }

  users(): User[] {
    return this.db.prepare('SELECT id,name,username,role FROM users WHERE active=1 ORDER BY name').all() as User[]
  }
  createUser(input: { name: string; username: string; password: string; role: User['role'] }) {
    this.db.prepare('INSERT INTO users(name,username,password_hash,role) VALUES(?,?,?,?)')
      .run(input.name.trim(), input.username.trim(), bcrypt.hashSync(input.password, 10), input.role)
  }
  activity() {
    return this.db.prepare(`SELECT a.action,u.username,a.created_at AS createdAt FROM activity_log a
      JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT 100`).all() as { action: string; username: string; createdAt: string }[]
  }

  logActivity(userId: number, action: string) {
    this.db.prepare('INSERT INTO activity_log(user_id,action) VALUES(?,?)').run(userId, action)
  }

  async backupTo(destination: string) {
    writeFileSync(destination, this.db.export())
  }

  async restoreFrom(source: string) {
    if (!existsSync(source)) throw new Error('The selected backup file does not exist.')
    const bytes = readFileSync(source)
    if (bytes.length < 16 || Buffer.from(bytes.subarray(0, 16)).toString() !== 'SQLite format 3\u0000') {
      throw new Error('The selected file is not a valid SQLite database backup.')
    }
    const SQL = await initSqlJs({ locateFile: () => join(app.getAppPath(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm') })
    const candidate = new SQL.Database(bytes)
    try {
      const integrity = candidate.exec('PRAGMA quick_check')[0]?.values[0]?.[0]
      if (integrity !== 'ok') throw new Error('The selected backup failed its integrity check.')
      const hasProducts = candidate.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='products'").length > 0
      if (!hasProducts) throw new Error('The selected file is not a StockMart database backup.')
    } finally {
      candidate.close()
    }
    this.db.close()
    this.db = new PersistentSqlite(new SQL.Database(bytes), this.dbPath)
    this.migrate()
  }

  close() { this.db.close() }
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
