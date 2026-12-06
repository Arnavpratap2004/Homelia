// Printable documents opened in a new window. Every value from the API is escaped, because
// names, company names and addresses are typed by customers.

export const escapeHtml = (value: unknown) =>
    String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));

/** One line from any stored address shape (checkout, profile, seller details, older records) */
export function formatAddress(address: unknown) {
    if (!address) return '';
    if (typeof address === 'string') return address;
    const a = address as Record<string, unknown>;
    return [a.street || a.line1 || a.address1 || a.address, a.line2 || a.address2, a.city, a.state, a.pincode || a.zip || a.postalCode]
        .filter(part => typeof part === 'string' || typeof part === 'number')
        .map(String)
        .filter(Boolean)
        .join(', ');
}

const documentDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

// Printable invoice built from the stored invoice record, so tax figures match what was issued
export function invoiceDocument(invoice: any) {
    const rupees = (value: unknown) => `₹${Number(value || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const items: any[] = invoice.order?.items || [];
    const title = invoice.invoiceType === 'PROFORMA' ? 'Proforma invoice' : 'Tax invoice';
    const taxRows = [
        ['CGST', invoice.cgst], ['SGST', invoice.sgst], ['IGST', invoice.igst],
        ['Freight', invoice.freightCharges], ['Discount', invoice.discount],
    ].filter(([, value]) => Number(value) > 0)
        .map(([label, value]) => `<tr><td>${label}</td><td class="r">${label === 'Discount' ? '−' : ''}${rupees(value)}</td></tr>`).join('');
    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)} ${escapeHtml(invoice.invoiceNumber)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}body{max-width:800px;margin:0 auto;padding:40px;color:#241913;font:14px/1.5 'Segoe UI',Arial,sans-serif}
header{display:flex;justify-content:space-between;gap:24px;padding-bottom:20px;border-bottom:2px solid #6b2228}
.brand{font:600 28px Georgia,serif}.brand small{display:block;color:#6b5f57;font:12px 'Segoe UI',Arial,sans-serif}
h1{color:#6b2228;font-size:22px;text-align:right}header p{text-align:right;color:#6b5f57}
.parties{display:flex;gap:32px;margin:28px 0}.parties div{flex:1}h2{margin-bottom:6px;color:#6b2228;font-size:12px;letter-spacing:.08em;text-transform:uppercase}
table{width:100%;border-collapse:collapse;margin-bottom:24px}th{padding:10px;background:#f0e6d9;font-size:12px;text-align:left}td{padding:10px;border-bottom:1px solid #e8dccb}
.r{text-align:right}.totals{width:320px;margin-left:auto}.totals td{border:0;padding:6px 10px}.grand td{border-top:2px solid #241913;font-size:16px;font-weight:700}
.words{padding:12px 14px;background:#f7f2eb}footer{margin-top:36px;color:#6b5f57;font-size:12px;text-align:center}
.print{display:block;margin:28px auto 0;padding:12px 28px;border:0;border-radius:4px;background:#6b2228;color:#fff;font-size:14px;cursor:pointer}
@media print{body{padding:16px}.print{display:none}}
</style></head><body>
<header><div class="brand">Homelia<small>Premium laminates</small></div><div><h1>${escapeHtml(title)}</h1><p>No. ${escapeHtml(invoice.invoiceNumber)}<br>Date ${escapeHtml(documentDate(invoice.issuedAt))}${invoice.order?.orderNumber ? `<br>Order ${escapeHtml(invoice.order.orderNumber)}` : ''}</p></div></header>
<div class="parties">
<div><h2>Sold by</h2><strong>Homelia Laminates</strong><p>${escapeHtml(formatAddress(invoice.sellerAddress))}</p><p>GSTIN ${escapeHtml(invoice.sellerGstin)}</p></div>
<div><h2>Bill to</h2><strong>${escapeHtml(invoice.buyerName)}</strong><p>${escapeHtml(formatAddress(invoice.buyerAddress))}</p>${invoice.buyerGstin ? `<p>GSTIN ${escapeHtml(invoice.buyerGstin)}</p>` : ''}</div>
</div>
<table><thead><tr><th>#</th><th>Product</th><th>HSN</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Tax</th><th class="r">Amount</th></tr></thead><tbody>
${items.map((item, i) => `<tr><td>${i + 1}</td><td>${escapeHtml(item.product?.name || 'Product')}</td><td>${escapeHtml(item.product?.hsnCode || '')}</td><td class="r">${escapeHtml(item.quantity)}</td><td class="r">${rupees(item.unitPrice)}</td><td class="r">${rupees(item.taxAmount)}</td><td class="r">${rupees(item.totalPrice)}</td></tr>`).join('')}
</tbody></table>
<table class="totals"><tr><td>Subtotal</td><td class="r">${rupees(invoice.subtotal)}</td></tr>${taxRows}<tr class="grand"><td>Total</td><td class="r">${rupees(invoice.totalAmount)}</td></tr></table>
${invoice.amountInWords ? `<p class="words"><strong>Amount in words:</strong> ${escapeHtml(invoice.amountInWords)}</p>` : ''}
<footer><p>This is a computer-generated invoice and does not need a signature.</p><p>Homelia Laminates · prabhatkumarbxr@gmail.com · +91 98352 68202</p></footer>
<button class="print" onclick="window.print()">Print or save as PDF</button>
</body></html>`;
}

/**
 * Open a blank window synchronously (inside the click, so pop-up blockers allow it), then fill it
 * once the document is ready. The opener link is cut so the new page can't script this one.
 */
export async function openPrintable(load: () => Promise<string>): Promise<void> {
    const win = window.open('', '_blank');
    if (!win) throw new Error('Allow pop-ups for this site to view the invoice.');
    win.opener = null;
    win.document.write('<p style="font:16px sans-serif;padding:40px">Loading invoice…</p>');
    try {
        const html = await load();
        win.document.open();
        win.document.write(html);
        win.document.close();
    } catch (error) {
        win.close();
        throw error;
    }
}
