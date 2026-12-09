  // ---------- Search: a full view on a phone, a field in the side column on a desktop ----------
  let searchLoader, searchRequest;
  let loadedSearchIndex = null;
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
    if (loadedSearchIndex) return Promise.resolve();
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
      loadedSearchIndex = result.content;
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

  function resultGroup(area, hits) {
    return renderSearchGroup(area, hits, hits.length);
  }

  function prepareSearchQuery() {
    var displayedQuery = find.value.trim(), normalizedQuery = displayedQuery.toLowerCase();
    if (!normalizedQuery || !loadedSearchIndex) return { raw: displayedQuery, q: normalizedQuery, matches: null };
    var matches = matchSearchResults(loadedSearchIndex, drop.dataset.area, normalizedQuery);
    return { raw: displayedQuery, q: normalizedQuery, matches };
  }

  function runSearch() {
    var { raw: displayedQuery, q: normalizedQuery, matches } = prepareSearchQuery();
    results.textContent = '';
    clearB.hidden = !displayedQuery;
    search.classList.toggle('has-query', !!normalizedQuery);
    drop.classList.toggle('has-query', !!normalizedQuery);
    root.classList.toggle('finding', !!normalizedQuery && !narrow.matches);
    noCards.replaceChildren(); noCards.hidden = true;
    empty.hidden = true; found.textContent = '';
    searchStatus.textContent = '';
    if (!matches) return;
    matches.groups.forEach(group => results.appendChild(resultGroup(group.area, group.hits)));
    matches.uncovered.forEach(entry => noCards.appendChild(renderResultFragment(entry.html)));
    noCards.hidden = matches.uncovered.length === 0;
    var retirementNames = $$('.nocard > span:first-child', noCards).map(line => line.textContent);
    if (matches.total) {
      found.textContent = words.replace('{n}', matches.total + matches.uncovered.length).replace('{q}', () => displayedQuery);
      searchStatus.textContent = [found.textContent, ...retirementNames].join(' ');
      return;
    }
    if (retirementNames.length) {
      searchStatus.textContent = retirementNames.join(' ');
      return;
    }
    emptyWord.textContent = emptyWord.dataset.words.replace('{word}', () => displayedQuery);
    empty.hidden = false;
    searchStatus.textContent = $('.empty-head', empty).textContent + ' ' + emptyWord.textContent;
  }
  function clearSearch() { find.value = ''; runSearch(); }
  function dismissSearchResults() {
    familyNotices.withdraw(loadSearch);
    if (!loadedSearchIndex) drop.dataset.partState = 'idle';
    clearSearch();
  }
  find.addEventListener('focus', requestSearch);
  find.addEventListener('input', function () { requestSearch(); runSearch(); });
  clearB.addEventListener('click', function () { clearSearch(); find.focus(); });
  // The results put cards first, so the default action follows that reading order.
  find.form.addEventListener('submit', function (e) {
    e.preventDefault();
    var first = $(OVERVIEW_SERVICE_LINK, results) || $('a:has([data-label="source.cloudSunset"])', noCards);
    if (first) first.click();
  });
  searchOpenB.addEventListener('click', function () { openSearch(); });
  closeB.addEventListener('click', function () { closeSearch(true); });

