import { runCheckSelection } from "../../../check/all/all.mjs";

export const collectCheckSelection = (request, readReport, readScope) => {
	const lines = [];
	const code = runCheckSelection(request, {
		readScope,
		runLeaf: () => {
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
