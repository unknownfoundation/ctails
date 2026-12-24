import { renderRobotsMetadata } from "../../../src/shared/build/robots.mjs";
import { HEAD_START } from "../../../src/shared/build/page-head.mjs";

export const hasRobotsTemplate = (html, { metadataEntries, agents }) => {
	const head = metadataEntries[0]?.parent;

	if (
		head?.name !== "head" ||
		!metadataEntries.every((meta) => meta.parent === head)
	) {
		return false;
	}

	const firstLine = head.line - 1;
	const lines = html
		.split("\n")
		.slice(firstLine, head.line + 1 + metadataEntries.length);

	return lines
		.join("\n")
		.concat("\n")
		.endsWith(HEAD_START + renderRobotsMetadata(agents));
};

export const renderRobotsFile = (agents) => {
	return [
		"User-agent: *\nDisallow: /\n",
		...agents.map((agent) => `User-agent: ${agent}\nAllow: /\n`),
	].join("\n");
};
