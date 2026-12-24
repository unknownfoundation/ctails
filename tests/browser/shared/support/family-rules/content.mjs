// Record visible text, its clipping boxes, outbound-link attributes and groups of direct children.
export const readVisibleContent = (layout, isControl, readForestEllipsis) => {
	const namespace = "http://www.w3.org/1999/xhtml";
	const field =
		"[data-field], [data-field-fill], [data-count], [data-supplement]";
	const region =
		'main, article, section, aside, li, td, dialog, [role="dialog"], [role="alertdialog"]';
	const list = 'ol, ul, menu, [role="list"]';
	// A table cell or a definition group is read under its own heading or term.
	const valueCell = "td, th, dd, dl > div";
	const quote = "blockquote, q, [data-quote], .quote, .quotation, .card-quote";
	const quotationContent = /^(?:open-quote|close-quote|["'][“”„‟«»‘’]["'])$/u;
	const ignoredText = "script, style, template, noscript";
	const range = document.createRange();
	const measurements = new Map();
	const dataRegions = new Set();
	const textClips = [];
	const scrollCuts = [];
	const lists = [];
	const rows = [];
	const headingGaps = [];
	const baseTarget =
		document.querySelector("base[target]")?.getAttribute("target") ?? "";
	const normalize = (text) => text.replace(/\s+/g, " ").trim();

	const getAccessibleName = (element) => {
		const references =
			element.getAttribute("aria-labelledby")?.trim().split(/\s+/) ?? [];
		const label = references
			.map((id) => document.getElementById(id)?.textContent ?? "")
			.join(" ");
		return (
			label.trim() ||
			element.getAttribute("aria-label") ||
			[...(element.labels ?? [])]
				.map((item) => item.textContent)
				.join(" ")
				.trim() ||
			(element.matches(
				'a[href], button, summary, [role="button"], [role="link"]',
			)
				? element.textContent
				: "") ||
			element.getAttribute("title") ||
			""
		);
	};

	const readTruncation = (element) => {
		const computed = layout.style(element);
		if (
			element.matches(".card .caption-text") &&
			Number(computed.webkitLineClamp) > 1 &&
			computed.webkitBoxOrient === "vertical" &&
			computed.overflow === "hidden"
		) {
			return { caption: true, fullText: element.textContent };
		}
		const style =
			computed.textOverflow === "ellipsis" || computed.webkitLineClamp === "1";
		if (!style) return null;
		const singleLine =
			computed.whiteSpace === "nowrap" ||
			computed.webkitLineClamp === "1" ||
			computed.textWrapMode === "nowrap";
		const fullText = element.textContent;
		return { singleLine, fullText, name: getAccessibleName(element) };
	};

	const clipTextAxes = ({
		fragment,
		element,
		bounds,
		clipsX,
		clipsY,
		owner,
		text,
		clipsOfNode,
	}) => {
		if (!(clipsX || clipsY)) return fragment;
		// Keep an unclipped axis open so the judge compares only axes that actually cut text.
		const limits = {
			left: clipsX ? bounds.left : fragment.left,
			right: clipsX ? bounds.right : fragment.right,
			top: clipsY ? bounds.top : fragment.top,
			bottom: clipsY ? bounds.bottom : fragment.bottom,
		};
		if (
			fragment.left < limits.left ||
			fragment.right > limits.right ||
			fragment.top < limits.top ||
			fragment.bottom > limits.bottom
		) {
			clipsOfNode.push({
				selector: layout.selector(owner),
				clipper: layout.selector(element),
				text,
				box: fragment,
				bounds: limits,
				truncation:
					readForestEllipsis(element, layout.style(element)) ||
					readTruncation(element),
			});
		}
		const shown = layout.intersect(fragment, limits);
		if (!layout.hasArea(shown)) {
			return null;
		}
		fragment = shown;
		return fragment;
	};

	const clipTextFragment = ({ clip, fragment, owner, text, clipsOfNode }) => {
		const { element, bounds, clipsX, clipsY, scrollsX, scrollsY } = clip;

		fragment = clipTextAxes({
			fragment,
			element,
			bounds,
			clipsX,
			clipsY,
			owner,
			text,
			clipsOfNode,
		});
		if (!fragment) return null;
		// A user can move a scrolling slice into view before any outer clip applies.
		if (scrollsY && layout.isBoxInPage(element)) {
			scrollCuts.push({
				selector: layout.selector(owner),
				kind: "text",
				clipper: layout.selector(element),
				text,
				inWindow: Boolean(element.closest(layout.windows)),
				pinned: layout.isPinned(element),
				box: fragment,
				bounds,
			});
		}
		if (scrollsX || scrollsY) {
			const x = scrollsX ? bounds.left - fragment.left : 0;
			const y = scrollsY ? bounds.top - fragment.top : 0;
			fragment = layout.intersect(
				{
					left: fragment.left + x,
					right: fragment.right + x,
					top: fragment.top + y,
					bottom: fragment.bottom + y,
				},
				bounds,
				{ x: scrollsX, y: scrollsY },
			);
		}
		return fragment;
	};

	const measureText = (owner, node, clips) => {
		range.selectNodeContents(node);
		const text = normalize(node.textContent);
		let readable = false;
		const clipsOfNode = [];
		for (const rect of range.getClientRects()) {
			let fragment = layout.box(rect);
			if (!layout.hasArea(fragment)) continue;
			for (const clip of clips) {
				fragment = clipTextFragment({
					clip,
					fragment,
					owner,
					text,
					clipsOfNode,
				});
				if (!fragment) break;
			}
			if (fragment && layout.hasArea(fragment)) readable = true;
		}
		// No part of the node showing means it is kept for a screen reader, not cut.
		for (const clip of clipsOfNode)
			textClips.push({ ...clip, hidden: !readable });
		return readable;
	};

	const markRegions = (element) => {
		for (let current = element; current; current = current.parentElement) {
			if (current.matches(region)) dataRegions.add(current);
		}
	};

	const readQuotation = (element) => {
		if (element.matches(quote))
			return (
				element.localName +
				(element.className ? `.${[...element.classList].join(".")}` : "")
			);
		for (const pseudo of ["::before", "::after"]) {
			const computed = getComputedStyle(element, pseudo);
			if (
				computed.display !== "none" &&
				computed.visibility === "visible" &&
				quotationContent.test(computed.content)
			) {
				return `${pseudo} ${computed.content}`;
			}
		}
		return "";
	};

	const readLink = (element) => {
		if (!element.matches("a[href], area[href]")) return null;
		const parentList = element.matches("li > a[data-address-path]")
			? element.parentElement.parentElement
			: null;
		const sourceAddresses = parentList?.matches("ol")
			? [
					...parentList.querySelectorAll(":scope > li > a[data-address-path]"),
				].map((link) => link.href)
			: null;
		return {
			href: element.href,
			rawHref: element.getAttribute("href"),
			sourceAddresses,
			siteBar: element.matches(".fam a.fam-item"),
			fullAddress: element.dataset.addressPath === "full",
			addressLabel: sourceAddresses
				? element.querySelector(".source-address")?.textContent
				: undefined,
			target: element.getAttribute("target") ?? baseTarget,
			rel: element.getAttribute("rel") ?? "",
		};
	};

	// Free space is shared out inside the padding, so a pushed group ends at the content edge.
	const readContentBox = (element) => {
		const { left, top, right, bottom } = layout.rectangle(element);
		const computed = layout.style(element);
		const edge = (property) => Number.parseFloat(computed[property]);
		return {
			left: left + edge("borderLeftWidth") + edge("paddingLeft"),
			top: top + edge("borderTopWidth") + edge("paddingTop"),
			right: right - edge("borderRightWidth") - edge("paddingRight"),
			bottom: bottom - edge("borderBottomWidth") - edge("paddingBottom"),
		};
	};

	// Compare the first body line of repeated sections in the same group. The block's
	// line box, rather than the glyph's ink, keeps ascenders and fonts from changing the gap.
	const headingGapOf = (section) => {
		if (!section.matches("section, article, li")) return null;
		const [heading, body] = [...section.children].filter((child) =>
			measurements.has(child),
		);
		if (!(heading?.matches("h2, h3, h4, h5, h6") && body?.matches("p")))
			return null;
		const titleBox = layout.rectangle(heading);
		const textBox = layout.rectangle(body);
		if (
			!(layout.hasArea(titleBox) && layout.hasArea(textBox)) ||
			Math.min(titleBox.right, textBox.right) <=
				Math.max(titleBox.left, textBox.left)
		)
			return null;
		const role = [
			section.localName,
			section.className,
			heading.localName,
			heading.className,
			body.className,
		].join(" ");
		return {
			role,
			from: layout.selector(heading),
			to: layout.selector(body),
			gap: textBox.top - titleBox.bottom,
		};
	};

	const readHeadingGaps = (parent, children) => {
		const byRole = new Map();
		for (const { child: section } of children) {
			const gap = headingGapOf(section);
			if (!gap) continue;
			const { role, ...measured } = gap;
			if (!byRole.has(role)) byRole.set(role, []);
			byRole.get(role).push(measured);
		}
		for (const gaps of byRole.values()) {
			if (gaps.length >= 2)
				headingGaps.push({ selector: layout.selector(parent), gaps });
		}
	};

	const readGroups = (element) => {
		const children = [...element.children]
			.filter((child) => measurements.has(child) && !layout.isDecorative(child))
			.map((child) => ({
				child,
				selector: layout.selector(child),
				box: layout.rectangle(child),
			}))
			.filter(({ box }) => layout.hasArea(box));
		if (children.length < 2) return;
		readHeadingGaps(element, children);
		const bounds = readContentBox(element);
		const group = (members) => ({
			selector: layout.selector(element),
			bounds,
			children: members.map(({ child, selector, box }) => ({
				selector,
				box,
				inline: layout.style(child).display === "inline",
				// a tilt or a scale set through the individual properties turns the rectangle into the box that holds the card, as `transform` does
				transformed: ["transform", "rotate", "scale"].some(
					(property) => layout.style(child)[property] !== "none",
				),
				// an item set out of the flow (as the foot's version at its right end) is no member of the row's gaps
				outOfFlow: ["absolute", "fixed"].includes(layout.style(child).position),
				// A label beside a control that shows is its caption; a label for a hidden control is the control's face.
				caption:
					child.matches("label") &&
					Boolean(child.control) &&
					layout.isPainted(child.control),
			})),
		});
		const controls = children.filter(
			({ child }) =>
				isControl(child) || (child.matches("label") && child.control),
		);
		if (element.matches(list)) lists.push(group(children));
		if (controls.length >= 2) rows.push(group(controls));
	};

	const appendElementText = (node, text) => {
		const value = visit(node);
		const display = layout.style(node).display;
		text.push(/^(?:inline|contents)/.test(display) ? value : ` ${value} `);
	};

	const readChildText = (element, ownsText) => {
		const direct = [];
		const text = [];
		let clips;
		for (const node of element.childNodes) {
			if (node.nodeType === Node.ELEMENT_NODE) {
				appendElementText(node, text);
				continue;
			}
			if (ownsText && node.nodeType === Node.TEXT_NODE) {
				if (!node.textContent.trim()) {
					text.push(node.textContent);
					continue;
				}
				clips ??= [...layout.clipAncestors(element, { includeSelf: true })];
				if (measureText(element, node, clips)) {
					direct.push(node.textContent);
					text.push(node.textContent);
				}
			}
		}
		return { text, direct };
	};

	const readVisualRecords = (element, recordId) => {
		const picture =
			recordId && element.querySelector('[role="img"][aria-label]');
		const specimen =
			element.matches(".row-faces > li") &&
			element.querySelector(":scope > .card");
		const example =
			specimen &&
			layout.isPainted(specimen) &&
			JSON.stringify([
				specimen.dataset.kind,
				specimen.dataset.suit,
				specimen.querySelector(".art use")?.getAttribute("href"),
			]);
		const tableCard =
			element.matches(
				".pile-stack > :is(.pile-layer,.top-card)[data-card], .shuffle-stage > .shuffle-card[data-card]",
			) &&
			element.querySelector(
				':scope > .card[role="img"], :scope > .shuffle-face > .card[role="img"]',
			);
		const tableRecord =
			tableCard && layout.isPainted(tableCard) && getAccessibleName(tableCard)
				? element.dataset.card
				: null;
		const visualRecord =
			example ||
			tableRecord ||
			(picture && layout.isPainted(picture) && getAccessibleName(picture)
				? recordId
				: null);
		const seatPortrait =
			element.hasAttribute("data-seat-record") &&
			element.querySelector('[role="img"][aria-label]');
		const seatRecord =
			seatPortrait && getAccessibleName(seatPortrait)
				? element.getAttribute("data-seat-record")
				: null;
		return { visualRecord, seatRecord };
	};

	const readNamedLink = ({ link, element, childMeasurements, full }) => {
		const name = link && getAccessibleName(element);
		const namedChildren = childMeasurements.filter((child) => child?.namedLink);
		const namedLink = (() => {
			if (name) {
				return { href: link.href, name };
			}
			if (namedChildren.length === 1 && namedChildren[0].text === full) {
				return namedChildren[0].namedLink;
			}
			return null;
		})();
		return namedLink;
	};

	const recordContent = ({
		element,
		parent,
		painted,
		full,
		ownText,
		sameChild,
		listRef,
		recordId,
		seatRecord,
		visualRecord,
		namedLink,
		link,
	}) => {
		measurements.set(element, {
			selector: layout.selector(element),
			parent: parent ? layout.selector(parent) : null,
			box: painted ? layout.visibleWidthBox(element) : null,
			decorative: layout.isDecorative(element),
			clipX: painted ? layout.clipSpanX(element) : null,
			inert: Boolean(element.closest("[inert]")),
			labelled: Boolean(element.closest("[data-label]")),
			cell: element.matches(valueCell),
			text: full,
			ownText,
			textOwner:
				Boolean(ownText) ||
				(!sameChild &&
					element.matches("label, button, a, th, dt, [data-field]")),
			listRef,
			recordId,
			seatRecord,
			visualRecord,
			namedLink,
			quotation: painted ? readQuotation(element) : "",
			link,
		});
	};

	const recordSvgElement = (element) => {
		if (element.localName === "svg" && layout.isPainted(element)) {
			measurements.set(element, {
				selector: layout.selector(element),
				box: layout.visibleWidthBox(element),
				decorative: layout.isDecorative(element),
			});
		}
	};

	const visit = (element) => {
		if (element.namespaceURI !== namespace || element.matches(ignoredText)) {
			recordSvgElement(element);
			return "";
		}
		const painted = layout.isPainted(element);
		const computed = layout.style(element);
		if (
			computed.display === "none" ||
			Number(computed.opacity) === 0 ||
			layout.isScreenReaderOnly(element)
		)
			return "";
		const ownsText = painted || computed.display === "contents";
		const { text, direct } = readChildText(element, ownsText);
		if (!ownsText) return text.join("");
		const full = normalize(text.join(""));
		const ownText = normalize(direct.join(" "));
		const parent = element.parentElement;
		const childMeasurements = [...element.children].map((child) =>
			measurements.get(child),
		);
		const sameChild = childMeasurements.some((child) => child?.text === full);
		const listRef = parent?.matches(list)
			? parent.getAttribute("data-field")
			: null;
		const recordId = parent?.matches(list)
			? element.getAttribute("data-record-id")
			: null;
		const { visualRecord, seatRecord } = readVisualRecords(element, recordId);
		const link = painted ? readLink(element) : null;
		const namedLink = readNamedLink({ link, element, childMeasurements, full });
		if (element.matches(field)) markRegions(element);
		recordContent({
			element,
			parent,
			painted,
			full,
			ownText,
			sameChild,
			listRef,
			recordId,
			seatRecord,
			visualRecord,
			namedLink,
			link,
		});
		readGroups(element);
		return text.join("");
	};

	visit(document.body);
	const elements = [...measurements].map(([element, measured]) => ({
		...measured,
		dataRegion: Boolean(
			element.closest(field) ||
				(element.closest(region) && dataRegions.has(element.closest(region))),
		),
	}));
	return { elements, textClips, scrollCuts, lists, rows, headingGaps };
};
