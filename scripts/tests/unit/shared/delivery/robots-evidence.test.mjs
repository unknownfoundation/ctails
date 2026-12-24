import assert from "node:assert/strict";
import { it } from "node:test";
import { parseHtml } from "../../../../../src/shared/build/html.mjs";
import {
	findRobotsMetadata,
	HEAD_START,
	renderRobotsMetadata,
} from "../../../../../src/shared/build/robots.mjs";
import {
	hasRobotsTemplate,
	renderRobotsFile,
} from "../../../../shared/delivery/robots-evidence.mjs";
import { join } from "node:path";
import { buildSiteFixture } from "../../build/site/fixtures/assembly-values.mjs";

it("recognizes the exact family crawler block under one head", () => {
	const agents = ["ExampleBot"];
	const valid = HEAD_START + renderRobotsMetadata(agents) + "</head>";
	const changed = valid.replace(agents[0], agents[0].toLowerCase());

	assert.equal(
		hasRobotsTemplate(valid, {
			agents,
			metas: findRobotsMetadata(parseHtml(valid), agents),
		}),
		true,
	);
	assert.equal(
		hasRobotsTemplate(changed, {
			agents,
			metas: findRobotsMetadata(parseHtml(changed), agents),
		}),
		false,
	);
	assert.equal(
		hasRobotsTemplate("<head></head>", { agents, metas: [] }),
		false,
	);
});

it("writes the crawler rules at the root with the same bytes on repeat assembly", () => {
	const expected =
		"User-agent: *\nDisallow: /\n\nUser-agent: FirstBot\nAllow: /\n\nUser-agent: SecondBot\nAllow: /\n";
	const { out, assemble, readFileSync } = buildSiteFixture();

	assert.equal(renderRobotsFile([]), "User-agent: *\nDisallow: /\n");
	for (const attempt of [1, 2]) {
		assemble();
		assert.equal(
			readFileSync(join(out, "robots.txt"), "utf8"),
			expected,
			"assembly " + attempt,
		);
	}

	const html = readFileSync(join(out, "index.html"), "utf8");
	assert.match(
		html,
		/<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">/,
	);
	assert.match(html, /<meta name="FirstBot" content="index, follow">/);
	assert.match(html, /<meta name="SecondBot" content="index, follow">/);
});
