// The page holds every site's lists; its script shows the one the address names.
import { readFileSync } from "node:fs";
import { REVIEW_RELEASE } from "../../src/shared/build/review-addresses.mjs";
import { FAMILY_GLOBAL_NAME } from "../../src/shared/consts/family-global.mjs";
import { formatHtmlText } from "../../src/shared/markup/escape.mjs";
import { SECTION_LABELS } from "./menu-labels.mjs";
import { FRAME_SIZES } from "./settings.mjs";

const PAGES = "pages";

const ANIMATIONS = "animations";

const SOUNDS = "sounds";

const COLOURS = "colours";

const readOwnFile = (name) =>
	readFileSync(new URL(name, import.meta.url), "utf8");

const formatAttributes = (attributes) =>
	Object.entries(attributes)
		.filter(([, value]) => value !== undefined)
		.map(([name, value]) => ` ${name}="${formatHtmlText(value)}"`)
		.join("");

const renderMenuLink = (part, value, { title, ...attributes }) =>
	`<li><a class="menu-link"${formatAttributes({ "data-part": part, "data-value": value, ...attributes })}>${formatHtmlText(title)}</a></li>`;

const renderPartMenu = (label, links) =>
	`<nav aria-label="${label}"><ul>${links.join("")}</ul></nav>`;

const renderChoice = ({
	group,
	heading,
	choice,
	device,
	title,
	address,
	quietAddress,
	press,
	description,
}) =>
	renderMenuLink("choice", choice, {
		"data-group": group,
		"data-heading": heading,
		title,
		"data-frame": quietAddress,
		"data-device": device,
		"data-open": address,
		"data-press": press,
		"data-description": description,
	});

const renderChoices = ({ choices, title }) =>
	`<ul>${choices.map((choice) => renderChoice({ ...choice, heading: title })).join("")}</ul>`;

const renderGroup = ({ title }, content) =>
	`<h2>${formatHtmlText(title)}</h2>${content}`;

const renderGroups = (groups) =>
	groups.map((group) => renderGroup(group, renderChoices(group))).join("");

const renderSound = ({ name, plays }) =>
	`<li><button type="button" class="sound"${formatAttributes({ "data-sound": name, "aria-label": `Play: ${plays}` })} disabled>Play</button> ${formatHtmlText(plays)}</li>`;

const renderColour = ({ name, value }) =>
	`<li class="colour"${formatAttributes({ "data-colour": name })}><span class="swatch" style="background:${formatHtmlText(value)}"></span> <code>${formatHtmlText(name)}</code> ${formatHtmlText(value)}</li>`;

const listPanels = ({
	pageGroups,
	animationGroups,
	sounds,
	soundAddress,
	colourGroups,
}) =>
	[
		{
			section: PAGES,
			content: renderGroups(pageGroups),
		},
		{
			section: ANIMATIONS,
			content: renderGroups(animationGroups),
		},
		{
			section: SOUNDS,
			content:
				sounds.length &&
				[...Map.groupBy(sounds, ({ group }) => group)]
					.map(([title, group]) => {
						const list = `<ul>${group.map(renderSound).join("")}</ul>`;
						return title ? renderGroup({ title }, list) : list;
					})
					.join(""),
			attributes: { "data-player": soundAddress },
		},
		{
			section: COLOURS,
			content: colourGroups
				.map((group) =>
					renderGroup(
						group,
						`<ul class="colours">${group.colours.map(renderColour).join("")}</ul>`,
					),
				)
				.join(""),
		},
	].filter(({ content }) => content);

const renderPanel = ({ site, name }, { section, content, attributes = {} }) =>
	`<section class="panel" hidden${formatAttributes({ "aria-label": `${name}: ${SECTION_LABELS[section]}`, "data-site": site, "data-section": section, ...attributes })}>${content}</section>`;

export const renderMenuPage = (menus) => {
	const panelsByMenu = new Map(menus.map((menu) => [menu, listPanels(menu)]));
	const sections = Object.entries(SECTION_LABELS).filter(([key]) =>
		[...panelsByMenu.values()].some((panels) =>
			panels.some((panel) => panel.section === key),
		),
	);

	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Design system</title>
<link rel="icon" href="data:,">
<style>
${readOwnFile("menu-page.css")}</style>
</head>
<body>
<header>
<div class="site-row">
<h1>Design system</h1>
${renderPartMenu(
	"Site",
	menus.map(({ site, name }) => renderMenuLink("site", site, { title: name })),
)}
</div>
<div class="section-row">
${renderPartMenu(
	"Section",
	sections.map(([section, title]) =>
		renderMenuLink("section", section, { title }),
	),
)}
<div id="dimensions" hidden>
<div><label id="device-label" for="device">Device</label>
<select id="device">
${FRAME_SIZES.map(({ key, name, width, height, rotates }) => `<option${formatAttributes({ value: key, "data-width": width, "data-height": height, "data-rotates": rotates ? "true" : undefined })}>${formatHtmlText(name)}</option>`).join("")}
</select></div>
<div><label for="orientation">Orientation</label>
<select id="orientation"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></div>
</div>
</div>
</header>
<main>
${[...panelsByMenu].flatMap(([menu, panels]) => panels.map((panel) => renderPanel(menu, panel))).join("\n")}
<section id="stage" aria-label="Chosen state" hidden>
<p id="description" aria-live="polite"></p>
<p><a id="open-state" target="_blank" rel="noopener">Open in a new tab</a> <button type="button" id="play-again">Play again</button> <output id="scale"></output></p>
<div id="frame-room" data-release="${REVIEW_RELEASE}"></div>
</section>
</main>
<script type="module">
${readOwnFile("menu-controls.mjs")}
startMenu(${JSON.stringify(FAMILY_GLOBAL_NAME)});
</script>
</body>
</html>
`;
};
