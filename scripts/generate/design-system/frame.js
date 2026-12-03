// Open specimens in isolated viewports so the production queries use the specified width.
(() => {
  const elements = selector => selector ? [...document.querySelectorAll(selector)] : [];
  const figures = elements('.specimen');
  const sheet = document.querySelector('#specimen-data');
  const { assets, styles, specimens, frameStyle } = JSON.parse(sheet.textContent);
  const fonts = document.querySelector('#specimen-fonts').textContent;
  const ACTION_SCROLL_ROOM = 16;
  const stateOf = (selector, state) => {
    if (state === 'disabled') {
      if ('disabled' in selector) selector.disabled = true;
      else selector.setAttribute('aria-disabled', 'true');
    } else if (state) {
      selector.dataset.specimenState = state;
    }
  };
  const assetAddresses = html => html.replace(/@asset:([^"#]+)(#[^"]+)?/g, (_, path, fragment = '') => assets[path] + fragment);

  function showDialog(dialog, modal = false) {
    // Opening an exhibit must leave the reader’s focus in the gallery.
    dialog.inert = true;
    if (modal) dialog.showModal();
    else dialog.show();
    dialog.inert = false;
  }

  function prepare(frame, config, caption) {
    const { contentDocument: doc, contentWindow: view } = frame;
    const query = selector => selector ? [...doc.querySelectorAll(selector)] : [];
    for (const { selector, attrs, text, html, copy, prepend, width } of config.patches ?? []) {
      if (width && width !== view.innerWidth) continue;
      const nodes = query(selector);
      if (!nodes.length) throw new Error(config.title + ': no match for ' + selector);
      for (const node of nodes) {
        for (const [name, value] of Object.entries(attrs ?? {})) {
          if (value === null) node.removeAttribute(name);
          else node.setAttribute(name, value);
        }
        if (text !== undefined) node.textContent = text;
        if (html !== undefined) node.innerHTML = assetAddresses(html);
        if (copy) node.replaceChildren(doc.querySelector(copy).cloneNode(true));
        if (prepend) node.prepend(...doc.querySelector(prepend).childNodes, ' ');
      }
    }
    for (const node of query(config.reveal)) node.hidden = false;
    for (const node of query(config.addOpen)) node.classList.add('open');
    for (const node of query(config.open)) node.classList.add('is-open');
    if (config.value !== null && config.value !== undefined) {
      const input = doc.querySelector('input[type=search]');
      input.value = config.value;
      if (config.reveal?.includes('#empty')) {
        doc.querySelector('#drop').classList.add('has-query');
        const emptyWord = doc.querySelector('#empty-word');
        emptyWord.textContent = emptyWord.dataset.words.replace('{query}', config.value);
      }
    }
    for (const node of query(config.stateSelector)) {
      stateOf(node, config.visualState);
      if (typeof config.checked === 'boolean') node.setAttribute('aria-pressed', String(config.checked));
      if (typeof config.expanded === 'boolean') node.setAttribute('aria-expanded', String(config.expanded));
    }
    for (const dialog of query(config.dialog)) showDialog(dialog);
    for (const dialog of query(config.modal)) {
      const first = dialog.querySelector('[data-specimen-autofocus]');
      showDialog(dialog, true);
      if (first) first.dataset.specimenState = 'focus';
    }
    doc.addEventListener('click', event => {
      if (event.target.closest('a[href]')) event.preventDefault();
      const control = event.target.closest('.fam-sound');
      if (control) control.setAttribute('aria-pressed', String(control.getAttribute('aria-pressed') !== 'true'));
    });
    doc.addEventListener('submit', event => event.preventDefault());

    function measure() {
      if (!config.height && !config.modal) {
        const measureAt = doc.querySelector('[data-specimen-inset]') ?? doc.body;
        const height = measureAt.getBoundingClientRect().height;
        if (height > 0) frame.height = Math.ceil(height);
      }
      const target = config.control ?? config.measure;
      if (target) {
        const { selector, floor, token, value } = target;
        const subject = config.control ? doc.querySelector(selector) :
          query(selector).find(node => node.checkVisibility({ visibilityProperty: true }));
        const height = Number((subject?.getBoundingClientRect().height ?? 0).toFixed(2));
        const declared = token ? ` · ${token}${value === undefined ? '' : ` · ${value} px token minimum`}` : '';
        caption.textContent = `${height} px measured${declared} · ${floor} px floor`;
        caption.dataset.status = height >= floor ? 'measured' : 'failed';
      }
      if (config.lookAt) {
        const bottom = doc.querySelector(config.lookAt).getBoundingClientRect().bottom;
        view.scrollTo({ top: view.scrollY + bottom - view.innerHeight + ACTION_SCROLL_ROOM, behavior: 'instant' });
      }
      frame.dataset.ready = 'true';
      frame.dataset.scrollWidth = doc.documentElement.scrollWidth;
      frame.dataset.viewportWidth = view.innerWidth;
    }

    doc.fonts.ready.then(measure);
  }

  for (const figure of figures) {
    const config = specimens[Number(figure.dataset.specimen)];
    const frame = figure.querySelector('iframe');
    const css = styles[config.style];
    const caption = figure.querySelector('output');
    // The source’s initial focus is shown without asking the gallery to move the reader’s focus.
    const body = assetAddresses(config.markup).replace(/\sautofocus(?=[\s>])/g, ' data-specimen-autofocus');
    frame.addEventListener('load', () => {
      if (frame.contentDocument?.querySelector('[data-specimen-frame]')) prepare(frame, config, caption);
    });
    const screenClass=figure.dataset.screenClass;
    const dialog=figure.dataset.phoneDialog;
    const dialogAttr=dialog?` data-phone-dialog="${dialog}"`:'';
    const rootAttrs=screenClass?` data-screen-class="${screenClass}"${dialogAttr} style="${config.rootStyle}"`:'';
    frame.srcdoc = `<!doctype html><html lang="en"${rootAttrs} data-specimen-frame data-product="${config.product}" class="${config.rootClass ?? ''}">
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${config.title}</title><style>${fonts}\n${frameStyle}\n${css}\n${config.css ?? ''}</style>
<body class="${config.bodyClass ?? ''}">${config.full ? body : `<div data-specimen-inset>${body}</div>`}</body></html>`;
  }
})();
