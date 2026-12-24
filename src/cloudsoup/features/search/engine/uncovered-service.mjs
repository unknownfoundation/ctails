// The search shows the retirement status in the words of the register.
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../../../../shared/consts/replacement-status.mjs";

const STATUS_WORD = Object.freeze({
	announced: "status.announced",
	ended: "status.ended",
	ending: "status.retiring",
	"closed-to-new": "status.noNewCustomers",
});

// The page takes the word of its recorded role, or the plain family label when no role is recorded.
const PAGE_ROLE_WORDS = Object.freeze({
	documentation: "source.awsPage",
	"lifecycle-list": "source.lifecycleList",
});

const lifecycleListWord = PAGE_ROLE_WORDS["lifecycle-list"];

const ANNOUNCEMENT_WORD = "source.awsAnnouncement";

const buildReplacement = (entry, buildEntryField) => {
	switch (entry.replacement_status) {
		case REPLACEMENT_NAMED:
			if (!entry.replacement?.trim()) return null;
			return { named: buildEntryField("replacement") };
		case REPLACEMENT_NONE:
			return entry.replacement === null ? { named: null } : null;
		case REPLACEMENT_NOT_RECORDED:
			return null;
		default:
			return null;
	}
};

// the one AWS page an entry stands on, named by its role: its page, else the list that names it, else its announcement
const buildEntrySource = (entry) => {
	if (entry.page) {
		if (entry.page_role === null)
			return { address: entry.page, label: PAGE_ROLE_WORDS.documentation };
		if (!Object.hasOwn(PAGE_ROLE_WORDS, entry.page_role)) return null;
		return { address: entry.page, label: PAGE_ROLE_WORDS[entry.page_role] };
	}
	if (entry.listed_on)
		return { address: entry.listed_on, label: lifecycleListWord };
	return entry.announcement
		? { address: entry.announcement, label: ANNOUNCEMENT_WORD }
		: null;
};

export const buildUncoveredService = (entry) => {
	const buildEntryField = (key) => ({ text: entry[key], ref: entry.refs[key] });
	return {
		id: entry.id,
		name: buildEntryField("name"),
		summary: buildEntryField("summary"),
		replacement: buildReplacement(entry, buildEntryField),
		status: Object.hasOwn(STATUS_WORD, entry.status)
			? {
					word: STATUS_WORD[entry.status],
					value: entry.status,
					set: "cloudsunset/register#retirements[].status",
				}
			: null,
		source: buildEntrySource(entry),
	};
};
