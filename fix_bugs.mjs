import fs from 'fs'

function write(path, content) {
  fs.writeFileSync(path, content, 'utf8')
  console.log('Written:', path)
}

// ══════════════════════════════════════════════════════
// TASK 2: Toast fixes & table overflow wraps
// ══════════════════════════════════════════════════════

// SalesPipeline.tsx
{
  let f = fs.readFileSync('src/pages/dashboard/crm/SalesPipeline.tsx', 'utf8')
  f = f.replace("toast('Lead added!')", "toast('Lead added!', 'success')")
  f = f.replace("toast('Lead deleted')", "toast('Lead deleted', 'success')")
  // toast(`Lead moved to ${newStatus}`)
  f = f.replace(
    /toast\(`Lead moved to \$\{newStatus\}`\)/,
    "toast(`Lead moved to ${newStatus}`, 'info')"
  )
  write('src/pages/dashboard/crm/SalesPipeline.tsx', f)
}

// Settings.tsx
{
  let f = fs.readFileSync('src/pages/dashboard/Settings.tsx', 'utf8')
  f = f.replace("toast('Join code rotated!')", "toast('Join code rotated!', 'success')")
  f = f.replace("toast('Role updated!')", "toast('Role updated!', 'success')")
  f = f.replace("toast('Member removed')", "toast('Member removed', 'success')")
  f = f.replace("toast('Tax rate deleted')", "toast('Tax rate deleted', 'success')")
  write('src/pages/dashboard/Settings.tsx', f)
}

// TDSDeductees.tsx
{
  let f = fs.readFileSync('src/pages/dashboard/tax/TDSDeductees.tsx', 'utf8')
  f = f.replace("toast('Deductee deleted')", "toast('Deductee deleted', 'success')")
  write('src/pages/dashboard/tax/TDSDeductees.tsx', f)
}

// DayBook.tsx — tables are inside <div ... overflow-hidden> → change to overflow-x-auto
{
  let f = fs.readFileSync('src/pages/dashboard/reports/DayBook.tsx', 'utf8')
  f = f.replace(
    'className="border border-border overflow-hidden"',
    'className="border border-border overflow-x-auto"'
  )
  write('src/pages/dashboard/reports/DayBook.tsx', f)
}

// OutstandingReceivables.tsx — wrap inner invoice table
{
  let f = fs.readFileSync('src/pages/dashboard/reports/OutstandingReceivables.tsx', 'utf8')
  // Find the table that appears after isExpanded check
  f = f.replace(
    `{isExpanded && (
                  <table className="w-full text-sm">`,
    `{isExpanded && (
                  <div className="overflow-x-auto"><table className="w-full text-sm">`
  )
  f = f.replace(
    `                  </table>
                )}
              </div>`,
    `                  </table></div>
                )}
              </div>`
  )
  write('src/pages/dashboard/reports/OutstandingReceivables.tsx', f)
}

// OutstandingPayables.tsx — wrap inner bill table
{
  let f = fs.readFileSync('src/pages/dashboard/reports/OutstandingPayables.tsx', 'utf8')
  f = f.replace(
    `{isExpanded && (
                  <table className="w-full text-sm">`,
    `{isExpanded && (
                  <div className="overflow-x-auto"><table className="w-full text-sm">`
  )
  f = f.replace(
    `                  </table>
                )}
              </div>`,
    `                  </table></div>
                )}
              </div>`
  )
  write('src/pages/dashboard/reports/OutstandingPayables.tsx', f)
}

console.log('\nTask 2 done!\n')

// ══════════════════════════════════════════════════════
// TASK 1: Quick-add vendor/customer mini-forms
// ══════════════════════════════════════════════════════

// ─── Shared JSX snippets ──────────────────────────────

const vendorMiniForm = `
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
              )}`

const customerMiniForm = `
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
              )}`

// ══════════════════════════════════════════════════════
// 1. GreyChallans.tsx — vendor + customer (via partyType)
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/GreyChallans.tsx', 'utf8')

  // Add state declarations after `const [lines, setLines]` line
  f = f.replace(
    `  const [lines, setLines] = useState<ChallanLine[]>([emptyLine()])`,
    `  const [lines, setLines] = useState<ChallanLine[]>([emptyLine()])

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)`
  )

  // Add handlers before handleSave
  f = f.replace(
    `  const handleSave = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setPartyId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase.from('customers').insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setCustomers(prev => [...prev, data as Customer]); setPartyId((data as any).id); setShowNewCustomer(false); setNewCustomerName('') }
    setSavingCustomer(false)
  }

  const handleSave = async () => {`
  )

  // In GreyChallans, the party select is in a <div> with partyList
  // After the party <select> closing tag, add the mini-form based on partyType
  f = f.replace(
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}
              </select>
            </div>`,
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}
              </select>
              {partyType === 'VENDOR' ? (${vendorMiniForm}
              ) : (${customerMiniForm}
              )}
            </div>`
  )

  write('src/pages/dashboard/textile/GreyChallans.tsx', f)
}

// ══════════════════════════════════════════════════════
// 2. GreyOrders.tsx — vendor + customer
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/GreyOrders.tsx', 'utf8')

  // Add state after `const [notes, setNotes] = useState('')`
  f = f.replace(
    `  const [notes, setNotes]               = useState('')`,
    `  const [notes, setNotes]               = useState('')

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)`
  )

  // Add handlers before fetchOrders
  f = f.replace(
    `  const fetchOrders = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setPartyId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase.from('customers').insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setCustomers(prev => [...prev, data as Customer]); setPartyId((data as any).id); setShowNewCustomer(false); setNewCustomerName('') }
    setSavingCustomer(false)
  }

  const fetchOrders = async () => {`
  )

  // The party select in GreyOrders: partyList
  f = f.replace(
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></div>`,
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
              {partyType === 'VENDOR' ? (${vendorMiniForm}
              ) : (${customerMiniForm}
              )}
            </div>`
  )

  write('src/pages/dashboard/textile/GreyOrders.tsx', f)
}

// ══════════════════════════════════════════════════════
// 3. JobWork.tsx — vendor + customer
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/JobWork.tsx', 'utf8')

  // State after `const [lines, setLines]`
  f = f.replace(
    `  const [lines, setLines]                 = useState<JobLine[]>([emptyLine()])`,
    `  const [lines, setLines]                 = useState<JobLine[]>([emptyLine()])

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)`
  )

  // Handlers before fetchTxns
  f = f.replace(
    `  const fetchTxns = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setPartyId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase.from('customers').insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setCustomers(prev => [...prev, data as Customer]); setPartyId((data as any).id); setShowNewCustomer(false); setNewCustomerName('') }
    setSavingCustomer(false)
  }

  const fetchTxns = async () => {`
  )

  // Party select in JobWork
  f = f.replace(
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></div>`,
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
              {partyType === 'VENDOR' ? (${vendorMiniForm}
              ) : (${customerMiniForm}
              )}
            </div>`
  )

  write('src/pages/dashboard/textile/JobWork.tsx', f)
}

// ══════════════════════════════════════════════════════
// 4. LREntries.tsx — vendor + customer
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/LREntries.tsx', 'utf8')

  // State after `const [notes, setNotes]`
  f = f.replace(
    `  const [notes, setNotes]                     = useState('')`,
    `  const [notes, setNotes]                     = useState('')

  // Quick-add vendor/customer
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [savingCustomer, setSavingCustomer] = useState(false)`
  )

  // Handlers before fetchEntries
  f = f.replace(
    `  const fetchEntries = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setPartyId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const handleAddCustomer = async () => {
    if (!currentOrg || !newCustomerName.trim()) return
    setSavingCustomer(true)
    const { data, error } = await supabase.from('customers').insert({ organization_id: currentOrg.id, display_name: newCustomerName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setCustomers(prev => [...prev, data as Customer]); setPartyId((data as any).id); setShowNewCustomer(false); setNewCustomerName('') }
    setSavingCustomer(false)
  }

  const fetchEntries = async () => {`
  )

  // Party select in LREntries
  f = f.replace(
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select></div>`,
    `                {partyList.map(p => <option key={p.id} value={p.id}>{p.display_name}</option>)}</select>
              {partyType === 'VENDOR' ? (${vendorMiniForm}
              ) : (${customerMiniForm}
              )}
            </div>`
  )

  write('src/pages/dashboard/textile/LREntries.tsx', f)
}

// ══════════════════════════════════════════════════════
// 5. MIllSection.tsx — vendor only
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/MIllSection.tsx', 'utf8')

  // State after `const [notes, setNotes]`
  f = f.replace(
    `  const [notes, setNotes]                   = useState('')`,
    `  const [notes, setNotes]                   = useState('')

  // Quick-add vendor
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)`
  )

  // Handler before fetchTxns
  f = f.replace(
    `  const fetchTxns = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setVendorId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const fetchTxns = async () => {`
  )

  // Vendor select in MillSection
  f = f.replace(
    `                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}</select></div>`,
    `                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}</select>
              ${vendorMiniForm}
            </div>`
  )

  write('src/pages/dashboard/textile/MIllSection.tsx', f)
}

// ══════════════════════════════════════════════════════
// 6. WeaverBills.tsx — vendor only
// ══════════════════════════════════════════════════════
{
  let f = fs.readFileSync('src/pages/dashboard/textile/WeaverBills.tsx', 'utf8')

  // State after `const [notes, setNotes]`
  f = f.replace(
    `  const [notes, setNotes]               = useState('')`,
    `  const [notes, setNotes]               = useState('')

  // Quick-add vendor
  const [showNewVendor, setShowNewVendor] = useState(false)
  const [newVendorName, setNewVendorName] = useState('')
  const [savingVendor, setSavingVendor] = useState(false)`
  )

  // Handler before fetchBills
  f = f.replace(
    `  const fetchBills = async () => {`,
    `  const handleAddVendor = async () => {
    if (!currentOrg || !newVendorName.trim()) return
    setSavingVendor(true)
    const { data, error } = await supabase.from('vendors').insert({ organization_id: currentOrg.id, display_name: newVendorName.trim() }).select().single()
    if (error) { toast(error.message, 'error') } else { setVendors(prev => [...prev, data as Vendor]); setVendorId((data as any).id); setShowNewVendor(false); setNewVendorName('') }
    setSavingVendor(false)
  }

  const fetchBills = async () => {`
  )

  // Vendor select in WeaverBills
  f = f.replace(
    `                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}</select></div>`,
    `                {vendors.map(v => <option key={v.id} value={v.id}>{v.display_name}</option>)}</select>
              ${vendorMiniForm}
            </div>`
  )

  write('src/pages/dashboard/textile/WeaverBills.tsx', f)
}

console.log('\nAll Task 1 done!\n')
