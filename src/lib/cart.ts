import type { PaymentMethod, Product, SaleLine, SaleMode } from '../types'

export function lineFromProduct(product: Product, saleMode: SaleMode): SaleLine {
  return {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    quantity: 1,
    unitPrice: saleMode === 'wholesale' ? product.wholesalePrice : product.retailPrice,
    gstRate: product.gstRate,
  }
}

export function addProductToCart(lines: SaleLine[], product: Product, saleMode: SaleMode): SaleLine[] {
  const found = lines.find((line) => line.productId === product.id)
  return found
    ? lines.map((line) => line.productId === product.id ? { ...line, quantity: line.quantity + 1 } : line)
    : [...lines, lineFromProduct(product, saleMode)]
}

export function calculateBill(lines: SaleLine[], discount: number) {
  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0))
  const safeDiscount = roundMoney(Math.min(Math.max(discount, 0), subtotal))
  const taxable = subtotal - safeDiscount
  const tax = roundMoney(lines.reduce((sum, line) => {
    const gross = line.quantity * line.unitPrice
    const allocatedDiscount = subtotal ? safeDiscount * gross / subtotal : 0
    return sum + (gross - allocatedDiscount) * line.gstRate / 100
  }, 0))
  return { subtotal, discount: safeDiscount, taxable, tax, total: roundMoney(taxable + tax) }
}

export function isPaymentMethod(value: string): value is PaymentMethod {
  return value === 'cash' || value === 'upi' || value === 'card'
}

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}
