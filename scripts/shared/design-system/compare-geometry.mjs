// The standard shares sizes, spacing, focus geometry and motion. Colours,
// corner shapes and shadow dress, as well as a button's per-use padding hook,
// may vary. Compare authored values, including aliases, so a change of unit
// remains visible even when two values agree at the default font size.
import {
	readDeclarations,
	readCssWithoutComments,
	listTopLevelDelimiters,
} from "../delivery/css-declarations.mjs";

const SHARED_TOKEN =
	/^--(?:space-\d+|type-\d+|duration-[\w-]+|easing-[\w-]+|line-height-[\w-]+|target(?:-large)?|line|ring-gap|surface-hair|control-(?:press-depth|hover-lift|gap)|window-row-gap|panel-padding|list-gap|heading-gap|choice-height|icon-small|service-icon-base|verdict-mark-base|notice-(?:width|inset(?:-phone)?|padding|gap|close|close-mark|rise|enter|leave)|timer-bar-height(?:-late)?|sign|pulse(?:-to)?)$/;

const SHARED_PROPERTY =
	/^(?:min-|max-)?(?:inline-size|block-size|width|height)$|^(?:gap|row-gap|column-gap|line-height|font-size|outline-offset|outline-width|transform|transition(?:-duration|-timing-function)?|animation-duration|padding-block-start|border-block-start-width)$/;

const GEOMETRY_HOOKS = Object.freeze({
	"--button-shadow-depth": "--control-press-depth",
	"--control-hover-lift": "--control-hover-lift",
});

const VARIABLE = /var\(\s*(--[\w-]+)\s*\)/g;

const CLASS = /\.([a-zA-Z_][\w-]*)/g;

const NEGATION = /:not\((?:[^()]|\([^()]*\))*\)/g;

const SPACE = /\s+/g;

const BORDER_GEOMETRY = /(?:var\(--[\w-]+\)|[\d.]+(?:px|rem|em)|0)\s+solid/;

const SOLID = /\s+solid$/;

const TOKEN_REFERENCE = /var\(\s*(--[\w-]+)/g;

const CLASS_ATTRIBUTE = /\bclass="([^"]+)"/g;

const TARGET_TAG = /^[a-z]+/;

const NON_ELEMENT_CLASSES = new Set([
	"visually-hidden",
	"soft",
	"fam-says",
	"foot-says",
]);

const resolveValue = (value, tokens, seen = new Set()) =>
	value
		?.replace(VARIABLE, (match, name) => {
			if (!(tokens.has(name) && !seen.has(name))) return match;
			return resolveValue(tokens.get(name), tokens, new Set([...seen, name]));
		})
		.replace(SPACE, " ")
		.trim();

const listClasses = (selector) =>
	new Set(
		[...selector.replace(NEGATION, "").matchAll(CLASS)]
			.map(([, name]) => name)
			.filter(
				(name) => !(name.startsWith("is-") || NON_ELEMENT_CLASSES.has(name)),
			),
	);

const hasCommonClass = (first, second) =>
	[...first].some((name) => second.has(name));

const readGeometry = (property, value) => {
	if (property === "outline" || property === "border-block-start")
		return value.match(BORDER_GEOMETRY)?.[0].replace(SOLID, "");
	return value;
};

const normalizeProperty = (property) => {
	if (property === "outline") {
		return "outline-width";
	}
	if (property === "border-block-start") {
		return "border-block-start-width";
	}
	return property;
};

const listSubjects = (selector) => {
	const parts = [];
	let start = 0;
	for (const offset of listTopLevelDelimiters(selector, ",>+~ \n\t")) {
		if (selector[offset] === ",")
			parts.push(selector.slice(start, offset).trim());
		start = offset + 1;
	}
	parts.push(selector.slice(start).trim());
	return new Set(
		parts.flatMap((part) => {
			const classes = [...listClasses(part)];
			const tag = TARGET_TAG.exec(part)?.[0];
			if (classes.length) {
				return classes;
			}
			if (tag) {
				return [tag];
			}
			return [];
		}),
	);
};

const listGeometryDeclarations = (css) =>
	readDeclarations(readCssWithoutComments(css)).flatMap(
		({ selector, property, value }) => {
			const normalized = normalizeProperty(property);
			if (
				!(
					SHARED_PROPERTY.test(normalized) ||
					Object.hasOwn(GEOMETRY_HOOKS, property)
				)
			)
				return [];
			const geometry = readGeometry(property, value);
			return geometry === undefined
				? []
				: [
						{
							selector,
							property: normalized,
							geometry,
							classes: listClasses(selector),
							subjects: listSubjects(selector),
						},
					];
		},
	);

const listTokenDifferences = (files, products) => {
	const names = new Set(
		files.flatMap((css) =>
			[...css.matchAll(TOKEN_REFERENCE)]
				.map(([, name]) => name)
				.filter((name) => SHARED_TOKEN.test(name)),
		),
	);
	return [...names].flatMap((token) => {
		const values = Object.fromEntries(
			products.map(({ product, tokens }) => [
				product,
				resolveValue(tokens.get(token), tokens) ?? "(absent)",
			]),
		);
		return new Set(Object.values(values)).size > 1
			? [{ property: token, values }]
			: [];
	});
};

const listBaselineValues = (shared, declaration, tokens) => {
	const hook = GEOMETRY_HOOKS[declaration.property];
	const matches = shared.filter(
		(rule) =>
			hasCommonClass(rule.classes, declaration.classes) &&
			hasCommonClass(rule.subjects, declaration.subjects),
	);
	if (hook)
		return matches.length ? [resolveValue(tokens.get(hook), tokens)] : [];
	return matches
		.filter((rule) => rule.property === declaration.property)
		.map((rule) => resolveValue(rule.geometry, tokens));
};

const findOverrides = (shared, { product, tokens, siteStyles }, rowClasses) => {
	const differences = [];
	for (const { css, path } of siteStyles) {
		for (const declaration of listGeometryDeclarations(css)) {
			if (!hasCommonClass(declaration.classes, rowClasses)) continue;
			const value = resolveValue(declaration.geometry, tokens);
			const baselines = listBaselineValues(shared, declaration, tokens);
			if (
				!baselines.length ||
				baselines.includes(value) ||
				new Set(baselines).size !== 1
			)
				continue;
			differences.push({
				property: declaration.property,
				values: { family: baselines[0], [product]: value },
				selector: declaration.selector.replace(SPACE, " "),
				path,
			});
		}
	}
	return differences;
};

const listOverrides = (files, products, rowClasses) => {
	const shared = files
		.flatMap(listGeometryDeclarations)
		.filter((rule) => hasCommonClass(rule.classes, rowClasses));
	return products.flatMap((product) =>
		findOverrides(shared, product, rowClasses),
	);
};

export const compareGeometry = (familyStyles, rows, products) => {
	const differences = [];
	for (const row of rows) {
		const files = row.files.map((file) => familyStyles[file]);
		const participants = products.filter(({ missing }) =>
			row.files.every((file) => !missing.includes(file)),
		);
		const rowClasses = new Set(
			row.states.flatMap(({ markup }) =>
				[...markup.matchAll(CLASS_ATTRIBUTE)].flatMap(([, classes]) =>
					classes.split(SPACE),
				),
			),
		);
		const hooks = row.files.includes("controls/button.css")
			? Object.entries(GEOMETRY_HOOKS).flatMap(([name, fallback]) => {
					const values = Object.fromEntries(
						participants.map(({ product, tokens }) => [
							product,
							resolveValue(tokens.get(name) ?? tokens.get(fallback), tokens),
						]),
					);
					return new Set(Object.values(values)).size > 1
						? [{ property: name, values }]
						: [];
				})
			: [];
		for (const difference of [
			...listTokenDifferences(files, participants),
			...hooks,
			...listOverrides(files, participants, rowClasses),
		])
			differences.push({ element: row.name, ...difference });
	}
	return differences;
};
