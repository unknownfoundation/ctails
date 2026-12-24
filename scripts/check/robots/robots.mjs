// Standalone and assembled documents need the same crawler rules.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	findRobotsMetadata,
	readRobotsAgents,
} from "../../../src/shared/build/robots.mjs";
import { hasRobotsTemplate } from "../../shared/delivery/robots-evidence.mjs";
import { parseHtml } from "../../../src/shared/build/html.mjs";

const CHECK = "robots";

export const runRobots = (context, loadAgents = readRobotsAgents) => {
	const {
		findBuiltDocuments,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
		root,
	} = context;
	const findings = [];
	const files = findBuiltDocuments(findings);
	let metasRead = 0;

	try {
		const agents = loadAgents(root);
		for (const file of files) {
			const html = readFileText(file);
			const metas = findRobotsMetadata(parseHtml(html), agents);
			metasRead += metas.length;
			const namedPaths = new Set(
				metas
					.filter((node) => node.parent.name === "head")
					.map((node) => node.attributes.name.toLowerCase()),
			);
			for (const name of ["robots", ...agents]) {
				if (!namedPaths.has(name.toLowerCase()))
					findings.push(
						`${resolveRelativePath(file)}: missing ${name} meta in the head`,
					);
			}
			if (
				metas.length &&
				(metas.length !== agents.length + 1 ||
					namedPaths.size !== agents.length + 1 ||
					!hasRobotsTemplate(html, { metas, agents }))
			) {
				findings.push(
					`${resolveRelativePath(file)}: crawler metadata outside the family template`,
				);
			}
		}
	} catch (error) {
		findings.push(error.message);
	}
	return buildCheckReport(CHECK, findings, [
		[files.length, "built pages", "build the sites first"],
		[metasRead, "robots metas"],
	]);
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runRobots(context));
}
