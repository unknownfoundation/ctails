  // ---------- Search: a full view on a phone, a field in the side column on a desktop ----------
  var searchLoader;
  function loadFamilyScript() {
    return new Promise(function (resolve) {
      var tag = d.createElement('script');
      tag.src = drop.dataset.loader;
      tag.onload = tag.onerror = function () { tag.remove(); resolve(); };
      d.head.appendChild(tag);
    });
  }
  var searchData = null;
  var searchBusy = false;
  var searchLoading = $('.search-loading', drop), searchRetry = $('.search-retry', drop);
  var words = found.dataset.words;

  async function loadSearch() {
    if (searchBusy || searchData) return;
    searchBusy = true;
    drop.dataset.partState = 'loading';
    searchRetry.hidden = true;
    searchLoading.hidden = false;
    drop.classList.add('loading');
    if (!window.FamilyParts) await loadFamilyScript();
    if (window.FamilyParts && !searchLoader) searchLoader = window.FamilyParts.start({ base: drop.dataset.base });
    var part = searchLoader ? await searchLoader.retry(drop.dataset.part) : { state: 'failed' };
    searchBusy = false;
    drop.dataset.partState = part.state;
    searchLoading.hidden = true;
    searchRetry.hidden = part.state === 'ready';
    if (searchRetry.hidden) searchData = part.content;
    drop.classList.toggle('loading', !searchRetry.hidden);
    runSearch();
  }

  // The build escapes every row and writes its addresses relative to the site's home page.
  function resultRow(html) {
    var template = d.createElement('template');
    template.innerHTML = html;
    var homePath = drop.dataset.home.replace(/[^/]+$/, '');
    $$('[href], [src]', template.content).forEach(function (el) {
      var attr = el.hasAttribute('src') ? 'src' : 'href';
      var path = el.getAttribute(attr);
      if (!/^(?:[a-z]+:|#)/i.test(path)) el.setAttribute(attr, homePath + path);
    });
    return template.content;
  }

  function resultGroup(area, hits) {
    var section = d.createElement('section'), headingRow = d.createElement('div'), mark = d.createElement('span');
    var label = d.createElement('h2'), count = d.createElement('span'), list = d.createElement('ul');
    section.className = 'res-area'; section.dataset.cycle = area.cycle;
    label.id = area.headingId; headingRow.className = 'res-head'; section.setAttribute('aria-labelledby', label.id);
    mark.className = 'cyc-mark'; mark.setAttribute('aria-hidden', 'true');
    label.className = 'ra-n'; label.dataset.field = area.name.ref; label.textContent = area.name.text;
    count.className = 'cnt'; count.textContent = hits.length;
    headingRow.append(mark, label, count);
    list.className = 'results';
    hits.forEach(function (card) { list.appendChild(resultRow(card.html)); });
    section.append(headingRow, list);
    return section;
  }

  function runSearch() {
    var raw = find.value.trim(), q = raw.toLowerCase();
    results.textContent = '';
    clearB.hidden = !raw;
    search.classList.toggle('has-query', !!q);
    drop.classList.toggle('has-query', !!q);
    root.classList.toggle('finding', !!q && !narrow.matches);
    noCards.replaceChildren(); noCards.hidden = true;
    empty.hidden = true; found.textContent = '';
    searchStatus.textContent = '';
    if (!q || !searchData) return;
    var matches = searchResults(searchData, drop.dataset.area, q);
    matches.groups.forEach(group => results.appendChild(resultGroup(group.area, group.hits)));
    matches.uncovered.forEach(entry => noCards.appendChild(resultRow(entry.html)));
    noCards.hidden = matches.uncovered.length === 0;
    var retirementNames = $$('.nocard > span:first-child', noCards).map(line => line.textContent);
    if (matches.total) {
      found.textContent = words.replace('{n}', matches.total + matches.uncovered.length).replace('{q}', () => raw);
      searchStatus.textContent = [found.textContent, ...retirementNames].join(' ');
      return;
    }
    if (retirementNames.length) {
      searchStatus.textContent = retirementNames.join(' ');
      return;
    }
    emptyWord.textContent = emptyWord.dataset.words.replace('{word}', () => raw);
    empty.hidden = false;
    searchStatus.textContent = $('.empty-head', empty).textContent + ' ' + emptyWord.textContent;
  }
  function clearSearch() { find.value = ''; runSearch(); }
  function openSearch() {
    if (!narrow.matches) { find.focus(); return; }
    if (drawerOpen) closeDrawer(false);
    searchOpen = true;
    // the search view covers the top bar, never the family bar still in view above it
    root.style.setProperty('--search-top', Math.max(0, topbar.getBoundingClientRect().top) + 'px');
    search.classList.add('open'); root.classList.add('layer-open');
    holdPhoneLayer(search);
    searchOpenB.setAttribute('aria-expanded', 'true');
    find.focus();
  }
  function closeSearch(returnFocus) {
    if (!searchOpen) return;
    searchOpen = false;
    search.classList.remove('open'); root.classList.remove('layer-open');
    releasePhoneLayer();
    searchOpenB.setAttribute('aria-expanded', 'false');
    clearSearch();
    if (returnFocus) searchOpenB.focus();
  }
  find.addEventListener('focus', loadSearch);
  find.addEventListener('input', function () { if (!searchData && searchRetry.hidden) loadSearch(); runSearch(); });
  searchRetry.addEventListener('click', loadSearch);
  clearB.addEventListener('click', function () { clearSearch(); find.focus(); });
  // The results put cards first, so the default action follows that reading order.
  find.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = $(A_OV_NAME, results) || $('a:has([data-label="source.cloudSunset"])', noCards);
    if (first) first.click();
  });
  searchOpenB.addEventListener('click', openSearch);
  closeB.addEventListener('click', function () { closeSearch(true); });

