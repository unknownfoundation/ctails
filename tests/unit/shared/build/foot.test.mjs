// Exercise both paths through the family footer so optional links cannot change its default controls.
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	renderFoot,
	buildFootPresentation,
	renderFootScene,
} from "../../../../src/shared/build/foot.mjs";
import {
	parseHtml,
	listMarkupNodes,
} from "../../../../src/shared/build/html.mjs";

const FOOTER_CLASS_FOOT_PATTERN = /<footer class="foot">/;

const RENDER_FOOT_LINK_NEEDS_HREF_PATTERN =
	/renderFoot: a link needs an href and a word/;

const FOOT_BUILD_PUBLISH_DATE_PATTERN = /foot-build|publish-date|revision/;

const BUILD_SLOT_PATTERN = /build slot/;

const LI_TODAY_PATTERN = /<li>1234567 \(today\)<\/li>/;

const LI_CLASS_FOOT_VERSION_PATTERN =
	/<li class="foot-version" data-label="about\.foot\.version"[^>]*>v1\.0\.0<\/li>\s*<\/ul>/;

const FOOT_VERSION_PATTERN = /foot-version/;

const LI_A11CE55_PATTERN = /<li[^>]*>2026-12-03 · a11ce55<\/li>/;

const LI_A11CE55_EXPRESSION = /<li>a11ce55<\/li>/;

const FOOT_BUILD_PATTERN = /foot-build/;

const LI_PATTERN = /<li>2030-01-03<\/li>/;

const aboutWords = {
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

const LINK_ITEM = /\s*<li class="foot-link-list-item">[\s\S]*?<\/li>/g;

const template = readFileSync(
	new URL("../../../../src/shared/navigation/foot.html", import.meta.url),
	"utf8",
);

const renderFootWithOptions = (options = {}) => {
	const input = {
		template,
		page: "cloudsoup/storage/service/index.html",
		aboutWords,
		used: new Set(),
		scene: renderFootScene("<svg></svg>"),
		newTab: "(opens a new tab)",
		...options,
	};
	return renderFoot({
		...input,
		recordWord: (key) => {
			input.used.add(key);
		},
		presentation: buildFootPresentation(input),
	});
};

const listFootItems = (markup) =>
	[...listMarkupNodes(parseHtml(markup))]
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
			"foot-maker-list-item",
			"foot-link-list-item",
			"foot-link-list-item",
			"foot-about-list-item",
		]);

		const links = [
			...listMarkupNodes(
				parseHtml(renderFootWithOptions({ links: [TERMS, LICENCE] })),
			),
		].filter(
			(node) => node.name === "a" && node.attributes.class === "foot-link",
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
				`<a class="foot-link" href="${TERMS.href}">Terms &amp; &lt;conditions&gt;</a>`,
			),
		);

		const [link] = [...listMarkupNodes(parseHtml(markup))].filter(
			(node) => node.name === "a" && node.attributes.class === "foot-link",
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
		[...listMarkupNodes(parseHtml(markup))].find(
			(node) => node.name === "a" && node.attributes.href === href,
		);
	const findBrandMark = (link) => ({
		svg: link.children.find((child) => child.name === "svg"),
		says: link.children.find(
			(child) => child.attributes?.class === "foot-says",
		),
	});

	it("opens a link that leaves the product in a new tab, with the family’s leaving mark and words", () => {
		const markup = renderFootWithOptions({ links: [externalLink] });
		const link = findLink(markup, externalLink.href);

		assert.equal(link.attributes.target, "_blank");
		assert.ok(link.attributes.rel === "noopener noreferrer");

		const { svg, says } = findBrandMark(link);

		assert.equal(svg.attributes.class, "foot-out");
		assert.equal(says.attributes["data-label"], "common.newTab");
		assert.ok(
			says.children.some((child) => child.text?.includes("(opens a new tab)")),
		);

		const maker = findBrandMark(findLink(markup, aboutWords.foot.makerAddress));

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
			assert.equal(link.attributes.rel, "noopener noreferrer");
			assert.equal(findBrandMark(link).svg.attributes.class, "foot-out");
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
			'&#8288;<svg class="foot-out own-mark" viewBox="0 0 1 1"></svg><span class="foot-says" data-label="common.newTab"> (own words)</span>';
		const markup = renderFootWithOptions({ mark: own, links: [externalLink] });
		const { svg, says } = findBrandMark(findLink(markup, externalLink.href));

		assert.equal(svg.attributes.class, "foot-out own-mark");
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
		assert.equal(none.includes("foot-link"), false);
		assert.ok(none.includes("foot-maker-list-item"));
		assert.ok(none.includes("foot-about-list-item"));
	});

	it("refuses a link with no address or no word, naming it", () => {
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: "", word: TERMS.word }] }),
			new RegExp(RENDER_FOOT_LINK_NEEDS_HREF_PATTERN),
		);
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: TERMS.href }] }),
			new RegExp(RENDER_FOOT_LINK_NEEDS_HREF_PATTERN),
		);
		assert.throws(
			() => renderFootWithOptions({ links: [{ href: TERMS.href, word: 42 }] }),
			new RegExp(RENDER_FOOT_LINK_NEEDS_HREF_PATTERN),
		);
	});

	it("renders a specimen without a build line in a shell with publish values", (test) => {
		const publish = {
			SITE_BUILD_DATE: "publish-date",
			SITE_BUILD_COMMIT: "revision",
		};
		const original = Object.fromEntries(
			Object.keys(publish).map((name) => [name, process.env[name]]),
		);
		test.after(() => {
			for (const [name, value] of Object.entries(original))
				if (value === undefined) delete process.env[name];
				else process.env[name] = value;
		});
		Object.assign(process.env, publish);
		const markup = renderFootWithOptions();

		assert.ok(markup.includes("foot-maker"));
		assert.doesNotMatch(markup, FOOT_BUILD_PUBLISH_DATE_PATTERN);
	});

	it("refuses a footer template whose build slot is missing", () => {
		assert.throws(
			() =>
				renderFootWithOptions({
					template: template.replace("foot-in foot-build", "foot-in"),
					buildDate: "published",
				}),
			new RegExp(BUILD_SLOT_PATTERN),
		);
	});

	it("uses the build line from the footer locale", () => {
		const markup = renderFootWithOptions({
			aboutWords: { foot: { ...aboutWords.foot, build: "{commit} ({date})" } },
			buildDate: "today",
			buildCommit: "1234567890",
		});

		assert.match(markup, LI_TODAY_PATTERN);
	});

	it("closes the row with the site version as v and its number, and leaves no item without a version", () => {
		const stamp = { buildDate: "today", buildCommit: "1234567890" };

		assert.match(
			renderFootWithOptions({ ...stamp, buildVersion: "1.0.0" }),
			LI_CLASS_FOOT_VERSION_PATTERN,
		);
		assert.doesNotMatch(renderFootWithOptions(stamp), FOOT_VERSION_PATTERN);
	});

	it("prints the publish date and short revision together in the footer", () => {
		const markup = renderFootWithOptions({
			buildDate: "2026-12-03",
			buildCommit: "a11ce55d01234567",
		});

		assert.match(markup, LI_A11CE55_PATTERN);
		assert.doesNotMatch(
			renderFootWithOptions({ buildDate: "", buildCommit: "" }),
			FOOT_BUILD_PATTERN,
		);
	});
});

it("reports a footer whose required template piece is absent", (test) => {
	const diagnostics = test.mock.method(process.stderr, "write", () => true);
	for (const text of [
		' class="foot"',
		' class="foot-scene"',
		' class="foot-out"',
		' class="press-control foot-about"',
		' class="foot-link-list-item"',
	]) {
		assert.ok(template.includes(text));
		assert.equal(
			renderFootWithOptions({ template: template.replace(text, "") }),
			"",
		);
	}
	assert.equal(diagnostics.mock.calls.length, 5);
	assert.match(renderFootWithOptions(), FOOTER_CLASS_FOOT_PATTERN);
});

it("prints the available build date or commit when the other is absent", () => {
	assert.match(renderFootWithOptions({ buildDate: "2030-01-03" }), LI_PATTERN);
	assert.match(
		renderFootWithOptions({ buildCommit: "a11ce55d01234567" }),
		LI_A11CE55_EXPRESSION,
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
