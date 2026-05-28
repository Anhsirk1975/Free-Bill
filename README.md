# FreeBill — Freelancer Bill Generator

A practical internal tool for accounts teams to generate non-GST bills on behalf of freelancers (photographers, copywriters, designers, social media creatives) who don't issue their own invoices. The bill is created in the freelancer's name, signed by them, and accounted by the company.

---

## Quick Start (5 minutes)

### Option A: Local Use (double-click to open)
1. Download `FreeBill.html`
2. Open in Chrome/Edge — works immediately with localStorage
3. Data is saved in your browser (single machine only)

### Option B: GitHub Pages (multi-user, recommended)
1. Create a GitHub repo (e.g. `freebill`)
2. Unzip `freebill-github.zip` and push all files to the `main` branch
3. Go to Settings → Pages → Source: Deploy from branch `main`
4. Your app is live at `https://yourusername.github.io/freebill/`
5. Set up Supabase (below) for shared data across users

### Option C: Quick Bill (standalone)
Open `FreeBill-Quick.html` directly — single-file bill generator, no database needed.

---

## First-Time Setup

After opening the app for the first time:
1. Go to **Settings** → **Company Details (Bill To)**
2. Enter your company name and address — this is the party being billed
3. This name will appear on every bill as the "Bill To" party and in the "Received & Accepted" signature block

---

## Supabase Setup (10 minutes, one-time, optional)

Supabase gives you a free cloud database so all team members see the same bills and freelancers. The app works perfectly without it using just your browser's localStorage.

### Step 1: Create Supabase Project
1. Go to [supabase.com](https://supabase.com) and sign up (free)
2. Click "New Project"
3. Name: `freebill`
4. Region: Mumbai (ap-south-1) for best performance from India
5. Set a database password (save it somewhere)
6. Click "Create new project" — wait 2 minutes

### Step 2: Create Database Tables
1. In Supabase dashboard, go to **SQL Editor**
2. Click "New query"
3. Paste this SQL and click "Run":

```sql
-- Freelancer master database
CREATE TABLE freelancers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  pan TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  category TEXT,
  default_template TEXT,
  bank_details TEXT,
  default_desc TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Bills storage
CREATE TABLE bills (
  id TEXT PRIMARY KEY,
  freelancer_id TEXT REFERENCES freelancers(id),
  freelancer_name TEXT,
  template_id TEXT,
  bill_title TEXT DEFAULT 'INVOICE',
  invoice_no TEXT NOT NULL,
  invoice_date DATE,
  project TEXT,
  billing_period TEXT,
  description TEXT,
  amount NUMERIC(12,2),
  tds_section TEXT,
  tds_amount NUMERIC(12,2) DEFAULT 0,
  net_payable NUMERIC(12,2),
  payment_ref TEXT,
  payment_terms TEXT,
  remarks TEXT,
  approved BOOLEAN DEFAULT FALSE,
  signature TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable Row Level Security (public read/write for internal tool)
ALTER TABLE freelancers ENABLE ROW LEVEL SECURITY;
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;

-- Allow all operations (internal tool — no auth needed)
CREATE POLICY "Allow all freelancers" ON freelancers FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all bills" ON bills FOR ALL USING (true) WITH CHECK (true);
```

### Step 3: Get API Keys
1. Go to **Settings** → **API** in Supabase dashboard
2. Copy:
   - **Project URL** (looks like `https://xxxx.supabase.co`)
   - **anon public key** (starts with `eyJ...`)

### Step 4: Configure CORS (for GitHub Pages)
1. Go to **Settings** → **API** → **CORS Origins**
2. Add your GitHub Pages URL: `https://yourusername.github.io`
3. Save

### Step 5: Connect in App
1. Open your app
2. Go to **Settings** page
3. Paste the Project URL and anon key
4. Click "Save & Connect"
5. You should see "Connected to Supabase!"

---

## How to Use

### First-Time: Set Company Details
1. Go to **Settings** → **Company Details (Bill To)**
2. Enter company name, address, email, phone
3. Click **Save Company Details**
4. This information appears on every bill as the "Bill To" party

### Adding Freelancers
1. Go to **Freelancers** page
2. Click **+ Add Freelancer**
3. Fill in: Name (required), PAN, Address, Phone, Email, Service Category (required)
4. Set **Default Template** — or leave as "Auto" to match by category
5. Add **Bank Details** and **Default Work Description** for auto-fill
6. Click **Save Freelancer**

### Creating a Bill
1. Go to **New Bill** page
2. **Select Freelancer** — details auto-fill from their profile
3. **Select Template** — auto-matched by category, or choose manually
4. Choose **Bill Title** — Invoice, Service Bill, Bill, Bill for Services, or type a custom title
5. Enter **Invoice Number** manually (e.g. `PHOTO/001/2627`)
6. Enter **Date**, **Project Name**, **Description**, **Amount**
7. TDS is auto-calculated based on the section selected (default: Code 1027 @ 10%)
8. Get the freelancer's **digital signature** on the signature pad
9. Click **Preview** to see the bill, or **Save Bill** to store it

### Downloading PDF
1. Open any bill (click **View** in the bills list)
2. Click **Download PDF** — generates A4 PDF via html2pdf.js
3. The PDF filename includes the invoice number and freelancer name

### WhatsApp Sharing
1. Open any bill preview
2. Click **WhatsApp** — opens WhatsApp Web/App with bill details as text
3. PDF attachment requires saving the PDF first and attaching manually

### Searching Bills
1. Go to **All Bills** page
2. Use the search box to find by name, invoice number, project, or amount
3. Filter by freelancer or month using the dropdown filters

### Duplicating a Bill
1. In the bills list, click **Copy** on any bill
2. The form opens pre-filled with all details except invoice number and date
3. Enter the new invoice number and save — great for recurring monthly bills

### CSV Export
1. Click **Export All Bills** in the sidebar
2. Downloads a CSV file with all bill data (UTF-8, Excel-compatible)

### JSON Backup
1. Go to **Settings** → **Data Management**
2. Click **Download Full Backup (JSON)** — saves everything
3. To restore: click **Import Backup (JSON)** and select the file

---

## Bill Title Options

When creating a bill, you can choose what title appears at the top:
- **Invoice** (default)
- **Service Bill**
- **Bill**
- **Bill for Services**
- **Custom** — type any title you want

---

## Templates

### 4 Built-in Templates

| Template | Layout | Best For | Accent |
|----------|--------|----------|--------|
| Photography — Standard | Classic | Photographers | Dark Navy |
| Content / Copywriting | Modern | Writers, Content Creators | Blue |
| Design / Art Direction | Minimal | Designers, Art Directors | Dark Grey |
| Social Media Creative | Creative | Social Media, Digital | Gold |

### Creating Custom Templates
1. Go to **Templates** page
2. Click **+ New Template**
3. Choose: Name, Category, Accent Colour, Layout Style, Font Style
4. Configure: Header text, Footer note, which fields to show/hide
5. Save — available immediately in the bill form

### Per-Freelancer Templates
- Set a **Default Template** on each freelancer's profile
- When you select that freelancer in a new bill, their template auto-selects
- Override manually on any individual bill if needed

---

## TDS Reference (Income Tax Act 2025 — effective 1 April 2026)

| Section | Payment Code | Rate | Applies To |
|---------|-------------|------|------------|
| Sec 393(1) Sl.6(i).D(a) | 1023 | 1% | Contractor — Individual/HUF |
| Sec 393(1) Sl.6(i).D(b) | 1024 | 2% | Contractor — Company/Firm |
| Sec 393(1) Sl.6(iii).D(a) | 1026 | 2% | Technical Services |
| Sec 393(1) Sl.6(iii).D(b) | 1027 | 10% | Professional/Freelancer (default) |

The app auto-calculates TDS and shows Net Payable. Both amounts appear on the bill.

**Note:** These replace the old 194C and 194J sections under the repealed Income Tax Act, 1961. For payments on or after 1 April 2026, always use the new section and payment code references.

---

## File Structure

```
freebill-github/
├── index.html              ← Main web app (multi-file version)
├── quick-bill.html         ← Standalone HTML fallback
├── css/
│   ├── app.css             ← Main UI styles
│   └── templates.css       ← PDF bill template styles (4 layouts)
├── js/
│   ├── storage.js          ← Data layer (localStorage + Supabase)
│   ├── signature.js        ← Canvas signature pad
│   ├── templates-engine.js ← Bill HTML renderer (4 layouts)
│   └── app.js              ← Main application logic
├── assets/                 ← Logo/images (add your own)
├── templates/              ← Future: custom template files
└── README.md               ← This file
```

**Also available:** `FreeBill.html` — single bundled file (all CSS/JS inlined, just double-click to use)

---

## Technical Notes

- **No frameworks** — pure HTML, CSS, JavaScript
- **PDF engine** — html2pdf.js v0.10.1 (CDN loaded)
- **Fonts** — DM Sans, IBM Plex Mono, Playfair Display (Google Fonts)
- **Storage** — localStorage (offline) + Supabase (cloud sync, optional)
- **Signature** — Canvas-based, supports mouse + touch, exports as PNG data URL
- **Mobile** — Fully responsive, hamburger menu on mobile
- **Browser support** — Chrome, Edge, Firefox, Safari (modern versions)

---

## Monthly Maintenance

- **Export CSV** monthly for accounting records
- **Download JSON backup** monthly as insurance
- **Review freelancer profiles** quarterly — update bank details, addresses
- Don't rely solely on Supabase free tier for critical data — always keep local backups

---

*Not a generic invoice app — designed specifically for the non-GST freelancer billing workflow where the company generates bills on behalf of service providers who don't issue their own invoices.*
