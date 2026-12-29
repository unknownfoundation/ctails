import { selectCheckLeaves, writeCheckSummary } from "../../../check/all.mjs";

export const collectCheckSelection = (request, readReport, readScope) => {
	const lines = ["check\texit\tcount"];
	const selection = selectCheckLeaves(request.leaves, request.scope, {
		readScope,
	});
	const code = writeCheckSummary(selection, {
		reportLeaf: () => {
			const report = readReport();
			lines.push(...report.lines);
			return report.code !== 0;
		},
		writeLine: (line) => lines.push(line),
	});

	return { code, lines, last: lines.at(-1) };
};

export const collectSingleCheck = (name, report) =>
	collectCheckSelection(
		{ args: [], leaves: [{ name: `${name}.mjs` }], scope: {} },
		() => report,
	);
