(() => {
  const search = document.querySelector('#business-search');
  const cards = [...document.querySelectorAll('#business-directory [data-name]')];
  const filters = [...document.querySelectorAll('.filter')];
  const resultCount = document.querySelector('#result-count');
  const noResults = document.querySelector('#no-results');
  const directoryPrompt = document.querySelector('#directory-prompt');
  const clearSearch = document.querySelector('#clear-search');
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  let category = 'all';
  const normalize = value => String(value || '').normalize('NFKC').replace(/[يى]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[‌‏ً-ٟ]/g, '').replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).toLocaleLowerCase('fa').trim();

  const render = () => {
    const query = normalize(search?.value);
    const browsing = Boolean(query) || category !== 'all';
    let visible = 0;
    cards.forEach(card => {
      const matchesText = !query || normalize(card.dataset.name).includes(query);
      const matchesCategory = category === 'all' || normalize(card.dataset.category) === normalize(category);
      const show = browsing && matchesText && matchesCategory;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (resultCount) resultCount.textContent = browsing ? `${visible} نتیجه` : 'برای شروع، جست‌وجو یا یک دسته‌بندی را انتخاب کنید';
    if (directoryPrompt) directoryPrompt.hidden = browsing;
    if (noResults) noResults.hidden = !browsing || visible !== 0;
    if (clearSearch) clearSearch.hidden = !query;
  };

  render();
  search?.addEventListener('input', render);
  clearSearch?.addEventListener('click', () => { search.value = ''; search.focus(); render(); });
  filters.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category || 'all';
    filters.forEach(item => item.classList.toggle('active', item === button));
    render();
  }));
  const closeMenu = () => {
    if (!menuToggle || !nav) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    nav.classList.remove('is-open');
  };
  menuToggle?.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    nav?.classList.toggle('is-open', !open);
  });
  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', event => {
    if (nav?.classList.contains('is-open') && !nav.contains(event.target) && !menuToggle?.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 800) closeMenu(); });

  const input = document.querySelector('#crop-input');
  const stage = document.querySelector('#crop-stage');
  const canvas = document.querySelector('#crop-canvas');
  const controls = document.querySelector('#crop-controls');
  const zoomInput = document.querySelector('#crop-zoom');
  const download = document.querySelector('#crop-download');
  const cropStatus = document.querySelector('#crop-status');
  const ctx = canvas?.getContext('2d');
  let image = null;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dragging = false;
  let startX = 0;
  let startY = 0;

  const drawCrop = () => {
    if (!ctx || !image) return;
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const base = 1200 / side;
    const drawScale = base * scale;
    const width = image.naturalWidth * drawScale;
    const height = image.naturalHeight * drawScale;
    const x = (1200 - width) / 2 + offsetX;
    const y = (1200 - height) / 2 + offsetY;
    ctx.clearRect(0, 0, 1200, 1200);
    ctx.fillStyle = '#e7f2e9';
    ctx.fillRect(0, 0, 1200, 1200);
    ctx.drawImage(image, x, y, width, height);
  };

  const resetCrop = () => { scale = 1; offsetX = 0; offsetY = 0; if (zoomInput) zoomInput.value = '1'; drawCrop(); };
  input?.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) { cropStatus.textContent = 'حجم تصویر نباید بیشتر از ۱۰ مگابایت باشد.'; input.value = ''; return; }
    if (!file.type.startsWith('image/')) { cropStatus.textContent = 'لطفاً یک فایل تصویری معتبر انتخاب کن.'; return; }
    const url = URL.createObjectURL(file);
    image = new Image();
    image.onload = () => { stage.hidden = false; controls.hidden = false; cropStatus.textContent = 'تصویر آماده است؛ قاب را تنظیم و دانلود کن.'; resetCrop(); URL.revokeObjectURL(url); };
    image.onerror = () => { cropStatus.textContent = 'خواندن تصویر ممکن نشد.'; URL.revokeObjectURL(url); };
    image.src = url;
  });
  zoomInput?.addEventListener('input', () => { scale = Number(zoomInput.value); drawCrop(); });
  const pointerPosition = event => { const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) * (1200 / rect.width), y: (event.clientY - rect.top) * (1200 / rect.height) }; };
  canvas?.addEventListener('pointerdown', event => { if (!image) return; dragging = true; canvas.setPointerCapture(event.pointerId); const p = pointerPosition(event); startX = p.x - offsetX; startY = p.y - offsetY; canvas.classList.add('is-dragging'); });
  canvas?.addEventListener('pointermove', event => { if (!dragging) return; const p = pointerPosition(event); offsetX = p.x - startX; offsetY = p.y - startY; drawCrop(); });
  canvas?.addEventListener('pointerup', () => { dragging = false; canvas.classList.remove('is-dragging'); });
  canvas?.addEventListener('pointercancel', () => { dragging = false; canvas.classList.remove('is-dragging'); });
  download?.addEventListener('click', () => { if (!image) return; canvas.toBlob(blob => { const link = document.createElement('a'); link.download = 'beshenas-business-image.jpg'; link.href = URL.createObjectURL(blob); link.click(); URL.revokeObjectURL(link.href); cropStatus.textContent = 'تصویر آماده دانلود شد؛ حالا آن را در فرم GitHub بارگذاری کن.'; }, 'image/jpeg', .88); });

  const floatingAd = document.querySelector('#floating-ad');
  const floatingAdFrame = document.querySelector('#floating-ad-frame');
  const floatingAdClose = document.querySelector('#floating-ad-close');
  const bannerUrl = floatingAdFrame?.dataset.bannerUrl || 'https://raw.githubusercontent.com/shahabsystem/Timegoo/refs/heads/main/banner.html';
  let hideAdTimer;
  const hideAd = () => {
    if (!floatingAd) return;
    floatingAd.classList.remove('is-visible');
    window.setTimeout(() => { floatingAd.hidden = true; if (floatingAdFrame) floatingAdFrame.src = 'about:blank'; }, 260);
  };
  if (floatingAd && floatingAdFrame) {
    window.setTimeout(() => {
      floatingAdFrame.src = bannerUrl;
      floatingAd.hidden = false;
      window.requestAnimationFrame(() => floatingAd.classList.add('is-visible'));
      hideAdTimer = window.setTimeout(hideAd, 30000);
    }, 10000);
    floatingAdClose?.addEventListener('click', () => { window.clearTimeout(hideAdTimer); hideAd(); });
  }
})();
