// Register IDs and icon kinds select the views of each entry.

// the product and its generated register files
export const PRODUCT_ID = 'cloudsunset';
export const REGISTER_FILE = 'register.json';
// the icon kinds recorded in the register
export const ICON_PACKAGE = 'package';

// the register's fields the page reads by name
const FIELD_ANNOUNCED = 'announced';
export const FIELD_CLOSED = 'closed_to_new';
export const FIELD_ENDS = 'ends';
export const FIELD_GUIDE = 'guide';
export const FIELD_PAGE = 'page';
export const FIELD_PAGE_ROLE = 'page_role';
export const FIELD_LISTED_ON = 'listed_on';
export const FIELD_SUPPORT_PAGE = 'support_page';
export const FIELD_ANNOUNCEMENT = 'announcement';
export const FIELD_ANNOUNCEMENT_READ_ON = 'announcement_read_on';
export const FIELD_RELATED_ANNOUNCEMENT = 'related_announcement';
export const FIELD_REPLACEMENT = 'replacement';
export const FIELD_REPLACEMENT_STATUS = 'replacement_status';

// what a page of a retirement is, as the register says (page_role): the key of the word of its link
export const PAGE_ROLE_LABELS = Object.freeze({
  documentation: 'source.awsPage',
  'lifecycle-list': 'source.lifecycleList',
  support: 'source.supportPage',
});

// which of three things a retirement's replacement is: named, stated by AWS as none, or not recorded
export const REPLACEMENT_NAMED = 'named';
export const REPLACEMENT_NONE = 'none-named';
export const REPLACEMENT_NOT_RECORDED = 'not-recorded';

// what a retirement stands on where it has no page of AWS's documentation
export const STANDS_ON_ANNOUNCEMENT = 'announcement';

// the three days a retirement may hold, each with the key of its word: the one its row uses, so a day is named the same
// in the row and in the card
export const DATE_FIELDS = [[FIELD_ANNOUNCED, 'row.announced'], [FIELD_CLOSED, 'row.since'], [FIELD_ENDS, 'row.ends']];

// the kind of day a row shows: the data's key_day_kind of a retirement, and a rename's day
export const DAY_END = 'ends';
export const DAY_CLOSED = 'closed-to-new';
export const DAY_ANNOUNCED = 'announced';
export const DAY_RENAMED = 'renamed';
// the field of the record that holds each kind of day
export const DAY_FIELD = Object.freeze({ [DAY_END]: FIELD_ENDS, [DAY_CLOSED]: FIELD_CLOSED, [DAY_ANNOUNCED]: FIELD_ANNOUNCED, [DAY_RENAMED]: FIELD_ANNOUNCED });

// the state of an entry at a day, which is the id of the group it stands in
export const GROUP_AHEAD = 'end-date-set';
export const GROUP_UNDATED = 'no-new-customers';
export const GROUP_GONE = 'shut-down';
export const GROUP_RENAMED = 'renamed';
export const GROUP_WORDS = Object.freeze({
  [GROUP_AHEAD]: 'status.endDateSet', [GROUP_GONE]: 'status.ended',
  [GROUP_RENAMED]: 'status.renamed', [GROUP_UNDATED]: 'status.noNewCustomers',
});
export const GROUP_VERSIONS = 'version-deadlines';

// what a row stands for: a retirement of the register, a version of it, or a rename
export const KIND_ENTRY = 'entry';
export const KIND_VERSION = 'version';
export const KIND_RENAME = 'rename';

// the closed set of a retirement's category, as the reader names it, and the key of each value's word
export const CATEGORY_SET = 'cloudsunset/register#retirements[].category';
export const CATEGORY_WORDS = Object.freeze({
  'ai-and-ml': 'areas.aiAndMl',
  analytics: 'areas.analytics',
  'business-apps': 'areas.businessApps',
  communication: 'areas.communication',
  'compute-and-containers': 'areas.computeAndContainers',
  databases: 'areas.databases',
  'developer-tools': 'areas.developerTools',
  'end-user-computing': 'areas.endUserComputing',
  iot: 'areas.iot',
  management: 'areas.management',
  media: 'areas.media',
  'migration-and-transfer': 'areas.migrationAndTransfer',
  networking: 'areas.networking',
  'security-and-identity': 'areas.securityAndIdentity',
  storage: 'areas.storage',
});
