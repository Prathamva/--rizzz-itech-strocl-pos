import { describe, expect, it } from 'vitest'
import { addProductToCart, calculateBill, lineFromProduct } from '../src/lib/cart'
import type { Product, SaleLine } from '../src/types'

const rice: Product = {
  id: 1, name: 'Basmati Rice', sku: 'RICE-01', category: 'Staples', brand: 'Mart',
  purchasePrice: 300, wholesalePrice: 400, retailPrice: 500, mrp: 550, quantity: 20,
  unit: 'bag', gstRate: 5, barcode: '8901725110012', supplier: '', reorderLevel: 4, image: null,
}

describe('POS cart calculations', () => {
  it('uses the selected sale price and adds repeated scans as quantity', () => {
    const first = lineFromProduct(rice, 'wholesale')
    const cart = addProductToCart([first], rice, 'wholesale')
    expect(cart).toHaveLength(1)
    expect(cart[0].quantity).toBe(2)
    expect(cart[0].unitPrice).toBe(400)
  })

  it('calculates tax after proportionally allocating discounts', () => {
    const lines: SaleLine[] = [
      { productId: 1, name: 'Rice', sku: 'R1', quantity: 2, unitPrice: 100, gstRate: 5 },
      { productId: 2, name: 'Soap', sku: 'S1', quantity: 1, unitPrice: 100, gstRate: 18 },
    ]
    expect(calculateBill(lines, 30)).toEqual({
      subtotal: 300,
      discount: 30,
      taxable: 270,
      tax: 25.2,
      total: 295.2,
    })
  })

  it('caps invalid discounts to the subtotal for a safe preview', () => {
    const result = calculateBill([{ productId: 1, name: 'Rice', sku: 'R1', quantity: 1, unitPrice: 50, gstRate: 0 }], 100)
    expect(result.discount).toBe(50)
    expect(result.total).toBe(0)
  })
})
