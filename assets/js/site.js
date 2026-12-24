(() => {
  const search = document.querySelector('#business-search');
  const cards = [...document.querySelectorAll('#business-directory [data-name]')];
  const filters = [...document.querySelectorAll('.filter')];
  let category = 'all';
  const render = () => {
    const query = (search?.value || '').trim().toLocaleLowerCase('fa');
    cards.forEach(card => {
      const matchesText = !query || card.dataset.name.toLocaleLowerCase('fa').includes(query);
      const matchesCategory = category === 'all' || card.dataset.category === category;
      card.hidden = !(matchesText && matchesCategory);
    });
  };
  search?.addEventListener('input', render);
  filters.forEach(button => button.addEventListener('click', () => {
    category = button.dataset.category || 'all';
    filters.forEach(item => item.classList.toggle('active', item === button));
    render();
  }));
})();
