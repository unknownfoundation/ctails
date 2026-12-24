import {
	HAND,
	HAND_CARD_ITEM,
	OPENING_DEAL,
	PLATE,
	REAR_CLOUD,
	RETIRED_HAND_CARDS,
	TABLE_TITLE,
} from "../consts/table-markup.mjs";

export const readTableBox = (table) => table.getBoundingClientRect();

export const readTableContentWidth = (
	table,
	measureStyle = globalThis.getComputedStyle,
) => {
	const style = measureStyle(table);
	return (
		table.clientWidth -
		parseFloat(style.paddingInlineStart) -
		parseFloat(style.paddingInlineEnd)
	);
};

export const bindTableBox = ({
	table,
	stump,
	onResize,
	observer: Observer = globalThis.ResizeObserver,
}) => {
	const observer = new Observer(onResize);
	observer.observe(table);
	observer.observe(stump);
	return observer;
};

export const readTableStump = (table, findElement) =>
	findElement(".stump", table);

export const readTableTitleBottom = (table, findElement, view = window) =>
	findElement(TABLE_TITLE, table).getBoundingClientRect().bottom + view.scrollY;

export const readHandWidths = (hand) => ({
	width: hand.clientWidth,
	scroll: hand.scrollWidth,
});

export const readVisibleHands = (seats, findElement) =>
	seats.filter((seat) => !seat.hidden).map((seat) => findElement(HAND, seat));

export const readLayoutCards = (seat, selectElements) =>
	selectElements(HAND_CARD_ITEM, seat).filter(
		(listItem) => !listItem.matches(RETIRED_HAND_CARDS),
	);

export const readLayoutCardId = (element) => element.dataset.card;

export const isOpeningDeal = (table) => table.hasAttribute(OPENING_DEAL);

export const readCloudClearance = ({ page, table, findElement }) => {
	const words = [];
	const walk = page.createTreeWalker(
		findElement(TABLE_TITLE, table),
		NodeFilter.SHOW_TEXT,
	);
	while (walk.nextNode()) {
		if (
			!(
				walk.currentNode.textContent.trim() &&
				walk.currentNode.parentElement.checkVisibility()
			)
		)
			continue;
		const range = page.createRange();
		range.selectNodeContents(walk.currentNode);
		words.push(range.getBoundingClientRect());
	}
	const plate = findElement(
		`.seat[data-place="top"]:not([hidden]) ${PLATE}`,
		table,
	)?.getBoundingClientRect();
	return { words, plate };
};

export const readStumpMatrix = (stump) => stump.getScreenCTM();

export const readStumpClouds = (stump, selectElements) =>
	selectElements(".moss > g", stump);

export const readCloudBox = (cloud) => cloud.getBBox();

export const readRearCloudBounds = (cloud) =>
	cloud.querySelector(REAR_CLOUD) ? cloud.getBoundingClientRect() : undefined;
