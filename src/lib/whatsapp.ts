import { supabase } from './supabase'

export type WhatsAppPayload = {
  phone_number_id: string
  access_token: string
  to_number: string
  template_name: string
  language_code?: string
  components?: any[]
}

export async function sendWhatsAppTemplate(payload: WhatsAppPayload) {
  const url = `https://graph.facebook.com/v18.0/${payload.phone_number_id}/messages`;
  
  // Clean phone number (remove +, spaces, hyphens)
  const cleanNumber = payload.to_number.replace(/\D/g, '');

  const body = {
    messaging_product: "whatsapp",
    to: cleanNumber,
    type: "template",
    template: {
      name: payload.template_name,
      language: { code: payload.language_code || 'en_US' },
      ...(payload.components && { components: payload.components })
    }
  };

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${payload.access_token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.error?.message || 'Failed to send WhatsApp message');
    }
    
    return { success: true, data };
  } catch (error: any) {
    console.error('WhatsApp API Error:', error);
    return { success: false, error: error.message };
  }
}

export async function triggerInvoiceGenerated(invoiceId: string, orgId: string) {
  // 1. Check settings
  const { data: settings } = await supabase.from('whatsapp_settings')
    .select('*')
    .eq('organization_id', orgId)
    .single()
    
  if (!settings?.is_connected || !settings?.invoice_trigger || !settings?.access_token) return

  // 2. Fetch Invoice & Customer Details
  const { data: invoiceData } = await supabase.from('invoices')
    .select(`
      invoice_number,
      grand_total,
      customers (display_name, phone)
    `)
    .eq('id', invoiceId)
    .single()
    
  if (!invoiceData) return
  
  // Bypass strict type checking for joined tables
  const invoice = invoiceData as any
  const customer = invoice.customers

  if (!customer?.phone) return
  
  // 3. Dispatch Message
  const result = await sendWhatsAppTemplate({
    access_token: settings.access_token,
    phone_number_id: settings.phone_number_id,
    to_number: customer.phone,
    template_name: 'invoice_generated',
    components: [
      {
        type: "body",
        parameters: [
          { type: "text", text: customer.display_name },
          { type: "text", text: invoice.invoice_number },
          { type: "text", text: invoice.grand_total.toString() }
        ]
      }
    ]
  })
  
  // 4. Log it
  await supabase.from('whatsapp_logs').insert({
    organization_id: orgId,
    phone_number: customer.phone,
    message: `Invoice ${invoice.invoice_number} sent to ${customer.display_name}.`,
    status: result.success ? 'SUCCESS' : 'ERROR'
  })
}
