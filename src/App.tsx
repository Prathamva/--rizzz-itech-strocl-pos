import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, AlertTriangle, ArrowDownToLine, ArrowLeftRight, BarChart3, Barcode as BarcodeIcon,
  Boxes, Building2, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDollarSign, Clock3,
  CreditCard, Download, FileSpreadsheet, FileText, LayoutDashboard, LogOut, Menu, Minus, Package,
  Plus, Printer, Search, Settings, ShieldCheck, ShoppingBag, ShoppingCart, Trash2, Truck, UserRound,
  Users, Wallet, X,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Barcode, isValidEan13 } from './components/Barcode'
import { addProductToCart, calculateBill } from './lib/cart'
import type {
  BusinessSettings, CheckoutResult, Customer, DashboardData, InventoryBatch, InventoryMovement, Product,
  Sale, SaleLine, SaleMode, Supplier, User,
} from './types'

type Page = 'dashboard' | 'pos' | 'products' | 'inventory' | 'barcodes' | 'sales' | 'suppliers' | 'customers' | 'users' | 'settings'

const navigation: { id: Page; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { id: 'pos', label: 'Billing counter', icon: ShoppingCart, group: 'Sales' },
  { id: 'sales', label: 'Sales & reports', icon: BarChart3, group: 'Sales' },
  { id: 'products', label: 'Products', icon: Package, group: 'Inventory' },
  { id: 'inventory', label: 'Stock movements', icon: ArrowLeftRight, group: 'Inventory' },
  { id: 'barcodes', label: 'Barcode labels', icon: BarcodeIcon, group: 'Inventory' },
  { id: 'suppliers', label: 'Suppliers', icon: Truck, group: 'People' },
  { id: 'customers', label: 'Customers', icon: Users, group: 'People' },
  { id: 'users', label: 'Team & activity', icon: ShieldCheck, group: 'Manage' },
  { id: 'settings', label: 'Business settings', icon: Settings, group: 'Manage' },
]

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
const money = (value: number) => currency.format(value || 0)

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [page, setPage] = useState<Page>('dashboard')
  const [collapsed, setCollapsed] = useState(false)
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const timer = window.setTimeout(() => setToast(''), 3500)
    return () => window.clearTimeout(timer)
  }, [toast])

  if (!user) return <LoginScreen onLogin={setUser} />

  const changePage = (next: Page) => setPage(next)
  const signOut = () => { void window.stockmart.logout(); setUser(null); setPage('dashboard') }
  const pageTitle = navigation.find((item) => item.id === page)?.label ?? 'Dashboard'
  return (
    <div className="app-shell">
      <aside className={`sidebar ${collapsed ? 'sidebar-collapsed' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><ShoppingBag size={21} strokeWidth={2.4} /></div>
          {!collapsed && <div className="brand-copy"><strong>stockmart</strong><span>RETAIL OPERATIONS</span></div>}
        </div>
        <button className="store-switcher" onClick={() => changePage('settings')} title="Business settings">
          <span className="store-avatar">S</span>
          {!collapsed && <><span className="store-copy"><strong>StockMart Market</strong><small>Store workspace</small></span><ChevronDown size={15} /></>}
        </button>
        <nav className="nav-list">
          {['Overview', 'Sales', 'Inventory', 'People', 'Manage'].map((group) => (
            <div className="nav-group" key={group}>
              {!collapsed && <div className="nav-label">{group}</div>}
              {navigation.filter((item) => item.group === group).map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => changePage(id)} className={`nav-item ${page === id ? 'nav-active' : ''}`} title={collapsed ? label : undefined}>
                  <Icon size={18} strokeWidth={1.9} /><span>{!collapsed && label}</span>
                  {id === 'pos' && !collapsed && <kbd>F2</kbd>}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-pill"><span className="demo-dot" />{!collapsed && 'DEMO MODE'}</div>
          <button className="nav-item" onClick={signOut} title="Sign out"><LogOut size={18} /><span>{!collapsed && 'Sign out'}</span></button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button collapse-button" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar">
              {collapsed ? <Menu size={19} /> : <ChevronLeft size={19} />}
            </button>
            <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div>
          </div>
          <div className="topbar-right">
            <div className="today-label"><Clock3 size={15} />{new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
            <div className="top-divider" />
            <div className="user-chip"><div className="user-avatar">{user.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div><div className="user-copy"><strong>{user.name}</strong><small>{user.role}</small></div></div>
          </div>
        </header>
        <section className="page-content">
          {page === 'dashboard' && <DashboardPage onNavigate={changePage} />}
          {page === 'pos' && <PosPage user={user} onToast={setToast} />}
          {page === 'products' && <ProductsPage user={user} onToast={setToast} />}
          {page === 'inventory' && <InventoryPage user={user} onToast={setToast} />}
          {page === 'barcodes' && <BarcodesPage />}
          {page === 'sales' && <SalesPage onToast={setToast} />}
          {page === 'suppliers' && <DirectoryPage type="suppliers" user={user} onToast={setToast} />}
          {page === 'customers' && <DirectoryPage type="customers" user={user} onToast={setToast} />}
          {page === 'users' && <UsersPage user={user} onToast={setToast} />}
          {page === 'settings' && <SettingsPage user={user} onToast={setToast} />}
        </section>
      </main>
      {toast && <div className="toast"><Check size={17} />{toast}</div>}
    </div>
  )
}

function LoginScreen({ onLogin }: { onLogin: (user: User) => void }) {
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('admin123')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try { onLogin(await window.stockmart.login(username.trim(), password)) }
    catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to sign in') }
    finally { setLoading(false) }
  }
  return (
    <div className="login-shell">
      <div className="login-card">
        <div className="login-brand"><span className="brand-mark"><ShoppingBag size={22} /></span><div><strong>stockmart</strong><small>RETAIL OPERATIONS</small></div></div>
        <div className="login-heading"><span className="eyebrow">WELCOME BACK</span><h1>Sign in to your store</h1><p>Manage your sales, inventory and team from one place.</p></div>
        <form onSubmit={submit} className="form-stack">
          <label>Username<input autoFocus autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required /></label>
          <label>Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          {error && <div className="form-error">{error}</div>}
          <button className="primary-button wide-button" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}<ChevronRight size={17} /></button>
        </form>
        <div className="login-demo"><div className="demo-badge">DEMO</div><div><strong>Demo accounts</strong><p>Admin: admin / admin123<br />Cashier: cashier / cash1234</p></div></div>
        <p className="login-footnote"><ShieldCheck size={14} /> Passwords are securely hashed and stored locally.</p>
      </div>
      <div className="login-side"><div className="login-side-art"><div className="art-card art-card-one"><BarChart3 /><span>Today's revenue</span><strong>₹ 1,28,450</strong><small className="trend-up">↑ 12.8% this week</small></div><div className="art-card art-card-two"><Package /><span>Stock health</span><strong>2,481 units</strong><div className="art-progress"><i /></div><small>All departments</small></div><div className="art-ring"><div><ShoppingBag size={40} /><span>Smarter<br />retail</span></div></div></div><div className="login-side-copy"><span>BUILT FOR EVERYDAY RETAIL</span><h2>One clear view<br />of your business.</h2><p>From the first scan to the end-of-day report, keep every part of your store moving.</p></div><div className="login-side-footer">STOCKMART POS <span>•</span> DESKTOP EDITION</div></div>
    </div>
  )
}

function PageHeading({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description: string; actions?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{actions && <div className="heading-actions">{actions}</div>}</div>
}

function DashboardPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<'daily' | 'monthly'>('daily')
  const chartData = period === 'daily' ? data?.dailySales : data?.monthlySales
  useEffect(() => { window.stockmart.dashboard().then(setData).catch((reason) => setError(String(reason))) }, [])
  if (error) return <ErrorState message={error} />
  return (
    <>
      <PageHeading eyebrow="STORE OVERVIEW" title="Good day, here’s your store." description="A clear snapshot of today’s performance and stock health." actions={<button className="primary-button" onClick={() => onNavigate('pos')}><Plus size={17} />New sale <kbd>F2</kbd></button>} />
      <div className="stat-grid">
        <StatCard label="Today's sales" value={data ? data.todaySales.toLocaleString('en-IN') : '—'} icon={<ShoppingCart />} note="Completed transactions" />
        <StatCard label="Today's revenue" value={data ? money(data.todayRevenue) : '—'} icon={<CircleDollarSign />} note="Including GST" accent />
        <StatCard label="Products" value={data ? data.totalProducts.toLocaleString('en-IN') : '—'} icon={<Package />} note="Active catalogue" />
        <StatCard label="Available stock" value={data ? data.stockUnits.toLocaleString('en-IN') : '—'} icon={<Boxes />} note={data ? `${data.lowStockCount} items need reordering` : 'Stock units'} warn={Boolean(data?.lowStockCount)} />
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-header"><div><h2>Sales overview</h2><p>{period === 'daily' ? 'Revenue trend across the last 7 days' : 'Revenue trend across the last 6 months'}</p></div><div className="chart-tools"><div className="segmented-control chart-period"><button className={period === 'daily' ? 'segment-active' : ''} onClick={() => setPeriod('daily')}>Daily</button><button className={period === 'monthly' ? 'segment-active' : ''} onClick={() => setPeriod('monthly')}>Monthly</button></div><span className="chart-legend"><i />Revenue</span></div></div>
          <div className="chart-wrap">{data && chartData ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}><defs><linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.15} /><stop offset="95%" stopColor="#2563eb" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#eef1f6" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#8a94a6' }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8a94a6' }} tickFormatter={(value) => value >= 1000 ? `₹${value / 1000}k` : `₹${value}`} /><Tooltip formatter={(value) => money(Number(value))} contentStyle={{ borderRadius: 10, border: '1px solid #e8ebf1', fontSize: 12 }} /><Area type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2.5} fill="url(#salesFill)" activeDot={{ r: 5, strokeWidth: 0 }} /></AreaChart></ResponsiveContainer> : <Loading />}</div>
        </section>
        <section className="panel lowstock-panel"><div className="panel-header"><div><h2>Stock attention</h2><p>Items at or below reorder level</p></div><button className="text-button" onClick={() => onNavigate('inventory')}>View stock <ChevronRight size={15} /></button></div>
          <div className="attention-card"><div className="attention-icon"><AlertTriangle size={18} /></div><div><strong>{data?.lowStockCount ?? '—'} products</strong><p>need a stock check today</p></div></div>
          <div className="panel-divider" />
          <div className="mini-list">{data ? data.lowStockProducts.length ? data.lowStockProducts.map((product) => <div className="mini-row" key={product.id}><div className="mini-icon lowstock-mini-icon"><AlertTriangle size={14} /></div><div className="mini-row-copy"><strong>{product.name}</strong><small>{product.sku} · reorder at {product.reorderLevel}</small></div><span className="mini-amount stock-low">{product.quantity} left</span></div>) : <div className="stock-clear"><Check size={14} />Stock levels look good</div> : <Loading />}</div>
        </section>
      </div>
      <div className="dashboard-grid bottom-grid">
        <section className="panel"><div className="panel-header"><div><h2>Recent transactions</h2><p>Latest completed checkouts</p></div><button className="text-button" onClick={() => onNavigate('sales')}>All sales <ChevronRight size={15} /></button></div>
          <div className="table-scroll"><table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>PAYMENT</th><th>STATUS</th><th className="align-right">TOTAL</th></tr></thead><tbody>{data?.recentSales.map((sale) => <tr key={sale.id}><td className="cell-strong">{sale.invoiceNumber}</td><td>{sale.customerName}</td><td><PaymentLabel method={sale.paymentMethod} /></td><td><StatusTag status={sale.paymentStatus === 'simulated' ? 'Simulated' : 'Recorded'} /></td><td className="align-right cell-strong">{money(sale.total)}</td></tr>)}</tbody></table>{data?.recentSales.length === 0 && <EmptyState title="No sales yet" message="Completed checkouts will appear here." />}</div>
        </section>
        <section className="panel top-products-panel"><div className="panel-header"><div><h2>Top-selling products</h2><p>By units sold</p></div><BarChart3 size={19} className="muted-icon" /></div>
          {data?.topProducts.length ? data.topProducts.map((item, index) => <div className="top-product" key={item.name}><span className={`product-rank rank-${index + 1}`}>{index + 1}</span><div className="top-product-copy"><strong>{item.name}</strong><span>{item.quantity} units sold</span></div><strong className="top-product-revenue">{money(item.revenue)}</strong></div>) : <EmptyState title="No product sales" message="Your top products will show after first checkout." />}
        </section>
      </div>
    </>
  )
}

function StatCard({ label, value, icon, note, accent, warn }: { label: string; value: string; icon: ReactNode; note: string; accent?: boolean; warn?: boolean }) {
  return <div className={`stat-card ${accent ? 'stat-accent' : ''} ${warn ? 'stat-warn' : ''}`}><div className="stat-top"><span>{label}</span><span className="stat-icon">{icon}</span></div><strong>{value}</strong><small>{warn && <AlertTriangle size={13} />}{note}</small></div>
}

function PosPage({ user, onToast }: { user: User; onToast: (message: string) => void }) {
  const [products, setProducts] = useState<Product[]>([])
  const [lines, setLines] = useState<SaleLine[]>([])
  const [search, setSearch] = useState('')
  const [scan, setScan] = useState('')
  const [discount, setDiscount] = useState(0)
  const [saleMode, setSaleMode] = useState<SaleMode>('retail')
  const [customerName, setCustomerName] = useState('')
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card'>('cash')
  const [showPayment, setShowPayment] = useState(false)
  const [receipt, setReceipt] = useState<CheckoutResult | null>(null)
  const [held, setHeld] = useState(false)
  const [heldBills, setHeldBills] = useState<Awaited<ReturnType<typeof window.stockmart.heldBills>>>([])
  const [busy, setBusy] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const scanRef = useRef<HTMLInputElement>(null)
  const filtered = useMemo(() => products.filter((product) => `${product.name} ${product.sku} ${product.category} ${product.barcode}`.toLowerCase().includes(search.toLowerCase())).slice(0, 60), [products, search])
  const totals = calculateBill(lines, discount)

  const refresh = () => window.stockmart.products().then(setProducts).catch((error) => onToast(String(error)))
  useEffect(() => { void refresh(); window.stockmart.heldBills().then(setHeldBills).catch((error) => onToast(String(error))) }, [])
  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.key === 'F2') { event.preventDefault(); scanRef.current?.focus() }
      if (event.key === 'Escape') { setShowPayment(false); setHeld(false); setReceipt(null) }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])

  const add = (product: Product) => {
    if (product.quantity <= (lines.find((item) => item.productId === product.id)?.quantity ?? 0)) { onToast(`Only ${product.quantity} ${product.unit}(s) available.`); return }
    setLines((current) => addProductToCart(current, product, saleMode))
    setSearch('')
    setScan('')
    scanRef.current?.focus()
  }
  const scanBarcode = (event: FormEvent) => {
    event.preventDefault()
    const match = products.find((product) => product.barcode === scan.trim() || product.sku.toLowerCase() === scan.trim().toLowerCase())
    if (!match) { onToast('No product found for this barcode or SKU.'); return }
    add(match)
  }
  const changeQuantity = (productId: number, quantity: number) => {
    const product = products.find((item) => item.id === productId)
    if (!product) return
    if (quantity > product.quantity) { onToast(`Only ${product.quantity} ${product.unit}(s) available.`); return }
    setLines((current) => quantity <= 0 ? current.filter((item) => item.productId !== productId) : current.map((item) => item.productId === productId ? { ...item, quantity } : item))
  }
  const holdBill = async () => {
    if (!lines.length) return
    try {
      const id = crypto.randomUUID()
      await window.stockmart.holdBill({ id, items: lines, discount, customerName, saleMode })
      setLines([]); setDiscount(0); setCustomerName('')
      setHeldBills(await window.stockmart.heldBills())
      onToast('Bill held. You can resume it from the counter.')
    } catch (error) { onToast(error instanceof Error ? error.message : 'Unable to hold bill') }
  }
  const resumeBill = async (id: string) => {
    const bill = heldBills.find((item) => item.id === id)
    if (!bill) return
    if (lines.length && !window.confirm('Replace the current cart with this held bill?')) return
    setLines(bill.items); setDiscount(bill.discount); setCustomerName(bill.customerName); setSaleMode(bill.saleMode)
    await window.stockmart.removeHeldBill(id)
    setHeldBills(await window.stockmart.heldBills())
    setHeld(false)
  }
  const checkout = async () => {
    setBusy(true)
    try {
      const result = await window.stockmart.checkout({
        items: lines, discount, paymentMethod, customerName, saleMode,
        transactionId: crypto.randomUUID(), userId: user.id,
      })
      setReceipt(result); setShowPayment(false); setLines([]); setDiscount(0); setCustomerName('')
      await refresh()
    } catch (error) { onToast(error instanceof Error ? error.message : 'Checkout failed') }
    finally { setBusy(false) }
  }

  return <>
    <PageHeading eyebrow="POINT OF SALE" title="Billing counter" description="Scan products, review the bill and record payment." actions={<button className="secondary-button" onClick={() => setHeld(true)}><Clock3 size={16} />Held bills</button>} />
    <div className="pos-layout">
      <section className="panel product-picker">
        <div className="pos-mode-row"><div className="segmented-control"><button className={saleMode === 'retail' ? 'segment-active' : ''} onClick={() => setSaleMode('retail')}>Retail</button><button className={saleMode === 'wholesale' ? 'segment-active' : ''} onClick={() => setSaleMode('wholesale')}>Wholesale</button></div><span className="muted-small">{products.length} products</span></div>
        <form className="scan-bar" onSubmit={scanBarcode}><BarcodeIcon size={18} /><input ref={scanRef} value={scan} onChange={(event) => setScan(event.target.value)} placeholder="Scan barcode or enter SKU…" aria-label="Barcode scanner input" /><kbd>ENTER</kbd></form>
        <div className="search-field picker-search"><Search size={16} /><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products by name, SKU or category" /></div>
        <div className="product-picker-list">
          {filtered.map((product) => <button key={product.id} className="picker-product" onClick={() => add(product)} disabled={product.quantity <= 0}><span className="product-color">{product.name.slice(0, 1)}</span><span className="picker-copy"><strong>{product.name}</strong><small>{product.sku} <i /> {product.quantity} {product.unit} in stock</small></span><span className="picker-price"><strong>{money(saleMode === 'wholesale' ? product.wholesalePrice : product.retailPrice)}</strong><small>+{product.gstRate}% GST</small></span><Plus size={16} className="picker-add" /></button>)}
          {!filtered.length && <EmptyState title="No matching products" message="Try a different product name, SKU or barcode." />}
        </div>
      </section>
      <section className="panel bill-panel">
        <div className="bill-header"><div><h2>Current bill</h2><p>{lines.length} product types · {lines.reduce((sum, line) => sum + line.quantity, 0)} items</p></div><button className="icon-button" disabled={!lines.length} onClick={() => { setLines([]); setDiscount(0) }} title="Clear bill"><Trash2 size={16} /></button></div>
        <div className="bill-customer"><UserRound size={15} /><input value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Walk-in customer" /></div>
        <div className="bill-lines">{lines.map((line) => <div className="bill-line" key={line.productId}><div className="bill-item-info"><strong>{line.name}</strong><small>{line.sku} · {line.gstRate}% GST</small></div><div className="qty-control"><button onClick={() => changeQuantity(line.productId, line.quantity - 1)} aria-label="Decrease quantity"><Minus size={13} /></button><span>{line.quantity}</span><button onClick={() => changeQuantity(line.productId, line.quantity + 1)} aria-label="Increase quantity"><Plus size={13} /></button></div><strong className="line-total">{money(line.quantity * line.unitPrice)}</strong><button className="remove-line" onClick={() => changeQuantity(line.productId, 0)} aria-label="Remove item"><X size={14} /></button></div>)}
          {!lines.length && <div className="empty-cart"><div><ShoppingCart size={26} /></div><strong>Your bill is empty</strong><p>Scan a barcode or add products from the catalogue.</p></div>}
        </div>
        <div className="bill-summary"><label className="discount-entry"><span>Discount</span><div><span>₹</span><input type="number" min="0" max={totals.subtotal} value={discount || ''} onChange={(event) => setDiscount(Number(event.target.value) || 0)} placeholder="0.00" /></div></label><div className="summary-row"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div><div className="summary-row"><span>GST <small>(estimated)</small></span><span>{money(totals.tax)}</span></div><div className="summary-row"><span>Discount</span><span className="discount-value">− {money(totals.discount)}</span></div><div className="summary-total"><strong>Total due</strong><strong>{money(totals.total)}</strong></div></div>
        <div className="bill-actions"><button className="secondary-button hold-button" onClick={holdBill} disabled={!lines.length}>Hold bill</button><button className="primary-button checkout-button" onClick={() => setShowPayment(true)} disabled={!lines.length}>Charge {money(totals.total)} <ChevronRight size={16} /></button></div>
        <div className="shortcut-hint"><kbd>F2</kbd> Focus scanner <span>·</span> <kbd>ENTER</kbd> Add scanned item</div>
      </section>
    </div>
    {showPayment && <Modal title="Take payment" onClose={() => setShowPayment(false)}><div className="payment-total"><span>Amount due</span><strong>{money(totals.total)}</strong></div><div className="payment-methods">{(['cash', 'upi', 'card'] as const).map((method) => <button key={method} className={`payment-option ${paymentMethod === method ? 'payment-selected' : ''}`} onClick={() => setPaymentMethod(method)}><span>{method === 'cash' ? <Wallet /> : method === 'upi' ? <ArrowLeftRight /> : <CreditCard />}</span><strong>{method.toUpperCase()}</strong>{paymentMethod === method && <Check size={16} />}</button>)}</div><div className="demo-notice"><AlertTriangle size={16} /><span><strong>Demo payment only.</strong> This records a simulated/manual tender in StockMart; it does not contact a bank, UPI app or payment gateway.</span></div><div className="modal-actions"><button className="secondary-button" onClick={() => setShowPayment(false)}>Back to bill</button><button className="primary-button" onClick={checkout} disabled={busy}>{busy ? 'Recording…' : `Record ${money(totals.total)}`}</button></div></Modal>}
    {held && <Modal title="Held bills" onClose={() => setHeld(false)}><p className="modal-subtitle">Resume a saved bill to continue checkout.</p>{heldBills.length ? <div className="held-list">{heldBills.map((bill) => <div className="held-row" key={bill.id}><div><strong>{bill.customerName || 'Walk-in customer'}</strong><small>{bill.items.length} products · {new Date(bill.createdAt).toLocaleString()}</small></div><button className="secondary-button small-button" onClick={() => void resumeBill(bill.id)}>Resume</button></div>)}</div> : <EmptyState title="No held bills" message="Bills you hold will be saved here." />}</Modal>}
    {receipt && <ReceiptModal result={receipt} onClose={() => setReceipt(null)} onToast={onToast} />}
  </>
}

function ProductsPage({ user, onToast }: { user: User; onToast: (message: string) => void }) {
  const [products, setProducts] = useState<Product[]>([])
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Product | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [loading, setLoading] = useState(true)
  const fileRef = useRef<HTMLInputElement>(null)
  const load = () => window.stockmart.products(search).then(setProducts).catch((error) => onToast(String(error))).finally(() => setLoading(false))
  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer) }, [search])
  const exportCsv = () => downloadCsv('stockmart-products.csv', products.map((product) => ({
    name: product.name, sku: product.sku, category: product.category, brand: product.brand,
    purchasePrice: product.purchasePrice, wholesalePrice: product.wholesalePrice, retailPrice: product.retailPrice,
    mrp: product.mrp, quantity: product.quantity, unit: product.unit, gstRate: product.gstRate,
    barcode: product.barcode, supplier: product.supplier, reorderLevel: product.reorderLevel,
  })))
  const importCsv = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('CSV files must be 10 MB or smaller.')
      const rows = parseCsv(await file.text())
      let imported = 0
      const csvNumber = (value: string | undefined, field: string, rowIndex: number, integer = false) => {
        if (!value?.trim()) return 0
        const parsed = Number(value)
        if (!Number.isFinite(parsed) || parsed < 0 || (integer && !Number.isInteger(parsed))) throw new Error(`CSV row ${rowIndex + 2} has an invalid ${field}.`)
        return parsed
      }
      const inputs = rows.map((row, index) => {
        if (!row.name || !row.sku || !row.category) throw new Error(`CSV row ${index + 2} is missing a name, SKU or category.`)
        return {
          name: row.name, sku: row.sku, category: row.category, brand: row.brand,
          purchasePrice: csvNumber(row.purchasePrice, 'purchase price', index), wholesalePrice: csvNumber(row.wholesalePrice, 'wholesale price', index),
          retailPrice: csvNumber(row.retailPrice, 'retail price', index), mrp: csvNumber(row.mrp, 'MRP', index), quantity: csvNumber(row.quantity, 'quantity', index, true),
          unit: row.unit || 'unit', gstRate: csvNumber(row.gstRate, 'GST rate', index), barcode: row.barcode || undefined,
          supplier: row.supplier, reorderLevel: csvNumber(row.reorderLevel, 'reorder level', index, true) || 10,
        }
      })
      imported = await window.stockmart.importProducts(inputs)
      await load()
      onToast(`${imported} product rows imported.`)
    } catch (error) { onToast(`Import stopped: ${error instanceof Error ? error.message : String(error)}`) }
    finally { if (fileRef.current) fileRef.current.value = '' }
  }
  return <>
    <PageHeading eyebrow="CATALOGUE" title="Products" description="Manage pricing, stock levels, tax and barcode details." actions={<>{user.role === 'admin' && <><button className="secondary-button" onClick={() => fileRef.current?.click()}><ArrowDownToLine size={16} />Import CSV</button><input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(event) => void importCsv(event.target.files?.[0])} /></>}<button className="secondary-button" onClick={exportCsv}><Download size={16} />Export</button>{user.role === 'admin' && <button className="primary-button" onClick={() => { setEditing(null); setShowForm(true) }}><Plus size={16} />Add product</button>}</>} />
    <section className="panel data-panel"><div className="toolbar"><div className="search-field table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, SKU, barcode…" /></div><span className="results-count">{products.length} products</span></div>
      {loading ? <Loading /> : <div className="table-scroll"><table><thead><tr><th>PRODUCT</th><th>SKU / BARCODE</th><th>CATEGORY</th><th>STOCK</th><th>WHOLESALE</th><th>RETAIL</th><th>GST</th><th></th></tr></thead><tbody>{products.map((product) => <tr key={product.id}><td><div className="table-product">{product.image ? <img className="table-product-icon product-thumb" src={product.image} alt="" /> : <span className="table-product-icon">{product.name.slice(0, 1)}</span>}<span><strong>{product.name}</strong><small>{product.brand || '—'}</small></span></div></td><td><span className="cell-strong">{product.sku}</span><small className="table-subtext">{product.barcode || 'No barcode'}</small></td><td><span className="category-chip">{product.category}</span></td><td><span className={product.quantity <= product.reorderLevel ? 'stock-low' : 'cell-strong'}>{product.quantity} {product.unit}</span></td><td>{money(product.wholesalePrice)}</td><td className="cell-strong">{money(product.retailPrice)}</td><td>{product.gstRate}%</td><td><div className="row-actions">{user.role === 'admin' && <button className="icon-button" onClick={() => { setEditing(product); setShowForm(true) }} title="Edit product"><FileText size={15} /></button>}{user.role === 'admin' && <button className="icon-button danger-icon" onClick={async () => { if (!window.confirm(`Delete ${product.name}?`)) return; try { await window.stockmart.deleteProduct(product.id); await load(); onToast('Product deleted.') } catch (error) { onToast(error instanceof Error ? error.message : String(error)) } }} title="Delete product"><Trash2 size={15} /></button>}</div></td></tr>)}</tbody></table>{products.length === 0 && <EmptyState title="No products found" message="Change your search or add products to the catalogue." />}</div>}
    </section>
    {showForm && <ProductForm product={editing} onClose={() => setShowForm(false)} onSave={async (product) => { await window.stockmart.saveProduct(product); await load(); setShowForm(false); onToast(editing ? 'Product updated.' : 'Product added.') }} />}
  </>
}

function ProductForm({ product, onClose, onSave }: { product: Product | null; onClose: () => void; onSave: (product: Partial<Product> & Pick<Product, 'name' | 'sku' | 'category'>) => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState({
    name: product?.name ?? '', sku: product?.sku ?? '', category: product?.category ?? 'Staples', brand: product?.brand ?? '',
    purchasePrice: String(product?.purchasePrice ?? 0), wholesalePrice: String(product?.wholesalePrice ?? 0),
    retailPrice: String(product?.retailPrice ?? 0), mrp: String(product?.mrp ?? 0), quantity: String(product?.quantity ?? 0),
    unit: product?.unit ?? 'unit', gstRate: String(product?.gstRate ?? 5), barcode: product?.barcode ?? '',
    supplier: product?.supplier ?? '', reorderLevel: String(product?.reorderLevel ?? 10), image: product?.image ?? '',
  })
  const set = (key: keyof typeof data, value: string) => setData((current) => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setError('')
    try {
      await onSave({
        ...(product ? { id: product.id } : {}),
        name: data.name.trim(), sku: data.sku.trim(), category: data.category.trim(),
        brand: data.brand.trim(), purchasePrice: Number(data.purchasePrice), wholesalePrice: Number(data.wholesalePrice),
        retailPrice: Number(data.retailPrice), mrp: Number(data.mrp), quantity: Number(data.quantity),
        unit: data.unit, gstRate: Number(data.gstRate), barcode: data.barcode.trim() || undefined,
        supplier: data.supplier.trim(), reorderLevel: Number(data.reorderLevel), image: data.image || null,
      })
    } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setBusy(false) }
  }
  return <Modal title={product ? 'Edit product' : 'Add product'} onClose={onClose} wide><form className="product-form" onSubmit={submit}>
    <div className="form-section-label">Product details</div><div className="form-grid"><label className="span-two">Product name<input required autoFocus maxLength={160} value={data.name} onChange={(event) => set('name', event.target.value)} /></label><label>SKU<input required maxLength={64} value={data.sku} onChange={(event) => set('sku', event.target.value)} /></label><label>Category<input required list="product-categories" value={data.category} onChange={(event) => set('category', event.target.value)} /><datalist id="product-categories">{['Staples', 'Cooking Oil', 'Dairy', 'Snacks', 'Biscuits', 'Beverages', 'Personal Care', 'Home Care', 'Packaged Food'].map((value) => <option key={value} />)}</datalist></label><label>Brand<input value={data.brand} onChange={(event) => set('brand', event.target.value)} /></label><label>Supplier<input value={data.supplier} onChange={(event) => set('supplier', event.target.value)} /></label><label className="span-two">Barcode<input value={data.barcode} onChange={(event) => set('barcode', event.target.value)} placeholder="Blank will be generated automatically" /></label><label className="span-two">Product image (PNG, JPEG or WebP, max 400 KB)<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => { const file = event.target.files?.[0]; if (!file) return; if (file.size > 400 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { setError('Choose a PNG, JPEG or WebP image under 400 KB.'); return } const reader = new FileReader(); reader.onload = () => set('image', String(reader.result)); reader.onerror = () => setError('Unable to read the selected product image.'); reader.readAsDataURL(file) }} />{data.image && <img className="product-image-preview" src={data.image} alt="Product preview" />}</label></div>
    <div className="form-section-label">Pricing, tax & stock</div><div className="form-grid three-cols"><label>Purchase price (₹)<input type="number" min="0" step="0.01" value={data.purchasePrice} onChange={(event) => set('purchasePrice', event.target.value)} /></label><label>Wholesale price (₹)<input type="number" min="0" step="0.01" value={data.wholesalePrice} onChange={(event) => set('wholesalePrice', event.target.value)} /></label><label>Retail price (₹)<input type="number" min="0" step="0.01" value={data.retailPrice} onChange={(event) => set('retailPrice', event.target.value)} /></label><label>MRP (₹)<input type="number" min="0" step="0.01" value={data.mrp} onChange={(event) => set('mrp', event.target.value)} /></label><label>Quantity<input type="number" min="0" step="1" value={data.quantity} onChange={(event) => set('quantity', event.target.value)} /></label><label>Unit<input value={data.unit} onChange={(event) => set('unit', event.target.value)} /></label><label>GST rate (%)<select value={data.gstRate} onChange={(event) => set('gstRate', event.target.value)}>{[0, 5, 12, 18, 28].map((rate) => <option key={rate} value={rate}>{rate}%</option>)}</select></label><label>Reorder level<input type="number" min="0" step="1" value={data.reorderLevel} onChange={(event) => set('reorderLevel', event.target.value)} /></label></div>
    {error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : product ? 'Save changes' : 'Add product'}</button></div>
  </form></Modal>
}

function InventoryPage({ user, onToast }: { user: User; onToast: (message: string) => void }) {
  const [products, setProducts] = useState<Product[]>([])
  const [movements, setMovements] = useState<InventoryMovement[]>([])
  const [batches, setBatches] = useState<InventoryBatch[]>([])
  const [query, setQuery] = useState('')
  const [showAdjust, setShowAdjust] = useState(false)
  const [filter, setFilter] = useState('')
  const load = () => Promise.all([window.stockmart.products(query), window.stockmart.inventoryHistory(), window.stockmart.inventoryBatches()]).then(([list, history, lots]) => { setProducts(list); setMovements(history); setBatches(lots) }).catch((error) => onToast(String(error)))
  useEffect(() => { const timer = window.setTimeout(() => void load(), 180); return () => window.clearTimeout(timer) }, [query])
  const low = products.filter((product) => product.quantity <= product.reorderLevel)
  const filteredMovements = filter ? movements.filter((move) => move.type === filter) : movements
  return <>
    <PageHeading eyebrow="INVENTORY CONTROL" title="Stock movements" description="Receive stock, track adjustments and review inventory history." actions={user.role === 'admin' ? <button className="primary-button" onClick={() => setShowAdjust(true)}><Plus size={16} />Record movement</button> : null} />
    <div className="stat-grid inventory-stats"><StatCard label="Tracked products" value={products.length.toLocaleString('en-IN')} icon={<Package />} note="Active catalogue" /><StatCard label="Available units" value={products.reduce((sum, product) => sum + product.quantity, 0).toLocaleString('en-IN')} icon={<Boxes />} note="Across all products" /><StatCard label="Low stock" value={low.length.toLocaleString('en-IN')} icon={<AlertTriangle />} note="At or below reorder level" warn={Boolean(low.length)} /><StatCard label="Movements logged" value={movements.length.toLocaleString('en-IN')} icon={<ArrowLeftRight />} note="Recent activity" /></div>
    <section className="panel data-panel batch-panel"><div className="panel-header section-table-header"><div><h2>Tracked batches & expiry</h2><p>Received lots, remaining quantities and expiry dates</p></div><span className="results-count">{batches.length} batches</span></div><div className="table-scroll"><table><thead><tr><th>PRODUCT</th><th>BATCH</th><th>EXPIRY DATE</th><th>REMAINING</th><th>STATUS</th></tr></thead><tbody>{batches.map((batch) => { const expired = batch.expiryDate ? new Date(`${batch.expiryDate}T00:00:00`) < new Date(new Date().toDateString()) : false; return <tr key={batch.id}><td><span className="cell-strong">{batch.productName}</span><small className="table-subtext">{batch.sku}</small></td><td>{batch.batchCode}</td><td>{batch.expiryDate ?? 'Not set'}</td><td className="cell-strong">{batch.quantity}</td><td><StatusTag status={expired ? 'Expired' : batch.quantity === 0 ? 'Depleted' : 'Available'} /></td></tr> })}</tbody></table>{!batches.length && <EmptyState title="No batches tracked" message="Record a stock-in movement with a batch code to track expiry dates." />}</div></section>
    <section className="panel data-panel"><div className="panel-header section-table-header"><div><h2>Movement history</h2><p>Stock adjustments and sales deductions</p></div><div className="heading-actions"><div className="search-field table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search product or SKU" /></div><select className="filter-select" value={filter} onChange={(event) => setFilter(event.target.value)}><option value="">All movements</option><option value="stock-in">Stock in</option><option value="stock-out">Stock out</option><option value="adjustment">Adjustment</option><option value="sale">Sale</option><option value="damage">Damaged</option><option value="expiry">Expired</option></select></div></div><div className="table-scroll"><table><thead><tr><th>PRODUCT</th><th>MOVEMENT</th><th>QUANTITY</th><th>NOTE</th><th>RECORDED BY</th><th>DATE</th></tr></thead><tbody>{filteredMovements.map((item) => <tr key={item.id}><td><span className="cell-strong">{item.productName}</span><small className="table-subtext">{item.sku}</small></td><td><MovementTag type={item.type} /></td><td className="cell-strong">{item.type === 'stock-in' ? '+' : item.type === 'sale' || item.type === 'stock-out' || item.type === 'damage' || item.type === 'expiry' ? '−' : '±'}{item.quantity}</td><td>{item.note || '—'}</td><td>{item.userName}</td><td>{new Date(item.createdAt).toLocaleString('en-IN')}</td></tr>)}</tbody></table>{!filteredMovements.length && <EmptyState title="No movements recorded" message="Stock activity and sales deductions will appear here." />}</div></section>
    {showAdjust && <StockForm products={products} user={user} onClose={() => setShowAdjust(false)} onSave={async (input) => { await window.stockmart.adjustStock(input); await load(); setShowAdjust(false); onToast('Inventory movement recorded.') }} />}
  </>
}

function StockForm({ products, user, onClose, onSave }: { products: Product[]; user: User; onClose: () => void; onSave: (input: { productId: number; quantity: number; type: InventoryMovement['type']; note: string; batchCode: string; expiryDate?: string; userId: number }) => Promise<void> }) {
  const [productId, setProductId] = useState(products[0]?.id ?? 0)
  const [quantity, setQuantity] = useState(1)
  const [type, setType] = useState<InventoryMovement['type']>('stock-in')
  const [note, setNote] = useState('')
  const [batchCode, setBatchCode] = useState('')
  const [expiryDate, setExpiryDate] = useState('')
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => { event.preventDefault(); try { await onSave({ productId, quantity, type, note, batchCode, expiryDate: expiryDate || undefined, userId: user.id }) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } }
  return <Modal title="Record stock movement" onClose={onClose}><form className="form-stack" onSubmit={submit}><label>Product<select value={productId} onChange={(event) => setProductId(Number(event.target.value))}>{products.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.quantity} in stock</option>)}</select></label><label>Movement type<select value={type} onChange={(event) => setType(event.target.value as InventoryMovement['type'])}><option value="stock-in">Stock in / received</option><option value="stock-out">Stock out</option><option value="adjustment">Adjustment (remove units)</option><option value="damage">Damaged</option><option value="expiry">Expired</option></select></label><label>Quantity<input type="number" min="1" step="1" required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label><label>Batch code{type === 'expiry' && <span className="required-note">Required for expiry removal</span>}<input maxLength={80} required={type === 'expiry'} value={batchCode} onChange={(event) => setBatchCode(event.target.value)} placeholder={type === 'stock-in' ? 'Lot or supplier batch number' : 'Optional; leave blank to consume earliest batch'} /></label><label>Expiry date<input type="date" value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} /></label><label>Note<input maxLength={300} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Reason or reference" /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button">Save movement</button></div></form></Modal>
}

function BarcodesPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [selected, setSelected] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const [settings, setSettings] = useState<BusinessSettings | null>(null)
  const [preview, setPreview] = useState(false)
  useEffect(() => { window.stockmart.products().then(setProducts); window.stockmart.settings().then(setSettings) }, [])
  const filtered = products.filter((product) => `${product.name} ${product.sku} ${product.barcode}`.toLowerCase().includes(search.toLowerCase()))
  const chosen = products.filter((product) => selected.includes(product.id))
  const allVisibleSelected = filtered.length > 0 && filtered.every((product) => selected.includes(product.id))
  const toggleAll = () => setSelected((value) => allVisibleSelected ? value.filter((id) => !filtered.some((product) => product.id === id)) : [...new Set([...value, ...filtered.map((product) => product.id)])])
  return <>
    <PageHeading eyebrow="BARCODE WORKSPACE" title="Barcode labels" description="Preview Code 128 and valid EAN-13 labels before printing." actions={<><button className="secondary-button" onClick={() => setSelected(products.map((product) => product.id))}><Check size={15} />Select all</button><button className="primary-button" disabled={!chosen.length} onClick={() => setPreview(true)}><Printer size={16} />Print preview ({chosen.length})</button></>} />
    <div className="barcode-info"><div className="info-icon"><BarcodeIcon size={17} /></div><div><strong>Label setup</strong><span>Configured label size: {settings?.labelWidth ?? 50} × {settings?.labelHeight ?? 30} mm · Thermal printers use Windows-installed drivers.</span></div><span className="demo-chip">SIMULATED PREVIEW</span></div>
    <section className="panel data-panel"><div className="toolbar"><div className="search-field table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find product or barcode…" /></div><button className="text-button" onClick={toggleAll}>{allVisibleSelected ? 'Clear selection' : 'Select visible'}</button></div><div className="barcode-table">    {filtered.map((product) => <label className={`barcode-row ${selected.includes(product.id) ? 'barcode-selected' : ''}`} key={product.id}><input type="checkbox" checked={selected.includes(product.id)} onChange={() => setSelected((current) => current.includes(product.id) ? current.filter((id) => id !== product.id) : [...current, product.id])} /><span className="barcode-preview"><Barcode value={product.barcode} height={38} /></span><span className="barcode-product"><strong>{product.name}</strong><small>{product.brand} · {product.category}</small></span><span className="barcode-value"><strong>{product.barcode || 'Barcode pending'}</strong><small>{isValidEan13(product.barcode) ? 'EAN-13 format' : 'Code 128 format'}</small></span><span className="barcode-price">{money(product.retailPrice)}</span></label>)}</div>{!filtered.length && <EmptyState title="No products found" message="Try another search." />}</section>
    {preview && <Modal title="Print preview" onClose={() => setPreview(false)} wide><p className="modal-subtitle">Preview labels at the configured size. Printing opens the installed system printer dialog.</p><div className="print-preview-grid">{chosen.map((product) => <div className="print-label" style={{ width: `${Math.min(settings?.labelWidth ?? 50, 80)}mm`, minHeight: `${Math.min(settings?.labelHeight ?? 30, 60)}mm` }} key={product.id}><strong>{product.name}</strong><Barcode value={product.barcode} height={37} /><small>{product.barcode}</small><span>{money(product.retailPrice)}</span></div>)}</div><div className="modal-actions no-print"><button className="secondary-button" onClick={() => setPreview(false)}>Close preview</button><button className="primary-button" onClick={() => window.print()}><Printer size={15} />Print labels</button></div></Modal>}
  </>
}

function SalesPage({ onToast }: { onToast: (message: string) => void }) {
  const [sales, setSales] = useState<Sale[]>([])
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [query, setQuery] = useState('')
  const [receipt, setReceipt] = useState<CheckoutResult | null>(null)
  useEffect(() => { window.stockmart.sales().then(setSales); window.stockmart.dashboard().then(setDashboard) }, [])
  const filtered = sales.filter((sale) => `${sale.invoiceNumber} ${sale.customerName} ${sale.cashierName}`.toLowerCase().includes(query.toLowerCase()))
  const revenue = sales.reduce((sum, sale) => sum + sale.total, 0)
  const profit = dashboard?.profitTotal ?? 0
  const exportSales = () => downloadCsv('stockmart-sales.csv', filtered.map((sale) => ({
    invoiceNumber: sale.invoiceNumber, createdAt: sale.createdAt, customerName: sale.customerName,
    itemCount: sale.itemCount, subtotal: sale.subtotal, discount: sale.discount, cgst: sale.cgst, sgst: sale.sgst,
    igst: sale.igst, total: sale.total, paymentMethod: sale.paymentMethod, paymentStatus: sale.paymentStatus,
    cashierName: sale.cashierName,
  })))
  return <>
    <PageHeading eyebrow="SALES & ANALYTICS" title="Sales reports" description="Review recorded checkouts and recent revenue trends." actions={<button className="secondary-button" onClick={exportSales}><Download size={16} />Export CSV</button>} />
    <div className="stat-grid"><StatCard label="Sales recorded" value={sales.length.toLocaleString('en-IN')} icon={<ShoppingCart />} note="Recent transaction history" /><StatCard label="Gross revenue" value={money(revenue)} icon={<CircleDollarSign />} note="All listed sales" accent /><StatCard label="Today" value={money(dashboard?.todayRevenue ?? 0)} icon={<BarChart3 />} note="Today's revenue" /><StatCard label="Gross profit" value={money(profit)} icon={<Activity />} note="Before overhead and operating costs" /></div>
    <section className="panel report-chart-panel"><div className="panel-header"><div><h2>Monthly revenue</h2><p>Recorded revenue from the last 6 months</p></div><span className="chart-legend"><i />Monthly sales</span></div><div className="report-chart">{dashboard ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={dashboard.monthlySales} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}><defs><linearGradient id="reportFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2563eb" stopOpacity={0.14} /><stop offset="95%" stopColor="#2563eb" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke="#eef1f6" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#8a94a6' }} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: '#8a94a6' }} tickFormatter={(value) => value >= 1000 ? `₹${value / 1000}k` : `₹${value}`} /><Tooltip formatter={(value) => money(Number(value))} /><Area type="monotone" dataKey="sales" stroke="#2862d7" strokeWidth={2.3} fill="url(#reportFill)" /></AreaChart></ResponsiveContainer> : <Loading />}</div></section>
    <section className="panel data-panel sales-list-panel"><div className="panel-header section-table-header"><div><h2>Transaction history</h2><p>Most recent 500 invoices · payments are manual or simulated</p></div><div className="search-field table-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search invoice or customer" /></div></div><div className="table-scroll"><table><thead><tr><th>INVOICE</th><th>DATE / TIME</th><th>CUSTOMER</th><th>ITEMS</th><th>PAYMENT</th><th>RECORD TYPE</th><th className="align-right">TOTAL</th><th></th></tr></thead><tbody>{filtered.map((sale) => <tr key={sale.id}><td className="cell-strong">{sale.invoiceNumber}</td><td>{new Date(sale.createdAt).toLocaleString('en-IN')}</td><td>{sale.customerName}</td><td>{sale.itemCount}</td><td><PaymentLabel method={sale.paymentMethod} /></td><td><StatusTag status={sale.paymentStatus === 'simulated' ? 'Simulated' : 'Recorded'} /></td><td className="align-right cell-strong">{money(sale.total)}</td><td><button className="icon-button" title="View or reprint invoice" onClick={async () => { try { setReceipt(await window.stockmart.invoice(sale.id)) } catch (error) { onToast(error instanceof Error ? error.message : String(error)) } }}><FileText size={15} /></button></td></tr>)}</tbody></table>{!filtered.length && <EmptyState title="No transactions found" message="Completed checkouts will appear in this report." />}</div></section>
    {receipt && <ReceiptModal result={receipt} onClose={() => setReceipt(null)} onToast={onToast} />}
  </>
}

function DirectoryPage({ type, user, onToast }: { type: 'suppliers' | 'customers'; user: User; onToast: (message: string) => void }) {
  const [items, setItems] = useState<Supplier[] | Customer[]>([])
  const [showForm, setShowForm] = useState(false)
  const [search, setSearch] = useState('')
  const isSupplier = type === 'suppliers'
  const load = () => (isSupplier ? window.stockmart.suppliers() : window.stockmart.customers()).then(setItems).catch((error) => onToast(String(error)))
  useEffect(() => { void load() }, [type])
  const filtered = items.filter((item) => `${item.name} ${'contact' in item ? item.contact : item.phone} ${item.email} ${item.gstin}`.toLowerCase().includes(search.toLowerCase()))
  const canAdd = user.role === 'admin' || !isSupplier
  const save = async (values: Omit<Supplier, 'id'>) => {
    if (isSupplier) await window.stockmart.addSupplier(values)
    else await window.stockmart.addCustomer({ name: values.name, phone: values.contact, email: values.email, address: values.address, gstin: values.gstin })
    await load(); setShowForm(false); onToast(`${isSupplier ? 'Supplier' : 'Customer'} added.`)
  }
  return <>
    <PageHeading eyebrow={isSupplier ? 'VENDOR NETWORK' : 'CUSTOMER DIRECTORY'} title={isSupplier ? 'Suppliers' : 'Customers'} description={isSupplier ? 'Keep supplier contact and GST details in one place.' : 'Manage customer records for faster counter service.'} actions={canAdd ? <button className="primary-button" onClick={() => setShowForm(true)}><Plus size={16} />Add {isSupplier ? 'supplier' : 'customer'}</button> : null} />
    <section className="panel data-panel"><div className="toolbar"><div className="search-field table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={`Search ${type}…`} /></div><span className="results-count">{items.length} {type}</span></div><div className="table-scroll"><table><thead><tr><th>NAME</th><th>CONTACT</th><th>EMAIL</th><th>GSTIN</th><th>ADDRESS</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td className="cell-strong">{item.name}</td><td>{'contact' in item ? item.contact : item.phone}</td><td>{item.email || '—'}</td><td>{item.gstin || '—'}</td><td>{item.address || '—'}</td></tr>)}</tbody></table>{!filtered.length && <EmptyState title={`No ${type} found`} message="Add a record to keep useful business details handy." />}</div></section>
    {showForm && <DirectoryForm title={`Add ${isSupplier ? 'supplier' : 'customer'}`} onClose={() => setShowForm(false)} onSave={save} />}
  </>
}

function DirectoryForm({ title, onClose, onSave }: { title: string; onClose: () => void; onSave: (input: Omit<Supplier, 'id'>) => Promise<void> }) {
  const [values, setValues] = useState({ name: '', contact: '', email: '', address: '', gstin: '' })
  const [error, setError] = useState('')
  const set = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }))
  const submit = async (event: FormEvent) => { event.preventDefault(); try { await onSave(values) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } }
  return <Modal title={title} onClose={onClose}><form className="form-stack" onSubmit={submit}><label>Name<input required value={values.name} onChange={(event) => set('name', event.target.value)} /></label><label>Phone / contact<input value={values.contact} onChange={(event) => set('contact', event.target.value)} /></label><label>Email<input type="email" value={values.email} onChange={(event) => set('email', event.target.value)} /></label><label>GSTIN<input value={values.gstin} onChange={(event) => set('gstin', event.target.value)} /></label><label>Address<textarea rows={2} value={values.address} onChange={(event) => set('address', event.target.value)} /></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button">Save record</button></div></form></Modal>
}

function UsersPage({ user, onToast }: { user: User; onToast: (message: string) => void }) {
  const [users, setUsers] = useState<User[]>([])
  const [activity, setActivity] = useState<{ action: string; username: string; createdAt: string }[]>([])
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const load = () => Promise.all([window.stockmart.users(), window.stockmart.activity()]).then(([list, history]) => { setUsers(list); setActivity(history) }).catch((reason) => setError(reason instanceof Error ? reason.message : String(reason)))
  useEffect(() => { void load() }, [])
  if (user.role !== 'admin') return <PageHeading eyebrow="ACCESS CONTROL" title="Team & activity" description="Only administrators can view user accounts and activity." />
  return <>
    <PageHeading eyebrow="ACCESS CONTROL" title="Team & activity" description="Manage administrator and cashier accounts with role-based access." actions={<button className="primary-button" onClick={() => setShowForm(true)}><Plus size={16} />Add team member</button>} />
    {error && <ErrorState message={error} />}
    <div className="split-panels"><section className="panel data-panel"><div className="panel-header"><div><h2>Team members</h2><p>Access is enforced in the local backend.</p></div></div><div className="team-list">{users.map((item) => <div className="team-row" key={item.id}><div className="user-avatar">{item.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div className="team-person"><strong>{item.name}</strong><small>@{item.username}</small></div><span className={`role-chip role-${item.role}`}>{item.role}</span></div>)}</div></section><section className="panel data-panel"><div className="panel-header"><div><h2>Recent activity</h2><p>Latest sign-ins and actions</p></div><Activity size={17} className="muted-icon" /></div><div className="activity-list">{activity.slice(0, 12).map((item, index) => <div className="activity-row" key={`${item.createdAt}-${index}`}><span className="activity-dot" /><div><strong>{item.action}</strong><small>{item.username} · {new Date(item.createdAt).toLocaleString('en-IN')}</small></div></div>)}</div></section></div>
    {showForm && <UserForm onClose={() => setShowForm(false)} onSave={async (input) => { await window.stockmart.createUser(input); await load(); setShowForm(false); onToast('Team member created.') }} />}
  </>
}

function UserForm({ onClose, onSave }: { onClose: () => void; onSave: (input: { name: string; username: string; password: string; role: 'admin' | 'cashier' }) => Promise<void> }) {
  const [values, setValues] = useState({ name: '', username: '', password: '', role: 'cashier' as 'admin' | 'cashier' })
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => { event.preventDefault(); try { await onSave(values) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } }
  return <Modal title="Add team member" onClose={onClose}><form className="form-stack" onSubmit={submit}><label>Full name<input required value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} /></label><label>Username<input required minLength={3} value={values.username} onChange={(event) => setValues({ ...values, username: event.target.value })} /></label><label>Temporary password<input required minLength={8} type="password" value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} /></label><label>Role<select value={values.role} onChange={(event) => setValues({ ...values, role: event.target.value as 'admin' | 'cashier' })}><option value="cashier">Cashier</option><option value="admin">Administrator</option></select></label>{error && <div className="form-error">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button className="primary-button">Create account</button></div></form></Modal>
}

function SettingsPage({ user, onToast }: { user: User; onToast: (message: string) => void }) {
  const [settings, setSettings] = useState<BusinessSettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [databaseBusy, setDatabaseBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { window.stockmart.settings().then(setSettings).catch((reason) => setError(String(reason))) }, [])
  if (user.role !== 'admin') return <PageHeading eyebrow="CONFIGURATION" title="Business settings" description="Only administrators can change business and tax settings." />
  if (error) return <ErrorState message={error} />
  if (!settings) return <Loading />
  const update = (key: keyof BusinessSettings, value: string | number | boolean) => setSettings((current) => current ? { ...current, [key]: value } : current)
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setSaving(true)
    try { await window.stockmart.saveSettings(settings); onToast('Business settings saved.') }
    catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
    finally { setSaving(false) }
  }
  return <>
    <PageHeading eyebrow="CONFIGURATION" title="Business settings" description="Configure invoice details, GST handling and barcode label dimensions." />
    <form className="settings-layout" onSubmit={submit}><div className="settings-main">
      <section className="panel settings-card"><div className="settings-card-heading"><div className="settings-section-icon"><Building2 size={18} /></div><div><h2>Business profile</h2><p>Details printed on customer invoices.</p></div></div><div className="form-grid"><label className="span-two">Business name<input required value={settings.businessName} onChange={(event) => update('businessName', event.target.value)} /></label><label className="span-two">Business address<textarea rows={2} value={settings.address} onChange={(event) => update('address', event.target.value)} /></label><label>GSTIN<input value={settings.gstin} onChange={(event) => update('gstin', event.target.value.toUpperCase())} /></label><label>Phone<input value={settings.phone} onChange={(event) => update('phone', event.target.value)} /></label><label>State code<input maxLength={2} value={settings.stateCode} onChange={(event) => update('stateCode', event.target.value)} /></label></div></section>
      <section className="panel settings-card"><div className="settings-card-heading"><div className="settings-section-icon"><FileText size={18} /></div><div><h2>Tax & payments</h2><p>GST split and payment record mode.</p></div></div><div className="settings-form-row"><div><strong>GST jurisdiction</strong><small>Intra-state uses CGST + SGST; inter-state uses IGST.</small></div><select className="setting-select" value={settings.taxMode} onChange={(event) => update('taxMode', event.target.value)}><option value="intra">Intra-state (CGST + SGST)</option><option value="inter">Inter-state (IGST)</option></select></div><div className="settings-form-row"><div><strong>Demo payment mode</strong><small>On: checkouts are labeled simulated. Off: tender is manually recorded only; no gateway is connected.</small></div><label className="switch"><input type="checkbox" checked={settings.demoMode} onChange={(event) => update('demoMode', event.target.checked)} /><span /></label></div></section>
      <section className="panel settings-card"><div className="settings-card-heading"><div className="settings-section-icon"><BarcodeIcon size={18} /></div><div><h2>Barcode labels</h2><p>Label dimensions for print preview.</p></div></div><div className="form-grid two-cols"><label>Width (mm)<input type="number" min="20" max="100" value={settings.labelWidth} onChange={(event) => update('labelWidth', Number(event.target.value))} /></label><label>Height (mm)<input type="number" min="10" max="80" value={settings.labelHeight} onChange={(event) => update('labelHeight', Number(event.target.value))} /></label></div></section>
    </div><aside className="settings-aside"><div className="panel settings-aside-card"><div className="aside-check"><ShieldCheck size={19} /></div><strong>Local-first security</strong><p>Business data stays in your Windows user profile. Staff roles are checked in the Electron main process.</p><ul><li>SQLite database with WAL journal</li><li>Passwords hashed with bcrypt</li><li>Renderer has no Node.js access</li></ul></div><div className="panel settings-aside-card"><div className="aside-check aside-warning"><AlertTriangle size={19} /></div><strong>Demo environment</strong><p>Use demo mode for presentations. Back up your database before using real store data.</p><button className="secondary-button full-width" type="button" onClick={() => onToast('Use your operating system printer dialog for invoice and label previews.')}>Printer setup guide</button></div><div className="panel settings-aside-card"><div className="aside-check"><Download size={18} /></div><strong>Database backup</strong><p>Export an SQLite backup file, or restore from a validated StockMart backup. Restore restarts the app.</p><button className="secondary-button full-width" type="button" disabled={databaseBusy} onClick={async () => { setDatabaseBusy(true); try { const path = await window.stockmart.backupDatabase(); if (path) onToast(`Database backup saved to ${path}`) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) } finally { setDatabaseBusy(false) } }}>Back up database</button>    <button className="secondary-button full-width" type="button" disabled={databaseBusy} onClick={async () => { if (!window.confirm('Restore a backup? This replaces the current local database and restarts StockMart.')) return; setDatabaseBusy(true); try { const path = await window.stockmart.restoreDatabase(); if (!path) setDatabaseBusy(false) } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); setDatabaseBusy(false) } }}>Restore backup</button></div></aside>
      <div className="settings-save"><span className="muted-small">{error && <span className="form-error">{error}</span>}</span><button className="primary-button" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button></div>
    </form>
  </>
}

function ReceiptModal({ result, onClose, onToast }: { result: CheckoutResult; onClose: () => void; onToast: (message: string) => void }) {
  const { sale, lines } = result
  const [business, setBusiness] = useState<BusinessSettings | null>(null)
  const [businessError, setBusinessError] = useState('')
  const [exporting, setExporting] = useState(false)
  useEffect(() => { window.stockmart.settings().then(setBusiness).catch((error) => setBusinessError(error instanceof Error ? error.message : String(error))) }, [])
  const exportPdf = async () => {
    setExporting(true)
    try {
      const path = await window.stockmart.exportInvoicePdf(sale.id)
      if (path) onToast(`Invoice PDF saved to ${path}`)
    } catch (error) { onToast(error instanceof Error ? error.message : String(error)) }
    finally { setExporting(false) }
  }
  return <Modal title="Invoice preview" onClose={onClose} wide><div className="receipt-toolbar"><div><div className="receipt-success"><Check size={15} />Sale recorded</div><p>{sale.paymentStatus === 'simulated' ? 'Simulated demo payment · no gateway transaction' : 'Manual tender record · no gateway transaction'}</p></div><div className="heading-actions"><button className="secondary-button" onClick={() => void exportPdf()} disabled={exporting}><Download size={15} />{exporting ? 'Exporting…' : 'Export PDF'}</button><button className="secondary-button" onClick={() => window.print()}><Printer size={15} />Print receipt</button></div></div>{businessError && <div className="form-error">{businessError}</div>}<div className="receipt-paper"><div className="receipt-center"><strong>{business?.businessName ?? 'StockMart Wholesale & Supermarket'}</strong><span>{business?.address ?? 'Market Road, Bengaluru, Karnataka'}</span><span>GSTIN: {business?.gstin ?? '29AABCS1234F1Z5'}</span><span>{business?.phone ?? ''}</span></div><div className="receipt-dash" /><div className="receipt-meta"><span>Invoice</span><strong>{sale.invoiceNumber}</strong><span>Date</span><strong>{new Date(sale.createdAt).toLocaleString('en-IN')}</strong><span>Customer</span><strong>{sale.customerName}</strong></div><div className="receipt-dash" /><div className="receipt-lines">{lines.map((line) => <div key={line.productId}><span>{line.name} × {line.quantity}</span><strong>{money(line.quantity * line.unitPrice)}</strong></div>)}</div><div className="receipt-dash" /><div className="receipt-totals"><span>Subtotal</span><span>{money(sale.subtotal)}</span><span>Discount</span><span>− {money(sale.discount)}</span><span>CGST</span><span>{money(sale.cgst)}</span><span>SGST</span><span>{money(sale.sgst)}</span><span>IGST</span><span>{money(sale.igst)}</span><strong>Total</strong><strong>{money(sale.total)}</strong></div><div className="receipt-dash" /><div className="receipt-center"><span>{sale.paymentMethod.toUpperCase()} · {sale.paymentStatus.toUpperCase()}</span><strong>Thank you for shopping with us!</strong></div></div><div className="modal-actions"><button className="secondary-button" onClick={onClose}>Done</button><button className="primary-button" onClick={() => window.print()}><Printer size={15} />Print invoice</button></div></Modal>
}

function Modal({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  useEffect(() => { const handle = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }; window.addEventListener('keydown', handle); return () => window.removeEventListener('keydown', handle) }, [onClose])
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div><div className="modal-body">{children}</div></section></div>
}

function PaymentLabel({ method }: { method: Sale['paymentMethod'] }) {
  const Icon = method === 'cash' ? Wallet : method === 'upi' ? ArrowLeftRight : CreditCard
  return <span className="payment-label"><Icon size={14} />{method.toUpperCase()}</span>
}
function StatusTag({ status }: { status: string }) { const kind = status.toLowerCase(); return <span className={`status-tag ${kind === 'simulated' ? 'status-simulated' : kind === 'expired' ? 'status-expired' : kind === 'depleted' ? 'status-depleted' : 'status-recorded'}`}><i />{status}</span> }
function MovementTag({ type }: { type: InventoryMovement['type'] }) { return <span className={`movement-tag movement-${type}`}>{type.replace('-', ' ')}</span> }
function EmptyState({ title, message }: { title: string; message: string }) { return <div className="empty-state"><div><FileSpreadsheet size={22} /></div><strong>{title}</strong><p>{message}</p></div> }
function Loading() { return <div className="loading-state"><span className="spinner" />Loading…</div> }
function ErrorState({ message }: { message: string }) { return <div className="error-state"><AlertTriangle size={18} /><span>{message}</span></div> }

function downloadCsv(filename: string, rows: Record<string, string | number | undefined>[]) {
  if (!rows.length) return
  const columns = Object.keys(rows[0])
  const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`
  const contents = [columns.map(escape).join(','), ...rows.map((row) => columns.map((column) => escape(row[column])).join(','))].join('\r\n')
  const url = URL.createObjectURL(new Blob([`\uFEFF${contents}`], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url; link.download = filename; link.click()
  URL.revokeObjectURL(url)
}

function parseCsv(contents: string) {
  const matrix: string[][] = []
  let row: string[] = []
  let value = ''
  let quoted = false
  for (let index = 0; index < contents.length; index++) {
    const char = contents[index]
    if (char === '"' && quoted && contents[index + 1] === '"') { value += '"'; index++ }
    else if (char === '"') quoted = !quoted
    else if (char === ',' && !quoted) { row.push(value); value = '' }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && contents[index + 1] === '\n') index++
      row.push(value); matrix.push(row); row = []; value = ''
    } else value += char
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.')
  if (value || row.length) { row.push(value); matrix.push(row) }
  const headers = matrix.shift()?.map((header, index) => (index === 0 ? header.replace(/^\uFEFF/, '') : header).trim()) ?? []
  return matrix.filter((cells) => cells.some((cell) => cell.trim())).map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index]?.trim() ?? ''])) as Record<string, string>)
}

export default App
