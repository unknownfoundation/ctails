// Plant missing and independently authored crawler metadata in the built-page scan.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";
import {
	addRobotsMeta,
	readRobotsAgents,
	renderRobotsFile,
} from "../../../scripts/build/robots.mjs";

const CONFIG = "src/shared/config/robots-agents.json";
const GENERAL =
	'<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">';
const NAMED = '<meta name="SampleBot" content="index, follow">';
const HTML = (head, body = "") =>
	'<!doctype html>\n<html><head>\n<meta charset="utf-8">\n' +
	head +
	"\n</head><body>" +
	body +
	"</body></html>";
const SOUP = "dist/cloudsoup/index.html";
const SUNSET = "dist/cloudsunset/index.html";
const ASSEMBLED = "dist/index.html";

function checkPage(path, html) {
	return runCheck(
		"robots",
		makeTree({ [CONFIG]: { allowed: ["SampleBot"] }, [path]: html }),
	);
}

describe("crawler metadata in built pages", () => {
	after(removeTrees);
	for (const [title, path, html, expected] of [
		[
			"requires the general policy in a product",
			SOUP,
			HTML(NAMED),
			/missing robots meta/,
		],
		[
			"requires the named policy in a Sunset page",
			SUNSET,
			HTML(GENERAL),
			/missing SampleBot meta/,
		],
		[
			"requires the general policy at the assembled root",
			ASSEMBLED,
			HTML(NAMED),
			/missing robots meta/,
		],
		[
			"refuses an extra policy written elsewhere on the page",
			SOUP,
			HTML(GENERAL + "\n" + NAMED, '<META CONTENT="noindex" NAME="OtherBot">'),
			/outside the family template/,
		],
		[
			"refuses a differently authored policy in the head",
			SOUP,
			HTML(
				GENERAL + "\n" + NAMED.replace('"index, follow"', '"follow, index"'),
			),
			/outside the family template/,
		],
		[
			"refuses a complete copy placed elsewhere in the head",
			SOUP,
			HTML("<title>Card</title>\n" + GENERAL + "\n" + NAMED),
			/outside the family template/,
		],
		[
			"refuses a duplicate of a template tag",
			SOUP,
			HTML(GENERAL + "\n" + NAMED + "\n" + GENERAL),
			/outside the family template/,
		],
		[
			"refuses a template block inside a comment",
			SOUP,
			HTML("<!--\n" + GENERAL + "\n" + NAMED + "\n-->"),
			/missing robots meta/,
		],
	]) {
		it(title, () => {
			const result = checkPage(path, html);
			assert.equal(result.code, 1);
			assert.match(result.lines.join("\n"), expected);
		});
	}
	it("accepts the shared block in product, Sunset and assembled pages alongside other metadata", () => {
		const page = HTML(
			GENERAL +
				"\n" +
				NAMED +
				'\n<meta name="description" content="Follow the examples">',
		);
		const result = runCheck(
			"robots",
			makeTree({
				[CONFIG]: { allowed: ["SampleBot"] },
				[SOUP]: page,
				[SUNSET]: page,
				[ASSEMBLED]: page,
			}),
		);
		assert.equal(result.code, 0);
		assert.match(
			result.last,
			/3 built pages read, 6 robots metas read, 0 findings$/,
		);
	});

	it("N160 counts only the live crawler block when a second copy is in a comment", () => {
		const block = GENERAL + "\n" + NAMED;
		const comment = "<!--\n" + block + "\n-->";
		const lawful = checkPage(SOUP, HTML(block + "\n" + comment));
		assert.equal(lawful.code, 0, lawful.lines.join("\n"));
		assert.equal(
			lawful.last,
			"robots: 1 built pages read, 2 robots metas read, 0 findings",
		);

		const planted = checkPage(SOUP, HTML(comment));
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`robots: ${SOUP}: missing SampleBot meta in the head`,
			`robots: ${SOUP}: missing robots meta in the head`,
			"robots: 1 built pages read, 0 robots metas read, 2 findings",
		]);
	});

	it("requires the named crawler tag to be in the head even when the total tag count is right", () => {
		const result = checkPage(SOUP, HTML(GENERAL, NAMED));
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${SOUP}: crawler metadata outside the family template`,
			`robots: ${SOUP}: missing SampleBot meta in the head`,
			"robots: 1 built pages read, 2 robots metas read, 2 findings",
		]);
	});

	it("refuses extra live tags when a commented template also appears in the head", () => {
		const live = GENERAL + "\n" + NAMED;
		// Duplicate tags share a line so the later comment can imitate the raw template at the read boundary.
		const duplicates = GENERAL.repeat(6);
		const comment = '<!--\n<head>\n<meta charset="utf-8">\n' + live + "\n-->";
		const result = checkPage(
			SOUP,
			HTML([live, duplicates, comment].join("\n")),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${SOUP}: crawler metadata outside the family template`,
			"robots: 1 built pages read, 8 robots metas read, 1 finding",
		]);
	});

	it("refuses every robot, with no crawler let in by name, in the robots file and on every page", () => {
		assert.deepEqual(readRobotsAgents(), []);
		assert.equal(
			renderRobotsFile(readRobotsAgents()),
			"User-agent: *\nDisallow: /\n",
		);
		assert.equal(
			addRobotsMeta(HTML(""), readRobotsAgents()),
			HTML(GENERAL + "\n"),
		);
		const page = HTML(GENERAL);
		const result = runCheck(
			"robots",
			makeTree({ [CONFIG]: { allowed: [] }, [SOUP]: page }),
		);
		assert.equal(result.code, 0, result.stderr);
	});

	it("names the invalid crawler configuration before claiming to have read its metadata", () => {
		const page = HTML(GENERAL + "\n" + NAMED);
		const check = (allowed) =>
			runCheck("robots", makeTree({ [CONFIG]: { allowed }, [SOUP]: page }));
		const result = check(["not a name"]);
		assert.equal(result.code, 1, result.stderr);
		assert.deepEqual(result.lines, [
			`robots: ${CONFIG} needs a list of crawler names`,
			"robots: 1 built pages read, 0 robots metas read, 1 finding",
		]);
		const lawful = check(["SampleBot"]);
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"robots: 1 built pages read, 2 robots metas read, 0 findings",
		);
	});
});
