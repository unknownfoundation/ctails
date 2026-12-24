// The page whole: its head (title, description, the icon, the stylesheets, the words the script reads, the scripts),
// the skip link (the first stop), the family's bar, the sprite, the hero, the list's five groups, the foot and About this page.
import { SCRIPT_FILE, STYLESHEET_FILE } from "./paths.mjs";
import { renderNoticeHost } from "../../shared/windows/render-notice-host.mjs";
import {
	GROUP_VERSIONS,
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_RENAMED,
	GROUP_UNDATED,
} from "../consts/register-vocabulary.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import { calculateLinePosition } from "./register-model.mjs";
import { drawing } from "./drawings.mjs";
import {
	readRawWord,
	renderLabelledWord,
	usedWordKeys,
	renderWord,
} from "./locales.mjs";
import { CROSS_PRODUCT_ADDRESS, PRODUCT_ID } from "./paths.mjs";
import { renderBar } from "../../shared/build/render-bar.mjs";
import { renderHero } from "../features/scene/views/hero.mjs";
import { renderSearch } from "../features/register/views/search.mjs";
import { renderEntryContext } from "../features/register/views/entry-context.mjs";
import {
	renderGroupHead,
	renderQuarters,
	renderSchedules,
	renderSince,
	renderVersions,
	renderYears,
} from "../features/register/views/entry-groups.mjs";
import { renderRows } from "./render-entry-rows.mjs";
import { renderShutDownLine } from "../features/register/views/shut-down-line.mjs";
import { renderFoot } from "../features/foot/foot-view.mjs";
import { renderAbout } from "../features/about/about-view.mjs";

import { serializeRegisterPayload } from "./register-payload.mjs";

function renderPage(
	checkedOn,
	standing,
	icons = standing.icons,
	buildStamp,
	pageAssets,
) {
	const rows = (items) => renderRows(items, { checkedOn, icons });
	const deferredRows = (items) =>
		renderRows(items, { checkedOn, icons, deferArtwork: true });
	const style = `--now-t:${calculateLinePosition(checkedOn)};--share:${standing.share};--rise-f:${standing.rise};--night:${standing.night}`;
	return `<!DOCTYPE html>
<html lang="en" data-product="${SITE_CONFIG.productId}" style="${style}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.title")}</title>
<meta name="description" content="${renderWord("site.description")}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${CROSS_PRODUCT_ADDRESS}logos/cloud-sunset.svg">
<link rel="stylesheet" href="${CROSS_PRODUCT_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${STYLESHEET_FILE}">
<script type="application/json" id="sunset-words">${serializeRegisterPayload(checkedOn, standing)}</script>
<script src="../shared/sound/press.js" defer></script>
<script src="${SCRIPT_FILE}" defer></script>
</head>
<body>
${renderLabelledWord("site.skip", { tag: "a", attrs: ' class="skip-link" href="#register"' })}
<header>${renderBar(PRODUCT_ID, { used: usedWordKeys, templatePath: pageAssets.bar })}</header>
${drawing("sprite")}

<main>
${renderHero(checkedOn, standing, pageAssets.logos)}
${renderSearch()}

<div id="register">
${renderEntryContext()}
<section class="sec sec-ends" id="${GROUP_AHEAD}" aria-labelledby="${GROUP_AHEAD}-title">
${renderGroupHead(GROUP_AHEAD, "status.endDateSet", "meaning.endDateSet", drawing("group-ends"))}
<div class="sec-body">
${renderQuarters(standing, rows, checkedOn)}
</div>
</section>

<section class="sec sec-nnc" id="${GROUP_UNDATED}" aria-labelledby="${GROUP_UNDATED}-title">
${renderGroupHead(GROUP_UNDATED, "status.noNewCustomers", "meaning.noNewCustomers", drawing("group-undated"))}
<div class="sec-body">${renderSince(standing, rows)}</div>
</section>

<section class="sec group-section-shut-down" id="${GROUP_GONE}" aria-labelledby="${GROUP_GONE}-title">
${renderGroupHead(GROUP_GONE, "status.ended", "meaning.shutDown", drawing("group-shut-down"))}
<div class="sec-body">
${renderShutDownLine()}
${renderYears(standing, deferredRows)}
</div>
</section>

<section class="sec sec-renamed" id="${GROUP_RENAMED}" aria-labelledby="${GROUP_RENAMED}-title">
${renderGroupHead(GROUP_RENAMED, "status.renamed", "meaning.renamed", drawing("group-renamed"))}
<div class="sec-body">${rows(standing.renamed)}</div>
</section>

<section class="sec sec-versions" id="${GROUP_VERSIONS}" aria-labelledby="${GROUP_VERSIONS}-title">
${renderGroupHead(GROUP_VERSIONS, "group.versions", "meaning.versions", drawing("group-versions"), renderSchedules())}
<div class="sec-body">${renderVersions(standing, rows, checkedOn)}</div>
</section>
</div>
</main>

${renderFoot(buildStamp, pageAssets.foot)}
${renderAbout()}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
}

export { renderPage };
