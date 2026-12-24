import {
	readDeclarations,
	listTopLevelDelimiters,
	readCssWithoutComments,
} from "../delivery/css-declarations.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";

const CLASS_ATTRIBUTE = /\bclass="([^"]+)"/g;

const WHITESPACE = /\s+/;

const listMarkupClasses = (markup) =>
	new Set(
		[...markup.matchAll(CLASS_ATTRIBUTE)].flatMap(([, names]) =>
			names.split(WHITESPACE),
		),
	);

const listSelectorClasses = (selector) =>
	[...selector.matchAll(/\.([a-zA-Z_][\w-]*)/g)].map(([, name]) => name);

const listSelectors = (selector) => {
	const parts = [];
	let previous = 0;
	for (const offset of listTopLevelDelimiters(selector, ",")) {
		parts.push(selector.slice(previous, offset).trim());
		previous = offset + 1;
	}
	parts.push(selector.slice(previous).trim());
	return parts;
};

export const checkSpecimens = (familyStyles, rows) => {
	const findings = [];
	const allRows = rows.flat();
	for (const [file, css] of Object.entries(familyStyles)) {
		const specimens = allRows.filter((row) => row.files.includes(file));
		if (!specimens.length) {
			findings.push(`${file}: family stylesheet has no design system row`);
			continue;
		}
		const classes = listMarkupClasses(
			specimens
				.flatMap((row) => row.states.map((state) => state.markup))
				.join("\n"),
		);
		const selectors = new Set(
			readDeclarations(readCssWithoutComments(css)).flatMap(({ selector }) =>
				listSelectors(selector),
			),
		);
		for (const selector of selectors) {
			const names = listSelectorClasses(selector);
			if (names.length && !names.some((name) => classes.has(name)))
				findings.push(
					`${file}: no design system specimen for ${selector.replace(/\s+/g, " ")}`,
				);
		}
	}
	for (const row of allRows)
		for (const file of row.files)
			if (!Object.hasOwn(familyStyles, file))
				findings.push(
					file +
						": design system row names an absent family stylesheet (" +
						row.name +
						")",
				);
	return [...new Set(findings)].sort(calculateTextOrder);
};
