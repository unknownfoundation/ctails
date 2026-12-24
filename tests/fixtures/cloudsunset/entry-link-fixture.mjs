// Entry card fixtures independent of the built register.
import { buildEntryRows } from "../../../src/cloudsunset/build/content/entry-presentations.mjs";
import { renderRows } from "../../../src/cloudsunset/build/templates/render-entry-rows.mjs";
import { builtDocument } from "../shared/built-document.mjs";
import { parseHtml, readTextContent } from "../../../src/shared/build/html.mjs";
import { elementDescendants as elements } from "../../support/cloudsunset/element-descendants.mjs";

export const links = (node) =>
	elements(node).filter(
		(child) =>
			child.name === "a" && !Object.hasOwn(child.attributes, "data-web-search"),
	);

export const ADDRESSES = {
	card: "https://soup.example/card",
	page: "https://docs.example/page",
	listed_on: "https://docs.example/lifecycle-list",
	support_page: "https://docs.example/support",
	guide: "https://docs.example/guide",
	announcement: "https://news.example/post",
	related_announcement: "https://news.example/related",
};

// an entry of made-up addresses: the given ones filled, every other left empty
export const madeUpEntry = ({
	stands_on = "page",
	page_role = "documentation",
	announcement_read_on = null,
	...held
}) => {
	const record = {
		name: "Amazon Sample",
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
		status: "announced",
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
		id: "made-up",
		ref: "cloudsunset/register#retirements[id=made-up]",
		kind: "entry",
		card: held.card ? ADDRESSES.card : null,
		note: null,
		record,
	};
};

export const renderCard = (entry) => {
	const rows = buildEntryRows([entry], {
		checkedOn: "2027-01-02",
		icons: new Map(),
		deferArtwork: false,
	});
	return builtDocument(renderRows(rows)).querySelector(".card").innerHTML;
};

export const anchorsOf = (entry) => links(parseHtml(renderCard(entry)));

export const namesOf = (entry) => anchorsOf(entry).map(readTextContent);

export const label = (node) =>
	node.children.find((child) => child.attributes?.["data-label"])?.attributes[
		"data-label"
	];

export const LINKS = [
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

export const READ_DAY = /AWS announcement read on/;
