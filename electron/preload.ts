import { contextBridge, ipcRenderer } from 'electron'
import type { StockmartApi } from '../src/types'

const api: StockmartApi = {
  login: (username, password) => ipcRenderer.invoke('auth:login', { username, password }),
  logout: () => ipcRenderer.invoke('auth:logout'),
  dashboard: () => ipcRenderer.invoke('dashboard:read'),
  products: (search = '') => ipcRenderer.invoke('products:list', search),
  saveProduct: (product) => ipcRenderer.invoke('products:save', product),
  importProducts: (products) => ipcRenderer.invoke('products:import', products),
  deleteProduct: (id) => ipcRenderer.invoke('products:delete', { id }),
  checkout: (input) => ipcRenderer.invoke('sales:checkout', input),
  holdBill: (input) => ipcRenderer.invoke('bills:hold', input),
  heldBills: () => ipcRenderer.invoke('bills:list'),
  removeHeldBill: (id) => ipcRenderer.invoke('bills:remove', { id }),
  adjustStock: (input) => ipcRenderer.invoke('inventory:adjust', input),
  inventoryHistory: () => ipcRenderer.invoke('inventory:history'),
  inventoryBatches: () => ipcRenderer.invoke('inventory:batches'),
  suppliers: () => ipcRenderer.invoke('suppliers:list'),
  customers: () => ipcRenderer.invoke('customers:list'),
  addSupplier: (input) => ipcRenderer.invoke('suppliers:add', input),
  addCustomer: (input) => ipcRenderer.invoke('customers:add', input),
  sales: () => ipcRenderer.invoke('sales:list'),
  settings: () => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  users: () => ipcRenderer.invoke('users:list'),
  createUser: (input) => ipcRenderer.invoke('users:create', input),
  activity: () => ipcRenderer.invoke('activity:list'),
  invoice: (id) => ipcRenderer.invoke('invoice:get', { id }),
  exportInvoicePdf: (id) => ipcRenderer.invoke('invoice:pdf', { id }),
  backupDatabase: () => ipcRenderer.invoke('database:backup'),
  restoreDatabase: () => ipcRenderer.invoke('database:restore'),
}

contextBridge.exposeInMainWorld('stockmart', api)
