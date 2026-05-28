/* ═══════════════════════════════════════════════════════════
   XSPINE FREELANCER BILLING — MAIN APP LOGIC
   Page navigation, CRUD, PDF, WhatsApp, CSV, search
   ═══════════════════════════════════════════════════════════ */

// ─── Init on load ───
document.addEventListener('DOMContentLoaded', () => {
  DB.init();
  SignaturePad.init();
  loadCompanySettings();
  refreshAll();
  showPage('dashboard');
  // Set today's date as default
  document.getElementById('bill-date').valueAsDate = new Date();
});

// ═══════════════════════════════════════════════════════════
//  PAGE NAVIGATION
// ═══════════════════════════════════════════════════════════
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const el = document.getElementById('page-' + page);
  if (el) el.classList.add('active');

  const nav = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (nav) nav.classList.add('active');

  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
  document.querySelector('.sidebar-overlay').classList.remove('open');

  // Refresh data on page show
  if (page === 'dashboard') refreshDashboard();
  if (page === 'bills') renderBillsList();
  if (page === 'freelancers') renderFreelancersList();
  if (page === 'templates') renderTemplatesList();
  if (page === 'new-bill') {
    populateFreelancerDropdown();
    populateTemplateDropdown();
  }
  if (page === 'settings') loadCompanySettings();
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('open');
  document.querySelector('.sidebar-overlay').classList.toggle('open');
}

function refreshAll() {
  populateFreelancerDropdown();
  populateTemplateDropdown();
  populateFilterDropdowns();
}

// ═══════════════════════════════════════════════════════════
//  DASHBOARD
// ═══════════════════════════════════════════════════════════
function refreshDashboard() {
  const bills = DB.getBills();
  const freelancers = DB.getFreelancers();

  // Total bills
  document.getElementById('stat-total').textContent = bills.length;

  // This month
  const now = new Date();
  const monthBills = bills.filter(b => {
    const d = new Date(b.invoice_date);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  document.getElementById('stat-month').textContent = monthBills.length;
  document.getElementById('stat-month-label').textContent =
    now.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

  // Total amount
  const total = bills.reduce((s, b) => s + (parseFloat(b.amount) || 0), 0);
  document.getElementById('stat-amount').textContent = TemplateEngine.formatINR(total);

  // Freelancers count
  document.getElementById('stat-freelancers').textContent = freelancers.length;

  // Recent bills (last 10)
  const recent = [...bills].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).slice(0, 10);
  renderBillsTable(recent, 'recent-bills-list');
}

// ═══════════════════════════════════════════════════════════
//  BILLS — LIST, SEARCH, RENDER
// ═══════════════════════════════════════════════════════════
function renderBillsList() {
  let bills = DB.getBills();
  const search = (document.getElementById('bill-search').value || '').toLowerCase();
  const flFilter = document.getElementById('bill-filter-freelancer').value;
  const monthFilter = document.getElementById('bill-filter-month').value;

  if (search) {
    bills = bills.filter(b =>
      (b.freelancer_name || '').toLowerCase().includes(search) ||
      (b.invoice_no || '').toLowerCase().includes(search) ||
      (b.project || '').toLowerCase().includes(search) ||
      (b.description || '').toLowerCase().includes(search) ||
      String(b.amount || '').includes(search)
    );
  }
  if (flFilter) {
    bills = bills.filter(b => b.freelancer_id === flFilter);
  }
  if (monthFilter) {
    bills = bills.filter(b => (b.invoice_date || '').startsWith(monthFilter));
  }

  // Sort newest first
  bills.sort((a, b) => (b.invoice_date || '').localeCompare(a.invoice_date || ''));
  renderBillsTable(bills, 'all-bills-list');
}

function renderBillsTable(bills, containerId) {
  const container = document.getElementById(containerId);
  if (!bills.length) {
    container.innerHTML = '<p class="empty-state">No bills found.</p>';
    return;
  }

  let html = `<table class="bills-table">
    <thead><tr>
      <th>Invoice No</th><th>Date</th><th>Freelancer</th><th>Project</th><th class="amt">Amount</th><th>Status</th><th>Actions</th>
    </tr></thead><tbody>`;

  bills.forEach(b => {
    const status = b.approved ?
      '<span class="badge badge-approved">Approved</span>' :
      '<span class="badge badge-draft">Draft</span>';

    html += `<tr>
      <td><strong>${esc(b.invoice_no)}</strong></td>
      <td>${TemplateEngine.formatDate(b.invoice_date)}</td>
      <td>${esc(b.freelancer_name)}</td>
      <td>${esc(b.project || '—')}</td>
      <td class="amt">${TemplateEngine.formatINR(b.amount)}</td>
      <td>${status}</td>
      <td>
        <div class="table-actions">
          <button onclick="viewBill('${b.id}')">View</button>
          <button onclick="editBill('${b.id}')">Edit</button>
          <button onclick="duplicateBill('${b.id}')">Copy</button>
          <button onclick="deleteBillConfirm('${b.id}')">Del</button>
        </div>
      </td>
    </tr>`;
  });

  html += '</tbody></table>';
  container.innerHTML = html;
}

// ═══════════════════════════════════════════════════════════
//  BILL FORM — SAVE, EDIT, RESET, DUPLICATE
// ═══════════════════════════════════════════════════════════
function saveBill() {
  const form = document.getElementById('bill-form');
  const flId = document.getElementById('bill-freelancer').value;
  const tplId = document.getElementById('bill-template').value;
  const invNo = document.getElementById('bill-invno').value.trim();
  const invDate = document.getElementById('bill-date').value;
  const project = document.getElementById('bill-project').value.trim();
  const desc = document.getElementById('bill-desc').value.trim();
  const amount = document.getElementById('bill-amount').value;

  // Validation
  if (!flId) return toast('Please select a freelancer', 'error');
  if (!tplId) return toast('Please select a template', 'error');
  if (!invNo) return toast('Please enter invoice number', 'error');
  if (!invDate) return toast('Please select invoice date', 'error');
  if (!project) return toast('Please enter project name', 'error');
  if (!desc) return toast('Please enter service description', 'error');
  if (!amount || parseFloat(amount) <= 0) return toast('Please enter a valid amount', 'error');

  const fl = DB.getFreelancerById(flId);
  const editId = document.getElementById('bill-edit-id').value;

  const bill = {
    id: editId || undefined,
    freelancer_id: flId,
    freelancer_name: fl ? fl.name : '',
    template_id: tplId,
    bill_title: getBillTitle(),
    invoice_no: invNo,
    invoice_date: invDate,
    project: project,
    billing_period: document.getElementById('bill-period').value.trim(),
    description: desc,
    amount: parseFloat(amount),
    tds_section: document.getElementById('bill-tds-section').value,
    tds_amount: parseFloat(document.getElementById('bill-tds-amt').value) || 0,
    net_payable: parseFloat(document.getElementById('bill-net').value) || parseFloat(amount),
    payment_ref: document.getElementById('bill-payref').value.trim(),
    payment_terms: document.getElementById('bill-terms').value.trim(),
    remarks: document.getElementById('bill-remarks').value.trim(),
    approved: document.getElementById('bill-approved').checked,
    signature: SignaturePad.toDataURL(),
  };

  DB.saveBill(bill);
  toast(editId ? 'Bill updated!' : 'Bill saved!', 'success');
  resetBillForm();
  showPage('bills');
}

function editBill(id) {
  const bill = DB.getBillById(id);
  if (!bill) return;

  populateFreelancerDropdown();
  populateTemplateDropdown();

  document.getElementById('bill-edit-id').value = bill.id;
  document.getElementById('bill-form-title').textContent = 'Edit Bill';
  document.getElementById('bill-freelancer').value = bill.freelancer_id || '';
  onFreelancerSelect();
  document.getElementById('bill-template').value = bill.template_id || '';
  // Load bill title
  const titleSel = document.getElementById('bill-title-type');
  const titleCustom = document.getElementById('bill-title-custom');
  const savedTitle = bill.bill_title || 'INVOICE';
  const presetValues = ['INVOICE','SERVICE BILL','BILL','BILL FOR SERVICES'];
  if (presetValues.includes(savedTitle)) {
    titleSel.value = savedTitle;
    titleCustom.classList.add('hidden');
  } else {
    titleSel.value = 'custom';
    titleCustom.value = savedTitle;
    titleCustom.classList.remove('hidden');
  }
  document.getElementById('bill-invno').value = bill.invoice_no || '';
  document.getElementById('bill-date').value = bill.invoice_date || '';
  document.getElementById('bill-project').value = bill.project || '';
  document.getElementById('bill-period').value = bill.billing_period || '';
  document.getElementById('bill-desc').value = bill.description || '';
  document.getElementById('bill-amount').value = bill.amount || '';
  document.getElementById('bill-tds-section').value = bill.tds_section || '';
  document.getElementById('bill-payref').value = bill.payment_ref || '';
  document.getElementById('bill-terms').value = bill.payment_terms || '';
  document.getElementById('bill-remarks').value = bill.remarks || '';
  document.getElementById('bill-approved').checked = !!bill.approved;

  calcTDS();

  // Load signature
  SignaturePad.clear();
  if (bill.signature) SignaturePad.loadFromDataURL(bill.signature);

  showPage('new-bill');
}

function duplicateBill(id) {
  const bill = DB.getBillById(id);
  if (!bill) return;

  // Load into form but clear ID and invoice number
  editBill(id);
  document.getElementById('bill-edit-id').value = '';
  document.getElementById('bill-form-title').textContent = 'New Bill (Copy)';
  document.getElementById('bill-invno').value = '';
  document.getElementById('bill-date').valueAsDate = new Date();
  SignaturePad.clear();
  toast('Bill copied — enter new invoice number', 'info');
}

function deleteBillConfirm(id) {
  const bill = DB.getBillById(id);
  if (!bill) return;
  if (confirm(`Delete bill ${bill.invoice_no} for ${bill.freelancer_name}?`)) {
    DB.deleteBill(id);
    toast('Bill deleted', 'success');
    renderBillsList();
    refreshDashboard();
  }
}

function resetBillForm() {
  document.getElementById('bill-edit-id').value = '';
  document.getElementById('bill-form-title').textContent = 'Create New Bill';
  document.getElementById('bill-form').reset();
  document.getElementById('bill-date').valueAsDate = new Date();
  document.getElementById('bill-tds-section').value = '1027';
  document.getElementById('bill-tds-amt').value = '';
  document.getElementById('bill-net').value = '';
  document.getElementById('freelancer-summary').classList.add('hidden');
  SignaturePad.clear();
}

// ═══════════════════════════════════════════════════════════
//  TDS CALCULATOR
// ═══════════════════════════════════════════════════════════
function calcTDS() {
  const amount = parseFloat(document.getElementById('bill-amount').value) || 0;
  const section = document.getElementById('bill-tds-section').value;

  let rate = 0;
  switch (section) {
    case '1023': rate = 0.01; break;
    case '1024': rate = 0.02; break;
    case '1026': rate = 0.02; break;
    case '1027': rate = 0.10; break;
  }

  const tds = Math.round(amount * rate);
  const net = amount - tds;

  document.getElementById('bill-tds-amt').value = tds || '';
  document.getElementById('bill-net').value = net || '';
}

// ═══════════════════════════════════════════════════════════
//  FREELANCER SELECT — auto-fill summary + template
// ═══════════════════════════════════════════════════════════
function onFreelancerSelect() {
  const flId = document.getElementById('bill-freelancer').value;
  const summary = document.getElementById('freelancer-summary');

  if (!flId) {
    summary.classList.add('hidden');
    return;
  }

  const fl = DB.getFreelancerById(flId);
  if (!fl) { summary.classList.add('hidden'); return; }

  document.getElementById('fs-name').textContent = fl.name || '—';
  document.getElementById('fs-pan').textContent = fl.pan || '—';
  document.getElementById('fs-addr').textContent = fl.address || '—';
  document.getElementById('fs-cat').textContent = fl.category || '—';
  summary.classList.remove('hidden');

  // Auto-fill description from default
  const descField = document.getElementById('bill-desc');
  if (!descField.value && fl.default_desc) {
    descField.value = fl.default_desc;
  }

  // Auto-select template
  if (fl.default_template) {
    document.getElementById('bill-template').value = fl.default_template;
  } else {
    // Auto-match by category
    const templates = DB.getTemplates();
    const match = templates.find(t => t.category === fl.category);
    if (match) document.getElementById('bill-template').value = match.id;
  }
}

// ═══════════════════════════════════════════════════════════
//  BILL PREVIEW + PDF + WHATSAPP + PRINT
// ═══════════════════════════════════════════════════════════
function viewBill(id) {
  const bill = DB.getBillById(id);
  if (!bill) return;

  const tpl = DB.getTemplateById(bill.template_id) || DB.getTemplates()[0];
  const fl = DB.getFreelancerById(bill.freelancer_id) || { name: bill.freelancer_name };
  const co = DB.getCompany();

  const html = TemplateEngine.render(bill, tpl, fl, co);
  document.getElementById('bill-preview-content').innerHTML = html;
  document.getElementById('preview-modal').classList.remove('hidden');

  // Store current bill id for PDF/WhatsApp
  window._currentPreviewBillId = id;
}

function previewBill() {
  // Preview from form without saving
  const flId = document.getElementById('bill-freelancer').value;
  const tplId = document.getElementById('bill-template').value;

  if (!flId) return toast('Select a freelancer first', 'error');
  if (!tplId) return toast('Select a template first', 'error');

  const fl = DB.getFreelancerById(flId) || {};
  const tpl = DB.getTemplateById(tplId) || DB.getTemplates()[0];
  const co = DB.getCompany();

  const bill = {
    invoice_no: document.getElementById('bill-invno').value || 'PREVIEW',
    bill_title: getBillTitle(),
    invoice_date: document.getElementById('bill-date').value,
    project: document.getElementById('bill-project').value,
    billing_period: document.getElementById('bill-period').value,
    description: document.getElementById('bill-desc').value,
    amount: parseFloat(document.getElementById('bill-amount').value) || 0,
    tds_section: document.getElementById('bill-tds-section').value,
    tds_amount: parseFloat(document.getElementById('bill-tds-amt').value) || 0,
    payment_ref: document.getElementById('bill-payref').value,
    payment_terms: document.getElementById('bill-terms').value,
    remarks: document.getElementById('bill-remarks').value,
    approved: document.getElementById('bill-approved').checked,
    signature: SignaturePad.toDataURL(),
  };

  const html = TemplateEngine.render(bill, tpl, fl, co);
  document.getElementById('bill-preview-content').innerHTML = html;
  document.getElementById('preview-modal').classList.remove('hidden');
  window._currentPreviewBillId = null;
}

function closePreview() {
  document.getElementById('preview-modal').classList.add('hidden');
}

function downloadPDF() {
  const content = document.getElementById('bill-preview-content');
  const billId = window._currentPreviewBillId;
  const bill = billId ? DB.getBillById(billId) : null;
  const filename = bill ?
    `Bill_${bill.invoice_no.replace(/[^a-zA-Z0-9]/g,'_')}_${bill.freelancer_name.replace(/[^a-zA-Z0-9]/g,'_')}.pdf` :
    'Bill_Preview.pdf';

  const opt = {
    margin: 0,
    filename: filename,
    image: { type: 'jpeg', quality: 0.98 },
    html2canvas: { scale: 2, useCORS: true },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
  };

  toast('Generating PDF...', 'info');
  html2pdf().set(opt).from(content).save().then(() => {
    toast('PDF downloaded!', 'success');
  });
}

function shareWhatsApp() {
  const billId = window._currentPreviewBillId;
  const bill = billId ? DB.getBillById(billId) : null;

  let msg = 'Freelancer Service Bill';
  if (bill) {
    const net = (parseFloat(bill.amount) || 0) - (parseFloat(bill.tds_amount) || 0);
    msg = `Bill: ${bill.invoice_no}\nFreelancer: ${bill.freelancer_name}\nAmount: ${TemplateEngine.formatINR(bill.amount)}`;
    if (bill.tds_amount) msg += `\nTDS: ${TemplateEngine.formatINR(bill.tds_amount)}\nNet Payable: ${TemplateEngine.formatINR(net)}`;
    msg += `\nDate: ${TemplateEngine.formatDate(bill.invoice_date)}`;
    if (bill.project) msg += `\nProject: ${bill.project}`;
  }

  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, '_blank');
}

function printBill() {
  const content = document.getElementById('bill-preview-content').innerHTML;
  const printWin = window.open('', '_blank');
  printWin.document.write(`<!DOCTYPE html><html><head>
    <title>Print Bill</title>
    <link rel="stylesheet" href="css/templates.css">
    <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&family=Playfair+Display:wght@600;700&display=swap" rel="stylesheet">
    <style>@media print { body { margin: 0; } .bill-page { box-shadow: none; } }</style>
  </head><body>${content}</body></html>`);
  printWin.document.close();
  setTimeout(() => { printWin.print(); }, 500);
}

// ═══════════════════════════════════════════════════════════
//  FREELANCER CRUD
// ═══════════════════════════════════════════════════════════
function openFreelancerModal(id) {
  document.getElementById('fl-edit-id').value = '';
  document.getElementById('fl-modal-title').textContent = 'Add Freelancer';

  // Clear form
  ['fl-name','fl-pan','fl-address','fl-phone','fl-email','fl-category','fl-template','fl-bank','fl-default-desc','fl-notes']
    .forEach(fid => { const el = document.getElementById(fid); if (el) el.value = ''; });
  document.getElementById('fl-pan-status').textContent = '';

  // Populate template dropdown
  const tplSelect = document.getElementById('fl-template');
  tplSelect.innerHTML = '<option value="">— Auto (by category) —</option>';
  DB.getTemplates().forEach(t => {
    tplSelect.innerHTML += `<option value="${t.id}">${esc(t.name)}</option>`;
  });

  if (id) {
    const fl = DB.getFreelancerById(id);
    if (fl) {
      document.getElementById('fl-edit-id').value = fl.id;
      document.getElementById('fl-modal-title').textContent = 'Edit Freelancer';
      document.getElementById('fl-name').value = fl.name || '';
      document.getElementById('fl-pan').value = fl.pan || '';
      document.getElementById('fl-address').value = fl.address || '';
      document.getElementById('fl-phone').value = fl.phone || '';
      document.getElementById('fl-email').value = fl.email || '';
      document.getElementById('fl-category').value = fl.category || '';
      document.getElementById('fl-template').value = fl.default_template || '';
      document.getElementById('fl-bank').value = fl.bank_details || '';
      document.getElementById('fl-default-desc').value = fl.default_desc || '';
      document.getElementById('fl-notes').value = fl.notes || '';
    }
  }

  document.getElementById('freelancer-modal').classList.remove('hidden');
}

function closeFreelancerModal() {
  document.getElementById('freelancer-modal').classList.add('hidden');
}

function saveFreelancer() {
  const name = document.getElementById('fl-name').value.trim();
  const category = document.getElementById('fl-category').value;

  if (!name) return toast('Please enter freelancer name', 'error');
  if (!category) return toast('Please select service category', 'error');

  const pan = document.getElementById('fl-pan').value.trim().toUpperCase();
  if (pan && !isValidPAN(pan)) return toast('Invalid PAN format (expected: ABCDE1234F)', 'error');

  const fl = {
    id: document.getElementById('fl-edit-id').value || undefined,
    name: name,
    pan: pan,
    address: document.getElementById('fl-address').value.trim(),
    phone: document.getElementById('fl-phone').value.trim(),
    email: document.getElementById('fl-email').value.trim(),
    category: category,
    default_template: document.getElementById('fl-template').value,
    bank_details: document.getElementById('fl-bank').value.trim(),
    default_desc: document.getElementById('fl-default-desc').value.trim(),
    notes: document.getElementById('fl-notes').value.trim(),
  };

  DB.saveFreelancer(fl);
  toast(fl.id ? 'Freelancer updated!' : 'Freelancer added!', 'success');
  closeFreelancerModal();
  renderFreelancersList();
  populateFreelancerDropdown();
  populateFilterDropdowns();
}

function deleteFreelancerConfirm(id) {
  const fl = DB.getFreelancerById(id);
  if (!fl) return;
  if (confirm(`Delete freelancer "${fl.name}"? This won't delete their existing bills.`)) {
    DB.deleteFreelancer(id);
    toast('Freelancer deleted', 'success');
    renderFreelancersList();
    populateFreelancerDropdown();
    populateFilterDropdowns();
  }
}

function renderFreelancersList() {
  const list = DB.getFreelancers();
  const container = document.getElementById('freelancers-list');

  if (!list.length) {
    container.innerHTML = '<p class="empty-state">No freelancers added yet. Click "+ Add Freelancer" to get started.</p>';
    return;
  }

  container.innerHTML = list.map(fl => `
    <div class="card">
      <div class="card-title">${esc(fl.name)}</div>
      <div class="card-subtitle">${esc(fl.category || 'Uncategorised')}</div>
      ${fl.pan ? `<div class="card-detail">PAN: <span>${esc(fl.pan)}</span></div>` : ''}
      ${fl.phone ? `<div class="card-detail">Phone: <span>${esc(fl.phone)}</span></div>` : ''}
      ${fl.email ? `<div class="card-detail">Email: <span>${esc(fl.email)}</span></div>` : ''}
      <div class="card-actions">
        <button class="btn btn-small btn-secondary" onclick="openFreelancerModal('${fl.id}')">Edit</button>
        <button class="btn btn-small btn-ghost" onclick="deleteFreelancerConfirm('${fl.id}')">Delete</button>
        <button class="btn btn-small btn-primary" onclick="quickBill('${fl.id}')">New Bill</button>
      </div>
    </div>
  `).join('');
}

function quickBill(flId) {
  resetBillForm();
  showPage('new-bill');
  document.getElementById('bill-freelancer').value = flId;
  onFreelancerSelect();
}

// ═══════════════════════════════════════════════════════════
//  TEMPLATE CRUD
// ═══════════════════════════════════════════════════════════
function openTemplateModal(id) {
  document.getElementById('tpl-edit-id').value = '';
  document.getElementById('tpl-modal-title').textContent = 'Create Template';

  // Reset fields
  ['tpl-name','tpl-category','tpl-color','tpl-layout','tpl-font','tpl-header','tpl-footer',
   'tpl-show-pan','tpl-show-bank','tpl-show-terms','tpl-show-tds']
    .forEach(fid => {
      const el = document.getElementById(fid);
      if (!el) return;
      if (el.type === 'color') el.value = '#1a1a2e';
      else if (el.tagName === 'SELECT') el.selectedIndex = 0;
      else el.value = '';
    });
  document.getElementById('tpl-header').value = 'SERVICE BILL';
  document.getElementById('tpl-footer').value = 'Non-GST service bill — No GST applicable';

  if (id) {
    const tpl = DB.getTemplateById(id);
    if (tpl) {
      document.getElementById('tpl-edit-id').value = tpl.id;
      document.getElementById('tpl-modal-title').textContent = 'Edit Template';
      document.getElementById('tpl-name').value = tpl.name || '';
      document.getElementById('tpl-category').value = tpl.category || '';
      document.getElementById('tpl-color').value = tpl.color || '#1a1a2e';
      document.getElementById('tpl-layout').value = tpl.layout || 'classic';
      document.getElementById('tpl-font').value = tpl.font || 'sans';
      document.getElementById('tpl-header').value = tpl.header_text || '';
      document.getElementById('tpl-footer').value = tpl.footer_note || '';
      document.getElementById('tpl-show-pan').value = tpl.show_pan || 'yes';
      document.getElementById('tpl-show-bank').value = tpl.show_bank || 'yes';
      document.getElementById('tpl-show-terms').value = tpl.show_terms || 'yes';
      document.getElementById('tpl-show-tds').value = tpl.show_tds || 'yes';
    }
  }

  document.getElementById('template-modal').classList.remove('hidden');
}

function closeTemplateModal() {
  document.getElementById('template-modal').classList.add('hidden');
}

function saveTemplate() {
  const name = document.getElementById('tpl-name').value.trim();
  if (!name) return toast('Please enter template name', 'error');

  const tpl = {
    id: document.getElementById('tpl-edit-id').value || undefined,
    name: name,
    category: document.getElementById('tpl-category').value,
    color: document.getElementById('tpl-color').value,
    layout: document.getElementById('tpl-layout').value,
    font: document.getElementById('tpl-font').value,
    header_text: document.getElementById('tpl-header').value.trim(),
    footer_note: document.getElementById('tpl-footer').value.trim(),
    show_pan: document.getElementById('tpl-show-pan').value,
    show_bank: document.getElementById('tpl-show-bank').value,
    show_terms: document.getElementById('tpl-show-terms').value,
    show_tds: document.getElementById('tpl-show-tds').value,
  };

  DB.saveTemplate(tpl);
  toast(tpl.id ? 'Template updated!' : 'Template created!', 'success');
  closeTemplateModal();
  renderTemplatesList();
  populateTemplateDropdown();
}

function deleteTemplateConfirm(id) {
  const tpl = DB.getTemplateById(id);
  if (!tpl) return;
  if (tpl.is_default) return toast('Cannot delete default templates', 'error');
  if (confirm(`Delete template "${tpl.name}"?`)) {
    DB.deleteTemplate(id);
    toast('Template deleted', 'success');
    renderTemplatesList();
    populateTemplateDropdown();
  }
}

function renderTemplatesList() {
  const list = DB.getTemplates();
  const container = document.getElementById('templates-list');

  container.innerHTML = list.map(tpl => `
    <div class="card">
      <div class="tpl-swatch" style="background:${tpl.color || '#1a1a2e'}"></div>
      <div class="card-title">${esc(tpl.name)}</div>
      <div class="card-subtitle">${esc(tpl.category || 'General')} · ${esc(tpl.layout || 'classic')} · ${esc(tpl.font || 'sans')}</div>
      <div class="card-detail">Header: <span>${esc(tpl.header_text || '—')}</span></div>
      <div class="card-detail">PAN: <span>${tpl.show_pan}</span> · Bank: <span>${tpl.show_bank}</span> · TDS: <span>${tpl.show_tds}</span></div>
      ${tpl.is_default ? '<div class="card-detail" style="color:var(--primary);font-weight:600;">Default Template</div>' : ''}
      <div class="card-actions">
        <button class="btn btn-small btn-secondary" onclick="openTemplateModal('${tpl.id}')">Edit</button>
        ${tpl.is_default ? '' : `<button class="btn btn-small btn-ghost" onclick="deleteTemplateConfirm('${tpl.id}')">Delete</button>`}
      </div>
    </div>
  `).join('');
}

// ═══════════════════════════════════════════════════════════
//  DROPDOWN POPULATORS
// ═══════════════════════════════════════════════════════════
function populateFreelancerDropdown() {
  const list = DB.getFreelancers();
  const select = document.getElementById('bill-freelancer');
  if (!select) return;
  const val = select.value;
  select.innerHTML = '<option value="">— Select Freelancer —</option>';
  list.forEach(fl => {
    select.innerHTML += `<option value="${fl.id}">${esc(fl.name)} (${esc(fl.category || '')})</option>`;
  });
  if (val) select.value = val;
}

function populateTemplateDropdown() {
  const list = DB.getTemplates();
  const select = document.getElementById('bill-template');
  if (!select) return;
  const val = select.value;
  select.innerHTML = '<option value="">— Select Template —</option>';
  list.forEach(tpl => {
    select.innerHTML += `<option value="${tpl.id}">${esc(tpl.name)}</option>`;
  });
  if (val) select.value = val;
}

function populateFilterDropdowns() {
  const flSelect = document.getElementById('bill-filter-freelancer');
  if (!flSelect) return;
  const val = flSelect.value;
  flSelect.innerHTML = '<option value="">All Freelancers</option>';
  DB.getFreelancers().forEach(fl => {
    flSelect.innerHTML += `<option value="${fl.id}">${esc(fl.name)}</option>`;
  });
  if (val) flSelect.value = val;
}

// ═══════════════════════════════════════════════════════════
//  PAN VALIDATION
// ═══════════════════════════════════════════════════════════
function isValidPAN(pan) {
  return /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan);
}

function validatePAN(input) {
  const val = input.value.toUpperCase();
  input.value = val;
  const status = document.getElementById('fl-pan-status');
  if (!val) { status.textContent = ''; return; }
  if (val.length < 10) { status.textContent = 'Enter 10 characters'; status.style.color = '#999'; return; }
  if (isValidPAN(val)) {
    status.textContent = 'Valid PAN format';
    status.style.color = 'var(--accent-green)';
  } else {
    status.textContent = 'Invalid — expected ABCDE1234F';
    status.style.color = 'var(--accent-red)';
  }
}

// ═══════════════════════════════════════════════════════════
//  SETTINGS
// ═══════════════════════════════════════════════════════════
function loadCompanySettings() {
  const co = DB.getCompany();
  const s = DB.getSettings();
  document.getElementById('set-company').value = co.name || '';
  document.getElementById('set-address').value = co.address || '';
  document.getElementById('set-email').value = co.email || '';
  document.getElementById('set-phone').value = co.phone || '';
  document.getElementById('set-supa-url').value = s.supaUrl || '';
  document.getElementById('set-supa-key').value = s.supaKey || '';
}

async function saveSettings() {
  const url = document.getElementById('set-supa-url').value.trim();
  const key = document.getElementById('set-supa-key').value.trim();
  const statusEl = document.getElementById('supa-status');

  DB.saveSettings({ supaUrl: url, supaKey: key });

  if (url && key) {
    statusEl.textContent = 'Connecting...';
    statusEl.className = 'supa-status info';
    const ok = await DB.connectSupabase(url, key);
    if (ok) {
      statusEl.textContent = 'Connected to Supabase! Data will sync automatically.';
      statusEl.className = 'supa-status ok';
      // Try pulling existing data
      const pulled = await DB.pullFromSupabase();
      if (pulled) {
        toast('Synced data from Supabase', 'success');
        refreshAll();
      }
    } else {
      statusEl.textContent = 'Connection failed. Check URL and key.';
      statusEl.className = 'supa-status err';
    }
  } else {
    statusEl.textContent = 'Supabase not configured — using local storage only.';
    statusEl.className = 'supa-status info';
  }
}

function saveCompanySettings() {
  DB.saveCompany({
    name: document.getElementById('set-company').value.trim(),
    address: document.getElementById('set-address').value.trim(),
    email: document.getElementById('set-email').value.trim(),
    phone: document.getElementById('set-phone').value.trim(),
  });
  toast('Company details saved!', 'success');
}

// ═══════════════════════════════════════════════════════════
//  EXPORT — CSV + JSON backup
// ═══════════════════════════════════════════════════════════
function exportAllToCSV() {
  const bills = DB.getBills();
  if (!bills.length) return toast('No bills to export', 'error');

  const headers = ['Invoice No','Date','Freelancer','PAN','Project','Period','Description','Amount','TDS Section','TDS Amount','Net Payable','Payment Ref','Payment Terms','Remarks','Approved'];
  const rows = bills.map(b => {
    const fl = DB.getFreelancerById(b.freelancer_id);
    return [
      b.invoice_no, b.invoice_date, b.freelancer_name,
      fl ? fl.pan : '', b.project, b.billing_period,
      (b.description || '').replace(/[\n\r]+/g, ' '),
      b.amount, b.tds_section, b.tds_amount, b.net_payable,
      b.payment_ref, b.payment_terms,
      (b.remarks || '').replace(/[\n\r]+/g, ' '),
      b.approved ? 'Yes' : 'No'
    ];
  });

  let csv = '\uFEFF'; // BOM for Excel UTF-8
  csv += headers.map(h => `"${h}"`).join(',') + '\n';
  rows.forEach(r => {
    csv += r.map(v => `"${String(v || '').replace(/"/g, '""')}"`).join(',') + '\n';
  });

  downloadFile(csv, `FreeBill_Export_${new Date().toISOString().slice(0,10)}.csv`, 'text/csv');
  toast('CSV exported!', 'success');
}

function exportBackupJSON() {
  const data = DB.exportAll();
  const json = JSON.stringify(data, null, 2);
  downloadFile(json, `FreeBill_Backup_${new Date().toISOString().slice(0,10)}.json`, 'application/json');
  toast('Backup downloaded!', 'success');
}

function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data.freelancers && !data.bills) throw new Error('Invalid backup file');
      if (!confirm(`Import backup from ${data.exported_at || 'unknown date'}? This will merge with existing data.`)) return;
      DB.importAll(data);
      toast('Backup imported! Refreshing...', 'success');
      setTimeout(() => location.reload(), 1000);
    } catch (err) {
      toast('Invalid backup file: ' + err.message, 'error');
    }
  };
  reader.readAsText(file);
  event.target.value = ''; // Reset file input
}

// ═══════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════
function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function toast(msg, type) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.className = 'toast ' + (type || '');
  el.classList.remove('hidden');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.add('hidden'), 3000);
}

function clearSignature() {
  SignaturePad.clear();
}

// ─── Bill Title helpers ───
function getBillTitle() {
  const sel = document.getElementById('bill-title-type');
  if (sel.value === 'custom') {
    return document.getElementById('bill-title-custom').value.trim() || 'INVOICE';
  }
  return sel.value;
}

// Toggle custom title input
document.addEventListener('DOMContentLoaded', () => {
  const sel = document.getElementById('bill-title-type');
  const custom = document.getElementById('bill-title-custom');
  if (sel && custom) {
    sel.addEventListener('change', () => {
      custom.classList.toggle('hidden', sel.value !== 'custom');
      if (sel.value === 'custom') custom.focus();
    });
  }
});
