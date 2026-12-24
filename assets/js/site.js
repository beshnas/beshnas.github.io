(() => {
  const search = document.querySelector('#business-search');
  const cards = [...document.querySelectorAll('#business-directory [data-name]')];
  const filters = [...document.querySelectorAll('.filter')];
  const resultCount = document.querySelector('#result-count');
  const noResults = document.querySelector('#no-results');
  const clearSearch = document.querySelector('#clear-search');
  const menuToggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  let category = 'all';

  const render = () => {
    const query = (search?.value || '').trim().toLocaleLowerCase('fa');
    let visible = 0;
    cards.forEach(card => {
      const matchesText = !query || card.dataset.name.toLocaleLowerCase('fa').includes(query);
      const matchesCategory = category === 'all' || card.dataset.category === category;
      const show = matchesText && matchesCategory;
      card.hidden = !show;
      if (show) visible += 1;
    });
    if (resultCount) resultCount.textContent = `${visible} نتیجه`;
    if (noResults) noResults.hidden = visible !== 0;
    if (clearSearch) clearSearch.hidden = !query;
  };

  search?.addEventListener('input', render);
  clearSearch?.addEventListener('click', () => { search.value = ''; search.focus(); render(); });
  filters.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category || 'all';
    filters.forEach(item => item.classList.toggle('active', item === button));
    render();
  }));
  menuToggle?.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    nav?.classList.toggle('is-open', !open);
  });
})();
