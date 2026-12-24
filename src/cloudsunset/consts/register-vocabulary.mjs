// Register IDs and icon kinds select the views of each entry.

// The product and the virtual register path used in field references.
export const PRODUCT_ID = "cloudsunset";

export const LOGO_NAME = "cloud-sunset";

export const REGISTER_FILE = "register.json";

// the icon kinds recorded in the register
export const ICON_PACKAGE = "package";

// the register's fields the page reads by name
export const FIELD_CLOSED = "closed_to_new";

export const FIELD_ENDS = "ends";

export const FIELD_GUIDE = "guide";

export const FIELD_PAGE = "page";

export const FIELD_PAGE_ROLE = "page_role";

export const FIELD_LISTED_ON = "listed_on";

export const FIELD_SUPPORT_PAGE = "support_page";

export const FIELD_ANNOUNCEMENT = "announcement";

export const FIELD_ANNOUNCEMENT_READ_ON = "announcement_read_on";

export const FIELD_RELATED_ANNOUNCEMENT = "related_announcement";

export const FIELD_REPLACEMENT = "replacement";

export const FIELD_REPLACEMENT_STATUS = "replacement_status";

// the kind of day a row shows: the data's key_day_kind of a retirement, and a rename's day
export const DAY_END = "ends";

export const DAY_CLOSED = "closed-to-new";

export const DAY_ANNOUNCED = "announced";

const DAY_RENAMED = "renamed";

export const DATE_WORD_KEYS = Object.freeze({
	ends: "row.ends",
	ended: "status.ended",
	periodEnds: "group.ends",
	periodEnded: "group.ended",
});

export const DATE_KIND_WORDS = Object.freeze({
	[DAY_RENAMED]: "row.renamed",
	[DAY_CLOSED]: "row.since",
	[DAY_ANNOUNCED]: "row.announced",
	[DAY_END]: DATE_WORD_KEYS.ends,
});

// Entry states identify the register groups and select their headings.
export const SECTION_END_DATE_SET = "end-date-set";

export const SECTION_NO_NEW_CUSTOMERS = "no-new-customers";

export const SECTION_SHUT_DOWN = "shut-down";

export const SECTION_RENAMED = "renamed";

export const SECTION_WORDS = Object.freeze({
	[SECTION_END_DATE_SET]: "status.endDateSet",
	[SECTION_SHUT_DOWN]: "status.ended",
	[SECTION_RENAMED]: "status.renamed",
	[SECTION_NO_NEW_CUSTOMERS]: "status.noNewCustomers",
});

export const SECTION_VERSIONS = "version-deadlines";

export const ENDED_BY_GROUP = "gone-by";

export const VERSION_PERIOD_AHEAD = "versions-ahead";

export const UNDATED_VERSIONS_GROUP = "versions-undated";

export const NO_VERSIONS_AHEAD_GROUP = "versions-none";

// what a row stands for: a retirement of the register, a version of it, or a rename
export const KIND_ENTRY = "entry";

export const KIND_VERSION = "version";

export const KIND_RENAME = "rename";

// the closed set of a retirement's category, as the reader names it, and the key of each value's word
export const CATEGORY_WORDS = Object.freeze({
	"ai-and-ml": "areas.aiAndMl",
	analytics: "areas.analytics",
	"business-apps": "areas.businessApps",
	communication: "areas.communication",
	"compute-and-containers": "areas.computeAndContainers",
	databases: "areas.databases",
	"developer-tools": "areas.developerTools",
	"end-user-computing": "areas.endUserComputing",
	iot: "areas.iot",
	management: "areas.management",
	media: "areas.media",
	"migration-and-transfer": "areas.migrationAndTransfer",
	networking: "areas.networking",
	"security-and-identity": "areas.securityAndIdentity",
	storage: "areas.storage",
});

export const FIELD_ANNOUNCED = "announced";

export const FIELD_KEY_DAY = "key_day";

// the field of a retirement that holds each kind of day
export const DAY_FIELD = Object.freeze({
	[DAY_END]: FIELD_ENDS,
	[DAY_CLOSED]: FIELD_CLOSED,
	[DAY_ANNOUNCED]: FIELD_ANNOUNCED,
	[DAY_RENAMED]: FIELD_ANNOUNCED,
});

export const FIELD_NAME = "name";

export const FIELD_OLD_NAME = "old_name";

export const FIELD_NEW_NAME = "new_name";

// Entry web searches use the register's own kinds and states.
export const ENTRY_MOMENTS = Object.freeze([
	SECTION_END_DATE_SET,
	SECTION_SHUT_DOWN,
	SECTION_NO_NEW_CUSTOMERS,
]);

export const DAYS_LEFT_WORD = "days.left";
