// Hold the built register to the family source, control and reading contracts.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readSourceRecord } from "../../../src/shared/build/source-record.mjs";
import { GROUP_AHEAD as STATE_AHEAD } from "../../../src/cloudsunset/consts/register-vocabulary.mjs";
import { resolveSourcePageAddress } from "../../../src/shared/sources/source-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import { renderEntryCard as renderCard } from "../../../src/cloudsunset/pages/render-entry-card.mjs";
const app = new URL("../../../src/cloudsunset/", import.meta.url);
const read = (path) =>
	readFileSync(resolveSourceUrl(new URL(path, app)), "utf8");
const elements = (node) =>
	[...listMarkupNodes(node)].filter((child) => child.type === "element");
const html = read("../../dist/cloudsunset/index.html");
const page = parse(html);
const css = read("../../dist/cloudsunset/cloudsunset.css");
const all = elements(page);
const byId = (id) => all.find((node) => node.attributes.id === id);
const links = (node) =>
	elements(node).filter(
		(child) =>
			child.name === "a" && !Object.hasOwn(child.attributes, "data-web-search"),
	);
const label = (node) =>
	node.children.find((child) => child.attributes?.["data-label"])?.attributes[
		"data-label"
	];
const records = ["entries", "versions", "renames"].flatMap((name) =>
	JSON.parse(read("../../data/cloudsunset/register/" + name + ".json")),
);
// The links an entry may hold, in the one order of every entry: the card, the page its fact stands on, what supports it,
// the guide, the announcement it is sourced from, and further reading last; each under the name of what its page is.
const LINKS = [
	{ field: "card", key: "source.cloudSoup", name: "Cloud Soup" },
	{ field: "page", key: "source.awsPage", name: "AWS page" },
	{
		field: "listed_on",
		key: "source.lifecycleList",
		name: "AWS lifecycle list",
	},
	{
		field: "support_page",
		key: "source.supportPolicyOrSchedule",
		name: "AWS support policy or schedule",
	},
	{ field: "guide", key: "source.migrationGuide", name: "Migration guide" },
	{
		field: "announcement",
		key: "source.awsAnnouncement",
		name: "AWS announcement",
	},
	{
		field: "related_announcement",
		key: "source.furtherReading",
		name: "Further reading",
	},
];
// the page the fact stands on is named by its role, whichever list or policy it is
const PAGE_BY_ROLE = {
	documentation: { key: "source.awsPage", name: "AWS page" },
	"lifecycle-list": { key: "source.lifecycleList", name: "AWS lifecycle list" },
	support: { key: "source.supportPage", name: "AWS support page" },
};
const READ_DAY = /AWS announcement read on/;
// the links an entry must show, by the rule: [address, key, name] in order, an address shown once under its first name
function linksByTheRule({ card, record }) {
	const held = { ...record, card };
	const shown = [];
	for (const link of LINKS) {
		const address =
			held[link.field] && resolveSourcePageAddress(held[link.field]);
		if (!address || shown.some(([seen]) => seen === address)) continue;
		const { key, name } =
			link.field === "page"
				? PAGE_BY_ROLE[record.page_role ?? "documentation"]
				: link;
		shown.push([address, key, name]);
	}
	return shown;
}
describe("Cloud Sunset family adoption", () => {
	it("preserves every distinct record evidence destination exactly once as a named family chip", () => {
		assert.ok(records.length > 0);
		for (const item of records) {
			const { id, record, card } = item;
			const expected = new Set(
				[
					card,
					record.page,
					record.listed_on,
					record.support_page,
					record.guide,
					record.announcement,
					record.related_announcement,
				]
					.filter(Boolean)
					.map(resolveSourcePageAddress),
			);
			const actual = links(byId(id + "-card"));
			assert.equal(actual.length, expected.size, id);
			assert.deepEqual(
				new Set(actual.map((node) => node.attributes.href)),
				expected,
				id,
			);
			for (const node of actual) {
				assert.equal(node.attributes.class, "source-link", id);
				assert.equal(node.attributes.target, "_blank", id);
				assert.equal(node.attributes.rel, "noopener", id);
				assert.ok(
					node.attributes["aria-label"].endsWith("(opens a new tab)"),
					id,
				);
				assert.ok(
					node.children.some((child) => child.name === "svg"),
					id,
				);
				assert.match(
					node.attributes["data-field-aria"],
					/\.(?:name|old_name)$/,
					id,
				);
			}
		}
	});
	it("names every link of every entry for what its page is, in the one order, each address once", () => {
		for (const item of records) {
			const { id } = item;
			const entry = byId(id + "-card");
			const citations = links(entry);
			const expected = linksByTheRule(item);
			assert.deepEqual(
				citations.map((node) => [
					node.attributes.href,
					label(node),
					readTextContent(node),
				]),
				expected,
				id,
			);
			const group = elements(entry).find(
				(node) => node.attributes.class === "source-links",
			);
			if (citations.length) assert.deepEqual(links(group), citations, id);
			assert.doesNotMatch(
				elements(entry)
					.map((node) => node.name)
					.join(" "),
				/\b(?:q|blockquote)\b/,
				id,
			);
		}
	});

	it("shows no two links of one name in an entry and no address twice, over every entry", () => {
		let shown = 0,
			withSeveral = 0;
		for (const { id } of records) {
			const citations = links(byId(id + "-card"));
			const names = citations.map(readTextContent);
			assert.deepEqual(
				[...new Set(names)],
				names,
				`${id} repeats a link name: ${names.join(" | ")}`,
			);
			const addresses = citations.map((node) => node.attributes.href);
			assert.deepEqual(
				[...new Set(addresses)],
				addresses,
				`${id} links one place twice`,
			);
			shown += citations.length;
			if (citations.length > 2) withSeveral++;
		}
		assert.ok(
			shown > 0 && withSeveral > 0,
			"no entry with several links was examined",
		);
	});

	it("marks the announcement an entry stands on and no other link, and the day it was read beside that one only", () => {
		let marked = 0,
			further = 0;
		for (const { id, ref, record } of records) {
			const entry = byId(id + "-card");
			const citations = links(entry);
			const provenance = citations.filter(
				(node) => node.attributes["data-stands-on"],
			);
			assert.deepEqual(
				provenance.map((node) => node.attributes.href),
				record.stands_on === "announcement"
					? [resolveSourcePageAddress(record.announcement)]
					: [],
				id,
			);
			const days = elements(entry).filter(
				(node) =>
					node.attributes["data-field"] === ref + ".announcement_read_on",
			);
			assert.deepEqual(
				days.map((node) => node.attributes.datetime),
				record.announcement_read_on ? [record.announcement_read_on] : [],
				id,
			);
			marked += provenance.length;
			if (record.related_announcement) {
				further++;
				if (!record.announcement)
					assert.doesNotMatch(readTextContent(entry), READ_DAY, id);
				const reading = citations.find(
					(node) =>
						node.attributes.href ===
						resolveSourcePageAddress(record.related_announcement),
				);
				assert.equal(reading.attributes["data-stands-on"], undefined, id);
				assert.equal(readTextContent(reading), "Further reading", id);
			}
		}
		assert.ok(
			marked > 0 && further > 0,
			"no entry with a source announcement and none with further reading was examined",
		);
	});

	describe("the links of an entry that holds any of the addresses", () => {
		const ADDRESSES = {
			card: "https://soup.example/card",
			page: "https://docs.example/page",
			listed_on: "https://docs.example/lifecycle-list",
			support_page: "https://docs.example/support",
			guide: "https://docs.example/guide",
			announcement: "https://news.example/post",
			related_announcement: "https://news.example/related",
		};
		// an entry of made-up addresses: the given ones filled, every other left empty
		function madeUpEntry({
			stands_on = "page",
			page_role = "documentation",
			announcement_read_on = null,
			...held
		}) {
			const record = {
				name: "Amazon Madeup",
				category: null,
				scope: "service",
				summary: null,
				stands_on,
				page_role,
				replacement_status: "not-recorded",
				replacement: null,
				key_day: null,
				key_day_kind: "ends",
				announced: null,
				closed_to_new: null,
				ends: null,
				page: null,
				guide: null,
				listed_on: null,
				support_page: null,
				announcement: null,
				related_announcement: null,
				announcement_read_on,
			};
			for (const field of Object.keys(held))
				if (field !== "card") record[field] = ADDRESSES[field];
			return {
				id: "madeup",
				ref: "cloudsunset/register#retirements[id=madeup]",
				kind: "entry",
				card: held.card ? ADDRESSES.card : null,
				note: null,
				record,
			};
		}
		const anchorsOf = (entry) => links(parse(renderCard(entry, STATE_AHEAD)));
		const namesOf = (entry) => anchorsOf(entry).map(readTextContent);

		it("names a page by its role: a documentation page, a lifecycle list, a support page", () => {
			assert.deepEqual(
				namesOf(madeUpEntry({ page: true, page_role: "documentation" })),
				["AWS page"],
			);
			assert.deepEqual(
				namesOf(madeUpEntry({ page: true, page_role: "lifecycle-list" })),
				["AWS lifecycle list"],
			);
			assert.deepEqual(
				namesOf(madeUpEntry({ page: true, page_role: "support" })),
				["AWS support page"],
			);
		});

		it("refuses a page of a role the register does not hold", () => {
			assert.throws(
				() => renderCard(madeUpEntry({ page: true, page_role: "blog" })),
				/page_role blog/,
			);
		});

		it("names the support policy or schedule that supports a fact apart from a primary page that is itself a support page", () => {
			assert.deepEqual(
				namesOf(
					madeUpEntry({ page: true, page_role: "support", support_page: true }),
				),
				["AWS support page", "AWS support policy or schedule"],
			);
		});

		it("lists the page, then what supports it, the guide, the source announcement and further reading last", () => {
			assert.deepEqual(
				namesOf(
					madeUpEntry({
						card: true,
						page: true,
						listed_on: true,
						support_page: true,
						guide: true,
						announcement: true,
						related_announcement: true,
					}),
				),
				[
					"Cloud Soup",
					"AWS page",
					"AWS lifecycle list",
					"AWS support policy or schedule",
					"Migration guide",
					"AWS announcement",
					"Further reading",
				],
			);
		});

		it("lists an announcement an entry stands on in the same place as any other source announcement", () => {
			assert.deepEqual(
				namesOf(
					madeUpEntry({
						stands_on: "announcement",
						card: true,
						announcement: true,
						guide: true,
						related_announcement: true,
					}),
				),
				[
					"Cloud Soup",
					"Migration guide",
					"AWS announcement",
					"Further reading",
				],
			);
		});

		it("shows an address that two fields hold once, under the name of the first", () => {
			const entry = madeUpEntry({ card: true, page: true });
			entry.record.listed_on = ADDRESSES.page;
			assert.deepEqual(namesOf(entry), ["Cloud Soup", "AWS page"]);
		});

		it("refuses an entry whose two different pages would carry one name", () => {
			const entry = madeUpEntry({
				page: true,
				page_role: "lifecycle-list",
				listed_on: true,
			});
			assert.throws(
				() => renderCard(entry, STATE_AHEAD),
				/madeup: two links carry the word source.lifecycleList/,
			);
		});

		it("keeps every address, and lists every combination of them in the one order, each under its own name", () => {
			const fields = Object.keys(ADDRESSES);
			const combinations = [];
			for (let bits = 0; bits < 2 ** fields.length; bits++)
				combinations.push(fields.filter((_, at) => bits & (1 << at)));
			assert.equal(combinations.length, 128);
			for (const held of combinations) {
				const entry = madeUpEntry(
					Object.fromEntries(held.map((field) => [field, true])),
				);
				const anchors = anchorsOf(entry);
				assert.deepEqual(
					anchors.map(readTextContent),
					LINKS.filter(({ field }) => held.includes(field)).map(
						({ name }) => name,
					),
					held.join(),
				);
				assert.deepEqual(
					anchors.map((node) => node.attributes.href),
					LINKS.filter(({ field }) => held.includes(field)).map(
						({ field }) => ADDRESSES[field],
					),
					held.join(),
				);
			}
		});

		it("shows the day a person read the source announcement beside it, said as now, and nowhere else", () => {
			const day = "2026-11-21";
			const withDay = parse(
				renderCard(
					madeUpEntry({
						stands_on: "announcement",
						announcement: true,
						related_announcement: true,
						announcement_read_on: day,
					}),
					STATE_AHEAD,
				),
			);
			const days = elements(withDay).filter(
				(node) =>
					node.attributes["data-field"] ===
					"cloudsunset/register#retirements[id=madeup].announcement_read_on",
			);
			assert.equal(days.length, 1);
			assert.equal(days[0].attributes.datetime, day);
			assert.match(
				readTextContent(days[0].parent),
				/AWS announcement read on 21 Nov 2026/,
			);
			assert.equal(
				label(links(days[0].parent.parent)[0]),
				"source.awsAnnouncement",
			);
			assert.equal(
				readTextContent(withDay).match(/AWS announcement read on/g).length,
				1,
			);
		});

		it("shows no read day and no sign of confirmation on a source announcement nobody has read yet", () => {
			const unread = parse(
				renderCard(
					madeUpEntry({
						stands_on: "nothing-yet",
						announcement: true,
						related_announcement: true,
					}),
					STATE_AHEAD,
				),
			);
			assert.deepEqual(links(unread).map(readTextContent), [
				"AWS announcement",
				"Further reading",
			]);
			assert.doesNotMatch(readTextContent(unread), READ_DAY);
			assert.deepEqual(
				links(unread).filter((node) => node.attributes["data-stands-on"]),
				[],
			);
		});

		it("shows no read day and no sign of a source on further reading, though the record holds a day", () => {
			const reading = parse(
				renderCard(
					madeUpEntry({
						stands_on: "nothing-yet",
						related_announcement: true,
						announcement_read_on: "2026-11-21",
					}),
					STATE_AHEAD,
				),
			);
			assert.deepEqual(links(reading).map(readTextContent), [
				"Further reading",
			]);
			assert.doesNotMatch(readTextContent(reading), READ_DAY);
			assert.deepEqual(
				links(reading).filter((node) => node.attributes["data-stands-on"]),
				[],
			);
		});
	});

	it("holds a read day for every entry that stands on an announcement and for no other", () => {
		const standing = records.filter(
			({ record }) => record.stands_on === "announcement",
		);
		assert.ok(standing.length > 0);
		for (const { id, record } of records) {
			const holdsDay = record.announcement_read_on != null;
			assert.equal(holdsDay, record.stands_on === "announcement", id);
			if (holdsDay)
				assert.match(record.announcement_read_on, /^\d{4}-\d{2}-\d{2}$/, id);
		}
	});

	it("publishes the family reading sheet, its sections and checked AWS credits before scripts run", () => {
		const about = byId("about");
		assert.match(about.attributes.class, /\bdialog-sheet-reading\b/);
		assert.ok("open" in about.attributes);
		assert.equal(byId(about.attributes["aria-labelledby"]).name, "h2");
		const sections = elements(about).filter((node) => node.name === "section");
		assert.deepEqual(
			sections.map((node) => node.attributes["data-part"]),
			["what", "facts", "privacy", "unofficial", "licences", "maker"],
		);
		assert.ok(
			sections.every(
				(node) => byId(node.attributes["aria-labelledby"])?.name === "h3",
			),
		);
		const credits = links(about).filter((node) =>
			/(?:^|\.)(?:aws\.amazon\.com|amazonaws\.com)$/.test(
				new URL(node.attributes.href).hostname,
			),
		);
		assert.ok(credits.length > 5);
		assert.ok(credits.every((node) => node.attributes.class === "source-link"));
		assert.equal(
			elements(about).find((node) => node.attributes["data-do"] === "close")
				?.name,
			"button",
		);
		assert.doesNotMatch(
			readTextContent(about),
			/Each product lists the fonts|The passages this page quotes/i,
		);
		const licence = elements(about).find(
			(node) => node.attributes["data-notice"] === "text-licence",
		);
		assert.match(
			readTextContent(licence),
			/AWS publishes its documentation under/i,
		);
	});

	it("leaves the date range named and described by the line that says the sun can be moved, and removes the duplicate empty message", () => {
		const dial = byId("when");
		assert.equal(
			readTextContent(byId(dial.attributes["aria-labelledby"])),
			"Date",
		);
		assert.ok(dial.attributes["aria-valuetext"]);
		assert.equal(
			readTextContent(byId(dial.attributes["aria-describedby"])),
			"Drag the sun to another day. Arrow keys work too.",
		);
		assert.ok(readTextContent(page).includes("Day shown"));
		const caption = all.find((node) => node.attributes.class === "dial-label");
		assert.equal(caption?.name, "label");
		assert.equal(caption.attributes.for, dial.attributes.id);
		assert.ok(elements(caption).some((node) => node.name === "time"));
		assert.doesNotMatch(readTextContent(page), /Nothing here yet/);
		for (const id of ["back", "find-empty"]) {
			assert.ok(
				elements(byId(id)).some(
					(node) =>
						node.name === "button" &&
						node.children.some((child) => child.name === "span"),
				),
			);
		}
	});

	it("uses the family wrapping and spacing roles for the finder and dated lists", () => {
		const classes = (name) =>
			all.filter((node) => node.attributes.class?.split(/\s+/).includes(name));
		assert.equal(classes("ends-bar").length, 1);
		assert.equal(classes("next-list").length, 1);
		assert.deepEqual(links(byId("finder")), []);
		assert.equal(byId("q").name, "input");
		assert.match(css, /\.find input\s*\{[^}]*border-radius:\s*var\(--r-1\)/);
		assert.match(css, /\.ends-bar\s*\{[^}]*gap:\s*var\(--list-gap\)/);
		assert.match(css, /\.next-list\s*\{[^}]*gap:\s*var\(--list-gap\)/);
		assert.doesNotMatch(css, /\.next-list\s*\{[^}]*grid-template-rows/);
	});

	it("takes shared colour and hidden text roles from the family", () => {
		const palette = readSourceRecord(read("styles/tokens.mjs"));
		const shared = new Set([
			"--ground",
			"--surface",
			"--ink",
			"--ink-soft",
			"--link",
			"--focus",
		]);
		const names = palette.items
			.flatMap(({ tokens }) => tokens ?? [])
			.map(({ name }) => name);
		assert.deepEqual(
			names.filter((name) => shared.has(name)),
			[],
		);
		assert.ok(
			all.some(
				(node) => node.attributes.class === "visually-hidden copy-spaces",
			),
		);
		assert.equal(css.match(/[{},]\.visually-hidden(?=[{,])/g)?.length, 1);
		assert.doesNotMatch(css, /p, ol, ul, dl, dd, figure\s*\{/);
	});

	it("casts the shadow of a window in the palette’s shadow token, from the family, with no colour of its own", () => {
		const declared = [...css.matchAll(/--sheet-shadow:\s*([^;}]+)[;}]/g)].map(
			([, value]) => value.trim(),
		);
		assert.ok(
			declared.length > 0,
			"the stylesheet names the shadow of a window",
		);
		assert.ok(
			declared.at(-1).endsWith("var(--shadow)"),
			"the last word on it is the palette’s shadow",
		);
		assert.doesNotMatch(css, /--sheet-shadow-colour/);
	});

	it("FN.08 publishes the three nearest deadlines", () => {
		const checkedOn = JSON.parse(
			read("../../data/cloudsunset/register/index.json"),
		).checkedOn;
		const entries = JSON.parse(
			read("../../data/cloudsunset/register/entries.json"),
		);
		const expected = entries
			.filter(({ record }) => record.ends > checkedOn)
			.sort(
				(a, b) =>
					a.record.ends.localeCompare(b.record.ends) ||
					a.record.name.localeCompare(b.record.name),
			)
			.slice(0, 3)
			.map(({ id, record }) => ["#" + id, record.name, record.ends]);
		assert.equal(expected.length, 3);
		const list = all.find((node) => node.attributes.class === "next-list");
		const shown = list.children.filter(
			(node) => node.name === "li" && !Object.hasOwn(node.attributes, "hidden"),
		);
		assert.equal(shown.length, expected.length);
		assert.deepEqual(
			shown.map((node) => {
				const [link] = links(node);
				const day = elements(node).find((child) => child.name === "time");
				return [
					link.attributes.href,
					readTextContent(link),
					day.attributes.datetime,
				];
			}),
			expected,
		);
		assert.match(
			css,
			/\.next-list\s*>\s*li\[data-end\]:not\(\[hidden\]\)\s*(?:,[^{}]*)?\{[^}]*display:\s*grid\s*(?:;|\})/,
		);
	});

	it("defines every stylesheet custom property read without a fallback", () => {
		const stylesheet = css.replace(/\/\*[^]*?\*\//g, "");
		const script = readFileSync(
			findScriptAddress(new URL("../../dist/cloudsunset/sunset.js", app)),
			"utf8",
		);
		const definitions = new Set(
			[
				...stylesheet.matchAll(/(--[\w-]+)\s*:/g),
				...all.flatMap((node) => [
					...(node.attributes.style ?? "").matchAll(/(--[\w-]+)\s*:/g),
				]),
				...script.matchAll(/setProperty\(["'](--[\w-]+)/g),
			].map(([, name]) => name),
		);
		const unbound = [...stylesheet.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
			.map(([, name]) => name)
			.filter((name) => !definitions.has(name));
		assert.deepEqual([...new Set(unbound)], []);
	});
});
