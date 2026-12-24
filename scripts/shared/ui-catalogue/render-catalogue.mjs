import { formatScriptJson } from "../../../src/shared/build/format-script-json.mjs";
import { formatHtmlText } from "../../../src/shared/markup/escape.mjs";
import { DEFAULT_FRAME_HEIGHT } from "./settings.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";
import { bindWrappedSelection } from "../../../src/shared/sources/bind-wrapped-selection.mjs";
import { bindViewportResize } from "../../../src/shared/adapters/screen.mjs";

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
	table { border-collapse: separate; border-spacing: 0; }
	th, td { padding: .5rem; border-bottom: 1px solid #ddd; text-align: start; vertical-align: top; }
	.grid table { table-layout: fixed; }
	.grid th { background: #f7f6f2; }
	.grid thead th { position: sticky; top: 0; z-index: 3; }
	.grid tbody th { position: sticky; left: 0; z-index: 2; width: 12rem; min-width: 12rem; }
	.grid thead th:first-child { left: 0; z-index: 4; }
	.grid td { width: var(--width); min-width: var(--width); }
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
	body { margin: 0 !important; padding: 0 !important; display:block !important; min-block-size:0 !important; block-size:100%; background:var(--ground); }
	#specimen { box-sizing:border-box; display:block; margin:0; width:100%; max-width:none; padding:16px; }
	#specimen.edge { padding:0; }
	#specimen .service-icon.letter-tile svg { inline-size:var(--service-icon-base); block-size:var(--service-icon-base); }
	#specimen .card-surface, #specimen .panel-surface { padding:var(--panel-padding); }
	.catalogue-wrapped { max-inline-size: 8rem; }
	.page-notice[data-enter] { animation-play-state:paused; animation-delay:calc(var(--notice-enter) / -2); }
	.page-notice[data-leave] { animation-play-state:paused; animation-delay:calc(var(--notice-leave) / -2); }
	`;

const renderAxis = ({ label, key, options }) =>
	`<label>${label}<select data-axis="${key}">${options
		.map((option) => `<option value="${option.value}">${option.label}</option>`)
		.join("")}</select></label>`;

const formatProduct = (product) => {
	const [first, ...rest] = product.slice("cloud".length);
	return `Cloud ${first.toUpperCase()}${rest.join("")}`;
};
const DIFFERENCES_ID = "differences";
const renderColumns = (products) =>
	"<tr><th>Element / state</th>" +
	products.map(({ product }) => `<th>${formatProduct(product)}</th>`).join("") +
	"</tr>";

const renderGrid = (products, rows, differences) => {
	const heading = `<thead>${renderColumns(products)}</thead>`;
	let frame = 0;
	const content = rows
		.map((row, rowIndex) => {
			const marks = differences.filter(
				(difference) => difference.element === row.name,
			);
			const mark = marks.length
				? `<a class="mark" href="#${DIFFERENCES_ID}">● ${marks.length} differences</a>`
				: "";
			const title = `<tr class="element"><th colspan="${products.length + 1}">${formatHtmlText(row.name)} ${mark}</th></tr>`;
			const states = row.states
				.map(
					(state, stateIndex) =>
						`<tr><th class="state">${formatHtmlText(state.name)}</th>${products
							.map((product, productIndex) =>
								row.files.some((file) => product.missing.includes(file))
									? '<td class="absent">Not used on this site</td>'
									: `<td><iframe loading="lazy" sandbox="allow-scripts" tabindex="-1" title="${formatHtmlText(`${row.name} · ${state.name} · ${formatProduct(product.product)}`)}" data-frame="${frame++}" data-product="${productIndex}" data-row="${rowIndex}" data-state="${stateIndex}" height="${row.height ?? DEFAULT_FRAME_HEIGHT}"></iframe></td>`,
							)
							.join("")}</tr>`,
				)
				.join("");
			return title + states;
		})
		.join("\n");
	return (
		'<div class="grid">' +
		"<table>" +
		heading +
		"<tbody>" +
		content +
		"</tbody></table></div>"
	);
};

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

const renderDifferences = (differences) =>
	!differences.length
		? "<p>No authored geometry differences found.</p>"
		: "<table><thead><tr><th>Element</th><th>Property</th><th>Values</th><th>Location</th></tr></thead><tbody>" +
			differences
				.map(
					({ element, property, values, path, selector }) =>
						`<tr><td>${formatHtmlText(element)}</td><td><code>${formatHtmlText(property)}</code></td><td>${Object.entries(
							values,
						)
							.map(
								([site, value]) =>
									`<div>${site}: <code>${formatHtmlText(value)}</code></div>`,
							)
							.join(
								"",
							)}</td><td><code>${formatHtmlText(path ?? "Site tokens")}${selector ? `<br>${formatHtmlText(selector)}` : ""}</code></td></tr>`,
				)
				.join("") +
			"</tbody></table>";

// Each frame has the selected actual CSS viewport. Static state marks replace
// the corresponding pseudo-classes; native dialog/popover styling still runs
// against the native open states in that frame.
const bindCatalogue = () => {
	const model = JSON.parse(
		document.getElementById("catalogue-data").textContent,
	);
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
	const renderFrame = (frame, features) => {
		const { product, row, state } = frame.dataset;
		const site = model.products[Number(product)];
		const specimen = site.rows[Number(row)];
		const view = specimen.states[Number(state)];
		const behavior = view.behavior ?? specimen.behavior;
		const selector = behavior === "modal" ? "dialog" : ".page-notice";
		const operation = behavior === "modal" ? "showModal" : "showPopover";
		let open;
		if (behavior === "selection") {
			open = model.selectionScript;
		} else {
			if (["modal", "notice"].includes(behavior)) {
				open = `document.querySelector("${selector}").${operation}();`;
			} else {
				open = "";
			}
		}
		frame.srcdoc =
			'<!doctype html><html lang="en" data-product="' +
			site.product +
			'"><head><meta charset="utf-8"><style>' +
			model.fonts +
			renderMode(site.css, features) +
			model.style +
			'</style></head><body><main id="specimen"' +
			(specimen.edge ? ' class="edge"' : "") +
			">" +
			view.markup +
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
	};
	const readFeatures = () => {
		const axis = model.axes.find(({ key }) => key === "mode");
		const { features } = axis.options.find(
			({ value }) => value === readSelection("mode"),
		);
		return features;
	};
	// Each specimen contains a full product stylesheet and embedded fonts.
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

export const renderCatalogue = ({
	products,
	rows,
	differences,
	conditions,
	fonts,
}) => {
	const model = {
		axes: AXES,
		fonts,
		selectionScript: `const bindViewportResize = ${bindViewportResize.toString()}; const bindWrappedSelection = ${bindWrappedSelection.toString()}; (${selectWrappedLink.toString()})();`,
		style: SPECIMEN_STYLE,
		products: products.map((site) => ({
			product: site.product,
			css: site.css,
			rows: site.rows,
		})),
	};
	const stateCount = rows.reduce((count, row) => count + row.states.length, 0);
	const counts = {
		elements: rows.length,
		sites: products.length,
		states: stateCount,
		widths: AXES[0].options.length,
		modes: AXES[1].options.length,
	};
	const html = `<!doctype html>
<!-- Generated by npm run build:ui-catalogue. -->
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; frame-src about: 'self'">
<title>CTales UI catalogue</title><style>${DOCUMENT_STYLE}</style></head>
<body><header><h1>CTales UI catalogue</h1>${AXES.map(renderAxis).join("")} <a href="#tokens">Tokens</a> · <a href="#conditions">Screen conditions</a> · <a href="#differences">Differences</a></header>
${renderGrid(products, rows, differences)}
<section id="tokens"><h2>Token scales</h2>${renderTokenScales(products)}</section>
<section id="conditions"><h2>Named screen conditions</h2>${renderConditions(conditions)}</section>
<section id="${DIFFERENCES_ID}"><h2>Authored geometry differences</h2>${renderDifferences(differences)}</section>
<script type="application/json" id="catalogue-data">${formatScriptJson(model)}</script>
<script>(${bindCatalogue.toString()})();</script></body></html>
`;
	return { html, counts };
};
