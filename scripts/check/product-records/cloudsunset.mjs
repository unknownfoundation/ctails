// Reconcile the register partitions, presentation links and configured rename identities.
import { openSourceFiles } from "../../repository/source-files.mjs";
import { join } from "node:path";
import { buildAddress } from "../../../src/shared/lib/addresses.mjs";
import {
	buildCardPagePath,
	SUNSET_PAGE,
} from "../../../src/cloudsoup/build/paths.mjs";
import { SERVICE_ICON_FILE } from "../../build/service-icon.mjs";
import { isObject } from "./relations.mjs";
import { serviceRef } from "./cloudsoup.mjs";

const PRODUCT = "cloudsunset";
const REGISTER = "cloudsunset/register.json#";
const PARTITIONS = ["entries", "versions", "renames"];

export function readSunset(reader) {
	const index = reader.record(PRODUCT, "register/index.json");
	const retirements = new Map();
	for (const name of ["entries", "versions"]) {
		for (const row of reader.rows(PRODUCT, "register/" + name + ".json"))
			retirements.set(row.id, row);
	}
	const hasRegister = Boolean(
		index &&
			PARTITIONS.every((name) =>
				reader.record(PRODUCT, "register/" + name + ".json"),
			),
	);
	const landingRegistered = retirements.size
		? Object.hasOwn(reader.registeredPages(PRODUCT) ?? {}, SUNSET_PAGE)
		: undefined;
	return { index, retirements, hasRegister, landingRegistered };
}

function checkIcon(reader, soup, judge, item, path, localIcons, localFiles) {
	const { equal, expect, icon } = judge;
	const { record } = item;
	const service = soup.services.get(
		record.service ?? record.card?.service ?? record.version_service,
	);
	const packageFile = record.icon_absence_reason
		? null
		: (service?.card.icon ?? record.icon);
	const local = localIcons?.get(item.id);
	if (packageFile || localIcons) {
		const expected = packageFile
			? { kind: "package", file: packageFile }
			: local
				? { kind: "site", value: local }
				: null;
		equal(
			item.icon,
			expected,
			path,
			"artwork must belong to the service of " + item.id,
		);
	}
	if (item.icon?.kind === "package") icon(item.icon.file, path + ".file");
	if (item.icon?.kind === "site") {
		if (!localFiles) return;
		const file = localFiles.get(item.icon.value) ?? item.icon.value;
		if (SERVICE_ICON_FILE.test(file)) icon(file, path + ".value");
		else
			expect(
				/^[a-z0-9-]+\.svg$/.test(file) &&
					openSourceFiles(reader.root).isRegularFile(
						join("src/shared/assets/icons", file),
					),
				path + ".value",
				"no shared artwork file " + file,
			);
	}
}

function checkRetirement(judge, soup, item, path, positions) {
	const { equal, expect } = judge;
	const { id, record } = item;
	const position = /^cloudsunset\/register\.json#retirements\[(\d+)\]$/.exec(
		item.ref,
	)?.[1];
	expect(
		position !== undefined && !positions.has(position),
		path + ".ref",
		"must name a unique retirement position",
	);
	if (position !== undefined) positions.add(position);

	if (soup.index) {
		if (typeof record.version_service === "string") {
			expect(
				soup.services.has(record.version_service),
				path + ".record.version_service",
				"no Soup service for " + record.version_service,
			);
		}
		const card = record.card?.area
			? soup.card(record.card.area, record.card.service)
			: undefined;
		const page = card && buildCardPagePath(card.area, card.card.id);
		const expectedAddress =
			page && soup.pages && Object.hasOwn(soup.pages, page)
				? buildAddress({ page, from: SUNSET_PAGE })
				: null;
		equal(
			item.card,
			expectedAddress,
			path + ".card",
			"address must lead to the card of " + id,
		);
		if (record.card?.area) {
			expect(
				card,
				path + ".record.card",
				"must identify a card in its own area",
			);
			if (record.service !== null)
				equal(
					record.card.service,
					record.service,
					path + ".record.card.service",
					"card must belong to the retiring service",
				);
		}
	}
	const note =
		record.note === null
			? null
			: {
					text: record.note,
					source: { field: REGISTER + "retirements[id=" + id + "].note" },
				};
	equal(
		item.note,
		note,
		path + ".note",
		"note must belong to the same retirement",
	);
}

function checkRename(judge, soup, item, path) {
	const { equal, expect } = judge;
	const { record } = item;
	const oldName = record.old_name.replaceAll("%", "%25").replaceAll("]", "%5D");
	equal(
		item.ref,
		REGISTER + "renames[old_name=" + oldName + "]",
		path + ".ref",
		"rename must point to its own former name",
	);
	equal(
		item.keyDay,
		{ day: record.announced, kind: "renamed" },
		path + ".keyDay",
		"rename day is its announcement day",
	);
	if (record.old_name_now_names === null) {
		equal(
			item.oldNameNowNames,
			null,
			path + ".oldNameNowNames",
			"rename has no separate former-name service",
		);
	} else if (soup.index) {
		const related = soup.services.get(record.old_name_now_names);
		expect(
			related,
			path + ".record.old_name_now_names",
			"former name must identify a Soup service",
		);
		if (related) {
			equal(
				item.oldNameNowNames,
				{
					name: related.card.name.text,
					field: serviceRef(related.area, related.card.id) + ".name",
				},
				path + ".oldNameNowNames",
				"former name must point to " + related.card.id,
			);
			equal(
				related.card.name.text,
				record.old_name,
				path + ".record.old_name_now_names",
				"related service must carry the former name",
			);
		}
	}
}

function readMappings(reader, file, key, value) {
	const rows = reader.config(
		PRODUCT,
		"config/" + file + ".json",
		(items, { expect, index }) => {
			expect(Array.isArray(items), "$", "must be a list of mappings");
			if (!Array.isArray(items)) return false;
			const validRows = items.map((row, position) => {
				const valid =
					isObject(row) &&
					[key, value].every(
						(field) => typeof row[field] === "string" && row[field].length > 0,
					);
				expect(
					valid,
					"$[" + position + "]",
					"must name an " + key + " and " + value,
				);
				return valid;
			});
			return (
				validRows.every(Boolean) &&
				index(items, (row) => row[key], "$", key).size === items.length
			);
		},
	);
	return rows && new Map(rows.map((row) => [row[key], row[value]]));
}

export function checkSunset(reader, soup, sunset) {
	const ids = new Set(),
		renames = new Set(),
		positions = new Set();
	const index = sunset.index;
	const hasArtwork = PARTITIONS.some((name) =>
		reader
			.rows(PRODUCT, "register/" + name + ".json")
			.some((item) => item.icon !== null),
	);
	const localIcons = hasArtwork
		? readMappings(reader, "entry-icons", "id", "icon")
		: undefined;
	const localFiles = hasArtwork
		? readMappings(reader, "entry-icon-files", "id", "file")
		: undefined;

	for (const name of PARTITIONS) {
		const file = "register/" + name + ".json";
		const judge = reader.judge(PRODUCT, file);
		const { expect, equal } = judge;
		for (const [i, item] of reader.rows(PRODUCT, file).entries()) {
			const path = "$[" + i + "]";
			expect(
				!ids.has(item.id),
				path + ".id",
				"duplicate register identity " + item.id,
			);
			ids.add(item.id);
			equal(
				item.id,
				item.record.id,
				path + ".id",
				"display ID must match the source record",
			);
			if (name === "renames") {
				renames.add(item.id);
				checkRename(judge, soup, item, path);
			} else checkRetirement(judge, soup, item, path, positions);
			checkIcon(
				reader,
				soup,
				judge,
				item,
				path + ".icon",
				localIcons,
				localFiles,
			);
		}
	}
	const schedules = reader.rows(PRODUCT, "register/schedules.json");
	const scheduleJudge = reader.judge(PRODUCT, "register/schedules.json");
	scheduleJudge.index(schedules);
	for (const [i, row] of schedules.entries()) {
		scheduleJudge.expect(
			!ids.has(row.id),
			"$[" + i + "].id",
			"schedule identity must be distinct from displayed register rows",
		);
	}

	if (index) {
		const { expect, equal } = reader.judge(PRODUCT, "register/index.json");
		equal(
			index.checkedField,
			REGISTER + "checked_on",
			"$.checkedField",
			"checked day must name the register’s field",
		);
		const configured = readMappings(reader, "rename-anchors", "anchor", "id");
		const seen = new Set();
		for (const [i, row] of index.anchors.entries()) {
			const path = "$.anchors[" + i + "]";
			expect(
				!seen.has(row.anchor) && !ids.has(row.anchor),
				path + ".anchor",
				"duplicate or shadowed anchor " + row.anchor,
			);
			seen.add(row.anchor);
			expect(renames.has(row.id), path + ".id", row.id + " is no rename");
			if (configured)
				equal(
					row.id,
					configured.get(row.anchor),
					path + ".id",
					"alias must point to its configured rename",
				);
		}
		if (configured)
			equal(
				[...seen].sort(),
				[...configured.keys()].sort(),
				"$.anchors",
				"aliases must match the configured identities",
			);
	}

	const about = reader.record(PRODUCT, "about/site.json");
	if (about)
		reader
			.judge(PRODUCT, "about/site.json")
			.equal(
				about.ref,
				"cloudsunset/index.json#site",
				"$.ref",
				"about must name its own product index",
			);
}
