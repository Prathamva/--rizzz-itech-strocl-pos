export type UserRole = 'admin' | 'cashier'
export type PaymentMethod = 'cash' | 'upi' | 'card'
export type SaleMode = 'retail' | 'wholesale'

export interface User {
  id: number
  name: string
  username: string
  role: UserRole
}

export interface Product {
  id: number
  name: string
  sku: string
  category: string
  brand: string
  purchasePrice: number
  wholesalePrice: number
  retailPrice: number
  mrp: number
  quantity: number
  unit: string
  gstRate: number
  barcode: string
  supplier: string
  reorderLevel: number
  image: string | null
}

export interface SaleLine {
  productId: number
  name: string
  sku: string
  quantity: number
  unitPrice: number
  gstRate: number
}

export interface Sale {
  id: number
  invoiceNumber: string
  customerName: string
  createdAt: string
  subtotal: number
  discount: number
  cgst: number
  sgst: number
  igst: number
  total: number
  paymentMethod: PaymentMethod
  paymentStatus: 'simulated' | 'recorded'
  cashierName: string
  itemCount: number
}

export interface DashboardData {
  todaySales: number
  todayRevenue: number
  totalProducts: number
  stockUnits: number
  lowStockCount: number
  lowStockProducts: { id: number; name: string; sku: string; quantity: number; reorderLevel: number }[]
  profitToday: number
  profitTotal: number
  recentSales: Sale[]
  dailySales: { label: string; sales: number }[]
  monthlySales: { label: string; sales: number }[]
  topProducts: { name: string; quantity: number; revenue: number }[]
}

export interface CheckoutInput {
  items: SaleLine[]
  discount: number
  paymentMethod: PaymentMethod
  customerName: string
  saleMode: SaleMode
  transactionId: string
  userId: number
}

export interface CheckoutResult {
  sale: Sale
  lines: SaleLine[]
}

export interface InventoryMovement {
  id: number
  productName: string
  sku: string
  type: 'stock-in' | 'stock-out' | 'adjustment' | 'sale' | 'damage' | 'expiry'
  quantity: number
  note: string
  batchCode: string
  expiryDate: string | null
  createdAt: string
  userName: string
}

export interface InventoryBatch {
  id: number
  productName: string
  sku: string
  batchCode: string
  expiryDate: string | null
  quantity: number
}

export interface Supplier {
  id: number
  name: string
  contact: string
  email: string
  address: string
  gstin: string
}

export interface Customer {
  id: number
  name: string
  phone: string
  email: string
  address: string
  gstin: string
}

export interface BusinessSettings {
  businessName: string
  address: string
  gstin: string
  phone: string
  stateCode: string
  taxMode: 'intra' | 'inter'
  demoMode: boolean
  labelWidth: number
  labelHeight: number
}

export interface StockmartApi {
  login(username: string, password: string): Promise<User>
  logout(): Promise<void>
  dashboard(): Promise<DashboardData>
  products(search?: string): Promise<Product[]>
  saveProduct(product: Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>): Promise<Product>
  importProducts(products: (Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>)[]): Promise<number>
  deleteProduct(id: number): Promise<void>
  checkout(input: CheckoutInput): Promise<CheckoutResult>
  holdBill(input: { id: string; items: SaleLine[]; discount: number; customerName: string; saleMode: SaleMode }): Promise<void>
  heldBills(): Promise<{ id: string; items: SaleLine[]; discount: number; customerName: string; saleMode: SaleMode; createdAt: string }[]>
  removeHeldBill(id: string): Promise<void>
  adjustStock(input: { productId: number; quantity: number; type: InventoryMovement['type']; note: string; batchCode: string; expiryDate?: string; userId: number }): Promise<void>
  inventoryHistory(): Promise<InventoryMovement[]>
  inventoryBatches(): Promise<InventoryBatch[]>
  suppliers(): Promise<Supplier[]>
  customers(): Promise<Customer[]>
  addSupplier(input: Omit<Supplier, 'id'>): Promise<void>
  addCustomer(input: Omit<Customer, 'id'>): Promise<void>
  sales(): Promise<Sale[]>
  settings(): Promise<BusinessSettings>
  saveSettings(settings: BusinessSettings): Promise<void>
  users(): Promise<User[]>
  createUser(input: { name: string; username: string; password: string; role: UserRole }): Promise<void>
  activity(): Promise<{ action: string; username: string; createdAt: string }[]>
  invoice(id: number): Promise<CheckoutResult>
  exportInvoicePdf(id: number): Promise<string | null>
  backupDatabase(): Promise<string | null>
  restoreDatabase(): Promise<string | null>
}

declare global {
  interface Window {
    stockmart: StockmartApi
  }
}
