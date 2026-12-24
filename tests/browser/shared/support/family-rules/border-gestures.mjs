// Only views whose styles can paint a dashed border during a gesture need the DevTools state sweep.
import { createControlReader } from "./controls.mjs";
import { createLayoutReader } from "./layout.mjs";
import { createAppearanceReader } from "./read-appearance.mjs";

const prepareSelectorChainIdsHasSelector = async ({
	chain,
	ids,
	tab,
	root,
}) => {
	for (const selector of chain) {
		if (ids.has(selector)) continue;
		const { nodeId } = await send(tab, "DOM.querySelector", {
			nodeId: root.nodeId,
			selector,
		});
		if (nodeId) ids.set(selector, nodeId);
	}
	const nodes = chain.map((selector) => ids.get(selector)).filter(Boolean);
	return { nodes };
};

const checkTryNodeIdNodesSendTab = async ({
	nodes,
	tab,
	forcedPseudoClasses,
	page,
	view,
	gesture,
	dashed,
}) => {
	try {
		for (const nodeId of nodes)
			await send(tab, "CSS.forcePseudoState", {
				nodeId,
				forcedPseudoClasses,
			});
		for (const control of await page.read(
			dashedBorders,
			view,
			gesture,
			createLayoutReader,
			createControlReader,
			createAppearanceReader,
		)) {
			if (!dashed.has(control.selector)) dashed.set(control.selector, control);
		}
	} finally {
		for (const nodeId of nodes)
			await send(tab, "CSS.forcePseudoState", {
				nodeId,
				forcedPseudoClasses: [],
			});
	}
};

const checkChainSelectorsSelectorChainIds = async ({
	selectors,
	ids,
	tab,
	root,
	gestures,
	view,
	page,
	dashed,
}) => {
	for (const chain of selectors) {
		const { nodes } = await prepareSelectorChainIdsHasSelector({
			chain,
			ids,
			tab,
			root,
		});
		for (const gesture of gestures) {
			const forcedPseudoClasses =
				gesture === "active" && !view.mobile ? ["hover", gesture] : [gesture];
			await checkTryNodeIdNodesSendTab({
				nodes,
				tab,
				forcedPseudoClasses,
				page,
				view,
				gesture,
				dashed,
			});
		}
	}
};

const RULE = /([^{}]+)\{([^{}]*)\}/g;

const COMMENT = /\/\*[\s\S]*?\*\//g;

const DASHED = /\bdashed\b/i;

const BORDER = /^border(?:-[\w-]+)?$/i;

const GESTURE = /:(hover|active)\b/g;

const USES_TOKEN = /\bvar\(/i;

export const borderGestures = (styles) => {
	const rules = styles.flatMap((css) => [
		...css.replace(COMMENT, "").matchAll(RULE),
	]);
	const declarations = rules.map(([, selector, body]) => ({
		selector,
		properties: body.split(";").map((declaration) => {
			const colon = declaration.indexOf(":");
			return [declaration.slice(0, colon).trim(), declaration.slice(colon + 1)];
		}),
	}));
	const dashedToken = declarations.some(({ properties }) =>
		properties.some(
			([property, value]) => property.startsWith("--") && DASHED.test(value),
		),
	);
	return [
		...new Set(
			declarations.flatMap(({ selector, properties }) => {
				if (
					!properties.some(
						([property, value]) =>
							(BORDER.test(property) &&
								(DASHED.test(value) ||
									(dashedToken && USES_TOKEN.test(value)))) ||
							(property.startsWith("--") && DASHED.test(value)),
					)
				)
					return [];
				return [...selector.matchAll(GESTURE)].map((match) => match[1]);
			}),
		),
	];
};

const inlineStyles = () => {
	return [...document.querySelectorAll("style")].map(
		(style) => style.textContent,
	);
};

const controlChains = (view, makeLayout, makeControls) => {
	const layout = makeLayout(view);
	return makeControls(layout)
		.all()
		.filter(layout.isPainted)
		.map((element) => {
			const selectors = [];
			for (let node = element; node; node = node.parentElement)
				selectors.push(layout.selector(node));
			return selectors;
		});
};

// biome-ignore lint/complexity/useMaxParams: serialized into the page by addressPage.read, which passes function arguments positionally and drops functions inside objects
const dashedBorders = (
	view,
	phase,
	makeLayout,
	makeControls,
	makeAppearance,
) => {
	const layout = makeLayout(view);
	const controls = makeControls(layout);
	return makeAppearance(layout, controls).readDashedControls(phase);
};

const send = async (tab, method, params) => {
	const reply = await tab.send(method, params);
	if (reply.message) throw new Error(`${method}: ${reply.message}`);
	return reply;
};

export const measureBorderGestures = async ({
	page,
	tab,
	view,
	builtGestures,
}) => {
	const gestures = [
		...new Set([
			...builtGestures,
			...borderGestures(await page.read(inlineStyles)),
		]),
	];
	if (!gestures.length) return [];
	// CSS.enable asks the inspector to fetch file: stylesheet sources. Keep its
	// private requests out of the page's log after judging the actual page load.
	page.clean();
	await send(tab, "Log.disable");
	try {
		await send(tab, "DOM.enable");
		await send(tab, "CSS.enable");
	} finally {
		await send(tab, "Log.clear");
		await send(tab, "Log.enable");
	}
	const { root } = await send(tab, "DOM.getDocument");
	const selectors = await page.read(
		controlChains,
		view,
		createLayoutReader,
		createControlReader,
	);
	const ids = new Map();
	const dashed = new Map();
	try {
		await checkChainSelectorsSelectorChainIds({
			selectors,
			ids,
			tab,
			root,
			gestures,
			view,
			page,
			dashed,
		});
	} finally {
		await send(tab, "CSS.disable");
		await send(tab, "DOM.disable");
	}
	return [...dashed.values()];
};
