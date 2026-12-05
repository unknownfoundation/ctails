// The missed-card review names the AWS guide and any section linked by the card.
export function sourceTopic(href, word, knows = () => true) {
  const url = new URL(href);
  const path = url.pathname.slice(1).replace('/latest/', '/').replace(/\.html$/, '');
  const labelKey = part => part.replace(/^[A-Z]/, letter => letter.toLowerCase())
    .replace(/[-/_]([a-zA-Z0-9])/g, (_, letter) => letter.toUpperCase());
  const page = 'source.pages.' + labelKey(path);
  const section = url.hash && 'source.sections.' + labelKey(url.hash.slice(1));
  if (!knows(page)) return null;
  if (!section || !knows(section)) return word(page);
  return word('link.section', {page:word(page), section:word(section)});
}

export function answerSourceRow(card, {word, knowsWord, escape, render, webSearch, large = false}) {
  const {soup, soupNames, sources:[address]} = card.page;
  const cards = [...new Set(soupNames)].map(name => ({name,address:soup[soupNames.indexOf(name)]}));
  const name = sourceTopic(address,word,knowsWord) ?? word('common.awsPage');
  return render({cards,awsPage:{address,name},webSearch,large,word,escape});
}
