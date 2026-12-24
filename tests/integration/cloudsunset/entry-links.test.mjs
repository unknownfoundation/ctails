// The links of a built entry name their pages, keep one order and carry the read day of a source announcement.
import assert from "node:assert/strict";
import { it } from "node:test";
import { GROUP_AHEAD as STATE_AHEAD } from "../../../src/cloudsunset/consts/register-vocabulary.mjs";
import { renderEntryCard as renderCard } from "../../../src/cloudsunset/build/templates/render-entry-card.mjs";
import { parseHtml, readTextContent } from "../../../src/shared/build/html.mjs";
import { resolveSourcePageAddress } from "../../../src/shared/sources/source-addresses.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";
import { readSunsetFile as read } from "../../support/cloudsunset/read-sunset-file.mjs";

import { byId, links } from "../../fixtures/cloudsunset/adoption-fixture.mjs";

const NAME_OLD_PATTERN = /\.(?:name|old_name)$/;
const BLOCKQUOTE_PATTERN = /\b(?:q|blockquote)\b/;
const PAGE_ROLE_BLOG_PATTERN = /page_role blog/;
const MADE_UP_TWO_LINKS_CARRY_PATTERN =
	/madeup: two links carry the word source.lifecycleList/;
const AWS_ANNOUNCEMENT_READ_NOV_PATTERN =
	/AWS announcement read on 21 Nov 2026/;
const ANNOUNCEMENT_READ_ON_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const label = (node) =>
	node.children.find((child) => child.attributes?.["data-label"])?.attributes[
		"data-label"
	];

const records = ["entries", "versions", "renames"].flatMap((name) =>
	JSON.parse(read(`../../data/cloudsunset/register/${name}.json`)),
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

const anchorsOf = (entry) => links(parseHtml(renderCard(entry, STATE_AHEAD)));

const namesOf = (entry) => anchorsOf(entry).map(readTextContent);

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
		const actual = links(byId(`${id}-card`));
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
			assert.match(node.attributes["data-field-aria"], NAME_OLD_PATTERN, id);
		}
	}
});

it("names every link of every entry for what its page is, in the one order, each address once", () => {
	for (const item of records) {
		const { id } = item;
		const entry = byId(`${id}-card`);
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
			BLOCKQUOTE_PATTERN,
			id,
		);
	}
});

it("shows no two links of one name in an entry and no address twice, over every entry", () => {
	let shown = 0,
		withSeveral = 0;
	for (const { id } of records) {
		const citations = links(byId(`${id}-card`));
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
		const entry = byId(`${id}-card`);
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
			(node) => node.attributes["data-field"] === `${ref}.announcement_read_on`,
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

it("names a page by its role: a documentation page, a lifecycle list, a support page", () => {
	assert.deepEqual(
		namesOf(madeUpEntry({ page: true, page_role: "documentation" })),
		["AWS page"],
	);
	assert.deepEqual(
		namesOf(madeUpEntry({ page: true, page_role: "lifecycle-list" })),
		["AWS lifecycle list"],
	);
	assert.deepEqual(namesOf(madeUpEntry({ page: true, page_role: "support" })), [
		"AWS support page",
	]);
});

it("refuses a page of a role the register does not hold", () => {
	assert.throws(
		() => renderCard(madeUpEntry({ page: true, page_role: "blog" })),
		new RegExp(PAGE_ROLE_BLOG_PATTERN),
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
		["Cloud Soup", "Migration guide", "AWS announcement", "Further reading"],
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
		new RegExp(MADE_UP_TWO_LINKS_CARRY_PATTERN),
	);
});

it("keeps every address, and lists every combination of them in the one order, each under its own name", () => {
	const SOURCE_ADDRESS_COMBINATIONS = 128;
	const fields = Object.keys(ADDRESSES);
	const combinations = [];
	for (let bits = 0; bits < 2 ** fields.length; bits++)
		combinations.push(fields.filter((_, at) => Math.floor(bits / 2 ** at) % 2));
	assert.equal(combinations.length, SOURCE_ADDRESS_COMBINATIONS);
	for (const held of combinations) {
		const entry = madeUpEntry(
			Object.fromEntries(held.map((field) => [field, true])),
		);
		const anchors = anchorsOf(entry);
		assert.deepEqual(
			anchors.map(readTextContent),
			LINKS.filter(({ field }) => held.includes(field)).map(({ name }) => name),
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
	const withDay = parseHtml(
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
		AWS_ANNOUNCEMENT_READ_NOV_PATTERN,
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
	const unread = parseHtml(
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
	const reading = parseHtml(
		renderCard(
			madeUpEntry({
				stands_on: "nothing-yet",
				related_announcement: true,
				announcement_read_on: "2026-11-21",
			}),
			STATE_AHEAD,
		),
	);
	assert.deepEqual(links(reading).map(readTextContent), ["Further reading"]);
	assert.doesNotMatch(readTextContent(reading), READ_DAY);
	assert.deepEqual(
		links(reading).filter((node) => node.attributes["data-stands-on"]),
		[],
	);
});

it("holds a read day for every entry that stands on an announcement and for no other", () => {
	const standing = records.filter(
		({ record }) => record.stands_on === "announcement",
	);
	assert.ok(standing.length > 0);
	for (const { id, record } of records) {
		const holdsDay =
			record.announcement_read_on !== null &&
			record.announcement_read_on !== undefined;
		assert.equal(holdsDay, record.stands_on === "announcement", id);
		if (holdsDay)
			assert.match(
				record.announcement_read_on,
				ANNOUNCEMENT_READ_ON_PATTERN,
				id,
			);
	}
});
