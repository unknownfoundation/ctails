  // The build escapes every row and writes its addresses relative to the site's home page.
  function renderResultFragment(html) {
    var template = d.createElement('template');
    template.innerHTML = html;
    var homePath = drop.dataset.home.replace(/[^/]+$/, '');
    $$('[href], [src]', template.content).forEach(function (element) {
      var attributeName = element.hasAttribute('src') ? 'src' : 'href';
      var path = element.getAttribute(attributeName);
      if (!/^(?:[a-z]+:|#)/i.test(path)) element.setAttribute(attributeName, homePath + path);
    });
    return template.content;
  }

  function renderSearchGroup(area, hits, hitCount) {
    var section = d.createElement('section'), headingRow = d.createElement('div'), mark = d.createElement('span');
    var label = d.createElement('h2'), count = d.createElement('span'), list = d.createElement('ul');
    section.className = 'res-area'; section.dataset.cycle = area.cycle;
    label.id = area.headingId; headingRow.className = 'res-head'; section.setAttribute('aria-labelledby', label.id);
    mark.className = 'cyc-mark'; mark.setAttribute('aria-hidden', 'true');
    label.className = 'ra-n'; label.dataset.field = area.name.ref; label.textContent = area.name.text;
    count.className = 'cnt'; count.textContent = hitCount;
    headingRow.append(mark, label, count);
    list.className = 'results';
    hits.forEach(function (card) { list.appendChild(renderResultFragment(card.html)); });
    section.append(headingRow, list);
    return section;
  }

