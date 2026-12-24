// Read the record facts used by row and card views.
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../../../shared/consts/replacement-status.mjs";
import {
	CATEGORY_WORDS,
	DAY_ANNOUNCED,
	DAY_CLOSED,
	DAY_END,
	DAY_RENAMED,
	FIELD_ANNOUNCEMENT,
	FIELD_ANNOUNCEMENT_READ_ON,
	FIELD_CLOSED,
	FIELD_ENDS,
	FIELD_GUIDE,
	FIELD_LISTED_ON,
	FIELD_PAGE,
	FIELD_PAGE_ROLE,
	FIELD_RELATED_ANNOUNCEMENT,
	FIELD_REPLACEMENT,
	FIELD_REPLACEMENT_STATUS,
	FIELD_SUPPORT_PAGE,
	GROUP_RENAMED,
	KIND_ENTRY,
	KIND_RENAME,
	KIND_VERSION,
	PRODUCT_ID,
	FIELD_ANNOUNCED,
	FIELD_KEY_DAY,
	FIELD_NAME,
	FIELD_OLD_NAME,
} from "../../../consts/register-vocabulary.mjs";
import { countDaysBetween } from "../../../engine/calendar.mjs";
import {
	resolveDateWordKey,
	resolveEntryGroup,
	resolveKeyDay,
} from "./entry-status.mjs";

// the three days a retirement may hold, each with the key of its word: the one its row uses, so a day is named the same
// in the row and in the card
const dateFields = [
	[FIELD_ANNOUNCED, "row.announced"],
	[FIELD_CLOSED, "row.since"],
	[FIELD_ENDS, "row.ends"],
];

// the field of the record that holds each kind of day
const DAY_FIELD = Object.freeze({
	[DAY_END]: FIELD_ENDS,
	[DAY_CLOSED]: FIELD_CLOSED,
	[DAY_ANNOUNCED]: FIELD_ANNOUNCED,
	[DAY_RENAMED]: FIELD_ANNOUNCED,
});

const pageRoleLabels = {
	documentation: "source.awsPage",
	"lifecycle-list": "source.lifecycleList",
	support: "source.supportPage",
};
const STANDS_ON_ANNOUNCEMENT = "announcement";
const CATEGORY_SET = `${PRODUCT_ID}/register#retirements[].category`;
const RENAME_CATEGORY_SET = `${PRODUCT_ID}/register#renames[].category`;
const SERVICE_SCOPE = "service";
// the field of a row that holds its name, for the words a screen reader hears after a link
const nameFieldsByKind = {
	[KIND_ENTRY]: FIELD_NAME,
	[KIND_VERSION]: FIELD_NAME,
	[KIND_RENAME]: FIELD_OLD_NAME,
};

// the word of the link to the page a retirement stands on: its role in the register names it; a rename's page is always
// documentation, the register gives a rename no role
function resolvePageLabel(registerEntry) {
	if (registerEntry.kind === KIND_RENAME) return pageRoleLabels.documentation;
	const role = registerEntry.record[FIELD_PAGE_ROLE];
	if (!Object.hasOwn(pageRoleLabels, role))
		throw new Error(
			`${registerEntry.id}: page_role ${role} is not one of ${Object.keys(pageRoleLabels).join(", ")}`,
		);
	return pageRoleLabels[role];
}

export function buildCitations(registerEntry, normalizeAddress) {
	const { record } = registerEntry;
	const nameField = nameFieldsByKind[registerEntry.kind];
	const name = record[nameField];
	const fieldReference = `${registerEntry.ref}.${nameField}`;
	const isBasedOnAnnouncement = record.stands_on === STANDS_ON_ANNOUNCEMENT;
	const readOn = record[FIELD_ANNOUNCEMENT_READ_ON];
	const page = record[FIELD_PAGE];
	const sources = [
		{ address: registerEntry.card, label: "source.cloudSoup" },
		{ address: page, label: page ? resolvePageLabel(registerEntry) : null },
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
	const citationsByAddress = new Map(),
		labels = new Set();
	const citations = [];
	for (const source of sources) {
		if (!source.address) continue;
		const destination = normalizeAddress(source.address);
		const shown = citationsByAddress.get(destination);
		if (shown) {
			// An address shows once under its first name; the basis and read date of an announcement it repeats stay with that link.
			if (source.standsOn) shown.standsOn = source.standsOn;
			if (source.readOn) shown.readOn = source.readOn;
			continue;
		}
		if (labels.has(source.label))
			throw new Error(
				`${registerEntry.id}: two links carry the word ${source.label}`,
			);
		citationsByAddress.set(destination, source);
		labels.add(source.label);
		citations.push(source);
	}
	return { name, ref: fieldReference, isBasedOnAnnouncement, citations };
}

export function buildCardDays(registerEntry) {
	const [, shownKind] = resolveKeyDay(registerEntry);
	return dateFields
		.filter(
			([field]) =>
				field !== DAY_FIELD[shownKind] && registerEntry.record[field],
		)
		.map(([field, key]) => ({ field, key, day: registerEntry.record[field] }));
}

export function buildCardFacts(registerEntry) {
	const { category, scope } = registerEntry.record;
	const facts = [];
	if (category !== null)
		facts.push({
			key: CATEGORY_WORDS[category],
			set:
				registerEntry.kind === KIND_RENAME ? RENAME_CATEGORY_SET : CATEGORY_SET,
			value: category,
			isScope: false,
		});
	if (registerEntry.kind === KIND_ENTRY && scope !== SERVICE_SCOPE)
		facts.push({
			key: `scope.${scope}`,
			set: `${PRODUCT_ID}/register#retirements[].scope`,
			value: scope,
			isScope: true,
		});
	return facts;
}

export function buildReplacement(registerEntry) {
	const { record } = registerEntry;
	if (registerEntry.kind === KIND_RENAME)
		return { status: GROUP_RENAMED, name: record.new_name ?? "" };
	const status = record[FIELD_REPLACEMENT_STATUS];
	const replacement = record[FIELD_REPLACEMENT];
	if (status === REPLACEMENT_NAMED && replacement === null)
		throw new Error(
			`${registerEntry.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds no replacement`,
		);
	if (status !== REPLACEMENT_NAMED && replacement !== null)
		throw new Error(
			`${registerEntry.id}: ${FIELD_REPLACEMENT_STATUS} ${status} holds a replacement`,
		);
	if (
		![REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED].includes(
			status,
		)
	) {
		throw new Error(
			`${registerEntry.id}: ${FIELD_REPLACEMENT_STATUS} ${status} is not one of ${[REPLACEMENT_NAMED, REPLACEMENT_NONE, REPLACEMENT_NOT_RECORDED].join(", ")}`,
		);
	}
	return { status, name: replacement };
}

export function buildRowDate(registerEntry, state, checkedOn) {
	const [day, kind] = resolveKeyDay(registerEntry);
	if (day === null) return null;
	const key = resolveDateWordKey(kind, state);
	const daysLeft = kind === DAY_END ? countDaysBetween(checkedOn, day) : null;
	return {
		day,
		key,
		daysLeft,
		field: `${registerEntry.ref}.${registerEntry.kind === KIND_RENAME ? FIELD_ANNOUNCED : FIELD_KEY_DAY}`,
	};
}

export function buildRowIdentity(registerEntry, checkedOn) {
	const isRename = registerEntry.kind === KIND_RENAME;
	const nameField = isRename ? FIELD_OLD_NAME : FIELD_NAME;
	return {
		isRename,
		name: registerEntry.record[nameField],
		nameField,
		state: resolveEntryGroup(registerEntry, checkedOn),
		end: isRename ? null : registerEntry.record[FIELD_ENDS],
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
