import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { AuthProvider } from '@/hooks/useAuth'
import { OrganizationProvider } from '@/hooks/useOrganization'
import { ThemeProvider } from '@/hooks/useTheme'
import { Login } from '@/pages/auth/Login'
import { Signup } from '@/pages/auth/Signup'
import { LandingPage } from '@/pages/LandingPage'
import { DashboardLayout } from '@/pages/dashboard/DashboardLayout'
import { DashboardOverview } from '@/pages/dashboard/DashboardOverview'
import { FynanceAcademy } from '@/pages/dashboard/FynanceAcademy'
import { Settings } from '@/pages/dashboard/Settings'
import { GSTR1 } from '@/pages/dashboard/tax/GSTR1'
import { GSTR2B } from '@/pages/dashboard/tax/GSTR2B'
import { ITCWorkbench } from '@/pages/dashboard/tax/ITCWorkbench'
import { GSTNoticeRegister } from '@/pages/dashboard/tax/GSTNoticeRegister'
import { TDSDeductees } from '@/pages/dashboard/tax/TDSDeductees'
import { TDSTransactions } from '@/pages/dashboard/tax/TDSTransactions'
import { ComplianceCalendar } from '@/pages/dashboard/tax/ComplianceCalendar'
import { OrganizationGuard } from '@/pages/dashboard/OrganizationGuard'
import { ChartOfAccounts } from '@/pages/dashboard/accounting/ChartOfAccounts'
import { JournalEntries } from '@/pages/dashboard/accounting/JournalEntries'
import { CreateJournalEntry } from '@/pages/dashboard/accounting/CreateJournalEntry'
import { TrialBalance } from '@/pages/dashboard/accounting/TrialBalance'
import { TallyExport } from '@/pages/dashboard/accounting/TallyExport'
import { Customers } from '@/pages/dashboard/crm/Customers'
import { Products } from '@/pages/dashboard/crm/Products'
import { PrintBarcodes } from '@/pages/dashboard/crm/PrintBarcodes'
import { SalesPipeline } from '@/pages/dashboard/crm/SalesPipeline'
import { WhatsAppIntegration } from '@/pages/dashboard/automations/WhatsApp'
import { Invoices } from '@/pages/dashboard/sales/Invoices'
import { CreateInvoice } from '@/pages/dashboard/sales/CreateInvoice'
import { SimpleSales } from '@/pages/dashboard/sales/SimpleSales'
import { Vendors } from '@/pages/dashboard/purchases/Vendors'
import { Bills } from '@/pages/dashboard/purchases/Bills'
import { CreateBill } from '@/pages/dashboard/purchases/CreateBill'
import { CommandMenu } from '@/components/CommandMenu'
import { ToastContainer } from '@/components/ui/Toast'
// Masters
import { Godowns } from '@/pages/dashboard/masters/Godowns'
import { UnitsOfMeasure } from '@/pages/dashboard/masters/UnitsOfMeasure'
import { Agents } from '@/pages/dashboard/masters/Agents'
import { Transports } from '@/pages/dashboard/masters/Transports'
// Transactions
import { SalesOrders } from '@/pages/dashboard/transactions/SalesOrders'
import { Challans } from '@/pages/dashboard/transactions/Challans'
import { CreditNotes } from '@/pages/dashboard/transactions/CreditNotes'
import { PurchaseOrders } from '@/pages/dashboard/transactions/PurchaseOrders'
import { DebitNotes } from '@/pages/dashboard/transactions/DebitNotes'
// Payments
import { PaymentVouchers } from '@/pages/dashboard/payments/PaymentVouchers'
import { ReceiptVouchers } from '@/pages/dashboard/payments/ReceiptVouchers'
import { AllVouchers } from '@/pages/dashboard/payments/AllVouchers'
// Reports
import { DayBook } from '@/pages/dashboard/reports/DayBook'
import { OutstandingReceivables } from '@/pages/dashboard/reports/OutstandingReceivables'
import { OutstandingPayables } from '@/pages/dashboard/reports/OutstandingPayables'
import { BankReconciliation } from '@/pages/dashboard/reports/BankReconciliation'
// Textile
import { GreyChallans } from '@/pages/dashboard/textile/GreyChallans'
import { GreyOrders } from '@/pages/dashboard/textile/GreyOrders'
import { WeaverBills } from '@/pages/dashboard/textile/WeaverBills'
import { JobWork } from '@/pages/dashboard/textile/JobWork'
import { LREntries } from '@/pages/dashboard/textile/LREntries'
import { Qualities } from '@/pages/dashboard/textile/Qualities'
import { MillSection } from '@/pages/dashboard/textile/MIllSection'
import { WeightVariation } from '@/pages/dashboard/textile/WeightVariation'

function App() {
  return (
    <ThemeProvider defaultTheme="light" storageKey="fynance-theme">
      <AuthProvider>
        <OrganizationProvider>
          <Router>
            <CommandMenu />
            <ToastContainer />
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/app" element={<DashboardLayout />}>
                <Route element={<OrganizationGuard />}>
                  <Route index element={<DashboardOverview />} />
                  <Route path="academy" element={<FynanceAcademy />} />
                  <Route path="settings" element={<Settings />} />

                  {/* Masters */}
                  <Route path="masters/godowns" element={<Godowns />} />
                  <Route path="masters/units" element={<UnitsOfMeasure />} />
                  <Route path="masters/agents" element={<Agents />} />
                  <Route path="masters/transports" element={<Transports />} />

                  {/* Sales */}
                  <Route path="sales/orders" element={<SalesOrders />} />
                  <Route path="sales/challans" element={<Challans />} />
                  <Route path="sales/invoices" element={<Invoices />} />
                  <Route path="sales/invoices/new" element={<CreateInvoice />} />
                  <Route path="sales/credit-notes" element={<CreditNotes />} />
                  <Route path="sales/simple" element={<SimpleSales />} />
                  <Route path="sales/cash" element={<SimpleSales />} />

                  {/* Purchases */}
                  <Route path="purchases/orders" element={<PurchaseOrders />} />
                  <Route path="purchases/vendors" element={<Vendors />} />
                  <Route path="purchases/bills" element={<Bills />} />
                  <Route path="purchases/bills/new" element={<CreateBill />} />
                  <Route path="purchases/debit-notes" element={<DebitNotes />} />

                  {/* Payments */}
                  <Route path="payments/receipt" element={<ReceiptVouchers />} />
                  <Route path="payments/payment" element={<PaymentVouchers />} />
                  <Route path="payments/all" element={<AllVouchers />} />

                  {/* CRM */}
                  <Route path="crm/pipeline" element={<SalesPipeline />} />
                  <Route path="crm/customers" element={<Customers />} />
                  <Route path="crm/products" element={<Products />} />
                  <Route path="crm/products/print" element={<PrintBarcodes />} />

                  {/* Accounting */}
                  <Route path="accounting" element={<ChartOfAccounts />} />
                  <Route path="accounting/journals" element={<JournalEntries />} />
                  <Route path="accounting/journals/new" element={<CreateJournalEntry />} />
                  <Route path="accounting/trial-balance" element={<TrialBalance />} />
                  <Route path="accounting/tally" element={<TallyExport />} />

                  {/* Reports */}
                  <Route path="reports/daybook" element={<DayBook />} />
                  <Route path="reports/receivables" element={<OutstandingReceivables />} />
                  <Route path="reports/payables" element={<OutstandingPayables />} />
                  <Route path="reports/bank-recon" element={<BankReconciliation />} />

                  {/* Tax & Compliance */}
                  <Route path="tax/gstr1" element={<GSTR1 />} />
                  <Route path="tax/gstr2b" element={<GSTR2B />} />
                  <Route path="tax/itc" element={<ITCWorkbench />} />
                  <Route path="tax/notices" element={<GSTNoticeRegister />} />
                  <Route path="tax/tds/deductees" element={<TDSDeductees />} />
                  <Route path="tax/tds/transactions" element={<TDSTransactions />} />
                  <Route path="tax/calendar" element={<ComplianceCalendar />} />

                  {/* Automations */}
                  <Route path="automations/whatsapp" element={<WhatsAppIntegration />} />

                  {/* Textile (TEXTILE orgs only) */}
                  <Route path="textile/qualities" element={<Qualities />} />
                  <Route path="textile/grey-orders" element={<GreyOrders />} />
                  <Route path="textile/grey-challans" element={<GreyChallans />} />
                  <Route path="textile/weaver-bills" element={<WeaverBills />} />
                  <Route path="textile/job-work" element={<JobWork />} />
                  <Route path="textile/lr-entries" element={<LREntries />} />
                  <Route path="textile/mill" element={<MillSection />} />
                  <Route path="textile/weight-variation" element={<WeightVariation />} />
                </Route>
              </Route>
            </Routes>
          </Router>
        </OrganizationProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

export default App
