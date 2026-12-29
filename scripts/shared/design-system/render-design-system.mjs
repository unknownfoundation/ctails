import {
	readPageSettings,
	screenClasses,
} from "../../../src/cloudforest/build/content/page-settings.mjs";
import aboutWords from "../../../src/shared/locales/about.mjs";
import { readPackedJson } from "../../../src/shared/adapters/packed-json.mjs";
import { bindViewportResize } from "../../../src/shared/adapters/screen.mjs";
import { formatScriptJson } from "../../../src/shared/build/format-script-json.mjs";
import { formatPackedJson } from "../../../src/shared/build/packed-parts.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { bindWrappedSelection } from "../../../src/shared/sources/bind-wrapped-selection.mjs";
import {
	readCssWithoutComments,
	readDeclarations,
} from "../delivery/css-declarations.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";
import {
	DEFAULT_FRAME_HEIGHT,
	PRODUCT_SHAPE_SELECTORS,
	PRODUCT_SHAPE_SPECIMENS,
} from "./settings.mjs";

const AXES = Object.freeze([
	{
		key: "width",
		label: "Width",
		options: ["360", "768", "1440"].map((width) => ({
			label: width,
			value: width,
		})),
	},
	{
		key: "mode",
		label: "Mode",
		options: [
			{
				label: "Normal",
				value: "normal",
				features: {
					"forced-colors": "none",
					"prefers-reduced-motion": "no-preference",
				},
			},
			{
				label: "Forced colours",
				value: "forced-colours",
				features: {
					"forced-colors": "active",
					"prefers-reduced-motion": "no-preference",
				},
			},
			{
				label: "Reduced motion",
				value: "reduced-motion",
				features: {
					"forced-colors": "none",
					"prefers-reduced-motion": "reduce",
				},
			},
		],
	},
]);

const DOCUMENT_STYLE = `
	:root { font: 16px/1.5 system-ui, sans-serif; color: #242323; background: #f7f6f2; --width: 360px; }
	body { margin: 0; }
	header { background: #f7f6f2; padding: 1rem 1.5rem; border-bottom: 1px solid #ccc; }
	h1 { margin: 0 0 .5rem; font-size: 1.7rem; }
	h2 { margin: 1.5rem 1rem .5rem; }
	label { margin-inline-end: 1rem; }
	select { font: inherit; margin-inline-start: .5rem; }
	.grid { overflow: auto; max-height: 78vh; }
	.grid section { overflow: visible; }
	.description { max-width: 70rem; }
	.contents { display: flex; flex-wrap: wrap; gap: .5rem 1rem; }
	[aria-current="page"] { font-weight: bold; }
	table { border-collapse: separate; border-spacing: 0; }
	th, td { padding: .5rem; border-bottom: 1px solid #ddd; text-align: start; vertical-align: top; }
	.specimens { table-layout: fixed; }
	.specimens th { background: #f7f6f2; }
	.specimens thead th { position: sticky; top: 0; z-index: 3; }
	.specimens tbody th { position: sticky; left: 0; z-index: 2; width: 12rem; min-width: 12rem; }
	.specimens thead th:first-child { left: 0; z-index: 4; }
	.specimens td { width: var(--width); min-width: var(--width); }
	.element th { border-top: 2px solid #999; }
	.state { font-weight: normal; color: #5b5652; }
	iframe { display:block; width: var(--width); border: 0; background: white; }
	.mark { color: #9c1212; font-weight: bold; }
	.absent { font-size: .9rem; color: #5b5652; }
	section { margin: 1rem; overflow: auto; }
	code { font-family: ui-monospace, monospace; overflow-wrap: anywhere; }
	`;

const SPECIMEN_STYLE = `
	html { overflow: hidden !important; height: 100%; }
	html[data-specimen-scroll] { overflow: auto !important; }
	body { margin: 0 !important; padding: 0 !important; display:block !important; min-block-size:0 !important; block-size:100%; background:var(--ground); }
	#specimen { box-sizing:border-box; display:block; margin:0; width:100%; max-width:none; padding:16px; }
	#specimen.edge { padding:0; }
	#specimen .card-surface { padding:var(--panel-padding); }
	.specimen-wrapped { max-inline-size: 8rem; }
	.page-notice { display:grid; }
	.page-notice[data-enter] { animation-play-state:paused; animation-delay:calc(var(--notice-enter) / -2); }
	.page-notice[data-leave] { animation-play-state:paused; animation-delay:calc(var(--notice-leave) / -2); }
	`;

const DIFFERENCES_ID = "differences";

const PAGES = Object.freeze({
	index: "Visual rules",
	family: "Family elements",
	sites: "Site elements",
	reference: "Reference",
});

const SHARED_SCRIPT = "design-system.js";

const TIMER_STATE_WORDS = Object.freeze({
	60: "sixty",
	30: "thirty",
	10: "ten",
});

const formatAnchor = (name) =>
	name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

const formatElementAnchor = ({ group, name }) =>
	`${formatAnchor(group)}-${formatAnchor(name)}`;

const formatStateAnchor = (row, state) =>
	`${formatElementAnchor(row)}-${formatAnchor(TIMER_STATE_WORDS[state.name] ?? state.name)}`;

const formatDifferenceAnchor = (element) =>
	`difference-${formatAnchor(element)}`;

const TOKEN_GROUPS = Object.freeze([
	["Space", /^--space-\d+$/],
	[
		"Type",
		/^--(?:type-\d+|line-height-[\w-]+|face-(?:head|text|name)|label-weight|text-weight)$/,
	],
	["Radius", /^--radius-[\w-]+$/],
	["Shadow", /^--[\w-]*shadow[\w-]*$/],
	["Motion", /^--(?:duration-[\w-]+|easing-[\w-]+)$/],
]);

const CORNER_PROPERTY = /border(?:-[\w-]+)?-radius/;

const SHAPE_KINDS = ["shadow", "corner", "outline"];

const STATE_SELECTORS = [
	[/focus|is-focus/, "Focus"],
	[/hover|is-hover/, "Hover"],
	[/active|is-down/, "Pressed"],
	[/disabled|is-off/, "Disabled"],
	[/is-open|\[open\]/, "Open"],
];

const renderAxis = ({ label, key, options }) =>
	`<label>${label}<select data-axis="${key}">${options
		.map((option) => `<option value="${option.value}">${option.label}</option>`)
		.join("")}</select></label>`;

const formatProduct = (product) => {
	const [first, ...rest] = product.slice("cloud".length);
	return `Cloud ${first.toUpperCase()}${rest.join("")}`;
};

const renderColumns = (products) =>
	"<tr><th>Element / state</th>" +
	products.map(({ product }) => `<th>${formatProduct(product)}</th>`).join("") +
	"</tr>";

const renderTokenScales = (products) => {
	const names = new Set(products.flatMap(({ tokens }) => [...tokens.keys()]));
	return TOKEN_GROUPS.map(([group, pattern]) => {
		const groupNames = [...names]
			.filter((name) => pattern.test(name))
			.sort(calculateTextOrder);
		const rows = groupNames
			.map(
				(name) =>
					`<tr><th><code>${name}</code></th>${products.map(({ tokens }) => `<td><code>${formatHtmlText(tokens.get(name) ?? "—")}</code></td>`).join("")}</tr>`,
			)
			.join("");
		return `<h3>${group}</h3><table><thead>${renderColumns(products)}</thead><tbody>${rows}</tbody></table>`;
	}).join("");
};

const renderConditions = (conditions) =>
	"<table><thead><tr><th>Name</th><th>Predicate</th><th>Home</th></tr></thead><tbody>" +
	conditions
		.map(
			({ name, predicate, file }) =>
				`<tr><td><code>${formatHtmlText(name)}</code></td><td><code>${formatHtmlText(predicate)}</code></td><td><code>${formatHtmlText(file)}</code></td></tr>`,
		)
		.join("") +
	"</tbody></table>";

const renderDifferences = (differences) => {
	const linkedElements = new Set();
	return !differences.length
		? "<p>No authored geometry differences found.</p>"
		: "<table><thead><tr><th>Element</th><th>Property</th><th>Values</th><th>Location</th></tr></thead><tbody>" +
				differences
					.map(({ element, property, values, path, selector }) => {
						const anchor = linkedElements.has(element)
							? ""
							: ` id="${formatDifferenceAnchor(element)}"`;
						linkedElements.add(element);
						return `<tr${anchor}><td>${formatHtmlText(element)}</td><td><code>${formatHtmlText(property)}</code></td><td>${Object.entries(
							values,
						)
							.map(
								([site, value]) =>
									`<div>${site}: <code>${formatHtmlText(value)}</code></div>`,
							)
							.join(
								"",
							)}</td><td><code>${formatHtmlText(path ?? "Site tokens")}${selector ? `<br>${formatHtmlText(selector)}` : ""}</code></td></tr>`;
					})
					.join("") +
				"</tbody></table>";
};

const resolveShapeKind = (property, value) => {
	if (!value.includes("var(")) return null;
	if (CORNER_PROPERTY.test(property)) return "corner";
	if (property === "outline") return "outline";
	if (
		property === "box-shadow" ||
		(property === "filter" && value.includes("drop-shadow"))
	)
		return "shadow";
	return null;
};

const listShapeSelectors = (css) => {
	const selectors = new Map();
	for (const { selector, property, value } of readDeclarations(
		readCssWithoutComments(css),
	)) {
		const kind = resolveShapeKind(property, value);
		if (!kind) continue;
		if (!selectors.has(selector))
			selectors.set(selector, {
				shadow: new Set(),
				corner: new Set(),
				outline: new Set(),
			});
		selectors.get(selector)[kind].add(value.replace(/\s+/g, " "));
	}
	return [...selectors].map(([selector, styles]) => ({
		selector,
		combination: SHAPE_KINDS.map((kind) =>
			[...styles[kind]].sort(calculateTextOrder),
		),
	}));
};

const listProductShapes = ({ product, siteStyles }) =>
	siteStyles.flatMap(({ path, css }) => {
		const file = path.split(`src/${product}/`)[1];
		const targets = PRODUCT_SHAPE_SELECTORS[product] ?? {};
		return listShapeSelectors(css).map((shape) => {
			const selector = shape.selector.replace(/\s+/g, " ");
			const target = targets[selector] ?? {
				name: PRODUCT_SHAPE_SPECIMENS[product]?.[file],
			};
			return { ...shape, file, ...target };
		});
	});

const countShapeValues = (shapes) => [
	...SHAPE_KINDS.map(
		(_kind, index) =>
			new Set(shapes.flatMap(({ combination }) => combination[index])).size,
	),
	new Set(shapes.map(({ combination }) => JSON.stringify(combination))).size,
];

const renderShapeTarget = ({ name, state, selector }, rows) => {
	const row = rows.find((entry) => entry.name === name);
	if (!row) return formatHtmlText(name ?? "No renderer");
	const requested =
		state ??
		STATE_SELECTORS.find(([pattern]) => pattern.test(selector))?.[1] ??
		"Normal";
	const matchingState = row.states.find((view) =>
		view.name.toLowerCase().includes(requested.toLowerCase()),
	);
	const page = row.product ? "sites.html" : "family.html";
	const states = matchingState ? [matchingState] : row.states;
	return states
		.map(
			(view) =>
				`<a href="${page}#${formatStateAnchor(row, view)}">${formatHtmlText(row.name)} · ${formatHtmlText(view.name)}</a>`,
		)
		.join("<br>");
};

const renderProductShapes = (products, rows) => {
	// A shape links to a state its own site draws, so it reads the same combined states as the grid.
	const listedRows = rows.map((row, rowIndex) => ({
		...row,
		states: listRowStates(products, rowIndex),
	}));
	const heading =
		"<thead><tr><th>Site</th><th>Element and authored state</th><th>Shadow</th><th>Corner</th><th>Outline</th><th>Specimen</th></tr></thead>";
	const counts = [];
	const elements = [];
	for (const site of products) {
		const shapes = listProductShapes(site);
		const mapped = shapes.filter(
			({ name, selector }) =>
				rows.some((row) => row.name === name) &&
				selector !== "from" &&
				selector !== "to",
		);
		const values = countShapeValues(shapes);
		const mappedValues = countShapeValues(mapped);
		counts.push(
			`<tr><th scope="row">${formatProduct(site.product)}</th>${values.map((value, index) => `<td>${value} / ${mappedValues[index]}</td>`).join("")}</tr>`,
		);
		for (const shape of shapes) {
			const { selector, combination, file } = shape;
			const specimen = renderShapeTarget(shape, listedRows);
			elements.push(
				`<tr><td>${formatProduct(site.product)}</td><th scope="row"><code>${formatHtmlText(selector)}</code><br><code>${formatHtmlText(file)}</code></th>${combination.map((entries) => `<td><code>${entries.map(formatHtmlText).join("<br>") || "—"}</code></td>`).join("")}<td>${specimen}</td></tr>`,
			);
		}
	}
	return (
		"<p>Authored values in the sites’ own stylesheets, including state, motion and focus declarations. Counts give all distinct expressions, then those with a mapped specimen, excluding keyframe steps.</p><table><thead><tr><th>Site</th><th>Shadows</th><th>Corners</th><th>Outlines</th><th>Combinations</th></tr></thead><tbody>" +
		counts.join("") +
		"</tbody></table><table>" +
		heading +
		"<tbody>" +
		elements.join("") +
		"</tbody></table>"
	);
};

// A state only some sites draw still has a line; the other sites' cells say so.
const listRowStates = (products, rowIndex) => [
	...new Map(
		products
			.flatMap((product) => product.rows[rowIndex].states)
			.map((state) => [state.name, state]),
	).values(),
];

const renderGrid = ({ products, rows, groups, isOwn, differences }) => {
	const heading = `<thead>${renderColumns(products)}</thead>`;
	let frame = 0;
	const sections = groups
		.map((group) => {
			const content = rows
				.flatMap((row, rowIndex) => {
					if (row.group !== group || Boolean(row.product) !== isOwn) return [];
					const marks = differences.filter(
						(difference) => difference.element === row.name,
					);
					const differenceCount = `${marks.length} difference${marks.length === 1 ? "" : "s"}`;
					const mark = marks.length
						? `<a class="mark" href="reference.html#${formatDifferenceAnchor(row.name)}" aria-label="${formatHtmlText(row.name)} · ${differenceCount}">● ${differenceCount}</a>`
						: "";
					const rowTitle = `<tr class="element" data-row="${rowIndex}" id="${formatElementAnchor(row)}"><th colspan="${products.length + 1}">${formatHtmlText(row.name)} ${mark}</th></tr>`;
					const states = listRowStates(products, rowIndex)
						.map(
							(state) =>
								`<tr id="${formatStateAnchor(row, state)}"><th class="state">${formatHtmlText(state.name)}</th>${products
									.map((product, productIndex) => {
										if (row.product && row.product !== product.product)
											return "<td></td>";
										if (
											row.files.some((file) => product.missing.includes(file))
										)
											return '<td class="absent">Not used on this site</td>';
										const stateIndex = product.rows[rowIndex].states.findIndex(
											({ name }) => name === state.name,
										);
										if (stateIndex < 0)
											return '<td class="absent">Not used on this site</td>';
										return `<td><iframe loading="lazy" sandbox="allow-same-origin allow-scripts" tabindex="-1" title="${formatHtmlText(`${row.name} · ${state.name} · ${formatProduct(product.product)}`)}" data-frame="${frame++}" data-product="${productIndex}" data-row="${rowIndex}" data-state="${stateIndex}" height="${row.height ?? DEFAULT_FRAME_HEIGHT}"></iframe></td>`;
									})
									.join("")}</tr>`,
						)
						.join("");
					return rowTitle + states;
				})
				.join("\n");
			return (
				`<section id="${formatAnchor(group)}"><h2>${formatHtmlText(group)}</h2>` +
				'<table class="specimens">' +
				heading +
				"<tbody>" +
				content +
				"</tbody></table></section>"
			);
		})
		.join("\n");
	return (
		sections +
		(isOwn
			? `<section id="site-shapes"><h2>Site shapes and shadows</h2>${renderProductShapes(products, rows)}</section>`
			: "")
	);
};

// Each frame has the selected actual CSS viewport. Static state marks replace
// the corresponding pseudo-classes; native dialog/popover styling still runs
// against the native open states in that frame.
const bindDesignSystem = async (packedModel) => {
	const model = await readPackedJson(packedModel);
	const controls = [...document.querySelectorAll("[data-axis]")];
	const frames = [...document.querySelectorAll("iframe[data-frame]")];
	const readSelection = (key) =>
		controls.find((control) => control.dataset.axis === key).value;
	const renderMode = (css, features) =>
		css.replace(
			/\(\s*(forced-colors|prefers-reduced-motion)\s*:\s*([\w-]+)\s*\)/g,
			(_match, feature, value) =>
				features[feature] === value ? "(min-width:0px)" : "(max-width:0px)",
		);
	const stylesheets = new Map();
	const openings = {
		modal: 'document.querySelector("dialog").showModal();',
		notice: 'document.querySelector(".page-notice").showPopover();',
		selection: model.selectionScript,
	};
	const fontStylesheet = URL.createObjectURL(
		new Blob([model.fonts], { type: "text/css" }),
	);
	const readStylesheet = (site, features) => {
		const key = site.product + readSelection("mode");
		if (!stylesheets.has(key))
			stylesheets.set(
				key,
				URL.createObjectURL(
					new Blob([renderMode(site.css, features), model.style], {
						type: "text/css",
					}),
				),
			);
		return stylesheets.get(key);
	};
	const renderFrame = (frame, features) => {
		const { product, row, state } = frame.dataset;
		const site = model.products[Number(product)];
		const specimen = site.rows[Number(row)];
		const view = specimen.states[Number(state)];
		const open = openings[view.behavior ?? specimen.behavior] ?? "";
		const screen = model.screenClasses.find(
			({ below }) =>
				below === undefined || Number(readSelection("width")) < below,
		);
		frame.srcdoc =
			'<!doctype html><html lang="en" data-product="' +
			site.product +
			'"' +
			(specimen.scroll ? " data-specimen-scroll" : "") +
			(specimen.attributes ? ` ${specimen.attributes}` : "") +
			(specimen.product === "cloudforest"
				? ` data-screen-class="${screen.name}"`
				: "") +
			'><head><meta charset="utf-8"><link rel="stylesheet" href="' +
			fontStylesheet +
			'"><link rel="stylesheet" href="' +
			readStylesheet(site, features) +
			'"></head><body><main id="specimen"' +
			(specimen.edge ? ' class="edge"' : "") +
			">" +
			model.markups[view.markup]
				.replace(
					/specimen-drawing:(\d+)/g,
					(_match, drawing) => model.drawings[Number(drawing)],
				)
				.replace(
					/specimen-asset:(\d+)/g,
					(_match, asset) => model.assets[Number(asset)],
				) +
			"</main><script>" +
			open +
			"<" +
			"/script></body></html>";
	};
	const showWidth = () => {
		document.documentElement.style.setProperty(
			"--width",
			`${readSelection("width")}px`,
		);
		for (const frame of visible)
			if (
				model.products[Number(frame.dataset.product)].rows[
					Number(frame.dataset.row)
				].product === "cloudforest"
			)
				renderFrame(frame, readFeatures());
	};
	const readFeatures = () => {
		const axis = model.axes.find(({ key }) => key === "mode");
		const { features } = axis.options.find(
			({ value }) => value === readSelection("mode"),
		);
		return features;
	};
	// Each specimen references the shared stylesheet for its site and mode.
	// Keep only the nearby frame documents alive as the reader moves the grid.
	const visible = new Set();
	const observer = new IntersectionObserver(
		(entries) => {
			for (const { target, isIntersecting } of entries) {
				if (isIntersecting) {
					visible.add(target);
					renderFrame(target, readFeatures());
				} else if (visible.delete(target)) {
					target.srcdoc = "";
				}
			}
		},
		{ root: document.querySelector(".grid"), rootMargin: "200px" },
	);
	for (const frame of frames) observer.observe(frame);
	const showMode = () => {
		for (const frame of visible) renderFrame(frame, readFeatures());
	};
	for (const control of controls)
		control.addEventListener(
			"change",
			control.dataset.axis === "width" ? showWidth : showMode,
		);
	showWidth();
	showMode();
};

const selectWrappedLink = () => {
	bindWrappedSelection(document, window, document.body);
	const label = document.querySelector(".source-link > span");
	const range = document.createRange();
	range.selectNodeContents(label);
	document.getSelection().addRange(range);
};

const renderPage = ({ page, sections, content, hasSpecimens = false }) => {
	const title = PAGES[page];
	const links = Object.entries(PAGES)
		.map(
			([name, label]) =>
				`<li><a href="${name}.html"${name === page ? ' aria-current="page"' : ""}>${label}</a></li>`,
		)
		.join("");
	const contents = sections
		.map(
			([id, label]) => `<li><a href="#${id}">${formatHtmlText(label)}</a></li>`,
		)
		.join("");
	return `<!doctype html>
<!-- Generated by npm run build:design-system. -->
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'self' file:; style-src 'unsafe-inline' blob:; img-src data:; font-src data:; frame-src about: 'self'">
<title>${title} · ${aboutWords.project} design system</title><style>${DOCUMENT_STYLE}</style></head>
<body><header><nav aria-label="Design system"><ul class="contents">${links}</ul></nav>
<h1>${title}</h1>${hasSpecimens ? AXES.map(renderAxis).join("") : ""}
<nav aria-label="Sections"><ul class="contents">${contents}</ul></nav></header>
<main${hasSpecimens ? ' class="grid"' : ""}>${content}</main>
${hasSpecimens ? `<script src="${SHARED_SCRIPT}"></script>` : ""}</body></html>
`;
};

const renderSpecimenPage = ({ page, products, rows, differences, isOwn }) => {
	const groups = [
		...new Set(
			rows
				.filter((row) => Boolean(row.product) === isOwn)
				.map(({ group }) => group),
		),
	];
	const sections = groups.map((group) => [formatAnchor(group), group]);
	if (isOwn) sections.push(["site-shapes", "Site shapes"]);
	return renderPage({
		page,
		sections,
		content: renderGrid({ products, rows, groups, differences, isOwn }),
		hasSpecimens: true,
	});
};

export const renderDesignSystem = ({
	products,
	rows,
	differences,
	conditions,
	fonts,
	description,
}) => {
	readPageSettings();
	const assets = [];
	const drawings = [];
	const markups = [];
	const model = {
		axes: AXES,
		screenClasses: Object.values(screenClasses),
		fonts,
		selectionScript: `const bindViewportResize = ${bindViewportResize.toString()}; const bindWrappedSelection = ${bindWrappedSelection.toString()}; (${selectWrappedLink.toString()})();`,
		style: SPECIMEN_STYLE,
		products: products.map((site) => ({
			product: site.product,
			css: site.css,
			rows: site.rows.map((row) => ({
				...row,
				states: row.states.map((state) => {
					const markup = state.markup
						.replace(/data:image\/[^"]+/g, (asset) => {
							if (!assets.includes(asset)) assets.push(asset);
							return `specimen-asset:${assets.indexOf(asset)}`;
						})
						.replace(/<svg\b[\s\S]*?<\/svg>/g, (drawing) => {
							if (!drawings.includes(drawing)) drawings.push(drawing);
							return `specimen-drawing:${drawings.indexOf(drawing)}`;
						});
					if (!markups.includes(markup)) markups.push(markup);
					return { ...state, markup: markups.indexOf(markup) };
				}),
			})),
		})),
		assets,
		drawings,
		markups,
	};
	const stateCount = rows.reduce(
		(count, _row, rowIndex) => count + listRowStates(products, rowIndex).length,
		0,
	);
	const counts = {
		elements: rows.length,
		sites: products.length,
		states: stateCount,
		widths: AXES[0].options.length,
		modes: AXES[1].options.length,
	};
	const index = renderPage({
		page: "index",
		sections: description.sections.map(({ id, title }) => [id, title]),
		content: `<section class="description"><h2>The family look</h2><p>${formatHtmlText(description.summary)}</p>${description.usage}
${description.sections.map(({ id, title, body }) => `<section id="${id}"><h3>${formatHtmlText(title)}</h3>${body}</section>`).join("\n")}</section>`,
	});
	const family = renderSpecimenPage({
		page: "family",
		products,
		rows,
		differences,
		isOwn: false,
	});
	const sites = renderSpecimenPage({
		page: "sites",
		products,
		rows,
		differences,
		isOwn: true,
	});
	const reference = renderPage({
		page: "reference",
		sections: [
			["token-scales", "Token scales"],
			["screen-conditions", "Screen conditions"],
			[DIFFERENCES_ID, "Differences"],
		],
		content: `<section id="token-scales"><h2>Token scales</h2>${renderTokenScales(products)}</section>
<section id="screen-conditions"><h2>Named screen conditions</h2>${renderConditions(conditions)}</section>
<section id="${DIFFERENCES_ID}"><h2>Authored geometry differences</h2>${renderDifferences(differences)}</section>`,
	});
	// A classic script can load beside a file:// page without a server or fetch.
	const sharedScript = `// Generated by npm run build:design-system.
const packedModel = ${formatScriptJson(formatPackedJson(model))};
const readPackedJson = ${readPackedJson.toString()};
(${bindDesignSystem.toString()})(packedModel).catch((error) => { document.querySelector(".grid").prepend("Design system could not load: " + error.message); });
`;
	return {
		files: {
			"docs/design-system/index.html": index,
			"docs/design-system/family.html": family,
			"docs/design-system/sites.html": sites,
			"docs/design-system/reference.html": reference,
			[`docs/design-system/${SHARED_SCRIPT}`]: sharedScript,
		},
		counts,
	};
};
