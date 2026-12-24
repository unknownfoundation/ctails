// Collect painted faces and layout measurements that HTML and style declarations cannot establish.
export const createAppearanceReader = (layout, controls, shadowToken) => {
	const SOURCE =
		"a.source-link[href]:not([data-web-search]), a.section-source[href], a[data-address-path][href]";
	const SCHEDULE_RAIL = ".section-lists > ul";
	const HEADING = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
	const ROW_HEADING = 'th[scope="row"], [role="rowheader"]';
	const BLOCK =
		'main, article, section, aside, details, dialog, li, tr, dd, [role="dialog"], [role="alertdialog"], [data-explanation], [data-notice]';
	const SHEET =
		'dialog.dialog-sheet[open], .dialog-sheet:not(dialog):is([role="dialog"], [role="alertdialog"])';
	const SURFACE = `${SHEET}, [popover]:popover-open`;
	const FOOTER = '.dialog-sheet-actions, footer, [role="contentinfo"]';
	const ACTION =
		'button, a[href], input:is([type="submit"], [type="button"]), [role="button"]';
	const CONTENT_BOX =
		'img, svg, video, canvas, hr, input, select, textarea, button, a[href], label, summary, [role="button"], .question-content';
	const STANDALONE_ACTION =
		'button:not([type]), [type="submit"], .action-button';
	const ANSWER_FACE = ".choice-face";
	const OPTION =
		'.choice-face, [role="option"], [role="radio"], [role="checkbox"], [aria-pressed], input:is([type="radio"], [type="checkbox"]), select';
	const FACE =
		".action-button > span, .press-control > .press-face, .chip > span, .choice > .choice-face";
	const CORNERS = [
		"borderTopLeftRadius",
		"borderTopRightRadius",
		"borderBottomLeftRadius",
		"borderBottomRightRadius",
	];
	const BORDER_STYLES = [
		"borderTopStyle",
		"borderRightStyle",
		"borderBottomStyle",
		"borderLeftStyle",
	];
	const LENGTH_PART = /(?:calc\([^)]*\)|[^\s])+/g;
	const FONT_UNIT = Number.parseFloat(
		layout.style(document.documentElement).fontSize,
	);
	const FULL_PERCENT = 100;
	const HALF = 2;
	const TRANSPARENT = "rgba(0, 0, 0, 0)";
	const PSEUDO_FACES = ["::after", "::before"];
	const EDGE_TOLERANCE = 1;
	const { selector, rectangle, style, hasArea, isPainted } = layout;
	const color = document.createElement("span").style;
	const lastWord = /\S+\s*$/u;

	const length = (value, whole = 0) => {
		if (!value?.trim()) return 0;
		const number = Number.parseFloat(value);
		if (value.endsWith("%")) return (whole * number) / FULL_PERCENT;
		if (value.endsWith("rem")) return FONT_UNIT * number;
		if (value.startsWith("calc(")) {
			const sum = CSSNumericValue.parse(value).toSum("px", "percent");
			return [...sum.values].reduce(
				(total, term) =>
					total +
					(term.unit === "percent"
						? (whole * term.value) / FULL_PERCENT
						: term.value),
				0,
			);
		}
		return number;
	};

	const tokenLength = (element, token) =>
		length(style(element).getPropertyValue(token).trim());
	const shown = (element) =>
		isPainted(element) &&
		!element.closest("[inert]") &&
		hasArea(rectangle(element));
	const face = (element) =>
		[...element.children].find(
			(child) => child.matches(FACE) && shown(child),
		) ?? element;
	const ranges = (element) => {
		const nodes = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		const text = [];
		for (let node = nodes.nextNode(); node; node = nodes.nextNode()) {
			if (
				node.data.trim() &&
				shown(node.parentElement) &&
				!node.parentElement.closest("svg, script, style")
			)
				text.push(node);
		}
		return text;
	};

	const readControl = (element, phase, dashedOnly = false) => {
		if (!shown(element)) return [];
		return [...new Set([element, face(element)])].flatMap((part) => {
			const computed = style(part);
			const borderLayers = [computed, ...coveringLayers(part)];
			const borders = borderLayers.flatMap((layer) =>
				BORDER_STYLES.map((property) => layer[property]),
			);
			if (dashedOnly)
				return borders.includes("dashed")
					? [{ selector: selector(part), phase, borders }]
					: [];
			const { width, height } = part.getBoundingClientRect();
			// Offset sizes keep rotated cards in their own box coordinates.
			const turns = computed.transform !== "none" || computed.rotate !== "none";
			const boxWidth = turns ? part.offsetWidth : width;
			const boxHeight = turns ? part.offsetHeight : height;
			return [
				{
					selector: selector(part),
					phase,
					width: boxWidth,
					height: boxHeight,
					borders,
					radius: Math.max(
						...CORNERS.map((property) => {
							const amounts = computed[property].match(LENGTH_PART) ?? [];
							return length(amounts.at(-1), boxHeight);
						}),
					),
				},
			];
		});
	};

	const coveringLayers = (element) => {
		return PSEUDO_FACES.map((pseudo) =>
			getComputedStyle(element, pseudo),
		).filter(
			(layer) =>
				layer.content !== "none" &&
				layer.content !== "normal" &&
				layer.position === "absolute" &&
				layer.top === "0px" &&
				layer.right === "0px" &&
				layer.bottom === "0px" &&
				layer.left === "0px" &&
				Number(layer.opacity) > 0 &&
				layer.visibility === "visible",
		);
	};

	const background = (element) => {
		return (
			coveringLayers(element).find(
				(layer) =>
					layer.opacity === "1" && layer.backgroundColor !== TRANSPARENT,
			)?.backgroundColor ?? style(element).backgroundColor
		);
	};

	const headingFor = (link) => {
		const plate = link.closest(".title-row, .kind-head")?.firstElementChild;
		if (plate && shown(plate)) return plate;
		const inside = link.closest(`${HEADING}, ${ROW_HEADING}`);
		if (inside) return inside;
		for (
			let part = link;
			part.parentElement && !part.matches(BLOCK);
			part = part.parentElement
		) {
			for (
				let earlier = part.previousElementSibling;
				earlier;
				earlier = earlier.previousElementSibling
			) {
				if (earlier.matches(HEADING) && shown(earlier)) return earlier;
			}
			// The links following a heading share its local wrapper. A heading elsewhere is a different line.
			if (part.parentElement.matches(BLOCK)) break;
		}
		return null;
	};

	const wordLines = (heading) => {
		const node = ranges(heading)
			.filter((targetNode) => !targetNode.parentElement.closest(SOURCE))
			.at(-1);
		if (!node) return [];
		const match = lastWord.exec(node.data);
		const range = document.createRange();
		range.setStart(node, match.index);
		range.setEnd(node, node.data.trimEnd().length);
		return [...range.getClientRects()].filter(hasArea).map(layout.box);
	};

	const sourceBlocks = (element) => {
		const blocks = [];
		for (
			let block = element.closest(BLOCK);
			block;
			block = block.parentElement?.closest(BLOCK)
		)
			blocks.unshift(block);
		blocks.unshift(document.body);
		return blocks;
	};

	const readSources = (inScreen) => {
		const headings = new Map();
		const sources = [];
		for (const element of document.querySelectorAll(`${HEADING}, ${SOURCE}`)) {
			if (!inScreen(element)) continue;
			const blocks = sourceBlocks(element);
			if (element.matches(HEADING)) {
				const level =
					Number(
						element.getAttribute("aria-level") || element.localName.slice(1),
					) || 2;
				const block = blocks.at(-1);
				const earlier = headings.get(block) ?? [];
				headings.set(block, [
					...earlier.filter((sectionHeading) => sectionHeading.level < level),
					{ level, selector: selector(element) },
				]);
				continue;
			}
			const scope = blocks.flatMap((block) => [
				selector(block),
				...(headings.get(block) ?? []).map(
					(sectionHeading) => sectionHeading.selector,
				),
			]);
			const heading = element.matches(".section-source")
				? headingFor(element)
				: null;
			const marks = [...element.querySelectorAll("svg, img")].filter(shown);
			const markLines = (() => {
				if (heading) {
					if (marks.length) {
						return marks.map(rectangle);
					}
					return [...element.getClientRects()].map(layout.box);
				}
				return [];
			})();
			const name =
				element.textContent.replace(/\s+/g, " ").trim() ||
				element.getAttribute("aria-label") ||
				"";
			const lines = new Set(
				ranges(element).flatMap((node) => {
					const range = document.createRange();
					range.selectNodeContents(node);
					return [...range.getClientRects()]
						.filter(hasArea)
						.map((box) => box.top);
				}),
			);
			const headingBox = heading && rectangle(heading);
			const markBox = rectangle(element);
			const scheduleRail = element.closest(SCHEDULE_RAIL);
			const beneathPlate =
				heading?.matches(".plate") &&
				markBox.top >= headingBox.bottom &&
				Math.abs(markBox.left - headingBox.left) <= EDGE_TOLERANCE &&
				markBox.top - headingBox.bottom <=
					tokenLength(element, "--window-row-gap");
			sources.push({
				selector: selector(element),
				name,
				listed: element.hasAttribute("data-address-path"),
				href: element.href,
				scope,
				...(element.closest(".source-links-large") && { fullTarget: true }),
				height: markBox.bottom - markBox.top,
				lines: lines.size,
				beneathPlate,
				background: background(element),
				...(scheduleRail && {
					scheduleRail: selector(scheduleRail),
					lineHeight: Number.parseFloat(style(element).lineHeight),
					fontSize: Number.parseFloat(style(element).fontSize),
				}),
				headingLines: (() => {
					if (heading) {
						if (heading.matches(".plate, .kind-head > h2")) {
							return [headingBox];
						}
						return wordLines(heading);
					}
					return [];
				})(),
				markLines,
			});
		}
		return sources;
	};

	const optionFace = (option) => {
		if (!option.matches("input")) return face(option);
		const label = [...(option.labels ?? [])].find(shown);
		// A radio can be drawn by its label's face while its own native box remains invisible.
		if (label) {
			if (
				face(label) === label &&
				option.nextElementSibling &&
				shown(option.nextElementSibling)
			) {
				return option.nextElementSibling;
			}
			return face(label);
		}
		return option;
	};

	const bottomWithinAncestor = ({ parent, clip, computed, bottom, rows }) => {
		if (clip?.scrollsY) {
			// A reading with its actions inside the scroller keeps the gap from the last content box.
			bottom = rows.some((row) => parent.contains(row))
				? Math.min(bottom, clip.bounds.bottom)
				: clip.bounds.bottom;
		} else {
			bottom += Number.parseFloat(computed.paddingBottom);
			if (clip?.clipsY) bottom = Math.min(bottom, clip.bounds.bottom);
		}
		return bottom;
	};

	const recordContentText = ({ sheet, outsideActions, record }) => {
		for (const node of ranges(sheet)) {
			if (!outsideActions(node.parentElement)) continue;
			const range = document.createRange();
			range.selectNodeContents(node);
			const element = node.parentElement;
			const computed = style(element);
			const lineHeight = Number.parseFloat(computed.lineHeight);
			for (const box of range.getClientRects()) {
				const leading = Number.isFinite(lineHeight)
					? Math.max(0, (lineHeight - box.height) / HALF)
					: 0;
				const padding =
					computed.display === "inline"
						? 0
						: Number.parseFloat(computed.paddingBottom) +
							Number.parseFloat(computed.borderBottomWidth);
				record(element, layout.box(box), leading + padding);
			}
		}
	};

	const contentBottom = (sheet, rows) => {
		const outsideActions = (element) =>
			element.closest(SURFACE) === sheet &&
			!rows.some((row) => row.contains(element)) &&
			shown(element) &&
			!layout.isDecorative(element);
		const boxes = [];
		const record = (element, box, leading = 0) => {
			if (!hasArea(box)) return;
			let bottom = box.bottom + leading;
			const clips = new Map(
				[...layout.clipAncestors(element)].map((clip) => [clip.element, clip]),
			);
			for (
				let parent = element.parentElement;
				parent && parent !== sheet;
				parent = parent.parentElement
			) {
				const clip = clips.get(parent);
				const computed = style(parent);
				bottom = bottomWithinAncestor({ parent, clip, computed, bottom, rows });
				bottom += Number.parseFloat(computed.borderBottomWidth);
			}
			boxes.push(bottom);
		};
		recordContentText({ sheet, outsideActions, record });
		for (const element of sheet.querySelectorAll(CONTENT_BOX)) {
			if (outsideActions(element)) record(element, rectangle(element));
		}
		return boxes.length ? Math.max(...boxes) : null;
	};

	const readSheet = (sheet) => {
		const reading = sheet.querySelector(".question-body");
		if (!reading) return readSheetAtScroll(sheet);
		// Inspect an action at the scroll position where a keyboard or a pointer can reach it.
		const before = reading.scrollTop;
		reading.scrollTop = reading.scrollHeight;
		try {
			return readSheetAtScroll(sheet);
		} finally {
			reading.scrollTop = before;
		}
	};

	const readSheetActions = ({ sheet, rows, options }) => {
		const actions = [...sheet.querySelectorAll(ACTION)]
			.filter(
				(element) =>
					element.closest(SURFACE) === sheet &&
					shown(element) &&
					(rows.some((targetRow) => targetRow.contains(element)) ||
						(element.matches(STANDALONE_ACTION) &&
							!element.closest("header, fieldset, .choice-face") &&
							!options.some((option) => element.contains(option)))),
			)
			.map((element) => ({
				selector: selector(element),
				box: rectangle(element),
				quiet: element.matches(".quiet-button"),
				main: element.hasAttribute("data-page-main"),
				background: background(face(element)),
			}));
		return actions;
	};

	const readActionRowEdges = ({ row, sheet, actions, paddingBox }) => {
		const rtl = style(row ?? sheet).direction === "rtl";
		const start = rtl ? "right" : "left";
		const end = rtl ? "left" : "right";
		const inlineDelta = (first, second) =>
			(rtl ? -1 : 1) * (first.box[start] - second.box[start]);
		const ordered = [...actions].sort(inlineDelta);
		const bounds = row ? layout.clientBox(row) : paddingBox;
		const startPadding = Number.parseFloat(
			style(row ?? sheet).paddingInlineStart,
		);
		const endPadding = Number.parseFloat(style(row ?? sheet).paddingInlineEnd);
		const rowStart = bounds[start] + (rtl ? -startPadding : startPadding);
		const rowEnd = bounds[end] + (rtl ? endPadding : -endPadding);
		return { ordered, start, end, rowStart, rowEnd };
	};

	const readActionPlacement = ({ sheet, rows, actions, paddingBox }) => {
		const row = rows[0];
		const actionBlock = row?.closest(".dialog-sheet-foot") ?? row;
		const bottom = actions.length ? contentBottom(sheet, rows) : null;
		const startY = actionBlock
			? rectangle(actionBlock).top
			: Math.min(...actions.map((action) => action.box.top));
		const endY = Math.min(...actions.map((action) => action.box.bottom));
		const oneRow = Math.max(...actions.map((action) => action.box.top)) < endY;
		const { ordered, start, end, rowStart, rowEnd } = readActionRowEdges({
			row,
			sheet,
			actions,
			paddingBox,
		});
		// Recovery can have the keyboard main role and still wear the quieter face.
		const main =
			ordered.findLast((action) => action.main) ??
			ordered.findLast((action) => !action.quiet);
		const quiet = ordered.find((action) => action.quiet && action !== main);
		const placedAt = (action, edge, position) =>
			Math.abs(action.box[edge] - position) <= EDGE_TOLERANCE;
		return {
			actionRows: !(row && oneRow) ? 2 : rows.length,
			actionRowIsLast: bottom === null || bottom <= startY + EDGE_TOLERANCE,
			quietAtStart:
				!quiet || (quiet === ordered[0] && placedAt(quiet, start, rowStart)),
			mainAtEnd: Boolean(
				main && main === ordered.at(-1) && placedAt(main, end, rowEnd),
			),
			spaceBeforeActions: bottom === null ? 0 : startY - bottom,
		};
	};

	const readSheetAtScroll = (sheet) => {
		const rows = [...sheet.querySelectorAll(FOOTER)].filter(
			(targetRow) =>
				shown(targetRow) &&
				targetRow.closest(SURFACE) === sheet &&
				!targetRow.parentElement.closest(FOOTER),
		);
		const options = [...sheet.querySelectorAll(OPTION)]
			.filter(
				(option) =>
					option.closest(SURFACE) === sheet && !option.closest(FOOTER),
			)
			.map(optionFace)
			.filter(shown);
		const kind = sheet.matches(".dialog-sheet-reading") ? "reading" : "action";
		const headerActions = [
			...sheet.querySelectorAll(`:scope > header :is(${ACTION})`),
		]
			.filter((element) => element.closest(SURFACE) === sheet && shown(element))
			.map((element) => ({
				selector: selector(element),
				quiet: element.matches(".quiet-button"),
				isClose: element.matches('button[data-do="close"]'),
			}));
		const actions = readSheetActions({ sheet, rows, options });
		const box = rectangle(sheet);
		const paddingBox = layout.clientBox(sheet);
		const { spaceBeforeActions, ...placement } = readActionPlacement({
			sheet,
			rows,
			actions,
			paddingBox,
		});
		const sheetStyle = style(sheet);
		const shadowAtGround = sheet.matches(".question-window")
			? "--wood-shadow"
			: null;
		color.color = shadowAtGround
			? sheetStyle.getPropertyValue(shadowAtGround).trim()
			: (shadowToken ?? "");
		return {
			selector: selector(sheet),
			box,
			paddingBox,
			shadow: sheetStyle.boxShadow,
			shadowColor: color.color,
			actions,
			kind,
			headerActions,
			optionBackgrounds: [...new Set(options.map(background))],
			...placement,
			footerGap: tokenLength(document.documentElement, "--window-row-gap"),
			spaceBeforeActions,
		};
	};

	const read = () => {
		const modal = [...document.querySelectorAll("dialog:modal")].at(-1);
		const inScreen = (element) =>
			(!modal || modal.contains(element)) && shown(element);
		const target = tokenLength(document.documentElement, "--target");
		return {
			controls: controls
				.all()
				.flatMap((element) => readControl(element, "initial")),
			sheets: [...document.querySelectorAll(SHEET)]
				.filter(shown)
				.map(readSheet),
			sources: readSources(inScreen),
			choiceBackgrounds: [
				...new Set(
					[...document.querySelectorAll(ANSWER_FACE)]
						.filter(inScreen)
						.map(background),
				),
			],
			buttonHeight: target,
			iconButtonSize: target,
		};
	};

	const readDashedControls = (phase) =>
		controls.all().flatMap((element) => readControl(element, phase, true));
	return { read, readControl, readDashedControls };
};
