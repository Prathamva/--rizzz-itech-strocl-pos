import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { PosDatabase } from './database'
import type { CheckoutResult, User } from '../src/types'

let db: PosDatabase
const sessions = new Map<number, User>()
const method = z.enum(['cash', 'upi', 'card'])
const role = z.enum(['admin', 'cashier'])

const productSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(64),
  category: z.string().trim().min(1).max(80),
  brand: z.string().max(80).optional(),
  purchasePrice: z.number().finite().min(0).optional(),
  wholesalePrice: z.number().finite().min(0).optional(),
  retailPrice: z.number().finite().min(0).optional(),
  mrp: z.number().finite().min(0).optional(),
  quantity: z.number().int().min(0).optional(),
  unit: z.string().max(24).optional(),
  gstRate: z.number().finite().min(0).max(100).optional(),
  barcode: z.string().max(80).optional(),
  supplier: z.string().max(160).optional(),
  reorderLevel: z.number().int().min(0).optional(),
  image: z.string().regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).max(600_000).nullable().optional(),
})

const settingsSchema = z.object({
  businessName: z.string().trim().min(1).max(160),
  address: z.string().max(500),
  gstin: z.string().max(20),
  phone: z.string().max(32),
  stateCode: z.string().max(2),
  taxMode: z.enum(['intra', 'inter']),
  demoMode: z.boolean(),
  labelWidth: z.number().min(20).max(100),
  labelHeight: z.number().min(10).max(80),
})

function currentUser(senderId: number) {
  const user = sessions.get(senderId)
  if (!user) throw new Error('Please sign in to continue.')
  return user
}

function requireAdmin(senderId: number) {
  const user = currentUser(senderId)
  if (user.role !== 'admin') throw new Error('Administrator permission is required for this action.')
  return user
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] ?? character)
}

function invoiceHtml(result: CheckoutResult, settings: ReturnType<PosDatabase['settings']>) {
  const { sale, lines } = result
  const formatMoney = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const rows = lines.map((line) => `<tr><td>${escapeHtml(line.name)}<small>${escapeHtml(line.sku)} · ${line.gstRate}% GST</small></td><td>${line.quantity}</td><td>${formatMoney(line.unitPrice)}</td><td>${formatMoney(line.quantity * line.unitPrice)}</td></tr>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(sale.invoiceNumber)}</title><style>
    *{box-sizing:border-box}body{font:12px Arial,sans-serif;color:#202b3d;margin:42px}
    header{border-bottom:2px solid #1c365d;padding-bottom:16px;margin-bottom:20px}
    h1{font-size:21px;margin:0 0 7px;color:#172844}header p{margin:4px 0;color:#58657a}
    .meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:20px 0}
    .meta div{padding:9px 0;border-bottom:1px solid #e8ebf0}.meta span{color:#778398}
    table{width:100%;border-collapse:collapse;margin:15px 0}th,td{text-align:left;padding:10px 8px;border-bottom:1px solid #e8ebf0}
    th{font-size:10px;color:#748096;text-transform:uppercase}td:nth-child(n+2),th:nth-child(n+2){text-align:right}
    small{display:block;color:#7e899a;margin-top:4px}.totals{width:280px;margin:18px 0 0 auto}
    .total{display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #edf0f4}
    .grand{font-size:16px;font-weight:bold;border-top:2px solid #263d61;margin-top:5px;padding-top:10px}
    footer{margin-top:32px;text-align:center;color:#6d798c;font-size:10px}
    </style></head><body><header><h1>${escapeHtml(settings.businessName)}</h1><p>${escapeHtml(settings.address)}</p><p>GSTIN: ${escapeHtml(settings.gstin)} · ${escapeHtml(settings.phone)}</p></header>
    <h2>Tax invoice ${escapeHtml(sale.invoiceNumber)}</h2><div class="meta"><div><span>Invoice date</span><br>${escapeHtml(sale.createdAt)}</div><div><span>Customer</span><br>${escapeHtml(sale.customerName)}</div><div><span>Payment</span><br>${escapeHtml(sale.paymentMethod.toUpperCase())} · ${escapeHtml(sale.paymentStatus.toUpperCase())}</div><div><span>Cashier</span><br>${escapeHtml(sale.cashierName)}</div></div>
    <table><thead><tr><th>Product</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead><tbody>${rows}</tbody></table>
    <div class="totals"><div class="total"><span>Subtotal</span><span>${formatMoney(sale.subtotal)}</span></div><div class="total"><span>Discount</span><span>− ${formatMoney(sale.discount)}</span></div>
    <div class="total"><span>CGST</span><span>${formatMoney(sale.cgst)}</span></div><div class="total"><span>SGST</span><span>${formatMoney(sale.sgst)}</span></div><div class="total"><span>IGST</span><span>${formatMoney(sale.igst)}</span></div><div class="total grand"><span>Total</span><span>${formatMoney(sale.total)}</span></div></div>
    <footer>${sale.paymentStatus === 'simulated' ? 'DEMO PAYMENT - SIMULATED ONLY; NO PAYMENT GATEWAY TRANSACTION' : 'MANUAL TENDER RECORD - NO PAYMENT GATEWAY TRANSACTION'}</footer>
    </body></html>`
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1050,
    minHeight: 700,
    backgroundColor: '#f5f7fb',
    title: 'StockMart POS',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url)
    return { action: 'deny' }
  })
  if (process.env.NODE_ENV === 'development' && process.env.ELECTRON_RENDERER_URL) {
    void window.loadURL(process.env.ELECTRON_RENDERER_URL)
    window.webContents.openDevTools({ mode: 'detach' })
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'))
  }
  window.on('closed', () => sessions.delete(window.webContents.id))
}

function registerIpc() {
  ipcMain.handle('auth:login', (event, raw) => {
    const input = z.object({ username: z.string().trim().min(1).max(64), password: z.string().min(1).max(200) }).parse(raw)
    const user = db.login(input.username, input.password)
    sessions.set(event.sender.id, user)
    return user
  })
  ipcMain.handle('auth:logout', (event) => { sessions.delete(event.sender.id) })
  ipcMain.handle('dashboard:read', (event) => { currentUser(event.sender.id); return db.dashboard() })
  ipcMain.handle('products:list', (event, raw = '') => {
    currentUser(event.sender.id)
    return db.products(z.string().max(100).parse(raw))
  })
  ipcMain.handle('products:save', (event, raw) => {
    const user = requireAdmin(event.sender.id)
    return db.saveProduct(productSchema.parse(raw), user.id)
  })
  ipcMain.handle('products:import', (event, raw) => {
    const user = requireAdmin(event.sender.id)
    const products = z.array(productSchema).max(5000).parse(raw)
    return db.saveProducts(products, user.id)
  })
  ipcMain.handle('products:delete', (event, raw) => {
    const user = requireAdmin(event.sender.id)
    const { id } = z.object({ id: z.number().int().positive() }).parse(raw)
    db.deleteProduct(id)
    db.logActivity(user.id, `Deleted product ${id}`)
  })
  ipcMain.handle('sales:checkout', (event, raw) => {
    const user = currentUser(event.sender.id)
    const input = z.object({
      items: z.array(z.object({ productId: z.number().int().positive(), name: z.string().max(160), sku: z.string().max(64), quantity: z.number().int().positive(), unitPrice: z.number().finite().min(0), gstRate: z.number().finite().min(0).max(100) })).min(1).max(250),
      discount: z.number().finite().min(0), paymentMethod: method, customerName: z.string().max(160),
      saleMode: z.enum(['retail', 'wholesale']), transactionId: z.string().uuid(),
    }).parse(raw)
    return db.checkout({ ...input, userId: user.id })
  })
  ipcMain.handle('bills:hold', (event, raw) => {
    currentUser(event.sender.id)
    const input = z.object({
      id: z.string().uuid(), items: z.array(z.object({ productId: z.number().int().positive(), name: z.string(), sku: z.string(), quantity: z.number().int().positive(), unitPrice: z.number().min(0), gstRate: z.number().min(0) })),
      discount: z.number().min(0), customerName: z.string(), saleMode: z.enum(['retail', 'wholesale']),
    }).parse(raw)
    db.holdBill(input)
  })
  ipcMain.handle('bills:list', (event) => { currentUser(event.sender.id); return db.heldBills() })
  ipcMain.handle('bills:remove', (event, raw) => {
    currentUser(event.sender.id)
    db.removeHeldBill(z.object({ id: z.string().uuid() }).parse(raw).id)
  })
  ipcMain.handle('inventory:adjust', (event, raw) => {
    const user = currentUser(event.sender.id)
    if (user.role !== 'admin') throw new Error('Administrator permission is required to adjust stock.')
    const input = z.object({
      productId: z.number().int().positive(), quantity: z.number().int().positive(),
      type: z.enum(['stock-in', 'stock-out', 'adjustment', 'damage', 'expiry']),
      note: z.string().max(300),
      batchCode: z.string().max(80).default(''),
      expiryDate: z.string().optional(),
    }).parse(raw)
    db.adjustStock({ ...input, userId: user.id })
  })
  ipcMain.handle('inventory:history', (event) => { currentUser(event.sender.id); return db.inventoryHistory() })
  ipcMain.handle('inventory:batches', (event) => { currentUser(event.sender.id); return db.inventoryBatches() })
  ipcMain.handle('suppliers:list', (event) => { currentUser(event.sender.id); return db.suppliers() })
  ipcMain.handle('customers:list', (event) => { currentUser(event.sender.id); return db.customers() })
  ipcMain.handle('suppliers:add', (event, raw) => {
    const user = requireAdmin(event.sender.id)
    db.addSupplier(z.object({ name: z.string().trim().min(1).max(160), contact: z.string().max(64), email: z.string().max(160), address: z.string().max(500), gstin: z.string().max(20) }).parse(raw))
    db.logActivity(user.id, 'Added supplier')
  })
  ipcMain.handle('customers:add', (event, raw) => {
    const user = currentUser(event.sender.id)
    db.addCustomer(z.object({ name: z.string().trim().min(1).max(160), phone: z.string().max(64), email: z.string().max(160), address: z.string().max(500), gstin: z.string().max(20) }).parse(raw))
    db.logActivity(user.id, 'Added customer')
  })
  ipcMain.handle('sales:list', (event) => { currentUser(event.sender.id); return db.sales() })
  ipcMain.handle('settings:get', (event) => { currentUser(event.sender.id); return db.settings() })
  ipcMain.handle('settings:save', (event, raw) => { const user = requireAdmin(event.sender.id); db.saveSettings(settingsSchema.parse(raw)); db.logActivity(user.id, 'Updated business settings') })
  ipcMain.handle('users:list', (event) => { requireAdmin(event.sender.id); return db.users() })
  ipcMain.handle('users:create', (event, raw) => {
    const user = requireAdmin(event.sender.id)
    db.createUser(z.object({
      name: z.string().trim().min(1).max(100), username: z.string().trim().min(3).max(64).regex(/^[a-zA-Z0-9._-]+$/),
      password: z.string().min(8).max(200), role,
    }).parse(raw))
    db.logActivity(user.id, 'Created team account')
  })
  ipcMain.handle('activity:list', (event) => { requireAdmin(event.sender.id); return db.activity() })
  ipcMain.handle('invoice:get', (event, raw) => {
    currentUser(event.sender.id)
    return db.invoice(z.object({ id: z.number().int().positive() }).parse(raw).id)
  })
  ipcMain.handle('invoice:pdf', async (event, raw) => {
    currentUser(event.sender.id)
    const id = z.object({ id: z.number().int().positive() }).parse(raw).id
    const result = db.invoice(id)
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Export invoice as PDF',
      defaultPath: join(app.getPath('documents'), `${result.sale.invoiceNumber}.pdf`),
      filters: [{ name: 'PDF document', extensions: ['pdf'] }],
    })
    if (canceled || !filePath) return null
    const pdfWindow = new BrowserWindow({
      show: false,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    })
    try {
      await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(invoiceHtml(result, db.settings()))}`)
      const buffer = await pdfWindow.webContents.printToPDF({ pageSize: 'A4', printBackground: true })
      writeFileSync(filePath, buffer)
    } finally {
      pdfWindow.destroy()
    }
    return filePath
  })
  ipcMain.handle('database:backup', async (event) => {
    const user = requireAdmin(event.sender.id)
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: 'Back up StockMart database',
      defaultPath: join(app.getPath('documents'), `stockmart-backup-${new Date().toISOString().slice(0, 10)}.sqlite`),
      filters: [{ name: 'SQLite database backup', extensions: ['sqlite', 'db'] }],
    })
    if (canceled || !filePath) return null
    await db.backupTo(filePath)
    db.logActivity(user.id, 'Created database backup')
    return filePath
  })
  ipcMain.handle('database:restore', async (event) => {
    requireAdmin(event.sender.id)
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: 'Restore StockMart database',
      properties: ['openFile'],
      filters: [{ name: 'SQLite database backup', extensions: ['sqlite', 'db'] }],
    })
    if (canceled || !filePaths[0]) return null
    await db.restoreFrom(filePaths[0])
    sessions.clear()
    app.relaunch()
    app.exit(0)
    return filePaths[0]
  })
}

app.whenReady().then(async () => {
  db = await PosDatabase.create()
  app.setAppUserModelId('in.stockmart.pos')
  registerIpc()
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
}).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  dialog.showErrorBox('StockMart POS could not start', message)
  app.quit()
})

app.on('window-all-closed', () => {
  db.close()
  if (process.platform !== 'darwin') app.quit()
})
