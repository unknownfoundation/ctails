// The filter by site of the journal's page: a button shows the rows of its site and hides the others; "all" shows every row.
const ALL_SITES = 'all';
const buttons = [...document.querySelectorAll('[data-filter]')];
const rows = [...document.querySelectorAll('article[data-site]')];
for (const button of buttons) {
  button.addEventListener('click', () => {
    const site = button.dataset.filter;
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    for (const row of rows) row.hidden = site !== ALL_SITES && row.dataset.site !== site;
  });
}
