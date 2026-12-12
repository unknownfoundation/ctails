// Every built document carries the family crawler template exactly once in its head.
// The family contract covers the standalone and assembled HTML. The markup reader skips comments and script text.
//   node scripts/check/robots.mjs [<site>] [--root=<folder>]
import {
	findRobotsMetas,
	hasRobotsTemplate,
	readRobotsAgents,
} from "../build/robots.mjs";
import { findBuiltDocuments, read, rel, report, ROOT } from "./lib.mjs";
import { parse } from "./html.mjs";

const CHECK = "robots";
const findings = [];
const files = findBuiltDocuments(findings);
let metasRead = 0;

try {
	const agents = readRobotsAgents(ROOT);
	for (const file of files) {
		const html = read(file);
		const metas = findRobotsMetas(parse(html), agents);
		metasRead += metas.length;
		const named = new Set(
			metas
				.filter((node) => node.parent.name === "head")
				.map((node) => node.attributes.name.toLowerCase()),
		);
		for (const name of ["robots", ...agents]) {
			if (!named.has(name.toLowerCase()))
				findings.push(`${rel(file)}: missing ${name} meta in the head`);
		}
		if (
			metas.length &&
			(metas.length !== agents.length + 1 ||
				named.size !== agents.length + 1 ||
				!hasRobotsTemplate(html, { metas, agents }))
		) {
			findings.push(
				`${rel(file)}: crawler metadata outside the family template`,
			);
		}
	}
} catch (error) {
	findings.push(error.message);
}
report(CHECK, findings, [
	[files.length, "built pages", "build the sites first"],
	[metasRead, "robots metas"],
]);
