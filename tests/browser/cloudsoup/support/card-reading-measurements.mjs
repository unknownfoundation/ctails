// Every line of every paragraph of the card, against the measure at the paragraph's own type size. The function runs in
// the page, so the constants it needs arrive as arguments.
const linesBeyondMeasure = (
	readTextBoxes,
	{ tolerance, sampleLength, skip = ".visually-hidden, svg" },
) => {
	const probe = document.createElement("span");
	probe.style.cssText = "display:block;width:var(--measure)";
	const beyond = [];
	let checked = 0;
	for (const paragraph of document.querySelectorAll(".column-main p")) {
		if (!paragraph.getClientRects().length || paragraph.closest(".table-frame"))
			continue;
		paragraph.append(probe);
		const measure = probe.getBoundingClientRect().width;
		probe.remove();
		for (const { text, boxes } of readTextBoxes(paragraph, skip)) {
			for (const { width } of boxes) {
				checked++;
				if (width > measure + tolerance)
					beyond.push({
						text: text.slice(0, sampleLength),
						width,
						measure,
					});
			}
		}
	}
	return { checked, beyond };
};

const smallCardText = (floor, sampleLength) => {
	const texts = document.createTreeWalker(
		document.querySelector(".soup-service"),
		NodeFilter.SHOW_TEXT,
	);
	const findings = [];
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		const element = node.parentElement;
		if (
			!node.data.trim() ||
			element.closest(".visually-hidden, svg") ||
			!element.getClientRects().length
		)
			continue;
		const size = parseFloat(getComputedStyle(element).fontSize);
		if (size < floor)
			findings.push({ size, text: node.data.trim().slice(0, sampleLength) });
	}
	return findings;
};

// The rightmost edge any text of the card's uses and panels reaches, beside the column's right edge and the desktop
// gutter. A table scrolls in its own frame, so its cells say nothing of how the sections lie; the figures already
// fill the column and so say nothing of the sections either.
const readingReach = () => {
	const column = document.querySelector(".column-main");
	const probe = document.createElement("span");
	probe.style.cssText = "display:block;width:var(--gutter-wide)";
	column.append(probe);
	const gutter = probe.getBoundingClientRect().width;
	probe.remove();
	let right = 0;
	for (const section of column.querySelectorAll(".use-section, .panel")) {
		const texts = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
		for (let node = texts.nextNode(); node; node = texts.nextNode()) {
			if (
				!node.data.trim() ||
				node.parentElement.closest(".visually-hidden, svg, .table-frame")
			)
				continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			for (const rect of range.getClientRects())
				right = Math.max(right, rect.right);
		}
	}
	return { right, edge: column.getBoundingClientRect().right, gutter };
};

// The card's name (its h1): the words it splits across lines although they would fit the room its plate leaves it beside
// the icon (a break stands at a space or after a hyphen, and a word longer than that room is the one excuse, named apart),
// and whether anything of the plate reaches past the window. The function runs in the page, so its constants arrive as
// arguments.
const nameBreaks = (tolerance) => {
	const name = document.querySelector(".service-head h1");
	const plate = name.closest(".plate");
	const style = getComputedStyle(plate);
	const taken = [...plate.children]
		.filter(
			(child) => child !== name && child.getBoundingClientRect().width > 0,
		)
		.reduce(
			(sum, child) =>
				sum +
				child.getBoundingClientRect().width +
				Number.parseFloat(style.columnGap),
			0,
		);
	const available =
		plate.getBoundingClientRect().width -
		Number.parseFloat(style.paddingLeft) -
		Number.parseFloat(style.paddingRight) -
		taken;
	const probe = document.createElement("span");
	probe.style.cssText =
		"position:absolute;visibility:hidden;white-space:nowrap";
	name.append(probe);
	const broken = [];
	const excused = [];
	const texts = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
	for (let node = texts.nextNode(); node; node = texts.nextNode()) {
		if (
			!node.data.trim() ||
			node.parentElement.closest(".visually-hidden, svg") ||
			probe.contains(node)
		)
			continue;
		for (const word of node.data.matchAll(/[^\s-]+/g)) {
			const range = document.createRange();
			range.setStart(node, word.index);
			range.setEnd(node, word.index + word[0].length);
			if (
				new Set([...range.getClientRects()].map((box) => Math.round(box.top)))
					.size < 2
			)
				continue;
			probe.textContent = word[0];
			(probe.getBoundingClientRect().width > available + tolerance
				? excused
				: broken
			).push(word[0]);
		}
	}
	probe.remove();
	const overflows =
		document.documentElement.scrollWidth > innerWidth ||
		name.getBoundingClientRect().right >
			plate.getBoundingClientRect().right + tolerance;
	return { broken, excused, overflows };
};

// The one setting that holds options: where its words and its options lie against each other.
const settingBoxes = () => {
	const setting = document.querySelector(
		".settings > .setting:only-child:has(.options)",
	);
	if (!setting) return null;
	const box = (element) => {
		const { left, right, top, bottom } = element.getBoundingClientRect();
		return { left, right, top, bottom };
	};
	return {
		words: box(setting.querySelector(".set-name")),
		options: box(setting.querySelector(".options")),
	};
};

// How the foot of a card stands: the gap between two sections, the gaps from the last section to the day of the check,
// and the gap from the last of the card to the foot (the bar of Previous and Next, where the page draws it, is part of
// the card). The function runs in the page.
const footGaps = () => {
	const box = (element) => element?.getBoundingClientRect();
	const panels = [...document.querySelectorAll(".column-main > .panel")];
	const section =
		box(panels[1].querySelector(".kind-head")).top - box(panels[0]).bottom;
	const sources = document.querySelector(".column-main > .source-list");
	const bar = box(document.querySelector(".soup-bar"));
	const last = bar && bar.height > 0 ? bar : box(sources);
	return {
		section,
		toFoot: box(document.querySelector(".foot")).top - last.bottom,
	};
};

export {
	linesBeyondMeasure,
	smallCardText,
	readingReach,
	nameBreaks,
	settingBoxes,
	footGaps,
};
