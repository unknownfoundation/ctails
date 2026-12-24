// A page's sources follow the first appearance of each fact in the card's reading order.
import {
	listComparisonAddresses,
	listEvidenceAddresses,
	listStatementAddresses,
} from "./sources.mjs";

function listRecordAddresses(record) {
	if (record.lines) return listStatementAddresses(record.lines);
	const statements = record.items.flatMap((item) => [
		...item.lines,
		...(item.options ?? []).flatMap((option) => option.lines),
	]);
	return [
		...listStatementAddresses(statements),
		...(record.table ? listComparisonAddresses(record.table) : []),
	];
}

function listPanelAddresses({ records, comparison }) {
	return [
		...records.flatMap(listRecordAddresses),
		...(comparison ? listComparisonAddresses(comparison.table) : []),
	];
}

const listHeadingAddresses = (card) => [
	...listStatementAddresses(card.definitions),
	...listStatementAddresses(card.pictures),
];

const listNumberAddresses = (card) =>
	listEvidenceAddresses(card.numbers.flatMap((figure) => figure.quotes));

export function listCardEvidenceAddresses({ card, uses, otherPanels, cost }) {
	return [
		...listHeadingAddresses(card),
		...uses.flatMap(listRecordAddresses),
		...otherPanels.flatMap(listPanelAddresses),
		...listNumberAddresses(card),
		...(cost ? listPanelAddresses(cost) : []),
	];
}
