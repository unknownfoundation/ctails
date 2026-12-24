// Exercise both paths through the family footer so optional links cannot change its default controls.
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import { readCheckoutAsSourceValues } from "../../../../scripts/shared/testing/fixtures/checkout-source-values.mjs";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	renderFoot,
	renderFootScene,
} from "../../../../src/shared/build/foot.mjs";
import { parse, listMarkupNodes } from "../../../../src/shared/build/html.mjs";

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
	word: "Terms & <conditions>",
};
const LICENCE = {
	href: "../../licence/index.html",
	word: "Licence",
};
const LINK_ITEM = /\s*<li class="ft-link-li">[\s\S]*?<\/li>/g;

const template = readFileSync(
	new URL("../../../../src/shared/navigation/foot.html", import.meta.url),
	"utf8",
);

const renderFootWithOptions = (options = {}) =>
	renderFoot({
		template,
		page: "cloudsoup/storage/service/index.html",
		ABOUT,
		used: new Set(),
		scene: renderFootScene("<svg></svg>"),
		newTab: "(opens a new tab)",
		...options,
	});
const listFootItems = (markup) =>
	[...listMarkupNodes(parse(markup))]
		.filter((node) => node.name === "li")
		.map((node) => node.attributes.class ?? node.attributes["data-label"]);

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("foot", () => {
	it("sets each link of the product in its own item, between the maker’s link and About this page, in the order given", () => {
		const items = listFootItems(
			renderFootWithOptions({ links: [TERMS, LICENCE] }),
		);

		assert.deepEqual(items, [
			"about.foot.lines.0",
			"about.foot.lines.1",
			"ft-maker-li",
			"ft-link-li",
			"ft-link-li",
			"ft-about-li",
		]);

		const links = [
			...listMarkupNodes(
				parse(renderFootWithOptions({ links: [TERMS, LICENCE] })),
			),
		].filter(
			(node) => node.name === "a" && node.attributes.class === "ft-link",
		);

		assert.deepEqual(
			links.map((link) => link.attributes.href),
			[TERMS.href, LICENCE.href],
		);
	});

	it("escapes the raw link text and opens it in the same tab without a leaving mark", () => {
		const markup = renderFootWithOptions({ links: [TERMS] });

		assert.ok(
			markup.includes(
				`<a class="ft-link" href="${TERMS.href}">Terms &amp; &lt;conditions&gt;</a>`,
			),
		);

		const [link] = [...listMarkupNodes(parse(markup))].filter(
			(node) => node.name === "a" && node.attributes.class === "ft-link",
		);

		assert.equal(link.attributes.target, undefined);
		assert.equal(
			link.children.some((child) => child.name === "svg"),
			false,
		);
	});

	const externalLink = {
		href: "https://outside.example/page",
		word: "Licence",
	};
	const findLink = (markup, href) =>
		[...listMarkupNodes(parse(markup))].find(
			(node) => node.name === "a" && node.attributes.href === href,
		);
	const findBrandMark = (link) => ({
		svg: link.children.find((child) => child.name === "svg"),
		says: link.children.find((child) => child.attributes?.class === "ft-says"),
	});

	it("opens a link that leaves the product in a new tab, with the family’s leaving mark and words", () => {
		const markup = renderFootWithOptions({ links: [externalLink] });
		const link = findLink(markup, externalLink.href);

		assert.equal(link.attributes.target, "_blank");
		assert.ok(link.attributes.rel.split(" ").includes("noopener"));

		const { svg, says } = findBrandMark(link);

		assert.equal(svg.attributes.class, "ft-out");
		assert.equal(says.attributes["data-label"], "common.newTab");
		assert.ok(
			says.children.some((child) => child.text?.includes("(opens a new tab)")),
		);

		const maker = findBrandMark(findLink(markup, ABOUT.foot.makerAddress));

		assert.deepEqual(
			svg.children.map((child) => child.attributes.d),
			maker.svg.children.map((child) => child.attributes.d),
		);
	});

	it("keeps a link inside the product in the same tab beside one that leaves, and gives it no mark", () => {
		const markup = renderFootWithOptions({ links: [TERMS, externalLink] });
		const inside = findLink(markup, TERMS.href);

		assert.equal(inside.attributes.target, undefined);
		assert.equal(inside.attributes.rel, undefined);
		assert.equal(
			inside.children.some((child) => child.name === "svg"),
			false,
		);
		assert.equal(
			findLink(markup, externalLink.href).attributes.target,
			"_blank",
		);
	});

	for (const href of [
		"../../../cloudballoon/index.html",
		"//outside.example/guide",
		"/cloudsunset/index.html",
	]) {
		it(`opens ${href} in a new tab with a leaving mark`, () => {
			const link = findLink(
				renderFootWithOptions({ links: [{ href, word: TERMS.word }] }),
				href,
			);

			assert.equal(link.attributes.target, "_blank");
			assert.equal(link.attributes.rel, "noopener");
			assert.equal(findBrandMark(link).svg.attributes.class, "ft-out");
		});
	}

	it("keeps an in-product root address and a fragment in the same tab", () => {
		const addresses = ["/cloudsoup/storage/index.html", "#terms"];
		const markup = renderFootWithOptions({
			links: addresses.map((href) => ({ href, word: TERMS.word })),
		});

		for (const href of addresses) {
			const link = findLink(markup, href);
			assert.equal(link.attributes.target, undefined);
			assert.equal(findBrandMark(link).svg, undefined);
		}
	});

	it("uses the product’s own leaving mark and its own words for a link that leaves, as for the maker’s", () => {
		const own =
			'&#8288;<svg class="ft-out own-mark" viewBox="0 0 1 1"></svg><span class="ft-says" data-label="common.newTab"> (own words)</span>';
		const markup = renderFootWithOptions({ mark: own, links: [externalLink] });
		const { svg, says } = findBrandMark(findLink(markup, externalLink.href));

		assert.equal(svg.attributes.class, "ft-out own-mark");
		assert.ok(
			says.children.some((child) => child.text?.includes("(own words)")),
		);
	});

	it("escapes the address of a link", () => {
		const markup = renderFootWithOptions({
			links: [{ href: '../a.html?x=1&y="2"', word: TERMS.word }],
		});

		assert.ok(markup.includes('href="../a.html?x=1&amp;y=&quot;2&quot;"'));
	});

	it("gives a product that sets no link the same bytes as one that sets an empty list, and as the foot with the links taken out", () => {
		const none = renderFootWithOptions();

		assert.equal(renderFootWithOptions({ links: [] }), none);
		assert.equal(
			renderFootWithOptions({ links: [TERMS, LICENCE] }).replace(LINK_ITEM, ""),
			none,
		);
		assert.equal(none.includes("ft-link"), false);
		assert.ok(none.includes("ft-maker-li"));
		assert.ok(none.includes("ft-about-li"));
	});

	it("refuses a link with no address or no word, naming it", () => {
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: "", word: TERMS.word }] }),
			/renderFoot: a link needs an href and a word/,
		);
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: TERMS.href }] }),
			/renderFoot: a link needs an href and a word/,
		);
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: TERMS.href, word: 42 }] }),
			/renderFoot: a link needs an href and a word/,
		);
	});

	it("renders a specimen without a build line in a shell with publish values", async (t) => {
		t.after(readCheckoutAsSourceValues(t));
		const publish = {
			SITE_BUILD_DATE: "publish-date",
			SITE_BUILD_COMMIT: "revision",
		};
		const original = Object.fromEntries(
			Object.keys(publish).map((name) => [name, process.env[name]]),
		);
		t.after(() => {
			for (const [name, value] of Object.entries(original))
				if (value === undefined) delete process.env[name];
				else process.env[name] = value;
		});
		Object.assign(process.env, publish);
		const { renderFoot: specimenFoot } = await import(
			"../../../../src/cloudballoon/features/foot/foot-view.mjs"
		);
		const markup = specimenFoot(undefined, PAGE_ASSETS.foot);

		assert.ok(markup.includes("ft-maker"));
		assert.doesNotMatch(markup, /ft-build|publish-date|revision/);
	});

	it("refuses a footer template whose build slot is missing", () => {
		assert.throws(
			() =>
				renderFootWithOptions({
					template: template.replace("ft-in ft-build", "ft-in"),
					buildDate: "published",
				}),
			/build slot/,
		);
	});

	it("uses the build line from the footer locale", () => {
		const markup = renderFootWithOptions({
			ABOUT: { foot: { ...ABOUT.foot, build: "{commit} ({date})" } },
			buildDate: "today",
			buildCommit: "1234567890",
		});

		assert.match(markup, /<li>1234567 \(today\)<\/li>/);
	});

	it("closes the row with the site version as v and its number, and leaves no item without a version", () => {
		const stamp = { buildDate: "today", buildCommit: "1234567890" };

		assert.match(
			renderFootWithOptions({ ...stamp, buildVersion: "1.0.0" }),
			/<li class="ft-version" data-label="about\.foot\.version"[^>]*>v1\.0\.0<\/li>\s*<\/ul>/,
		);
		assert.doesNotMatch(renderFootWithOptions(stamp), /ft-version/);
	});

	it("prints the publish date and short revision together in the footer", () => {
		const markup = renderFootWithOptions({
			buildDate: "2026-12-03",
			buildCommit: "a11ce55d01234567",
		});

		assert.match(markup, /<li[^>]*>2026-12-03 · a11ce55<\/li>/);
		assert.doesNotMatch(
			renderFootWithOptions({ buildDate: "", buildCommit: "" }),
			/ft-build/,
		);
	});
});

it("reports a footer whose required template piece is absent", (test) => {
	const diagnostics = test.mock.method(console, "error", () => {});
	for (const text of [
		' class="ft"',
		' class="ft-scene"',
		' class="ft-out"',
		' class="press-control ft-about"',
		' class="ft-link-li"',
	]) {
		assert.ok(template.includes(text));
		assert.equal(
			renderFootWithOptions({ template: template.replace(text, "") }),
			"",
		);
	}
	assert.equal(diagnostics.mock.calls.length, 5);
	assert.match(renderFootWithOptions(), /<footer class="ft">/);
});

it("prints the available build date or commit when the other is absent", () => {
	assert.match(
		renderFootWithOptions({ buildDate: "2030-01-03" }),
		/<li>2030-01-03<\/li>/,
	);
	assert.match(
		renderFootWithOptions({ buildCommit: "a11ce55d01234567" }),
		/<li>a11ce55<\/li>/,
	);
});

it("records the used footer words for the page’s locale check", () => {
	const used = new Set();
	renderFootWithOptions({ used, buildVersion: "1.0.0" });

	assert.deepEqual(
		used,
		new Set([
			"about.foot.button",
			"about.foot.lines.0",
			"about.foot.lines.1",
			"about.foot.lines.2",
			"about.foot.version",
		]),
	);
});
