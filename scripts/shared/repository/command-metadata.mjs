// Check commands describe their inputs in the opening comment and report work through a terminal count.

import { calculateTextOrder } from "./calculate-text-order.mjs";

const SHEBANG_LINE = /^#![^\n]*\n/;

const PYTHON_HEADER_TEXT = /^("""|''')([\s\S]*?)\1/;

const JAVASCRIPT_HEADER_TEXT = /^(?:\/\/[^\n]*(?:\n|$))+/;

const CHECK_FINDING_COUNT = /\b\d+ findings?\b/;

const FINDING_COUNT_SEPARATOR = /, \d+ findings?/;

const NONZERO_READ_COUNT = /(?:^|[ ,])[1-9]\d*\b/;

const ZERO_FINDINGS = /\b0 findings\b/;

export const readOpeningComment = (source, path) => {
	const opening = source.replace(SHEBANG_LINE, "").trimStart();
	const comment = path.endsWith(".py")
		? opening.match(PYTHON_HEADER_TEXT)?.[2]
		: opening.match(JAVASCRIPT_HEADER_TEXT)?.[0].replace(/^\/\//gm, "");

	return comment?.trim() ? comment.trimEnd().split("\n") : [];
};

export const listCommandUsages = (lines) => {
	const prefix = "Usage:";

	return lines
		.map((line) => line.trim())
		.filter((line) => line.startsWith(prefix))
		.map((line) => line.slice(prefix.length).trim());
};

export const readProductScope = (lines) => {
	const prefix = "Products:";

	return lines
		.map((line) => line.trim())
		.find((line) => line.startsWith(prefix))
		?.slice(prefix.length)
		.trim();
};

export const readProductFeature = (scope) => {
	const prefix = "feature ";

	return scope?.startsWith(prefix) ? scope.slice(prefix.length) : undefined;
};

export const readCheckCount = (check, stdout) => {
	const count = stdout?.trimEnd().split("\n").at(-1);
	if (!(count?.startsWith(`${check}: `) && CHECK_FINDING_COUNT.test(count)))
		return { count: null, clean: false };
	const reads = count.slice(check.length + 2).split(FINDING_COUNT_SEPARATOR)[0];
	return {
		count,
		clean: NONZERO_READ_COUNT.test(reads) && ZERO_FINDINGS.test(count),
	};
};

// Require a named observation so a check over an empty scope cannot appear clean.
export const formatCheckSummary = (
	check,
	findings,
	{ reads, reportOptions: { scope, sourceFiles } = {} },
) => {
	const allFindings = [
		...findings,
		...reads
			.filter(([readCount, , reason]) => readCount === 0 && reason)
			.map(([, unit, reason]) => `read no ${unit}: ${reason}`),
	].sort(calculateTextOrder);
	const readText = reads
		.map(([unitCount, unit, , verb = "read"]) => `${unitCount} ${unit} ${verb}`)
		.join(", ");
	const count = `${check}: ${readText}, ${allFindings.length} finding${allFindings.length === 1 ? "" : "s"}${scope ? ` in ${scope}` : ""}${sourceFiles === undefined ? "" : `, ${sourceFiles} source files`}`;

	return {
		lines: [...allFindings.map((finding) => `${check}: ${finding}`), count],
		code: allFindings.length ? 1 : 0,
	};
};
