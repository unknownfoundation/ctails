import {
	HEAD_START,
	renderRobotsMetadata,
} from "../../../src/shared/build/robots.mjs";

export const hasRobotsTemplate = (html, { metas, agents }) => {
	const head = metas[0]?.parent;

	if (head?.name !== "head" || !metas.every((meta) => meta.parent === head)) {
		return false;
	}

	const firstLine = head.line - 1;
	const lines = html.split("\n").slice(firstLine, head.line + 1 + metas.length);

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
