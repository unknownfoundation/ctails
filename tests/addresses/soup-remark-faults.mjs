// One fault at a time lets the browser tests reject a regression even when the received build already held a case.
export function plantSoupRemarkFault(id) {
  function find(selector) {
    return document.querySelector(selector);
  }
  function style(rule) {
    const sheet = document.createElement('style');
    sheet.textContent = rule;
    document.head.append(sheet);
  }
  const plants = {
    'SP.01': () => style('.ov-grp:first-child { background: var(--green) }'),
    'SP.02': () => style('.ov-head .plate { background: var(--cycle-light) }'),
    'SP.03': () => find('.ov-svc').append(document.createElement('button')),
    'SP.04': () => find('.overview').append(Object.assign(document.createElement('a'), { href: 'serverless-api/index.html' })),
    'SP.05': () => { find('.source-address').textContent = 'docs.aws.amazon.com/…/welcome.html'; },
    'SP.06': () => { find('.checked-on').textContent = 'Checked against AWS’s pages'; },
    'SP.07': () => style('[data-product="cloudsoup"] .ft-in { padding: var(--s-4) }'),
    'SP.08': () => find('[data-web-search]').closest('.sec').querySelector('.sec-head').append(find('[data-web-search]')),
    'SP.09': () => style('#side .list { padding-inline-end: 0 }'),
    'SP.10': () => style('.ft-maker .out { margin-inline-start: var(--s-1) }'),
    'SP.11': () => style('#empty { max-width: 50% }'),
    'SP.12': () => find('#find-clear').append('Clear'),
    'SP.13': () => style('.marks a:focus-visible { outline-color: var(--cycle-text) }'),
    'SP.14': () => find('#main').addEventListener('focusin', event => {
      const menu = find('.marks').getBoundingClientRect();
      const target = event.target.getBoundingClientRect();
      if (menu.top <= 0 && target.top < menu.bottom && target.bottom > 0) {
        event.target.scrollIntoView({ block: 'start' });
      }
    }),
    'SP.15': () => style('.mark[data-kind="cost"]::before { background: #8a6700 }'),
    'SP.16': () => find('.overview').append(document.createElement('button')),
    'SP.17': () => {
      const heading = find('.soup-tabs');
      const link = document.createElement('a');
      link.href = '#main';
      link.append(...heading.childNodes);
      heading.append(link);
    },
    'SP.18': () => {
      const section = document.createElement('section');
      section.className = 'sec';
      section.dataset.form = 'else';
      find('.soup-svc').append(section);
    },
    'SP.19': () => find('.facts h3').replaceWith(Object.assign(document.createElement('h2'), { textContent: 'Facts' })),
    'SP.20': () => style('#bar .step { inline-size: 100% }'),
  };
  plants[id]();
}
