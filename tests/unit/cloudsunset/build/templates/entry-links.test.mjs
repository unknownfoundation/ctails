// The links of a built entry name their pages, keep one order and carry the read day of a source announcement.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	parseHtml,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import {
	ADDRESSES,
	anchorsOf,
	LINKS,
	label,
	links,
	madeUpEntry,
	namesOf,
	READ_DAY,
	renderCard,
} from "../../../../fixtures/cloudsunset/entry-link-fixture.mjs";
import { elementDescendants as elements } from "../../../../support/cloudsunset/element-descendants.mjs";

const AWS_ANNOUNCEMENT_READ_NOV_PATTERN =
	/AWS announcement read on 21 Nov 2026/;

it("names an AWS page and source announcement without their fragments and retains a non-AWS fragment", () => {
	const entry = madeUpEntry({
		page: true,
		announcement: true,
		related_announcement: true,
		stands_on: "announcement",
	});
	entry.record.page = "https://docs.aws.amazon.com/example/guide#topic";
	entry.record.announcement =
		"https://aws.amazon.com/blogs/example/news/#change";
	entry.record.related_announcement = "https://news.example/related#section";
	assert.deepEqual(
		anchorsOf(entry).map((node) => [
			readTextContent(node),
			node.attributes.href,
			node.attributes["data-stands-on"],
		]),
		[
			["AWS page", "https://docs.aws.amazon.com/example/guide", undefined],
			[
				"AWS announcement",
				"https://aws.amazon.com/blogs/example/news/",
				"announcement",
			],
			["Further reading", "https://news.example/related#section", undefined],
		],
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

it("names the support policy or schedule that supports a fact apart from a primary page that is itself a support page", () => {
	assert.deepEqual(
		namesOf(
			madeUpEntry({ page: true, page_role: "support", support_page: true }),
		),
		["AWS support page", "AWS support policy or schedule"],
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
		),
	);
	const days = elements(withDay).filter(
		(node) =>
			node.attributes["data-field"] ===
			"cloudsunset/register#retirements[id=made-up].announcement_read_on",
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
		),
	);
	assert.deepEqual(links(reading).map(readTextContent), ["Further reading"]);
	assert.doesNotMatch(readTextContent(reading), READ_DAY);
	assert.deepEqual(
		links(reading).filter((node) => node.attributes["data-stands-on"]),
		[],
	);
});

it("a reused old rename name is stated, and an ordinary rename omits that note", () => {
	for (const reused of [false, true]) {
		const entry = {
			...madeUpEntry({ page: true }),
			kind: "rename",
			keyDay: { day: "2027-01-02", kind: "renamed" },
			record: {
				...madeUpEntry({ page: true }).record,
				old_name: "Old service",
				new_name: "New service",
				replacement_status: "renamed",
				replacement: "New service",
			},
			...(reused && {
				oldNameNowNames: { name: "Old service", field: "record.old_name" },
			}),
		};
		const markup = renderCard(entry);
		const note = elements(parseHtml(markup)).filter(
			(node) => node.attributes?.["data-label"] === "card.oldNameNowNames",
		);
		assert.deepEqual(
			note.map(readTextContent),
			reused ? ["Old service is now the name of another service."] : [],
		);
	}
});
