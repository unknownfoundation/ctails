// The search shows the retirement status in the words of the register.
const STATUS_WORD = Object.freeze({
	announced: "status.announced",
	ended: "status.ended",
	ending: "status.retiring",
	"closed-to-new": "status.noNewCustomers",
});

// The family's word for the page an entry stands on, by the role the export gives that page. A role without a word
// stops the build: naming the page "AWS page" would say what the data does not.
const PAGE_ROLE_WORDS = Object.freeze({
	documentation: "source.awsPage",
	"lifecycle-list": "source.lifecycleList",
});
const LIFECYCLE_LIST_WORD = PAGE_ROLE_WORDS["lifecycle-list"];
const ANNOUNCEMENT_WORD = "source.awsAnnouncement";

// What the data states of a replacement (the export's `replacement_status`): one named, one stated to be none, or one
// the register has not recorded, of which nothing is said.
const REPLACEMENT_NAMED = "named";
const REPLACEMENT_NONE = "none-named";
const REPLACEMENT_NOT_RECORDED = "not-recorded";

function prepareReplacement(entry, buildEntryField) {
	switch (entry.replacement_status) {
		case REPLACEMENT_NAMED:
			if (entry.replacement === null)
				throw new Error(
					`search: ${entry.id} names a replacement and holds none`,
				);
			return { named: buildEntryField("replacement") };
		case REPLACEMENT_NONE:
			return { named: null };
		case REPLACEMENT_NOT_RECORDED:
			return null;
		default:
			throw new Error(
				`search: ${entry.id} has the replacement status ${entry.replacement_status}`,
			);
	}
}

// the one AWS page an entry stands on, named by its role: its page, else the list that names it, else its announcement
function prepareEntrySource(entry) {
	if (entry.page) {
		if (!Object.hasOwn(PAGE_ROLE_WORDS, entry.page_role))
			throw new Error(
				`search: ${entry.id} has a page of the role ${entry.page_role}, which no word names`,
			);
		return { address: entry.page, label: PAGE_ROLE_WORDS[entry.page_role] };
	}
	if (entry.listed_on)
		return { address: entry.listed_on, label: LIFECYCLE_LIST_WORD };
	return entry.announcement
		? { address: entry.announcement, label: ANNOUNCEMENT_WORD }
		: null;
}

export function prepareUncoveredService(entry) {
	const buildEntryField = (key) => ({ text: entry[key], ref: entry.refs[key] });
	return {
		name: buildEntryField("name"),
		summary: buildEntryField("summary"),
		replacement: prepareReplacement(entry, buildEntryField),
		status: {
			word: STATUS_WORD[entry.status],
			value: entry.status,
			set: "cloudsunset/register#retirements[].status",
		},
		source: prepareEntrySource(entry),
	};
}
