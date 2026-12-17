// Reconcile the register partitions, presentation links and configured rename identities.
import { join } from "node:path";
import { buildAddress } from "../../../src/shared/addresses/addresses.mjs";
import {
	buildCardPagePath,
	SUNSET_PAGE,
} from "../../../src/cloudsoup/pages/paths.mjs";
import { SERVICE_ICON_FILE } from "../../../src/shared/build/service-icon.mjs";
import { isRecord } from "../../../src/shared/build/is-record.mjs";
import { resolveServiceFieldReference } from "./check-cloudsoup.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const SERVICE_ICON_FILENAME = /^[a-z0-9-]+\.svg$/;

const PARTITIONS = ["entries", "versions", "renames"];

export const readSunset = (reader) => {
	const index = reader.record(
		reader.settings.roles.register,
		reader.settings.files.registerIndex,
	);
	const retirements = new Map();

	for (const name of ["entries", "versions"]) {
		for (const row of reader.rows(
			reader.settings.roles.register,
			"register/" + name + ".json",
		))
			retirements.set(row.id, row);
	}

	const hasRegister = Boolean(
		index &&
			PARTITIONS.every((name) =>
				reader.record(
					reader.settings.roles.register,
					"register/" + name + ".json",
				),
			),
	);
	const landingRegistered = retirements.size
		? Object.hasOwn(
				reader.registeredPages(reader.settings.roles.register) ?? {},
				SUNSET_PAGE,
			)
		: undefined;

	return { index, retirements, hasRegister, landingRegistered };
};

const checkIcon = (
	reader,
	soup,
	{ judge, iconEvidence: { item, path, localIcons, localFiles } },
) => {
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
		equal(item.icon, expected, {
			path,
			meaning: "artwork must belong to the service of " + item.id,
		});
	}
	if (item.icon?.kind === "package") icon(item.icon.file, path + ".file");
	if (item.icon?.kind === "site") {
		if (!localFiles) return;
		const file = localFiles.get(item.icon.value) ?? item.icon.value;
		if (SERVICE_ICON_FILE.test(file)) icon(file, path + ".value");
		else
			expect(
				SERVICE_ICON_FILENAME.test(file) &&
					reader.hasRegularFile(join(reader.settings.files.sharedIcons, file)),
				path + ".value",
				"no shared artwork file " + file,
			);
	}
};

const checkRetirement = (
	judge,
	soup,
	{ item, retirementEvidence: { path, positions, settings } },
) => {
	const { equal, expect } = judge;
	const { id, record } = item;
	const position = settings.retirementRecordReference.exec(item.ref)?.[1];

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
			? soup.readCard(record.card.area, record.card.service)
			: undefined;
		const page = card && buildCardPagePath(card.area, card.card.id);
		const expectedAddress =
			page && soup.pages && Object.hasOwn(soup.pages, page)
				? buildAddress({ page, from: SUNSET_PAGE })
				: null;
		equal(item.card, expectedAddress, {
			path: path + ".card",
			meaning: "address must lead to the card of " + id,
		});
		if (record.card?.area) {
			expect(
				card,
				path + ".record.card",
				"must identify a card in its own area",
			);
			if (record.service !== null)
				equal(record.card.service, record.service, {
					path: path + ".record.card.service",
					meaning: "card must belong to the retiring service",
				});
		}
	}

	const note =
		record.note === null
			? null
			: {
					text: record.note,
					source: {
						field:
							settings.registerFieldPrefix + "retirements[id=" + id + "].note",
					},
				};

	equal(item.note, note, {
		path: path + ".note",
		meaning: "note must belong to the same retirement",
	});
};

const checkRename = (
	judge,
	soup,
	{ item, renameEvidence: { path, registerFieldPrefix } },
) => {
	const { equal, expect } = judge;
	const { record } = item;
	const oldName = record.old_name.replaceAll("%", "%25").replaceAll("]", "%5D");

	equal(item.ref, registerFieldPrefix + "renames[old_name=" + oldName + "]", {
		path: path + ".ref",
		meaning: "rename must point to its own former name",
	});
	equal(
		item.keyDay,
		{ day: record.announced, kind: "renamed" },
		{ path: path + ".keyDay", meaning: "rename day is its announcement day" },
	);
	if (record.old_name_now_names === null) {
		equal(item.oldNameNowNames, null, {
			path: path + ".oldNameNowNames",
			meaning: "rename has no separate former-name service",
		});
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
					field:
						resolveServiceFieldReference(
							soup.product,
							related.area,
							related.card.id,
						) + ".name",
				},
				{
					path: path + ".oldNameNowNames",
					meaning: "former name must point to " + related.card.id,
				},
			);
			equal(related.card.name.text, record.old_name, {
				path: path + ".record.old_name_now_names",
				meaning: "related service must carry the former name",
			});
		}
	}
};

const readMappings = (reader, file, { key, value }) => {
	const rows = reader.config(
		reader.settings.roles.register,
		"config/" + file + ".mjs",
		(items, { expect, index }) => {
			expect(Array.isArray(items), "$", "must be a list of mappings");
			if (!Array.isArray(items)) return false;

			const validRows = items.map((row, position) => {
				const valid =
					isRecord(row) &&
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
				index(items, (row) => row[key], { path: "$", field: key }).size ===
					items.length
			);
		},
	);

	return rows && new Map(rows.map((row) => [row[key], row[value]]));
};

export const checkSunset = (reader, soup, sunset) => {
	const ids = new Set(),
		renames = new Set(),
		positions = new Set();
	const index = sunset.index;
	const hasArtwork = PARTITIONS.some((name) =>
		reader
			.rows(reader.settings.roles.register, "register/" + name + ".json")
			.some((item) => item.icon !== null),
	);
	const localIcons = hasArtwork
		? readMappings(reader, "entry-icons", { key: "id", value: "icon" })
		: undefined;
	const localFiles = hasArtwork
		? readMappings(reader, "entry-icon-files", { key: "id", value: "file" })
		: undefined;

	for (const name of PARTITIONS) {
		const file = "register/" + name + ".json";
		const judge = reader.judge(reader.settings.roles.register, file);
		const { expect, equal } = judge;
		for (const [i, item] of reader
			.rows(reader.settings.roles.register, file)
			.entries()) {
			const path = "$[" + i + "]";
			expect(
				!ids.has(item.id),
				path + ".id",
				"duplicate register identity " + item.id,
			);
			ids.add(item.id);
			equal(item.id, item.record.id, {
				path: path + ".id",
				meaning: "display ID must match the source record",
			});
			if (name === "renames") {
				renames.add(item.id);
				checkRename(judge, soup, {
					item,
					renameEvidence: {
						path,
						registerFieldPrefix: reader.settings.registerFieldPrefix,
					},
				});
			} else
				checkRetirement(judge, soup, {
					item,
					retirementEvidence: {
						path,
						positions,
						settings: reader.settings,
					},
				});
			checkIcon(reader, soup, {
				judge,
				iconEvidence: {
					item,
					path: path + ".icon",
					localIcons,
					localFiles,
				},
			});
		}
	}

	const schedules = reader.rows(
		reader.settings.roles.register,
		reader.settings.files.registerSchedules,
	);
	const scheduleJudge = reader.judge(
		reader.settings.roles.register,
		reader.settings.files.registerSchedules,
	);

	scheduleJudge.index(schedules);
	for (const [i, row] of schedules.entries()) {
		scheduleJudge.expect(
			!ids.has(row.id),
			"$[" + i + "].id",
			"schedule identity must be distinct from displayed register rows",
		);
	}

	if (index) {
		const { expect, equal } = reader.judge(
			reader.settings.roles.register,
			reader.settings.files.registerIndex,
		);
		equal(
			index.checkedField,
			reader.settings.registerFieldPrefix + "checked_on",
			{
				path: "$.checkedField",
				meaning: "checked day must name the register’s field",
			},
		);
		const configured = readMappings(reader, "rename-anchors", {
			key: "anchor",
			value: "id",
		});
		const encounteredReplacementIds = new Set();
		for (const [i, row] of index.anchors.entries()) {
			const path = "$.anchors[" + i + "]";
			expect(
				!(encounteredReplacementIds.has(row.anchor) || ids.has(row.anchor)),
				path + ".anchor",
				"duplicate or shadowed anchor " + row.anchor,
			);
			encounteredReplacementIds.add(row.anchor);
			expect(renames.has(row.id), path + ".id", row.id + " is no rename");
			if (configured)
				equal(row.id, configured.get(row.anchor), {
					path: path + ".id",
					meaning: "alias must point to its configured rename",
				});
		}
		if (configured)
			equal(
				[...encounteredReplacementIds].sort(calculateTextOrder),
				[...configured.keys()].sort(calculateTextOrder),
				{
					path: "$.anchors",
					meaning: "aliases must match the configured identities",
				},
			);
	}

	const about = reader.record(
		reader.settings.roles.register,
		reader.settings.files.sunsetCredits,
	);

	if (about)
		reader
			.judge(
				reader.settings.roles.register,
				reader.settings.files.sunsetCredits,
			)
			.equal(about.ref, reader.settings.roles.register + "/index.json#site", {
				path: "$.ref",
				meaning: "about must name its own product index",
			});
};
