(() => {
  const search = document.querySelector('#business-search');
  const directory = document.querySelector('#business-directory');
  const directorySection = document.querySelector('#discover');
  const filters = [...document.querySelectorAll('.filter')];
  const resultCount = document.querySelector('#result-count');
  const noResults = document.querySelector('#no-results');
  const directoryPrompt = document.querySelector('#directory-prompt');
  const clearSearch = document.querySelector('#clear-search');
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  const categoryMenu = document.querySelector('.nav-category');
  const categoryMenuToggle = document.querySelector('.nav-category-toggle');
  const categoryMenuList = document.querySelector('#category-nav-list');
  const themeChoice = document.querySelector('#theme-choice');
  let category = 'all';
  let businesses = null;
  let loadingBusinesses = false;
  const normalize = value => String(value || '').normalize('NFKC').replace(/[يى]/g, 'ی').replace(/[ك]/g, 'ک').replace(/[‌‏ً-ٟ]/g, '').replace(/[۰-۹]/g, digit => '۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)).toLocaleLowerCase('fa').trim();
  const escapeHtml = value => String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[character]);
  const repositoryUrl = 'https://github.com/beshnas/beshnas.github.io';
  const cardMarkup = business => {
    const positive = Number(business.positive_votes) || 0;
    const negative = Number(business.negative_votes) || 0;
    const voteLink = business.issue_number
      ? `<a class="quick-vote quick-vote-positive" href="${repositoryUrl}/issues/${encodeURIComponent(business.issue_number)}" target="_blank" rel="noopener" aria-label="ثبت رأی مثبت برای ${escapeHtml(business.title)} در GitHub" title="ثبت رأی مثبت با Reaction در GitHub">رأی +</a><a class="quick-vote quick-vote-negative" href="${repositoryUrl}/issues/${encodeURIComponent(business.issue_number)}" target="_blank" rel="noopener" aria-label="ثبت رأی منفی برای ${escapeHtml(business.title)} در GitHub" title="ثبت رأی منفی با Reaction در GitHub">رأی −</a>`
      : '<span class="rating-pending">رأی‌دهی غیرفعال</span>';
    const issue = `<div class="quick-rating" aria-label="رأی‌های این هفتهٔ ${escapeHtml(business.title)}"><span class="quick-rating-label">این هفته</span><div class="quick-rating-counts"><span class="positive" aria-label="${positive} رأی مثبت"><b dir="ltr">+${positive}</b></span><span class="negative" aria-label="${negative} رأی منفی"><b dir="ltr">−${negative}</b></span></div>${voteLink}</div>`;
    return `<article class="directory-card"><div class="directory-image"><a class="card-image-link" href="${escapeHtml(business.url)}" aria-label="مشاهدهٔ ${escapeHtml(business.title)}"><img src="${escapeHtml(business.image)}" alt="تصویر ${escapeHtml(business.title)}، ${escapeHtml(business.category)}" loading="lazy"></a>${issue}</div><a class="card-copy" href="${escapeHtml(business.url)}"><span class="eyebrow">${escapeHtml(business.category)}</span><h3>${escapeHtml(business.title)}</h3><p>${escapeHtml(business.address)}</p><span class="read-more">مشاهده جزئیات <b>←</b></span></a></article>`;
  };
  const loadBusinesses = async () => {
    if (businesses || loadingBusinesses) return;
    loadingBusinesses = true;
    if (directory) directory.innerHTML = '<div class="empty-state empty-state-soft"><span class="empty-icon">…</span><strong>در حال آماده‌سازی فهرست</strong><span>اطلاعات کسب‌وکارها در حال دریافت است.</span></div>';
    try {
      const source = directorySection?.dataset.directorySource;
      const response = await fetch(source, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`directory request failed: ${response.status}`);
      businesses = (await response.json()).map(item => ({ ...item, group: item.group || 'سایر', searchText: normalize(`${item.title} ${item.category} ${item.group || ''} ${item.address}`) }));
      render();
    } catch (error) {
      loadingBusinesses = false;
      if (directory) directory.innerHTML = '<div class="empty-state"><span class="empty-icon">!</span><strong>فهرست موقتاً در دسترس نیست</strong><span>لطفاً چند لحظه بعد دوباره تلاش کن.</span></div>';
      if (resultCount) resultCount.textContent = 'دریافت فهرست ناموفق بود';
    }
  };
  const render = () => {
    const query = normalize(search?.value);
    const browsing = Boolean(query) || category !== 'all';
    if (!browsing) {
      if (directory) directory.innerHTML = '';
      if (resultCount) resultCount.textContent = 'برای شروع، جست‌وجو یا یک دسته‌بندی را انتخاب کنید';
      if (directoryPrompt) directoryPrompt.hidden = false;
      if (noResults) noResults.hidden = true;
      if (clearSearch) clearSearch.hidden = !query;
      return;
    }
    if (!businesses) {
      if (directoryPrompt) directoryPrompt.hidden = true;
      if (noResults) noResults.hidden = true;
      if (resultCount) resultCount.textContent = 'در حال آماده‌سازی فهرست…';
      loadBusinesses();
      return;
    }
    const matches = businesses.filter(item => (!query || item.searchText.includes(query)) && (category === 'all' || normalize(item.group) === normalize(category)));
    if (directory) directory.innerHTML = matches.length ? matches.map(cardMarkup).join('') : '';
    if (resultCount) resultCount.textContent = `${matches.length} نتیجه`;
    if (directoryPrompt) directoryPrompt.hidden = true;
    if (noResults) noResults.hidden = matches.length !== 0;
    if (clearSearch) clearSearch.hidden = !query;
  };

  const requestedCategory = new URLSearchParams(window.location.search).get('category');
  if (requestedCategory && filters.some(button => normalize(button.dataset.category) === normalize(requestedCategory))) {
    category = requestedCategory;
    filters.forEach(button => button.classList.toggle('active', normalize(button.dataset.category) === normalize(category)));
  }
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
    if (categoryMenuToggle && categoryMenuList) {
      categoryMenuToggle.setAttribute('aria-expanded', 'false');
      categoryMenuList.hidden = true;
    }
  };
  menuToggle?.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    nav?.classList.toggle('is-open', !open);
  });
  categoryMenuToggle?.addEventListener('click', () => {
    const open = categoryMenuToggle.getAttribute('aria-expanded') === 'true';
    categoryMenuToggle.setAttribute('aria-expanded', String(!open));
    if (categoryMenuList) categoryMenuList.hidden = open;
  });
  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  document.addEventListener('click', event => {
    if (nav?.classList.contains('is-open') && !nav.contains(event.target) && !menuToggle?.contains(event.target)) closeMenu();
    if (categoryMenu && !categoryMenu.contains(event.target) && categoryMenuToggle && categoryMenuList) {
      categoryMenuToggle.setAttribute('aria-expanded', 'false');
      categoryMenuList.hidden = true;
    }
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', () => { if (window.innerWidth > 800) closeMenu(); });

  document.querySelectorAll('.report-form').forEach(form => {
    const status = form.querySelector('.report-status');
    const submit = form.querySelector('button[type="submit"]');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      submit.disabled = true;
      status.textContent = 'در حال ارسال گزارش…';
      try {
        const response = await fetch(form.dataset.reportEndpoint, {
          method: 'POST',
          mode: 'cors',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ slug: form.dataset.slug, reason: form.elements.reason.value, details: form.elements.details.value })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'ارسال گزارش ناموفق بود؛ کمی بعد دوباره تلاش کن.');
        status.textContent = data.message || 'گزارش ثبت شد.';
        form.reset();
      } catch (error) {
        status.textContent = error.message || 'اتصال برقرار نشد؛ کمی بعد دوباره تلاش کن.';
      } finally {
        submit.disabled = false;
      }
    });
  });

  const moderationLink = document.querySelector('.moderation-link');
  if (moderationLink?.dataset.sessionUrl) {
    fetch(moderationLink.dataset.sessionUrl, { credentials: 'include', headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data?.authenticated === true && data.login === 'shahabsystem') moderationLink.hidden = false;
      })
      .catch(() => {});
  }

  const themeStorageKey = 'beshnas-theme-choice';
  const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
  let themeMode = 'auto';
  const applyTheme = (mode, persist = false) => {
    themeMode = ['auto', 'light', 'dark'].includes(mode) ? mode : 'auto';
    const dark = themeMode === 'dark' || (themeMode === 'auto' && systemTheme.matches);
    document.documentElement.dataset.themeMode = themeMode;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    if (themeChoice) themeChoice.value = themeMode;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = dark ? '#0e1928' : '#10233f';
    if (persist) {
      try { localStorage.setItem(themeStorageKey, themeMode); } catch (error) { /* storage may be blocked */ }
    }
  };
  try { themeMode = localStorage.getItem(themeStorageKey) || 'auto'; } catch (error) { themeMode = 'auto'; }
  applyTheme(themeMode);
  themeChoice?.addEventListener('change', () => applyTheme(themeChoice.value, true));
  const followSystemTheme = () => { if (themeMode === 'auto') applyTheme('auto'); };
  if (systemTheme.addEventListener) systemTheme.addEventListener('change', followSystemTheme);
  else systemTheme.addListener(followSystemTheme);
  window.addEventListener('storage', event => {
    if (event.key === themeStorageKey) applyTheme(event.newValue || 'auto');
  });

  const bookmarkSite = document.querySelector('#bookmark-site');
  const bookmarkDialog = document.querySelector('#bookmark-dialog');
  bookmarkSite?.addEventListener('click', () => bookmarkDialog?.showModal());
  bookmarkDialog?.querySelectorAll('[data-bookmark-close]').forEach(button => {
    button.addEventListener('click', () => bookmarkDialog.close());
  });
  bookmarkDialog?.addEventListener('click', event => {
    if (event.target === bookmarkDialog) bookmarkDialog.close();
  });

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
