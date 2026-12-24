// The masthead, large at the page's head and its h1: the logo, drawn into the page from the shared file
// (src/shared/build/logo.mjs) so that its sun can move, and the name, "Cloud" light and the site's word heavy.

const renderMasthead = (markup) => {
	const { renderWord, logo } = markup;
	// the space after "Cloud" stays inside its span, so the two words keep their gap however the spans are styled
	const name =
		`<span class="masthead-name"><span data-label="masthead.cloud" class="masthead-cloud">${renderWord("masthead.cloud")} </span>` +
		`<span data-label="bar.products.cloudsunset" class="masthead-wordmark">${renderWord("bar.products.cloudsunset")}</span></span>`;
	return `<div class="masthead-block masthead-large"><h1 class="masthead-content">${logo}${name}</h1></div>`;
};

export { renderMasthead };
