/* ═══════════════════════════════════════════════════════════
   SIGNATURE PAD — Canvas drawing for touch + mouse
   ═══════════════════════════════════════════════════════════ */

const SignaturePad = {
  canvas: null,
  ctx: null,
  drawing: false,
  hasContent: false,

  init() {
    this.canvas = document.getElementById('signature-pad');
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');

    // Set actual canvas size (retina support)
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.ctx.scale(dpr, dpr);
    this.canvas.style.width = rect.width + 'px';
    this.canvas.style.height = rect.height + 'px';

    // Drawing style
    this.ctx.strokeStyle = '#1a1a1a';
    this.ctx.lineWidth = 2;
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';

    // Mouse events
    this.canvas.addEventListener('mousedown', (e) => this.startDraw(e));
    this.canvas.addEventListener('mousemove', (e) => this.draw(e));
    this.canvas.addEventListener('mouseup', () => this.stopDraw());
    this.canvas.addEventListener('mouseleave', () => this.stopDraw());

    // Touch events
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.startDraw(e.touches[0]);
    }, { passive: false });
    this.canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      this.draw(e.touches[0]);
    }, { passive: false });
    this.canvas.addEventListener('touchend', () => this.stopDraw());
  },

  getPos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  },

  startDraw(e) {
    this.drawing = true;
    this.hasContent = true;
    const pos = this.getPos(e);
    this.ctx.beginPath();
    this.ctx.moveTo(pos.x, pos.y);
  },

  draw(e) {
    if (!this.drawing) return;
    const pos = this.getPos(e);
    this.ctx.lineTo(pos.x, pos.y);
    this.ctx.stroke();
  },

  stopDraw() {
    this.drawing = false;
  },

  clear() {
    const dpr = window.devicePixelRatio || 1;
    this.ctx.clearRect(0, 0, this.canvas.width / dpr, this.canvas.height / dpr);
    this.hasContent = false;
  },

  // Get signature as base64 PNG data URL
  toDataURL() {
    if (!this.hasContent) return null;
    // Create temp canvas without retina scaling for clean export
    const temp = document.createElement('canvas');
    temp.width = 500;
    temp.height = 150;
    const tctx = temp.getContext('2d');
    tctx.drawImage(this.canvas, 0, 0, 500, 150);
    return temp.toDataURL('image/png');
  },

  // Load signature from data URL (for editing saved bills)
  loadFromDataURL(dataUrl) {
    if (!dataUrl) return;
    const img = new Image();
    img.onload = () => {
      const rect = this.canvas.getBoundingClientRect();
      this.ctx.drawImage(img, 0, 0, rect.width, rect.height);
      this.hasContent = true;
    };
    img.src = dataUrl;
  }
};
