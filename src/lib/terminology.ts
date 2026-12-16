/**
 * Industry-aware terminology map for Fynance.
 * Returns the right word for each concept based on the org's industry type.
 * 
 * Usage:
 *   const terms = getTerms(currentOrg?.industry_type)
 *   terms.customers  // → "Clients" for SERVICE, "Customers" otherwise
 */

export type IndustryType = 'GENERAL' | 'TEXTILE' | 'MANUFACTURING' | 'RETAIL' | 'SERVICE'

export interface TermSet {
  // Parties
  customers: string          // who you sell to
  customer: string           // singular
  vendors: string            // who you buy from
  vendor: string             // singular
  agents: string             // commission agents / brokers / reps
  agent: string              // singular

  // Documents - Sales
  invoice: string            // sales invoice label
  invoices: string
  salesOrder: string         // pre-sale order
  salesChallan: string       // delivery note

  // Documents - Purchase
  bill: string               // purchase bill label
  bills: string
  purchaseOrder: string

  // Products / Services
  products: string
  product: string

  // Misc
  godown: string             // storage / warehouse
  godowns: string

  // Short descriptors (for subtitles / empty states)
  salesDesc: string          // e.g. "Invoice your customers"
  purchaseDesc: string       // e.g. "Track supplier bills"
  customersDesc: string
  vendorsDesc: string
  agentsDesc: string
}

const TERMS: Record<IndustryType, TermSet> = {
  GENERAL: {
    customers: 'Customers',
    customer: 'Customer',
    vendors: 'Vendors',
    vendor: 'Vendor',
    agents: 'Agents / Brokers',
    agent: 'Agent',
    invoice: 'Invoice',
    invoices: 'Invoices',
    salesOrder: 'Sales Order',
    salesChallan: 'Delivery Challan',
    bill: 'Bill',
    bills: 'Bills',
    purchaseOrder: 'Purchase Order',
    products: 'Products & Services',
    product: 'Product',
    godown: 'Warehouse / Godown',
    godowns: 'Warehouses',
    salesDesc: 'Invoice your customers',
    purchaseDesc: 'Track supplier bills',
    customersDesc: 'Manage your customers',
    vendorsDesc: 'Manage your vendors & suppliers',
    agentsDesc: 'Commission agents and brokers who bring business',
  },

  TEXTILE: {
    customers: 'Parties / Customers',
    customer: 'Party',
    vendors: 'Suppliers / Weavers',
    vendor: 'Supplier',
    agents: 'Commission Agents',       // Dalals / commission agents are THE standard in textile
    agent: 'Commission Agent',
    invoice: 'Sales Bill',
    invoices: 'Sales Bills',
    salesOrder: 'Sales Order',
    salesChallan: 'Delivery Challan',
    bill: 'Purchase Bill',
    bills: 'Purchase Bills',
    purchaseOrder: 'Purchase Order',
    products: 'Items / Qualities',
    product: 'Item',
    godown: 'Godown',
    godowns: 'Godowns',
    salesDesc: 'Bill your parties for fabric & goods',
    purchaseDesc: 'Track weaver & supplier bills',
    customersDesc: 'Manage parties you sell to',
    vendorsDesc: 'Manage weavers, mills & suppliers',
    agentsDesc: 'Commission agents (dalals) who connect buyers & sellers',
  },

  MANUFACTURING: {
    customers: 'Buyers / Dealers',
    customer: 'Buyer',
    vendors: 'Raw Material Suppliers',
    vendor: 'Supplier',
    agents: 'Distributors / Channel Partners',
    agent: 'Distributor',
    invoice: 'Tax Invoice',
    invoices: 'Tax Invoices',
    salesOrder: 'Production Order',
    salesChallan: 'Dispatch Challan',
    bill: 'Supplier Bill',
    bills: 'Supplier Bills',
    purchaseOrder: 'Purchase Order',
    products: 'Finished Goods / SKUs',
    product: 'Product',
    godown: 'Store / Warehouse',
    godowns: 'Stores & Warehouses',
    salesDesc: 'Invoice your dealers & distributors',
    purchaseDesc: 'Track raw material purchases',
    customersDesc: 'Manage dealers, distributors & buyers',
    vendorsDesc: 'Manage raw material & component suppliers',
    agentsDesc: 'Distributors and channel partners who sell your products',
  },

  RETAIL: {
    customers: 'Customers',
    customer: 'Customer',
    vendors: 'Suppliers',
    vendor: 'Supplier',
    agents: 'Sales Reps / Affiliates',
    agent: 'Sales Rep',
    invoice: 'Bill / Receipt',
    invoices: 'Bills & Receipts',
    salesOrder: 'Order',
    salesChallan: 'Delivery Note',
    bill: 'Purchase Bill',
    bills: 'Purchase Bills',
    purchaseOrder: 'Purchase Order',
    products: 'Products / Items',
    product: 'Product',
    godown: 'Store / Stock Room',
    godowns: 'Stores',
    salesDesc: 'Bill your walk-in & regular customers',
    purchaseDesc: 'Track supplier & wholesale bills',
    customersDesc: 'Manage your regular customers',
    vendorsDesc: 'Manage your wholesale suppliers',
    agentsDesc: 'Sales representatives and affiliate partners',
  },

  SERVICE: {
    customers: 'Clients',
    customer: 'Client',
    vendors: 'Sub-contractors / Vendors',
    vendor: 'Sub-contractor',
    agents: 'Referral Partners',
    agent: 'Referral Partner',
    invoice: 'Service Invoice',
    invoices: 'Service Invoices',
    salesOrder: 'Service Agreement',
    salesChallan: 'Delivery Note',
    bill: 'Vendor Bill',
    bills: 'Vendor Bills',
    purchaseOrder: 'Purchase Order',
    products: 'Services',
    product: 'Service',
    godown: 'Office / Location',
    godowns: 'Offices & Locations',
    salesDesc: 'Invoice your clients for services rendered',
    purchaseDesc: 'Track sub-contractor & vendor bills',
    customersDesc: 'Manage your clients',
    vendorsDesc: 'Manage sub-contractors and vendors',
    agentsDesc: 'Partners who refer clients to you',
  },
}

export function getTerms(industryType?: string | null): TermSet {
  return TERMS[(industryType as IndustryType) ?? 'GENERAL'] ?? TERMS.GENERAL
}
