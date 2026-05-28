/* ═══════════════════════════════════════════════════════════
   TEMPLATE ENGINE — Renders bill preview HTML from data + template config
   Supports 4 layouts: classic, modern, minimal, creative
   ═══════════════════════════════════════════════════════════ */

const TemplateEngine = {

  // ─── Amount to Indian words ───
  amountToWords(num) {
    if (!num || num === 0) return 'Zero';
    const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine',
      'Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
    const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];

    function twoDigit(n) {
      if (n < 20) return ones[n];
      return tens[Math.floor(n/10)] + (n%10 ? ' ' + ones[n%10] : '');
    }
    function threeDigit(n) {
      if (n >= 100) return ones[Math.floor(n/100)] + ' Hundred' + (n%100 ? ' and ' + twoDigit(n%100) : '');
      return twoDigit(n);
    }

    num = Math.round(num);
    if (num === 0) return 'Zero';

    let words = '';
    // Crore
    if (num >= 10000000) {
      words += threeDigit(Math.floor(num / 10000000)) + ' Crore ';
      num %= 10000000;
    }
    // Lakh
    if (num >= 100000) {
      words += twoDigit(Math.floor(num / 100000)) + ' Lakh ';
      num %= 100000;
    }
    // Thousand
    if (num >= 1000) {
      words += twoDigit(Math.floor(num / 1000)) + ' Thousand ';
      num %= 1000;
    }
    // Hundreds
    if (num > 0) {
      words += threeDigit(num);
    }

    return 'Rupees ' + words.trim() + ' Only';
  },

  // ─── Format Indian number ───
  formatINR(n) {
    if (n == null || isNaN(n)) return 'Rs. 0';
    n = parseFloat(n);
    let s = n.toFixed(2);
    let parts = s.split('.');
    let intPart = parts[0];
    let decPart = parts[1];
    // Indian grouping: last 3, then groups of 2
    let lastThree = intPart.slice(-3);
    let rest = intPart.slice(0, -3);
    if (rest.length > 0) {
      lastThree = ',' + lastThree;
      rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    }
    return 'Rs. ' + rest + lastThree + '.' + decPart;
  },

  // ─── Format date for display ───
  formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    return d.getDate().toString().padStart(2,'0') + '-' + months[d.getMonth()] + '-' + d.getFullYear();
  },

  // ─── TDS section label ───
  tdsLabel(section) {
    const map = {
      '1023': 'Sec 393(1) Code 1023 @ 1% (Contractor: Individual/HUF)',
      '1024': 'Sec 393(1) Code 1024 @ 2% (Contractor: Company/Firm)',
      '1026': 'Sec 393(1) Code 1026 @ 2% (Technical Services)',
      '1027': 'Sec 393(1) Code 1027 @ 10% (Professional/Freelancer)',
    };
    return map[section] || '';
  },

  // ═══════════════════════════════════════════════════════════
  //  MAIN RENDER — dispatches to layout-specific renderer
  // ═══════════════════════════════════════════════════════════
  render(bill, template, freelancer, company) {
    const layout = template.layout || 'classic';
    const fontClass = template.font === 'serif' ? 'bill-font-serif' :
                      template.font === 'mono' ? 'bill-font-mono' : '';
    const color = template.color || '#1a1a2e';

    let html = '';
    switch (layout) {
      case 'modern':  html = this._renderModern(bill, template, freelancer, company); break;
      case 'minimal': html = this._renderMinimal(bill, template, freelancer, company); break;
      case 'creative':html = this._renderCreative(bill, template, freelancer, company); break;
      default:        html = this._renderClassic(bill, template, freelancer, company);
    }

    return `<div class="bill-page bill-layout-${layout} ${fontClass}" style="--tpl-color:${color}">
      ${html}
      <div class="bill-footer-note">${this._esc(template.footer_note || '')}</div>
    </div>`;
  },

  // ═══════════════════════════════════════════════════════════
  //  LAYOUT: CLASSIC
  // ═══════════════════════════════════════════════════════════
  _renderClassic(bill, tpl, fl, co) {
    return `
      <div class="bill-header">
        <div>
          <div class="bill-title">${this._esc(bill.bill_title || tpl.header_text || 'INVOICE')}</div>
        </div>
        <div class="bill-meta">
          <div><strong>Invoice No:</strong> ${this._esc(bill.invoice_no)}</div>
          <div><strong>Date:</strong> ${this.formatDate(bill.invoice_date)}</div>
          ${bill.billing_period ? `<div><strong>Period:</strong> ${this._esc(bill.billing_period)}</div>` : ''}
        </div>
      </div>

      ${this._renderParties(fl, co, tpl)}

      ${bill.project ? `<div style="margin-bottom:14px;font-size:9pt;"><strong>Project:</strong> ${this._esc(bill.project)}</div>` : ''}

      <table>
        <thead>
          <tr>
            <th style="width:60%">Description</th>
            <th style="width:40%;text-align:right">Amount (Rs.)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${this._esc(bill.description)}</td>
            <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(bill.amount)}</td>
          </tr>
          ${this._renderTDSRows(bill, tpl)}
        </tbody>
      </table>

      <div class="bill-amount-words">${this.amountToWords(this._netPayable(bill))}</div>

      ${this._renderExtras(bill, fl, tpl)}
      ${this._renderSignature(bill, fl, co)}
    `;
  },

  // ═══════════════════════════════════════════════════════════
  //  LAYOUT: MODERN
  // ═══════════════════════════════════════════════════════════
  _renderModern(bill, tpl, fl, co) {
    return `
      <div class="bill-header">
        <div class="bill-title">${this._esc(bill.bill_title || tpl.header_text || 'INVOICE')}</div>
        <div class="bill-header-sub">Non-GST Professional Service Invoice</div>
        <div class="bill-meta-strip">
          <div class="bill-meta-item">Invoice No<strong>${this._esc(bill.invoice_no)}</strong></div>
          <div class="bill-meta-item">Date<strong>${this.formatDate(bill.invoice_date)}</strong></div>
          ${bill.billing_period ? `<div class="bill-meta-item">Period<strong>${this._esc(bill.billing_period)}</strong></div>` : ''}
          ${bill.project ? `<div class="bill-meta-item">Project<strong>${this._esc(bill.project)}</strong></div>` : ''}
        </div>
      </div>

      <div class="bill-body">
        ${this._renderParties(fl, co, tpl)}

        <table>
          <thead>
            <tr>
              <th style="width:60%">Service Description</th>
              <th style="width:40%;text-align:right">Amount (Rs.)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>${this._esc(bill.description)}</td>
              <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(bill.amount)}</td>
            </tr>
            ${this._renderTDSRows(bill, tpl)}
          </tbody>
        </table>

        <div class="bill-amount-words">${this.amountToWords(this._netPayable(bill))}</div>

        ${this._renderExtras(bill, fl, tpl)}
        ${this._renderSignature(bill, fl, co)}
      </div>
    `;
  },

  // ═══════════════════════════════════════════════════════════
  //  LAYOUT: MINIMAL
  // ═══════════════════════════════════════════════════════════
  _renderMinimal(bill, tpl, fl, co) {
    return `
      <div class="bill-header">
        <div class="bill-title">${this._esc(bill.bill_title || tpl.header_text || 'INVOICE')}</div>
        <div class="bill-inv-number">${this._esc(bill.invoice_no)}</div>
        <div class="bill-date">${this.formatDate(bill.invoice_date)}${bill.billing_period ? ' · ' + this._esc(bill.billing_period) : ''}</div>
      </div>

      ${this._renderParties(fl, co, tpl)}

      ${bill.project ? `<div style="margin-bottom:18px;font-size:9pt;color:#777;"><span style="text-transform:uppercase;letter-spacing:0.1em;font-size:7pt;">Project</span><br><span style="color:#333;font-weight:600;">${this._esc(bill.project)}</span></div>` : ''}

      <table>
        <thead>
          <tr>
            <th style="width:60%">Description</th>
            <th style="width:40%;text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${this._esc(bill.description)}</td>
            <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(bill.amount)}</td>
          </tr>
          ${this._renderTDSRows(bill, tpl)}
        </tbody>
      </table>

      <div class="bill-amount-words">${this.amountToWords(this._netPayable(bill))}</div>

      ${this._renderExtras(bill, fl, tpl)}
      ${this._renderSignature(bill, fl, co)}
    `;
  },

  // ═══════════════════════════════════════════════════════════
  //  LAYOUT: CREATIVE
  // ═══════════════════════════════════════════════════════════
  _renderCreative(bill, tpl, fl, co) {
    return `
      <div class="bill-header">
        <div class="bill-title">${this._esc(bill.bill_title || tpl.header_text || 'INVOICE')}</div>
        <div class="bill-meta">
          <strong>${this._esc(bill.invoice_no)}</strong>
          <div>${this.formatDate(bill.invoice_date)}</div>
          ${bill.billing_period ? `<div>${this._esc(bill.billing_period)}</div>` : ''}
        </div>
      </div>

      <div class="bill-divider"></div>

      ${this._renderParties(fl, co, tpl)}

      ${bill.project ? `<div style="margin-bottom:14px;font-size:9pt;"><strong style="color:var(--tpl-color);">Project:</strong> ${this._esc(bill.project)}</div>` : ''}

      <table>
        <thead>
          <tr>
            <th style="width:60%">Service Details</th>
            <th style="width:40%;text-align:right">Amount (Rs.)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${this._esc(bill.description)}</td>
            <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(bill.amount)}</td>
          </tr>
          ${this._renderTDSRows(bill, tpl)}
        </tbody>
      </table>

      <div class="bill-amount-words">${this.amountToWords(this._netPayable(bill))}</div>

      ${this._renderExtras(bill, fl, tpl)}
      ${this._renderSignature(bill, fl, co)}
    `;
  },

  // ═══════════════════════════════════════════════════════════
  //  SHARED HELPERS
  // ═══════════════════════════════════════════════════════════

  _renderParties(fl, co, tpl) {
    let fromHtml = `<div class="bill-party-label">From</div>
      <div class="bill-party-name">${this._esc(fl.name || '')}</div>
      <div class="bill-party-detail">${this._esc(fl.address || '')}</div>`;
    if (tpl.show_pan === 'yes' && fl.pan) {
      fromHtml += `<div class="bill-party-detail"><strong>PAN:</strong> ${this._esc(fl.pan)}</div>`;
    }

    let toHtml = `<div class="bill-party-label">Bill To</div>
      <div class="bill-party-name">${this._esc(co.name || 'Company')}</div>
      <div class="bill-party-detail">${this._esc(co.address || '')}</div>`;
    if (co.email) toHtml += `<div class="bill-party-detail">${this._esc(co.email)}</div>`;

    return `<div class="bill-parties">
      <div class="bill-party">${fromHtml}</div>
      <div class="bill-party">${toHtml}</div>
    </div>`;
  },

  _renderTDSRows(bill, tpl) {
    const amt = parseFloat(bill.amount) || 0;
    const tds = parseFloat(bill.tds_amount) || 0;
    const hasTDS = tpl.show_tds === 'yes' && bill.tds_section && tds > 0;
    const net = amt - tds;

    if (hasTDS) {
      return `
        <tr>
          <td style="text-align:right;font-size:8.5pt;color:#777;">TDS Deducted ${this.tdsLabel(bill.tds_section)}</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;color:#c0392b;">- ${this.formatINR(tds)}</td>
        </tr>
        <tr class="bill-total-row">
          <td style="text-align:right;">Net Payable</td>
          <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(net)}</td>
        </tr>
      `;
    }
    // No TDS — still show a total row
    return `
      <tr class="bill-total-row">
        <td style="text-align:right;">Total</td>
        <td style="text-align:right;font-family:'IBM Plex Mono',monospace;">${this.formatINR(amt)}</td>
      </tr>
    `;
  },

  _netPayable(bill) {
    const amt = parseFloat(bill.amount) || 0;
    const tds = parseFloat(bill.tds_amount) || 0;
    return amt - tds;
  },

  _renderExtras(bill, fl, tpl) {
    let html = '<div style="margin-top:16px;font-size:8.5pt;color:#555;">';

    if (tpl.show_bank === 'yes' && fl.bank_details) {
      html += `<div style="margin-bottom:8px;"><strong>Bank Details:</strong><br>${this._esc(fl.bank_details).replace(/\n/g,'<br>')}</div>`;
    }
    if (tpl.show_terms === 'yes' && bill.payment_terms) {
      html += `<div style="margin-bottom:8px;"><strong>Payment Terms:</strong> ${this._esc(bill.payment_terms)}</div>`;
    }
    if (bill.payment_ref) {
      html += `<div style="margin-bottom:8px;"><strong>Payment Reference:</strong> ${this._esc(bill.payment_ref)}</div>`;
    }
    if (bill.remarks) {
      html += `<div style="margin-bottom:8px;"><strong>Remarks:</strong> ${this._esc(bill.remarks)}</div>`;
    }
    html += '</div>';
    return html;
  },

  _renderSignature(bill, fl, co) {
    const sigImg = bill.signature ? `<img src="${bill.signature}" alt="Signature">` : '';
    const coName = (co && co.name) ? this._esc(co.name) : 'Company';
    return `
      <div class="bill-signature-area">
        <div class="bill-sig-block">
          ${sigImg}
          <div class="bill-sig-line"></div>
          <div class="bill-sig-label">Authorised Signatory<br>${this._esc(fl.name || '')}</div>
        </div>
        <div class="bill-sig-block">
          <div style="height:60px;"></div>
          <div class="bill-sig-line"></div>
          <div class="bill-sig-label">For ${coName}<br>Received &amp; Accepted</div>
        </div>
      </div>
    `;
  },

  _esc(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
};
