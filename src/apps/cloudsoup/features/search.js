  // ---------- Search: a full view on a phone, a field in the side column on a desktop ----------
  let searchLoader, searchRequest;
  let searchData = null;
  const searchLoading = $('.search-loading', drop);
  const words = found.dataset.words;

  function loadFamilyScript() {
    return new Promise((resolve, reject) => {
      const tag = d.createElement('script');
      tag.src = drop.dataset.loader;
      tag.onload = () => { tag.remove(); resolve(); };
      tag.onerror = () => { tag.remove(); reject(new Error('The search loader could not be loaded')); };
      d.head.append(tag);
    });
  }

  function loadSearch() {
    if (searchData) return Promise.resolve();
    return searchRequest ??= readSearch().finally(() => { searchRequest = null; });
  }

  async function readSearch() {
    drop.dataset.partState = 'loading';
    searchLoading.hidden = false;
    drop.classList.add('loading');
    try {
      if (!window.FamilyParts) await loadFamilyScript();
      searchLoader ??= window.FamilyParts.start({ base: drop.dataset.base });
      const result = await searchLoader.retry(drop.dataset.part);
      if (result.state !== 'ready') throw new Error(result.reason);
      searchData = result.content;
      drop.dataset.partState = 'ready';
      drop.classList.remove('loading');
      runSearch();
    } catch (error) {
      drop.dataset.partState = 'failed';
      throw error;
    } finally {
      searchLoading.hidden = true;
    }
  }

  function requestSearch() {
    if (!['idle','loading'].includes(drop.dataset.partState) || searchRequest) return;
    loadSearch().catch(error => {
      console.error(error);
      if (narrow.matches && !searchOpen) { drop.dataset.partState = 'idle'; return; }
      familyNotices.show({
        owner: loadSearch, words: drop.dataset.failure, label: 'search.failed', retry: loadSearch,
      });
    });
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
    search.setAttribute('data-window-open', '');
    search.classList.add('open'); root.classList.add('layer-open');
    holdPhoneLayer(search);
    searchOpenB.setAttribute('aria-expanded', 'true');
    find.focus();
  }
  function closeSearch(returnFocus) {
    if (!searchOpen) return;
    searchOpen = false;
    search.removeAttribute('data-window-open');
    search.classList.remove('open'); root.classList.remove('layer-open');
    releasePhoneLayer();
    searchOpenB.setAttribute('aria-expanded', 'false');
    familyNotices.withdraw(loadSearch);
    if (!searchData) drop.dataset.partState = 'idle';
    clearSearch();
    if (returnFocus) searchOpenB.focus();
  }
  find.addEventListener('focus', requestSearch);
  find.addEventListener('input', function () { requestSearch(); runSearch(); });
  clearB.addEventListener('click', function () { clearSearch(); find.focus(); });
  // The results put cards first, so the default action follows that reading order.
  find.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = $(A_OV_NAME, results) || $('a:has([data-label="source.cloudSunset"])', noCards);
    if (first) first.click();
  });
  searchOpenB.addEventListener('click', openSearch);
  closeB.addEventListener('click', function () { closeSearch(true); });

