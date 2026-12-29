export const balloonAddressFindings = (
	address,
	whole,
	checkBalloonQuestion,
) => {
	// The browser runs this function from its source, so its green detection thresholds travel with it.
	const GREEN_CHANNEL_LEAD = 20;
	const GREEN_CHANNEL_FLOOR = 60;
	const PHONE_WIDTH = 360;
	const VERDICT_LINK_COUNT = 3;
	const findings = [];
	const params = new URL(address).searchParams;
	const state =
		params.get("example") ??
		params.get("state") ??
		params.get("screen") ??
		"home";
	const visible = (element) =>
		element?.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden]");
	const find = (selector) => document.querySelector(selector);
	const all = (selector) => [...document.querySelectorAll(selector)];
	const text = (element) => element?.textContent.trim();
	const close = (first, second) => Math.abs(first - second) <= 1;
	const width = window.visualViewport.width;
	const require = (condition, message) => {
		if (!condition) findings.push(message);
	};
	const pressable = (element) => {
		if (!whole(element)) return false;
		const {
			left,
			top,
			width: measuredWidth,
			height,
		} = element.getBoundingClientRect();
		return element.contains(
			document.elementFromPoint(left + measuredWidth / 2, top + height / 2),
		);
	};
	const above = (first, second) => {
		return (
			first.getBoundingClientRect().bottom <=
			second.getBoundingClientRect().top + 1
		);
	};
	const expectedModal = (() => {
		if (params.get("screen") === "setup") return "set";
		if (params.get("pause") === "tab-hidden") return "away";
		return params.get("dialog");
	})();
	const modal = find("dialog:modal");
	if (expectedModal)
		require(modal?.id ===
			`dialog-${expectedModal}`, "the requested native window is open");
	// An unavailable button rests at its pressed depth; its place in the row is the one without that shift.
	const readFacePlace = (action) => {
		const face = action.querySelector(":scope > span");
		const { transform } = getComputedStyle(face);
		const { e, f } = new DOMMatrix(action.disabled ? transform : "none");
		const { x, y, width: faceWidth, height } = face.getBoundingClientRect();
		return new DOMRect(x - e, y - f, faceWidth, height);
	};
	const checkModalActionGeometry = ({ actions, inOrder }) => {
		if (inOrder && actions.length === 2) {
			const [first, second] = actions.map(readFacePlace);
			const sameRow =
				close(first.top, second.top) &&
				close(first.bottom, second.bottom) &&
				second.left >= first.right;
			const stacked =
				second.top >= first.bottom && close(first.left, second.left);
			require(close(first.height, second.height) &&
				(sameRow ||
					(modal.id !== "dialog-set" &&
						width <= PHONE_WIDTH &&
						stacked)), "the painted window faces share height and follow the action row or stack");
			if (sameRow || modal.id === "dialog-leave") {
				const lineTop = (action) => {
					const face = action.querySelector(":scope > span");
					const shift =
						face.getBoundingClientRect().top - readFacePlace(action).top;
					const words = document.createTreeWalker(action, NodeFilter.SHOW_TEXT);
					for (let node = words.nextNode(); node; node = words.nextNode()) {
						if (!node.textContent.trim() || node.parentElement.closest("svg"))
							continue;
						const range = document.createRange();
						range.selectNodeContents(node);
						return range.getBoundingClientRect().top - shift;
					}
					return NaN;
				};
				const baseline = "the window action labels share a baseline";
				require(close(lineTop(actions[0]), lineTop(actions[1])), modal.id ===
					"dialog-leave"
					? `leave-window ${baseline}`
					: baseline);
			}
		}
	};

	const checkSetupWindow = ({ actions, inOrder }) => {
		if (modal.id === "dialog-set" && inOrder) {
			require(!visible(
				find("#home .masthead-large"),
			), "setup covers the background masthead");
			const form = find(".set-fields");
			require(above(
				form,
				actions[0],
			), "setup fields scroll independently of Back and Start");
			const radios = all(".length-choice").filter(visible);
			require(radios.length > 0 &&
				new Set(radios.map((radio) => radio.offsetHeight)).size ===
					1, "the setup choices have the same height");
			if (params.get("loading") === "failed") {
				const retry = find(".page-notice:popover-open [data-notice-retry]");
				require(pressable(retry) &&
					actions[1].disabled &&
					whole(actions[1]), "Retry is reachable while Start waits");
			}
		}
	};

	const checkNativeWindow = () => {
		if (modal) {
			const heading = document.getElementById(
				modal.getAttribute("aria-labelledby"),
			);
			require(whole(
				heading,
			), "the native window has its whole heading in sight");
			const actions = [
				...modal.querySelectorAll(
					".dialog-sheet-actions button, header button",
				),
			].filter((button) => !button.hidden);
			const order = {
				"dialog-set": ["back", "start"],
				"dialog-clear": ["keep", "clear"],
				"dialog-leave": ["stay", "leave"],
				"dialog-away": ["resume"],
				"dialog-about": ["close"],
			};
			const inOrder =
				order[modal.id]?.join("/") ===
				actions.map((action) => action.dataset.do).join("/");
			require(inOrder, "window actions follow the family order");
			for (const action of actions) {
				require(pressable(action), action.dataset.do +
					" is whole and uncovered in its window");
			}
			if (modal.id === "dialog-leave") {
				require(document.activeElement ===
					actions[0], "the confirmation gives initial focus to the safe action");
			}
			checkModalActionGeometry({ actions, inOrder });
			checkSetupWindow({ actions, inOrder });
		}
	};
	checkNativeWindow();
	const checkNotice = () => {
		const notice = find(".page-notice:popover-open");
		if (params.get("notice") === "progress-lost")
			require(visible(notice), "the requested notice is visible");
		if (visible(notice)) {
			const dismiss = notice.querySelector(".notice-action:not([hidden])");
			require(pressable(dismiss) &&
				!notice.contains(
					document.activeElement,
				), "the notice offers an uncovered action without taking focus");
			if (modal) {
				const aboveNotice =
					width <= PHONE_WIDTH
						? modal.querySelector(".dialog-sheet-actions")
						: modal;
				require(above(
					aboveNotice,
					notice,
				), "the native window actions stay above the notice");
			}
		}
	};
	checkNotice();
	const sky = find(".sky");
	require(Boolean(sky), "the page has its sky");
	if (sky && width <= PHONE_WIDTH) {
		require(getComputedStyle(sky).boxShadow ===
			"none", "the phone sky does not cast a strip below its band");
	}
	for (const meter of all(".question.is-current .bar, #end .tally").filter(
		visible,
	)) {
		const radius = Number.parseFloat(
			getComputedStyle(meter).borderTopLeftRadius,
		);
		require(radius <
			meter.getBoundingClientRect().height /
				2, "the meter has visible straight sides at its ends");
	}
	const checkSummitFooter = () => {
		if (
			params.get("screen") === "report" &&
			params.get("earlier-answers") === "all-right"
		) {
			const card = find(".end-card");
			const footer = find(".foot");
			const scene = find(".foot-scene");
			require(card &&
				footer &&
				scene, "the summit report has its footer and scene");
			if (card && footer && scene) {
				const mainPadding = Number.parseFloat(
					getComputedStyle(find("main")).paddingBottom,
				);
				const footerGap =
					footer.getBoundingClientRect().top -
					card.getBoundingClientRect().bottom;
				const plateGround = getComputedStyle(footer).backgroundColor;
				require(close(
					footerGap,
					mainPadding,
				), "the summit footer follows the report at the section gap");
				require(plateGround === "rgb(255, 255, 255)" &&
					getComputedStyle(scene).backgroundColor !==
						plateGround, "the summit footer scene is the sky band, not the plate's white, so the white cloud shows on it");
				require(getComputedStyle(card.querySelector(".masthead-logo"))
					.backgroundColor !==
					"rgba(0, 0, 0, 0)", "the summit logo has a distinct backing");
			}
		}
	};
	checkSummitFooter();
	const card = find(".question.is-current[data-question]");
	if (params.get("screen") === "question") {
		require(Boolean(
			card?.querySelector(".stem")?.textContent.trim(),
		), "the requested quiz card and stem are present");
		const expected = JSON.parse(find("#catalogue")?.textContent ?? "{}")
			.reviewCases?.[state];
		if (expected)
			require(card?.dataset.question ===
				expected.id, "the card is the registered question");
	}
	checkBalloonQuestion({
		card,
		find,
		width,
		phoneWidth: PHONE_WIDTH,
		sky,
		require,
		visible,
		state,
		all,
		text,
		modal,
		close,
		pressable,
		greenChannelLead: GREEN_CHANNEL_LEAD,
		greenChannelFloor: GREEN_CHANNEL_FLOOR,
	});
	const checkExplanations = () => {
		const sourceRegions = all(
			".question.is-current [data-explanation], .missed [data-explanation]",
		);
		if (card?.classList.contains("has-verdict")) {
			const choices = card.querySelectorAll(".choice-explanation").length;
			const rows = sourceRegions.filter((region) => card.contains(region));
			require(choices > 0 &&
				rows.length >=
					choices, "the verdict keeps a distinct region for each choice’s facts or sources");
		}
		for (const region of sourceRegions.filter(visible)) {
			const links = [
				...region.querySelectorAll(".source-link:not([data-web-search])"),
			];
			// under a right answer both chips stand; under another choice only those that differ from the right answer's
			const choice = region
				.closest("li")
				?.querySelector(
					':scope > .choice[data-state="right"], :scope > .choice[data-state="answer"]',
				);
			const answerSources = [
				...(card?.querySelectorAll(
					'li:has(> .choice:is([data-state="right"], [data-state="answer"])) .source-link[data-field-aria]',
				) ?? []),
			].filter((link) => !link.getAttribute("href").startsWith("https:"));
			const paired =
				choice && new Set(answerSources.map((link) => link.href)).size > 1;
			const cardName = paired
				? text(links[0]?.querySelector("[data-field]"))
				: "Cloud Soup";
			require([`${cardName}/AWS page`, cardName, "AWS page", ""].includes(
				links.map(text).join("/"),
			), "each explanation names only family sources, in their order");
			require(links.every(
				(link) =>
					link.target === "_blank" &&
					link.relList.contains("noopener") &&
					link.hasAttribute("data-stands-on") &&
					link.hasAttribute("data-field-aria"),
			), "each chip carries its own source marks and opens safely");
			if (!modal)
				for (const link of links) {
					link.scrollIntoView({ block: "center" });
					require(pressable(
						link,
					), "a named source chip can be brought into view and pressed");
				}
		}
	};
	checkExplanations();
	const checkWebSearchLink = () => {
		const webSearchLinks = all("a[data-web-search]");
		const hasVerdict = card?.classList.contains("has-verdict");
		require(webSearchLinks.length ===
			Number(
				Boolean(hasVerdict),
			), "Search the web appears once after the quiz verdict");
		if (hasVerdict && webSearchLinks.length === 1) {
			const [webSearch] = webSearchLinks;
			const answers = [
				...card.querySelectorAll(
					'.choice:is([data-state="right"], [data-state="answer"])',
				),
			];
			const row = webSearch.parentElement;
			require(webSearch === row.lastElementChild &&
				answers
					.at(-1)
					?.parentElement.contains(
						row,
					), "Search the web is last in the last right answer’s source row");
			require(webSearch.target === "_blank" &&
				webSearch.relList.contains("noopener") &&
				webSearch.hasAttribute(
					"aria-label",
				), "Search the web is a named link to a new tab");
			if (width === PHONE_WIDTH && answers.length === 1) {
				const links = [...row.querySelectorAll("a")];
				const boxes = links.map((link) => link.getBoundingClientRect());
				// Each label is centred with its outward mark.
				require(links.length === VERDICT_LINK_COUNT &&
					boxes.every((box) => close(box.top, boxes[0].top) && box.width > 0) &&
					links.every(
						(link) =>
							link.querySelector("svg").getBoundingClientRect().width > 0,
					), "Cloud Soup, AWS page and Search the web stand on one line with their outward marks at 360px");
			}
			if (!modal) {
				webSearch.scrollIntoView({ block: "center" });
				require(pressable(
					webSearch,
				), "Search the web can be brought into view and pressed");
			}
		}
	};
	checkWebSearchLink();
	window.scrollTo(0, 0);
	return findings;
};
