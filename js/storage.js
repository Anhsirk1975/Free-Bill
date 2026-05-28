/* ═══════════════════════════════════════════════════════════
   STORAGE LAYER — localStorage + Supabase sync
   All data operations go through this module.
   Works offline with localStorage, syncs to Supabase when connected.
   ═══════════════════════════════════════════════════════════ */

const DB = {
  // ─── Keys ───
  KEYS: {
    freelancers: 'xfb_freelancers',
    bills:       'xfb_bills',
    templates:   'xfb_templates',
    settings:    'xfb_settings',
    company:     'xfb_company',
  },

  supabase: null,

  // ─── Init ───
  init() {
    // Seed default templates if empty
    if (!this.getTemplates().length) {
      this.seedDefaultTemplates();
    }
    // Try connect Supabase from saved settings
    const s = this.getSettings();
    if (s.supaUrl && s.supaKey) {
      this.connectSupabase(s.supaUrl, s.supaKey);
    }
  },

  // ═══════════════════════════════════════════════════════════
  //  LOCAL STORAGE CRUD
  // ═══════════════════════════════════════════════════════════
  _get(key) {
    try { return JSON.parse(localStorage.getItem(key)) || []; }
    catch { return []; }
  },
  _set(key, data) {
    localStorage.setItem(key, JSON.stringify(data));
  },
  _getObj(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {}; }
    catch { return {}; }
  },

  // ─── Freelancers ───
  getFreelancers() { return this._get(this.KEYS.freelancers); },

  saveFreelancer(fl) {
    const all = this.getFreelancers();
    if (fl.id) {
      const idx = all.findIndex(f => f.id === fl.id);
      if (idx >= 0) all[idx] = { ...all[idx], ...fl, updated_at: new Date().toISOString() };
    } else {
      fl.id = this._uid();
      fl.created_at = new Date().toISOString();
      fl.updated_at = fl.created_at;
      all.push(fl);
    }
    this._set(this.KEYS.freelancers, all);
    this._syncToSupabase('freelancers', fl);
    return fl;
  },

  deleteFreelancer(id) {
    let all = this.getFreelancers();
    all = all.filter(f => f.id !== id);
    this._set(this.KEYS.freelancers, all);
  },

  getFreelancerById(id) {
    return this.getFreelancers().find(f => f.id === id) || null;
  },

  // ─── Bills ───
  getBills() { return this._get(this.KEYS.bills); },

  saveBill(bill) {
    const all = this.getBills();
    if (bill.id) {
      const idx = all.findIndex(b => b.id === bill.id);
      if (idx >= 0) all[idx] = { ...all[idx], ...bill, updated_at: new Date().toISOString() };
    } else {
      bill.id = this._uid();
      bill.created_at = new Date().toISOString();
      bill.updated_at = bill.created_at;
      all.push(bill);
    }
    this._set(this.KEYS.bills, all);
    this._syncToSupabase('bills', bill);
    return bill;
  },

  deleteBill(id) {
    let all = this.getBills();
    all = all.filter(b => b.id !== id);
    this._set(this.KEYS.bills, all);
  },

  getBillById(id) {
    return this.getBills().find(b => b.id === id) || null;
  },

  // ─── Templates ───
  getTemplates() { return this._get(this.KEYS.templates); },

  saveTemplate(tpl) {
    const all = this.getTemplates();
    if (tpl.id) {
      const idx = all.findIndex(t => t.id === tpl.id);
      if (idx >= 0) all[idx] = { ...all[idx], ...tpl, updated_at: new Date().toISOString() };
    } else {
      tpl.id = this._uid();
      tpl.created_at = new Date().toISOString();
      tpl.updated_at = tpl.created_at;
      all.push(tpl);
    }
    this._set(this.KEYS.templates, all);
    return tpl;
  },

  deleteTemplate(id) {
    let all = this.getTemplates();
    // Don't delete defaults
    const tpl = all.find(t => t.id === id);
    if (tpl && tpl.is_default) return false;
    all = all.filter(t => t.id !== id);
    this._set(this.KEYS.templates, all);
    return true;
  },

  getTemplateById(id) {
    return this.getTemplates().find(t => t.id === id) || null;
  },

  // ─── Settings ───
  getSettings() { return this._getObj(this.KEYS.settings); },
  saveSettings(s) { this._set(this.KEYS.settings, s); },

  getCompany() {
    return this._getObj(this.KEYS.company) || {
      name: '',
      address: '',
      email: '',
      phone: ''
    };
  },
  saveCompany(c) { this._set(this.KEYS.company, c); },

  // ═══════════════════════════════════════════════════════════
  //  DEFAULT TEMPLATES — 4 distinct looks
  // ═══════════════════════════════════════════════════════════
  seedDefaultTemplates() {
    const defaults = [
      {
        id: 'tpl_photographer',
        name: 'Photography — Standard',
        category: 'Photographer',
        color: '#1a1a2e',
        layout: 'classic',
        font: 'sans',
        header_text: 'SERVICE BILL',
        footer_note: 'Non-GST service bill — No GST applicable',
        show_pan: 'yes',
        show_bank: 'yes',
        show_terms: 'yes',
        show_tds: 'yes',
        is_default: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'tpl_copywriter',
        name: 'Content / Copywriting',
        category: 'Copywriter',
        color: '#2a5f9e',
        layout: 'modern',
        font: 'serif',
        header_text: 'INVOICE FOR SERVICES',
        footer_note: 'This is a non-GST professional service invoice',
        show_pan: 'yes',
        show_bank: 'yes',
        show_terms: 'yes',
        show_tds: 'yes',
        is_default: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'tpl_designer',
        name: 'Design / Art Direction',
        category: 'Designer',
        color: '#333333',
        layout: 'minimal',
        font: 'mono',
        header_text: 'BILL',
        footer_note: 'Non-GST service bill',
        show_pan: 'no',
        show_bank: 'yes',
        show_terms: 'no',
        show_tds: 'yes',
        is_default: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      {
        id: 'tpl_social',
        name: 'Social Media Creative',
        category: 'Social Media',
        color: '#d4a038',
        layout: 'creative',
        font: 'sans',
        header_text: 'SERVICE INVOICE',
        footer_note: 'Non-GST — Social media content services',
        show_pan: 'yes',
        show_bank: 'yes',
        show_terms: 'yes',
        show_tds: 'yes',
        is_default: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    ];
    this._set(this.KEYS.templates, defaults);
  },

  // ═══════════════════════════════════════════════════════════
  //  SUPABASE SYNC (optional enhancement)
  // ═══════════════════════════════════════════════════════════
  async connectSupabase(url, key) {
    try {
      // Dynamic import Supabase client
      if (!window.supabase) {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
        document.head.appendChild(script);
        await new Promise((resolve, reject) => {
          script.onload = resolve;
          script.onerror = reject;
          setTimeout(reject, 8000);
        });
      }
      this.supabase = window.supabase.createClient(url, key);
      console.log('[DB] Supabase connected');
      return true;
    } catch (e) {
      console.warn('[DB] Supabase connection failed:', e);
      this.supabase = null;
      return false;
    }
  },

  async _syncToSupabase(table, record) {
    if (!this.supabase) return;
    try {
      await this.supabase.from(table).upsert(record, { onConflict: 'id' });
    } catch (e) {
      console.warn('[DB] Sync failed:', e);
    }
  },

  async pullFromSupabase() {
    if (!this.supabase) return false;
    try {
      const { data: fl } = await this.supabase.from('freelancers').select('*');
      if (fl && fl.length) this._set(this.KEYS.freelancers, fl);

      const { data: bl } = await this.supabase.from('bills').select('*');
      if (bl && bl.length) this._set(this.KEYS.bills, bl);

      return true;
    } catch (e) {
      console.warn('[DB] Pull failed:', e);
      return false;
    }
  },

  // ═══════════════════════════════════════════════════════════
  //  BACKUP / EXPORT
  // ═══════════════════════════════════════════════════════════
  exportAll() {
    return {
      exported_at: new Date().toISOString(),
      app: 'FreeBill — Freelancer Billing',
      freelancers: this.getFreelancers(),
      bills: this.getBills(),
      templates: this.getTemplates(),
      company: this.getCompany(),
    };
  },

  importAll(data) {
    if (data.freelancers) this._set(this.KEYS.freelancers, data.freelancers);
    if (data.bills) this._set(this.KEYS.bills, data.bills);
    if (data.templates) this._set(this.KEYS.templates, data.templates);
    if (data.company) this._set(this.KEYS.company, data.company);
  },

  // ─── Utility ───
  _uid() {
    return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }
};
