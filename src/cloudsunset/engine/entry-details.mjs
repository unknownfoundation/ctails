// Read the record facts used by row and card views.
import {
	REPLACEMENT_NONE,
	REPLACEMENT_NAMED,
	REPLACEMENT_NOT_RECORDED,
} from "../../shared/consts/replacement-status.mjs";
import {
	CATEGORY_SET,
	CATEGORY_WORDS,
	DATE_FIELDS,
	DAY_FIELD,
	DAY_END,
	FIELD_ANNOUNCEMENT,
	FIELD_ANNOUNCEMENT_READ_ON,
	FIELD_GUIDE,
	FIELD_LISTED_ON,
	FIELD_PAGE,
	FIELD_PAGE_ROLE,
	FIELD_REPLACEMENT,
	FIELD_REPLACEMENT_STATUS,
	FIELD_RELATED_ANNOUNCEMENT,
	FIELD_SUPPORT_PAGE,
	KIND_ENTRY,
	KIND_RENAME,
	KIND_VERSION,
	PAGE_ROLE_LABELS,
	STANDS_ON_ANNOUNCEMENT,
	GROUP_RENAMED,
	FIELD_ENDS,
} from "../consts/register-vocabulary.mjs";
import {
	resolveDateWordKey,
	resolveKeyDay,
	resolveEntryGroup,
} from "./entry-status.mjs";
import { countDaysBetween } from "./calendar.mjs";

// the closed set of a rename's category, as the reader names it
const RENAME_CATEGORY_SET = "cloudsunset/register#renames[].category";
const SERVICE_SCOPE = "service";
// the field of a row that holds its name, for the words a screen reader hears after a link
const NAME_FIELDS_BY_KIND = {
	[KIND_ENTRY]: "name",
	[KIND_VERSION]: "name",
	[KIND_RENAME]: "old_name",
};

// the word of the link to the page a retirement stands on: its role in the register names it; a rename's page is always
// documentation, the register gives a rename no role
function resolvePageLabel(item) {
	if (item.kind === KIND_RENAME) return PAGE_ROLE_LABELS.documentation;
	const role = item.record[FIELD_PAGE_ROLE];
	if (!Object.hasOwn(PAGE_ROLE_LABELS, role))
		throw new Error(
			`${item.id}: page_role ${role} is not one of ${Object.keys(PAGE_ROLE_LABELS).join(", ")}`,
		);
	return PAGE_ROLE_LABELS[role];
}

export function prepareCitations(item, normalizeAddress) {
	const { record } = item;
	const nameField = NAME_FIELDS_BY_KIND[item.kind];
	const name = record[nameField];
	const ref = `${item.ref}.${nameField}`;
	const isBasedOnAnnouncement = record.stands_on === STANDS_ON_ANNOUNCEMENT;
	const readOn = record[FIELD_ANNOUNCEMENT_READ_ON];
	const page = record[FIELD_PAGE];
	const sources = [
		{ address: item.card, label: "source.cloudSoup" },
		{ address: page, label: page ? resolvePageLabel(item) : null },
		{ address: record[FIELD_LISTED_ON], label: "source.lifecycleList" },
		{
			address: record[FIELD_SUPPORT_PAGE],
			label: "source.supportPolicyOrSchedule",
		},
		{ address: record[FIELD_GUIDE], label: "source.migrationGuide" },
		{
			address: record[FIELD_ANNOUNCEMENT],
			label: "source.awsAnnouncement",
			standsOn: isBasedOnAnnouncement ? record.stands_on : undefined,
			readOn,
		},
		{
			address: record[FIELD_RELATED_ANNOUNCEMENT],
			label: "source.furtherReading",
		},
	];
	const addresses = new Set(),
		labels = new Set();
	const citations = [];
	for (const source of sources) {
		if (!source.address) continue;
		const destination = normalizeAddress(source.address);
		if (addresses.has(destination)) continue;
		if (labels.has(source.label))
			throw new Error(`${item.id}: two links carry the word ${source.label}`);
		addresses.add(destination);
		labels.add(source.label);
		citations.push(source);
	}
	return { name, ref, isBasedOnAnnouncement, citations };
}

export function prepareCardDays(item) {
	const [, shownKind] = resolveKeyDay(item);
	return DATE_FIELDS.filter(
		([field]) => field !== DAY_FIELD[shownKind] && item.record[field],
	).map(([field, key]) => ({ field, key, day: item.record[field] }));
}

export function prepareCardFacts(item) {
	const { category, scope } = item.record;
	const facts = [];
	if (category !== null)
		facts.push({
			key: CATEGORY_WORDS[category],
			set: item.kind === KIND_RENAME ? RENAME_CATEGORY_SET : CATEGORY_SET,
			value: category,
			isScope: false,
		});
	if (item.kind === KIND_ENTRY && scope !== SERVICE_SCOPE)
		facts.push({
			key: `scope.${scope}`,
			set: "cloudsunset/register#retirements[].scope",
			value: scope,
			isScope: true,
		});
	return facts;
}

export function prepareReplacement(item) {
	const { record } = item;
	if (item.kind === KIND_RENAME)
		return { status: GROUP_RENAMED, name: record.new_name ?? "" };
	const status = record[FIELD_REPLACEMENT_STATUS];
	const replacement = record[FIELD_REPLACEMENT];
	if (status === REPLACEMENT_NAMED && replacement === null)
		throw new Error(
			`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds no replacement`,
		);
	if (status !== REPLACEMENT_NAMED && replacement !== null)
		throw new Error(
			`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds a replacement`,
		);
	if (
		![REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED].includes(
			status,
		)
	) {
		throw new Error(
			`${item.id}: ${FIELD_REPLACEMENT_STATUS} ${status} is not one of ${[REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED].join(", ")}`,
		);
	}
	return { status, name: replacement };
}

export function prepareRowDate(item, state, checkedOn) {
	const [day, kind] = resolveKeyDay(item);
	if (day === null) return null;
	const key = resolveDateWordKey(kind, state);
	const daysLeft = kind === DAY_END ? countDaysBetween(checkedOn, day) : null;
	return {
		day,
		key,
		daysLeft,
		field: `${item.ref}.${item.kind === KIND_RENAME ? "announced" : "key_day"}`,
	};
}

export function prepareRowIdentity(item, checkedOn) {
	const isRename = item.kind === KIND_RENAME;
	const nameField = isRename ? "old_name" : "name";
	return {
		isRename,
		name: item.record[nameField],
		nameField,
		state: resolveEntryGroup(item, checkedOn),
		end: isRename ? null : item.record[FIELD_ENDS],
	};
}

export function resolveSearchReplacement(
	status,
	name,
	arrow,
	noReplacement,
	missingDestination,
) {
	return {
		replacement: status,
		destination: name
			? arrow + " " + name
			: status === REPLACEMENT_NONE
				? noReplacement
				: missingDestination,
	};
}
