import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ app: { getPath: () => '', getAppPath: () => process.cwd() } }))

import { PosDatabase } from '../electron/database'

describe('SQLite point-of-sale transactions', () => {
  let database: PosDatabase | undefined

  afterEach(() => {
    database?.close()
    database = undefined
  })

  it('deducts stock and creates exactly one sale for an idempotency key', async () => {
    const db = await PosDatabase.create(':memory:')
    database = db
    const cashier = db.login('admin', 'admin123')
    expect(db.products().length).toBeGreaterThanOrEqual(30)
    const product = db.products()[0]
    const stockBefore = product.quantity
    const input = {
      items: [{ productId: product.id, name: product.name, sku: product.sku, quantity: 2, unitPrice: 1, gstRate: 0 }],
      discount: 0,
      paymentMethod: 'cash' as const,
      customerName: 'Walk-in',
      saleMode: 'retail' as const,
      transactionId: '4c89e053-7a8b-4aa3-9771-6b69e116a9f3',
      userId: cashier.id,
    }

    const result = db.checkout(input)
    expect(result.sale.invoiceNumber).toMatch(/^SM-\d{8}-0001$/)
    expect(result.sale.paymentStatus).toBe('simulated')
    expect(db.products().find((item) => item.id === product.id)?.quantity).toBe(stockBefore - 2)
    expect(() => db.checkout(input)).toThrow()
    expect(db.products().find((item) => item.id === product.id)?.quantity).toBe(stockBefore - 2)
    expect(db.sales()).toHaveLength(1)
  })

  it('rejects overselling without changing stock or adding a sale', async () => {
    const db = await PosDatabase.create(':memory:')
    database = db
    const cashier = db.login('cashier', 'cash1234')
    const product = db.products()[0]
    const input = {
      items: [{ productId: product.id, name: product.name, sku: product.sku, quantity: product.quantity + 1, unitPrice: product.retailPrice, gstRate: product.gstRate }],
      discount: 0,
      paymentMethod: 'upi' as const,
      customerName: 'Walk-in',
      saleMode: 'retail' as const,
      transactionId: '29ef6db8-8f65-48a5-b44d-97257ab88511',
      userId: cashier.id,
    }

    expect(() => db.checkout(input)).toThrow(/in stock/)
    expect(db.products().find((item) => item.id === product.id)?.quantity).toBe(product.quantity)
    expect(db.sales()).toHaveLength(0)
  })

  it('tracks stock lots, expiry dates and FIFO sales deductions', async () => {
    const db = await PosDatabase.create(':memory:')
    database = db
    const admin = db.login('admin', 'admin123')
    const product = db.products()[0]
    db.adjustStock({
      productId: product.id,
      quantity: 5,
      type: 'stock-in',
      note: 'New delivery',
      batchCode: 'LOT-TEST-1',
      expiryDate: '2027-06-30',
      userId: admin.id,
    })
    expect(db.inventoryBatches()).toContainEqual(expect.objectContaining({
      batchCode: 'LOT-TEST-1',
      expiryDate: '2027-06-30',
      quantity: 5,
    }))
    db.checkout({
      items: [{ productId: product.id, name: product.name, sku: product.sku, quantity: 2, unitPrice: product.retailPrice, gstRate: product.gstRate }],
      discount: 0,
      paymentMethod: 'cash',
      customerName: 'Walk-in',
      saleMode: 'retail',
      transactionId: '4d0b98eb-3185-462c-a510-20af3ed24fe8',
      userId: admin.id,
    })
    expect(db.inventoryBatches().find((batch) => batch.batchCode === 'LOT-TEST-1')?.quantity).toBe(3)
    db.adjustStock({
      productId: product.id,
      quantity: 1,
      type: 'expiry',
      note: 'Expired unit',
      batchCode: 'LOT-TEST-1',
      userId: admin.id,
    })
    expect(db.inventoryBatches().find((batch) => batch.batchCode === 'LOT-TEST-1')?.quantity).toBe(2)
    expect(db.inventoryHistory()[0]).toMatchObject({ type: 'expiry', batchCode: 'LOT-TEST-1' })
  })

  it('records product quantity edits and rolls back an invalid CSV batch atomically', async () => {
    const db = await PosDatabase.create(':memory:')
    database = db
    const admin = db.login('admin', 'admin123')
    const existing = db.products()[0]
    db.saveProduct({ ...existing, quantity: existing.quantity + 4 }, admin.id)
    expect(db.inventoryHistory()[0]).toMatchObject({
      productName: existing.name,
      type: 'stock-in',
      quantity: 4,
      note: 'Quantity changed in product details',
    })

    const importRows = [
      { name: 'Temporary product', sku: 'TEMP-001', category: 'Test' },
      { name: 'Duplicate product', sku: 'TEMP-001', category: 'Test' },
    ]
    expect(() => db.saveProducts(importRows, admin.id)).toThrow()
    expect(db.products('TEMP-001')).toHaveLength(0)
  })

  it('persists the database and restores a validated SQLite backup', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'stockmart-test-'))
    try {
      const databasePath = join(directory, 'stockmart.sqlite')
      const backupPath = join(directory, 'backup.sqlite')
      const db = await PosDatabase.create(databasePath)
      database = db
      const admin = db.login('admin', 'admin123')
      const originalCount = db.products().length
      await db.backupTo(backupPath)
      db.deleteProduct(db.products()[0].id)
      db.close()
      database = undefined

      const reopened = await PosDatabase.create(databasePath)
      database = reopened
      expect(reopened.products()).toHaveLength(originalCount - 1)
      await reopened.restoreFrom(backupPath)
      expect(reopened.products()).toHaveLength(originalCount)

      const invalidPath = join(directory, 'invalid.sqlite')
      writeFileSync(invalidPath, 'not a database')
      await expect(reopened.restoreFrom(invalidPath)).rejects.toThrow(/valid SQLite database/)
      expect(reopened.login('admin', 'admin123').id).toBe(admin.id)
    } finally {
      database?.close()
      database = undefined
      rmSync(directory, { recursive: true, force: true })
    }
  })
})
