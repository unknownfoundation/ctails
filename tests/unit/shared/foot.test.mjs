// The family's foot: a product may set its own links into the row, between the maker's link and "About this page"; a
// product that sets none gets the family's foot as it always was.
import { resolveSourceUrl } from "../../lib/roots.mjs";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { foot, sceneOf } from "../../../scripts/build/foot.mjs";
import { parse, walk } from "../../../scripts/check/html.mjs";

const ABOUT = {
	foot: {
		build: "{date} · {commit}",
		version: "v{version}",
		button: "About this page",
		lines: ["Unofficial", "No cookies", "Made by makers"],
		makerAddress: "https://maker.example/",
	},
};
const TERMS = {
	href: "../../terms/index.html#tg-storage",
	word: '<span data-label="credits.terms">Terms</span>',
};
const LICENCE = {
	href: "../../licence/index.html",
	word: '<span data-label="credits.licence">Licence</span>',
};
const LINK_ITEM = /\s*<li class="ft-link-li">[\s\S]*?<\/li>/g;

const footWith = (options = {}) =>
	foot({
		page: "cloudsoup/storage/service/index.html",
		ABOUT,
		used: new Set(),
		scene: sceneOf("<svg></svg>"),
		newTab: "(opens a new tab)",
		...options,
	});
const itemsOf = (markup) =>
	[...walk(parse(markup))]
		.filter((node) => node.name === "li")
		.map((node) => node.attributes.class ?? node.attributes["data-label"]);

describe("foot", () => {
	it("sets each link of the product in its own item, between the maker’s link and About this page, in the order given", () => {
		const items = itemsOf(footWith({ links: [TERMS, LICENCE] }));
		assert.deepEqual(items, [
			"about.foot.lines.0",
			"about.foot.lines.1",
			"ft-maker-li",
			"ft-link-li",
			"ft-link-li",
			"ft-about-li",
		]);
		const links = [
			...walk(parse(footWith({ links: [TERMS, LICENCE] }))),
		].filter(
			(node) => node.name === "a" && node.attributes.class === "ft-link",
		);
		assert.deepEqual(
			links.map((link) => link.attributes.href),
			[TERMS.href, LICENCE.href],
		);
	});

	it("writes the link as the word given, opening in the same tab, with no leaving mark", () => {
		const markup = footWith({ links: [TERMS] });
		assert.ok(
			markup.includes(
				`<a class="ft-link" href="${TERMS.href}">${TERMS.word}</a>`,
			),
		);
		const [link] = [...walk(parse(markup))].filter(
			(node) => node.name === "a" && node.attributes.class === "ft-link",
		);
		assert.equal(link.attributes.target, undefined);
		assert.equal(
			link.children.some((child) => child.name === "svg"),
			false,
		);
	});

	const OUTSIDE = {
		href: "https://outside.example/page",
		word: '<span data-label="credits.licence">Licence</span>',
	};
	const linkOf = (markup, href) =>
		[...walk(parse(markup))].find(
			(node) => node.name === "a" && node.attributes.href === href,
		);
	const markOf = (link) => ({
		svg: link.children.find((child) => child.name === "svg"),
		says: link.children.find((child) => child.attributes?.class === "ft-says"),
	});

	it("opens a link that leaves the product in a new tab, with the family’s leaving mark and words", () => {
		const markup = footWith({ links: [OUTSIDE] });
		const link = linkOf(markup, OUTSIDE.href);
		assert.equal(link.attributes.target, "_blank");
		assert.ok(link.attributes.rel.split(" ").includes("noopener"));
		const { svg, says } = markOf(link);
		assert.equal(svg.attributes.class, "ft-out");
		assert.equal(says.attributes["data-label"], "common.newTab");
		assert.ok(
			says.children.some((child) => child.text?.includes("(opens a new tab)")),
		);
		// the mark is the maker's own, not a second one
		const maker = markOf(linkOf(markup, ABOUT.foot.makerAddress));
		assert.deepEqual(
			svg.children.map((child) => child.attributes.d),
			maker.svg.children.map((child) => child.attributes.d),
		);
	});

	it("keeps a link inside the product in the same tab beside one that leaves, and gives it no mark", () => {
		const markup = footWith({ links: [TERMS, OUTSIDE] });
		const inside = linkOf(markup, TERMS.href);
		assert.equal(inside.attributes.target, undefined);
		assert.equal(inside.attributes.rel, undefined);
		assert.equal(
			inside.children.some((child) => child.name === "svg"),
			false,
		);
		assert.equal(linkOf(markup, OUTSIDE.href).attributes.target, "_blank");
	});

	for (const href of [
		"../../../cloudballoon/index.html",
		"//outside.example/guide",
		"/cloudsunset/index.html",
	]) {
		it(`opens ${href} in a new tab with a leaving mark`, () => {
			const link = linkOf(
				footWith({ links: [{ href, word: TERMS.word }] }),
				href,
			);
			assert.equal(link.attributes.target, "_blank");
			assert.equal(link.attributes.rel, "noopener");
			assert.equal(markOf(link).svg.attributes.class, "ft-out");
		});
	}

	it("keeps an in-product root address and a fragment in the same tab", () => {
		const addresses = ["/cloudsoup/storage/index.html", "#terms"];
		const markup = footWith({
			links: addresses.map((href) => ({ href, word: TERMS.word })),
		});
		for (const href of addresses) {
			const link = linkOf(markup, href);
			assert.equal(link.attributes.target, undefined);
			assert.equal(markOf(link).svg, undefined);
		}
	});

	it("uses the product’s own leaving mark and its own words for a link that leaves, as for the maker’s", () => {
		const own =
			'&#8288;<svg class="ft-out own-mark" viewBox="0 0 1 1"></svg><span class="ft-says" data-label="common.newTab"> (own words)</span>';
		const markup = footWith({ mark: own, links: [OUTSIDE] });
		const { svg, says } = markOf(linkOf(markup, OUTSIDE.href));
		assert.equal(svg.attributes.class, "ft-out own-mark");
		assert.ok(
			says.children.some((child) => child.text?.includes("(own words)")),
		);
	});

	it("escapes the address of a link", () => {
		const markup = footWith({
			links: [{ href: '../a.html?x=1&y="2"', word: TERMS.word }],
		});
		assert.ok(markup.includes('href="../a.html?x=1&amp;y=&quot;2&quot;"'));
	});

	it("gives a product that sets no link the same bytes as one that sets an empty list, and as the foot with the links taken out", () => {
		const none = footWith();
		assert.equal(footWith({ links: [] }), none);
		assert.equal(
			footWith({ links: [TERMS, LICENCE] }).replace(LINK_ITEM, ""),
			none,
		);
		assert.equal(none.includes("ft-link"), false);
		assert.ok(none.includes("ft-maker-li"));
		assert.ok(none.includes("ft-about-li"));
	});

	it("refuses a link with no address or no word, naming it", () => {
		assert.throws(
			() => footWith({ links: [{ href: "", word: TERMS.word }] }),
			/foot: a link needs an href and a word/,
		);
		assert.throws(
			() => footWith({ links: [{ href: TERMS.href }] }),
			/foot: a link needs an href and a word/,
		);
	});

	it("renders a specimen without a build line in a shell with publish values", () => {
		const renderer = resolveSourceUrl(
			"src/cloudballoon/features/foot/foot-view.mjs",
		);
		const markup = execFileSync(
			process.execPath,
			[
				"--input-type=module",
				"-e",
				`import { renderFoot as foot } from ${JSON.stringify(renderer.href)}; process.stdout.write(foot());`,
			],
			{
				encoding: "utf8",
				env: {
					...process.env,
					SITE_BUILD_DATE: "publish-date",
					SITE_BUILD_COMMIT: "revision",
				},
			},
		);
		assert.ok(markup.includes("ft-maker"));
		assert.doesNotMatch(markup, /ft-build|publish-date|revision/);
	});

	it("refuses a footer template whose build slot is missing", () => {
		const template = readFileSync(
			resolveSourceUrl("src/shared/views/navigation/foot.html"),
			"utf8",
		);
		assert.throws(
			() =>
				footWith({
					template: template.replace("ft-in ft-build", "ft-in"),
					buildDate: "published",
				}),
			/build slot/,
		);
	});

	it("uses the build line from the footer locale", () => {
		const markup = footWith({
			ABOUT: { foot: { ...ABOUT.foot, build: "{commit} ({date})" } },
			buildDate: "today",
			buildCommit: "1234567890",
		});
		assert.match(markup, /<li>1234567 \(today\)<\/li>/);
	});

	it("closes the row with the site version as v and its number, and leaves no item without a version", () => {
		const stamp = { buildDate: "today", buildCommit: "1234567890" };
		assert.match(
			footWith({ ...stamp, buildVersion: "1.0.0" }),
			/<li class="ft-version" data-label="about\.foot\.version"[^>]*>v1\.0\.0<\/li>\s*<\/ul>/,
		);
		assert.doesNotMatch(footWith(stamp), /ft-version/);
	});

	it("prints the publish date and short revision together in the footer", () => {
		const markup = footWith({
			buildDate: "2026-12-03",
			buildCommit: "a11ce55d01234567",
		});
		assert.match(markup, /<li[^>]*>2026-12-03 · a11ce55<\/li>/);
		assert.doesNotMatch(
			footWith({ buildDate: "", buildCommit: "" }),
			/ft-build/,
		);
	});
});
