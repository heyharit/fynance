const fs = require('fs');
const path = require('path');

const baseDir = 'e:/Webd/fynance/src/pages/dashboard';

// --- BUG 1: PurchaseOrders.tsx ---
let poPath = path.join(baseDir, 'transactions/PurchaseOrders.tsx');
let poCode = fs.readFileSync(poPath, 'utf8');

poCode = poCode.replace(".from('Vendors')", ".from('vendors')");
poCode = poCode.replace(".select('*, Vendors(display_name)')", ".select('*, vendors(display_name)')");
poCode = poCode.replace("Vendor_id:     VendorId", "vendor_id:     VendorId");
poCode = poCode.replace("Vendors: { display_name: string } | null", "vendors: { display_name: string } | null");
poCode = poCode.replace(/o\.Vendors\?\.display_name/g, "o.vendors?.display_name");

const poStates = `
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
`;
poCode = poCode.replace("const [VendorId, setVendorId]     = useState('')", "const [VendorId, setVendorId]     = useState('')\n" + poStates);

const poHandler = `
  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase
      .from('vendors')
      .insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add vendor: ' + error.message, 'error') }
    else {
      setVendors(prev => [...prev, data])
      setVendorId(data.id)
      setNewVendorName('')
      setShowNewVendor(false)
      toast('Vendor added!', 'success')
    }
    setSavingVendor(false)
  }
`;
poCode = poCode.replace("const addLine    = () => setLines(prev => [...prev, emptyLine()])", poHandler + "\n  const addLine    = () => setLines(prev => [...prev, emptyLine()])");

const poMiniForm = `
              {!showNewVendor ? (
                <button type="button" onClick={() => setShowNewVendor(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new vendor
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newVendorName}
                    onChange={e => setNewVendorName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddVendor() } }}
                    placeholder="Vendor name"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddVendor} disabled={savingVendor || !newVendorName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingVendor ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewVendor(false); setNewVendorName('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
`;
poCode = poCode.replace("</select>\n            </div>", "</select>\n" + poMiniForm + "            </div>");

fs.writeFileSync(poPath, poCode, 'utf8');


// --- BUG 2: DebitNotes.tsx ---
let dnPath = path.join(baseDir, 'transactions/DebitNotes.tsx');
let dnCode = fs.readFileSync(dnPath, 'utf8');

dnCode = dnCode.replace(".from('Vendors')", ".from('vendors')");
dnCode = dnCode.replace(".select('*, Vendors(display_name)')", ".select('*, vendors(display_name)')");
dnCode = dnCode.replace("Vendor_id:     VendorId", "vendor_id:     VendorId");
dnCode = dnCode.replace("Vendors: { display_name: string } | null", "vendors: { display_name: string } | null");
dnCode = dnCode.replace(/n\.Vendors\?\.display_name/g, "n.vendors?.display_name");
dnCode = dnCode.replace(/o\.Vendors\?\.display_name/g, "o.vendors?.display_name");

const dnStates = `
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
`;
dnCode = dnCode.replace("const [VendorId, setVendorId] = useState('')", "const [VendorId, setVendorId] = useState('')\n" + dnStates);

dnCode = dnCode.replace("const addLine    = () => setLines(prev => [...prev, emptyLine()])", poHandler + "\n  const addLine    = () => setLines(prev => [...prev, emptyLine()])");

dnCode = dnCode.replace("</select>\n            </div>", "</select>\n" + poMiniForm + "            </div>");

fs.writeFileSync(dnPath, dnCode, 'utf8');


// --- BUG 3: SalesOrders.tsx ---
let soPath = path.join(baseDir, 'transactions/SalesOrders.tsx');
let soCode = fs.readFileSync(soPath, 'utf8');

const soStates = `
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)
`;
soCode = soCode.replace("const [customerId, setCustomerId]     = useState('')", "const [customerId, setCustomerId]     = useState('')\n" + soStates);

const soHandler = `
  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase
      .from('customers')
      .insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim() })
      .select('id, display_name')
      .single()
    if (error) { toast('Failed to add customer: ' + error.message, 'error') }
    else {
      setCustomers(prev => [...prev, data])
      setCustomerId(data.id)
      setNewCustomerName('')
      setShowNewCustomer(false)
      toast('Customer added!', 'success')
    }
    setSavingCustomer(false)
  }
`;
soCode = soCode.replace("const addLine    = () => setLines(prev => [...prev, emptyLine()])", soHandler + "\n  const addLine    = () => setLines(prev => [...prev, emptyLine()])");

const soMiniForm = `
              {!showNewCustomer ? (
                <button type="button" onClick={() => setShowNewCustomer(true)}
                  className="mt-1 text-xs text-primary font-bold hover:underline flex items-center gap-1">
                  <Plus className="h-3 w-3" /> Add new customer
                </button>
              ) : (
                <div className="mt-2 flex gap-2 items-center">
                  <input
                    autoFocus
                    value={newCustomerName}
                    onChange={e => setNewCustomerName(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddCustomer() } }}
                    placeholder="Customer name"
                    className="flex-1 border border-primary bg-background px-2 py-1 text-xs rounded-none focus:outline-none"
                  />
                  <button type="button" onClick={handleAddCustomer} disabled={savingCustomer || !newCustomerName.trim()}
                    className="px-3 py-1 text-xs bg-primary text-white font-bold rounded-none disabled:opacity-50">
                    {savingCustomer ? '...' : 'Save'}
                  </button>
                  <button type="button" onClick={() => { setShowNewCustomer(false); setNewCustomerName('') }}
                    className="px-2 py-1 text-xs border border-border font-bold rounded-none">
                    ✕
                  </button>
                </div>
              )}
`;
soCode = soCode.replace("</select>\n            </div>", "</select>\n" + soMiniForm + "            </div>");

fs.writeFileSync(soPath, soCode, 'utf8');


// --- BUG 4: Bills.tsx ---
let bPath = path.join(baseDir, 'purchases/Bills.tsx');
let bCode = fs.readFileSync(bPath, 'utf8');
bCode = bCode.replace("const fetch = async () => {\\n    setLoading(true)", "const fetch = async () => {\\n    if (!currentOrg) return\\n    setLoading(true)");
// The above might fail because of \n matching exactly, let's use regex
bCode = bCode.replace(/const fetch = async \(\) => \{\s+setLoading\(true\)/, "const fetch = async () => {\\n    if (!currentOrg) return\\n    setLoading(true)");
fs.writeFileSync(bPath, bCode, 'utf8');
