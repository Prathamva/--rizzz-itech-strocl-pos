# StockMart POS

StockMart POS is a local-first Electron desktop demonstration for grocery wholesalers and supermarkets. It combines product catalogue management, GST-aware billing, local inventory tracking, barcode label preview, sales reports, suppliers/customers, staff roles and business settings.

## Requirements

- Windows 10/11 (or a recent macOS/Linux desktop for development)
- Node.js 22.12 or newer and npm

## Install and run

```powershell
npm install
npm run dev
```

The first launch creates a SQLite database in Electron's per-user application data folder. Demo products, store settings, and two local accounts are seeded automatically:

| Role | Username | Password |
| --- | --- | --- |
| Administrator | `admin` | `admin123` |
| Cashier | `cashier` | `cash1234` |

Change demo credentials before using any real store data. Product and sales information remains on the computer running the app.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Electron + Vite development app |
| `npm run typecheck` | Type-check the React renderer and Electron processes |
| `npm test` | Run POS calculation and SQLite integration tests |
| `npm run build` | Create production Electron/Vite bundles |
| `npm run dist` | Build a Windows NSIS installer in `release/` |

## Demo workflow

1. Sign in as `admin` or `cashier`.
2. Open **Billing counter** (F2 focuses the barcode field); scan/enter an included product barcode or use catalogue search.
3. Choose retail/wholesale pricing, edit quantities, apply a discount, then select cash, UPI or card tender.
4. Demo mode records a **simulated** payment locally only. It never contacts a bank, UPI app or payment gateway. Turn demo mode off to record a manual tender; that still does not process a real payment.
5. View the invoice preview and use the operating-system print dialog. Barcode label previews can be printed using a Windows printer driver.

## Data, tax and security

- SQLite is powered by sql.js WebAssembly, so Electron does not need a platform-specific native database build. The database is stored in Electron's user-data folder, atomically saved to disk, and uses migrations, foreign keys, parameterized statements and transactions for checkout, stock deduction and CSV imports.
- Stock receipt and removal entries preserve optional lot codes and expiry dates. Sales consume tracked lots in earliest-expiry-first order; product quantity edits and CSV batches are logged and transactional.
- Product and barcode uniqueness are enforced in the database. Missing barcodes receive unique Code 128-compatible identifiers; valid 13-digit EAN barcodes are rendered as EAN-13.
- Passwords use bcrypt hashing. The Electron renderer runs with context isolation and sandboxing, Node integration disabled, and only a fixed preload IPC API exposed.
- Admin-only changes (catalogue, stock, business settings and staff administration) are checked in the Electron main process. Cashiers can run checkout and view operational records.
- Admins can create SQLite backups and restore a validated backup; restore restarts the app.
- GST is calculated on prices entered in the catalogue. Configure intra-state (CGST/SGST) or inter-state (IGST) handling in Business settings. Review rates and invoice details with a tax professional before production use.
- Payment statuses distinguish simulated demo tenders from manually recorded tender. No payment gateway integration is included.

## Hardware and production notes

USB barcode scanners that emulate keyboard input are supported by the billing scanner field, but have not been tested with physical scanner hardware. Printing uses the installed operating-system printer driver and Chromium's print dialog; thermal printer compatibility, paper sizing and label alignment have not been verified on physical devices.

This is a presentable local demonstration, not a payment processor or a substitute for production tax/accounting review. Protect and back up the Windows user profile containing the database. Do not distribute the seeded demo credentials as production accounts.
