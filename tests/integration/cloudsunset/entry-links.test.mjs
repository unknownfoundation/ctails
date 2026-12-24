// The links of a built entry name their pages, keep one order and carry the read day of a source announcement.
import assert from "node:assert/strict";
import { it } from "node:test";
import { parseHtml, readTextContent } from "../../../src/shared/build/html.mjs";
import { byId } from "../../fixtures/cloudsunset/adoption-fixture.mjs";
import {
	LINKS,
	label,
	links,
	madeUpEntry,
	READ_DAY,
	renderCard,
} from "../../fixtures/cloudsunset/entry-link-fixture.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";
import { readSunsetFile as read } from "../../support/cloudsunset/read-sunset-file.mjs";

const NAME_OLD_PATTERN = /\.(?:name|old_name)$/;

const BLOCKQUOTE_PATTERN = /\b(?:q|blockquote)\b/;

const records = ["entries", "versions", "renames"]
	.flatMap((name) =>
		JSON.parse(read(`../../data/cloudsunset/register/${name}.json`)),
	)
	.map((item) => ({ ...item, entry: byId(`${item.id}-card`) }));

for (const [field, address, standsOn] of [
	[
		"related_announcement",
		"https://news.example/related#section",
		"nothing-yet",
	],
	[
		"announcement",
		"https://aws.amazon.com/blogs/example/news/#change",
		"announcement",
	],
]) {
	const item = madeUpEntry({ [field]: true, stands_on: standsOn });
	item.record[field] = address;
	records.push({
		...item,
		id: field,
		entry: parseHtml(renderCard(item)),
	});
}

// The links an entry may hold, in the one order of every entry: the card, the page its fact stands on, what supports it,
// the guide, the announcement it is sourced from, and further reading last; each under the name of what its page is.
// the page the fact stands on is named by its role, whichever list or policy it is
// Expected destinations of the export and fixture addresses that carry fragments.
const FRAGMENT_ADDRESSES = {
	"https://docs.aws.amazon.com/chime/latest/ag/amazon-chime-transition-features.html#amazon-chime-transition-features":
		"https://docs.aws.amazon.com/chime/latest/ag/amazon-chime-transition-features.html",
	"https://docs.aws.amazon.com/drs/latest/userguide/FAQ.html#cedr-to-drs":
		"https://docs.aws.amazon.com/drs/latest/userguide/FAQ.html",
	"https://docs.aws.amazon.com/config/latest/developerguide/resource-config-reference.html#awsrobomaker":
		"https://docs.aws.amazon.com/config/latest/developerguide/resource-config-reference.html",
	"https://docs.aws.amazon.com/prescriptive-guidance/latest/modern-data-centric-use-cases/data-preparation-cleaning.html#data-preparation-cleaning":
		"https://docs.aws.amazon.com/prescriptive-guidance/latest/modern-data-centric-use-cases/data-preparation-cleaning.html",
	"https://docs.aws.amazon.com/directoryservice/latest/admin-guide/what_is.html#directoryoptions":
		"https://docs.aws.amazon.com/directoryservice/latest/admin-guide/what_is.html",
	"https://news.example/related#section":
		"https://news.example/related#section",
	"https://aws.amazon.com/blogs/example/news/#change":
		"https://aws.amazon.com/blogs/example/news/",
};

const PAGE_BY_ROLE = {
	documentation: { key: "source.awsPage", name: "AWS page" },
	"lifecycle-list": { key: "source.lifecycleList", name: "AWS lifecycle list" },
	support: { key: "source.supportPage", name: "AWS support page" },
};

// the links an entry must show, by the rule: [address, key, name] in order, an address shown once under its first name
const linksByTheRule = ({ card, record }) => {
	const held = { ...record, card };
	const shown = [];
	for (const link of LINKS) {
		const address = FRAGMENT_ADDRESSES[held[link.field]] ?? held[link.field];
		if (!address || shown.some(([seen]) => seen === address)) continue;
		const { key, name } =
			link.field === "page"
				? PAGE_BY_ROLE[record.page_role ?? "documentation"]
				: link;
		shown.push([address, key, name]);
	}
	return shown;
};

it("renders every record's evidence links as named family chips", () => {
	assert.ok(records.length > 0);
	for (const item of records) {
		const { id } = item;
		const actual = links(item.entry);
		for (const node of actual) {
			assert.equal(node.attributes.class, "source-link", id);
			assert.equal(node.attributes.target, "_blank", id);
			assert.equal(node.attributes.rel, "noopener noreferrer", id);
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
	assert.ok(records.length > 0);
	for (const item of records) {
		const { id, entry } = item;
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

it("marks the announcement an entry stands on and no other link, and the day it was read beside that one only", () => {
	let marked = 0,
		further = 0;
	for (const { id, ref, record, entry } of records) {
		const citations = links(entry);
		const provenance = citations.filter(
			(node) => node.attributes["data-stands-on"],
		);
		assert.deepEqual(
			provenance.map((node) => node.attributes.href),
			record.stands_on === "announcement"
				? [FRAGMENT_ADDRESSES[record.announcement] ?? record.announcement]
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
					(FRAGMENT_ADDRESSES[record.related_announcement] ??
						record.related_announcement),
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
