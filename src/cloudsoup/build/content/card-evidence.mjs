// A page's sources follow the first appearance of each fact in the card's reading order.
import {
	listComparisonAddresses,
	listEvidenceAddresses,
	listStatementAddresses,
} from "./sources.mjs";

const listHeadingAddresses = (card) => [
	...listStatementAddresses(card.definitions),
	...listStatementAddresses(card.pictures),
];

const listNumberAddresses = (card) =>
	listEvidenceAddresses(card.numbers.flatMap((figure) => figure.quotes));

export const listSectionStatements = (record) => {
	return (
		record.lines ??
		record.items.flatMap((item) => [
			...item.lines,
			...item.options.flatMap((option) => option.lines),
		])
	);
};

const listRecordAddresses = (record) => {
	const statements = listSectionStatements(record);
	return [
		...listStatementAddresses(statements),
		...(record.table ? listComparisonAddresses(record.table) : []),
	];
};

const listPanelAddresses = ({ records, comparison }) => {
	return [
		...records.flatMap(listRecordAddresses),
		...(comparison ? listComparisonAddresses(comparison.table) : []),
	];
};

export const listCardEvidenceAddresses = ({
	card,
	uses,
	otherPanels,
	cost,
}) => {
	return [
		...listHeadingAddresses(card),
		...uses.flatMap(listRecordAddresses),
		...otherPanels.flatMap(listPanelAddresses),
		...listNumberAddresses(card),
		...(cost ? listPanelAddresses(cost) : []),
	];
};
