# Fynance

**Full-stack business accounting, GST/TDS compliance, textile workflow, and CRM SaaS dashboard.**

Live Demo: [thehissa.web.app](https://thehissa.web.app)

---

## Key Modules

| Area | Capabilities |
| :--- | :--- |
| **Accounting & Ledgers** | Chart of Accounts, Journal Entries, Day Book, Bank Reconciliation, Trial Balance, Tally Export |
| **Sales, Purchases & Vouchers** | Invoices, Simple Sales, Bills, Quotations/Orders, Challans, Credit/Debit Notes, Payment & Receipt Vouchers |
| **Tax & Compliance (India)** | GSTR-1, GSTR-2B, ITC Workbench, Compliance Calendar, GST Notice Register, TDS Deductees & Transactions |
| **Textile ERP Workflows** | Grey Orders & Challans, Mill Section, Job Work, Weaver Bills, LR Entries, Qualities, Weight Variation |
| **CRM & Masters** | Customers, Vendors, Products, Sales Pipeline, Barcode Printing, Agents, Godowns, Transports, Units |
| **Automations & UX** | WhatsApp automation helpers, Command Menu (`cmdk`), Fynance Academy, multi-organization auth guard |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, React Router 7, Tailwind CSS v4
- **State, Forms & Validation:** TanStack Query, React Hook Form, Zod
- **Data Viz & UI:** Recharts, Lucide React, `cmdk`, `react-barcode`, `date-fns`
- **Backend:** Supabase (PostgreSQL, Auth, Organization Scoping)

---

## Local Setup

```bash
npm install
```

Create a `.env` file with your Supabase project credentials:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Run the dev server or build for production:

```bash
npm run dev
npm run build
npm run lint
```
