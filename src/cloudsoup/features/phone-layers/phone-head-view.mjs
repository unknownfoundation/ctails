export const renderPhoneHead = ({
	renderWord,
	renderLabelledWord,
	drawing,
}) => `<header class="topbar" id="topbar" hidden>
<button class="press-control areas-button" id="services" type="button" aria-label="${renderWord("areas.heading")}" data-label-aria="areas.heading" aria-expanded="false" aria-controls="side"><span class="press-face">${renderLabelledWord("areas.heading")}</span></button>
<div class="phone-head-masthead"></div>
<button class="icon-btn press-control" id="search-open" type="button" aria-label="${renderWord("search.label")}" data-label-aria="search.label" aria-expanded="false" aria-controls="search"><span class="press-face">${drawing("magnifier")}</span></button>
</header>`;
