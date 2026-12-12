// Citations have a fixed order and each normalized destination is shown once.
import {
	resolveSourcePageAddress,
	requireSourceAddress,
} from "./source-addresses.mjs";

export const CARD_LABEL = "source.cloudSoup";
export const PAGE_LABEL = "source.awsPage";

export function listAnswerSources({
	cards,
	namedCards,
	awsPage,
	announcement,
	migrationGuide,
}) {
	return [
		...cards.map((card) => [card, namedCards ? null : CARD_LABEL]),
		[awsPage, PAGE_LABEL],
		[announcement, "source.awsAnnouncement"],
		[migrationGuide, "source.migrationGuide"],
	];
}

export function* distinctSourcePages(entries, sourceOf = (entry) => entry) {
	const distinct = new Set();
	for (const entry of entries) {
		const address = resolveSourcePageAddress(
			requireSourceAddress(sourceOf(entry).address),
		);
		if (distinct.has(address)) continue;
		distinct.add(address);
		yield entry;
	}
}
