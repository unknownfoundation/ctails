// biome-ignore lint/complexity/useMaxParams: serialized into the page by addressPage.read, which passes function arguments positionally and drops functions inside objects
const readRegisterAddress = (
	address,
	{ mobile: phone, width },
	deadlines,
	upcoming,
	readNext,
	painted,
	inView,
) => {
	const WALK_RETIREMENTS = 7;
	const VERSION_DEADLINES = 20;
	const PHONE_TILE_COLUMNS = 2;
	const DESKTOP_TILE_COLUMNS = 5;
	const TOUCH_TARGET = 44;
	const TILE_LINES = 2;
	const MIN_TARGET = 24;
	// the words that tell a visitor the sun is a control: by the pointer and the arrow keys, and on a phone by the slider
	const DRAG_HINT = "Drag the sun to another day. Arrow keys work too.";
	const SLIDE_HINT = "Day shown";
	// how far, in pixels, that line may lie from the slider and still stand beside it
	const NEAR_CONTROL = 100;
	const PHONE_WORDMARK = 14;
	const DESKTOP_WORDMARK = 16;
	const MIN_CONTRAST = 4.5;
	const RGB_MAX = 255;
	const RGB_LINEAR_LIMIT = 0.04045;
	const RGB_LINEAR_DIVISOR = 12.92;
	const RGB_OFFSET = 0.055;
	const RGB_NORMALIZATION = 1.055;
	const RGB_EXPONENT = 2.4;
	const RED_WEIGHT = 0.2126;
	const GREEN_WEIGHT = 0.7152;
	const BLUE_WEIGHT = 0.0722;
	const LUMINANCE_OFFSET = 0.05;
	const url = new URL(address, location.href);
	const dayMoved =
		url.searchParams.has("day") || url.searchParams.has("day-moves-to");
	const root = document.documentElement;
	const dialStrip = document.querySelector(".dial");
	const bottom = phone ? dialStrip.getBoundingClientRect().top : innerHeight;
	const scrollport = document.scrollingElement;
	const view = (element, options) =>
		inView(element, { bottom, width }, { painted, ...options });
	const failures = [];
	const check = (condition, message) => {
		if (!condition) failures.push(message);
	};
	const search = document.querySelector("#find-input");
	const dialog = document.querySelector("#about");
	const tiles = document.querySelector(".ends-bar");
	const wordmark = document.querySelector('[aria-current="page"] .fam-name');
	const wordmarkSize = phone ? PHONE_WORDMARK : DESKTOP_WORDMARK;
	check(
		painted(wordmark) &&
			parseFloat(getComputedStyle(wordmark).fontSize) === wordmarkSize,
		"the current wordmark has the wrong rendered size",
	);

	const luminance = (color) => {
		const m = /^rgb\(([\d., ]+)\)$/.exec(color);
		if (!m) throw new Error(`Cannot measure the contrast of ${color}`);
		const [red, green, blue] = m[1]
			.split(",")
			.map(Number)
			.map((value) => {
				const channel = value / RGB_MAX;
				return channel <= RGB_LINEAR_LIMIT
					? channel / RGB_LINEAR_DIVISOR
					: ((channel + RGB_OFFSET) / RGB_NORMALIZATION) ** RGB_EXPONENT;
			});
		return red * RED_WEIGHT + green * GREEN_WEIGHT + blue * BLUE_WEIGHT;
	};

	const contrast = (control, label = control) => {
		const foreground = luminance(getComputedStyle(label).color);
		const background = luminance(getComputedStyle(control).backgroundColor);
		return (
			(Math.max(foreground, background) + LUMINANCE_OFFSET) /
			(Math.min(foreground, background) + LUMINANCE_OFFSET)
		);
	};
	const checkSearchLanding = () => {
		if (url.searchParams.has("search")) {
			check(
				view(search, { action: true }),
				"search did not land clear of the date strip",
			);
			search.blur();
			scrollport.scrollTo(0, 0);
			search.focus();
			check(
				document.activeElement === search && view(search, { action: true }),
				"focus left search behind the date strip",
			);
			search.blur();
			document.querySelector("#finder").scrollIntoView();
			if (search.value === "glacier") {
				check(
					document.querySelector(".find-status").textContent.trim() ===
						"2 entries",
					"search did not show the match count",
				);
				const matches = [...document.querySelectorAll("#register .row")].filter(
					(row) => !row.parentElement.hidden,
				);
				check(
					matches
						.map((row) => row.id)
						.sort((first, second) => {
							const firstText = String(first);
							const secondText = String(second);
							return (
								Number(firstText > secondText) - Number(firstText < secondText)
							);
						})
						.join() === "s3-glacier-direct,s3-glacier-select",
					"Glacier search showed the wrong entries",
				);
			} else {
				check(
					view(document.querySelector(".find-clear"), { action: true }),
					"Clear the search is outside the visible area",
				);
				const normalize = (text) => text.replace(/\s+/g, " ").trim();
				const status = normalize(
					document.querySelector(".find-status").innerText,
				);
				const shelf = normalize(
					document.querySelector("#find-empty").innerText,
				);
				check(
					Boolean(status) && !shelf.includes(status),
					"empty shelf repeats the search result",
				);
			}
		}
	};
	checkSearchLanding();
	const checkEntryLanding = () => {
		if (url.hash) {
			const words = JSON.parse(
				document.querySelector("#sunset-words").textContent,
			);
			const entry = url.hash.slice(1);
			const row = document.getElementById(words.anchors[entry] ?? entry);
			const knob = row.querySelector(".row-knob[aria-expanded=true]");
			check(
				view(knob, { action: true }),
				"direct entry did not land with its knob available",
			);
			if (phone)
				check(
					knob.getBoundingClientRect().height >= TOUCH_TARGET,
					"the entry knob lost its phone touch target",
				);
			if (entry === "snowball-edge") {
				const citations = [
					...row.querySelectorAll(".card a:not([data-web-search])"),
				];
				const webSearch = row.querySelector(".card a[data-web-search]");
				check(
					webSearch?.innerText.trim() === "Search the web" &&
						!webSearch.parentElement.nextElementSibling &&
						painted(webSearch),
					"Snowball Edge is missing the Search the web link after its sources",
				);
				const names = citations.map((node) =>
					painted(node) ? node.innerText.trim() : "",
				);
				check(
					citations.every((node) =>
						node.matches(".source-links .source-link"),
					) && names.join("|") === "AWS page|Migration guide|Further reading",
					"Snowball Edge is missing a named source chip",
				);
			}
		}
	};
	checkEntryLanding();
	const checkDateControlHint = () => {
		const hint = [
			...document.querySelectorAll(".plate-caption, .dial-slide"),
		].find(painted);
		// once the day is moved the slot on a phone holds the date and Back instead
		if (!dayMoved) {
			check(
				Boolean(hint) &&
					hint.textContent.trim() === (phone ? SLIDE_HINT : DRAG_HINT),
				"the line that says the sun can be moved is not painted, or says another thing",
			);
		}
		if (hint) {
			const hintBox = hint.getBoundingClientRect();
			const rangeBox = document.querySelector("#when").getBoundingClientRect();
			const stripBox = dialStrip.getBoundingClientRect();
			const isInStrip =
				hintBox.top >= stripBox.top - 1 &&
				hintBox.bottom <= stripBox.bottom + 1;
			check(
				(phone ? isInStrip : view(hint)) &&
					hintBox.top < rangeBox.bottom + NEAR_CONTROL &&
					hintBox.bottom > rangeBox.top - NEAR_CONTROL,
				"the line that says the sun can be moved is not in view near the control",
			);
		}
	};
	const checkOpeningView = () => {
		if (!(url.hash || url.searchParams.has("search") || dialog.open)) {
			const names = [...document.querySelectorAll(".next-name")].filter(
				painted,
			);
			const day = document.querySelector(".dial-date").dateTime;
			const expected = upcoming(deadlines, day);
			const actual = readNext(names);
			check(
				JSON.stringify(actual) === JSON.stringify(expected),
				`the painted next deadlines differ from the next three on ${day}`,
			);
			check(
				!document.querySelector(".next-more"),
				"the upcoming deadlines have no overflow mark",
			);
			// the date of a row is the fact the row is about: its text holds the least contrast the page allows on its ground
			const checkRowDateContrast = () => {
				const dates = [...document.querySelectorAll(".row-when")].filter(
					painted,
				);
				check(
					dates.length > 0 &&
						dates.every((date) => {
							let ground = date;
							while (
								getComputedStyle(ground).backgroundColor === "rgba(0, 0, 0, 0)"
							)
								ground = ground.parentElement;
							return contrast(ground, date) >= MIN_CONTRAST;
						}),
					"a row's date has low text contrast",
				);
			};
			checkRowDateContrast();
			const checkUpcomingRows = () => {
				if (expected.length) {
					check(
						view(names[0], { action: true }) &&
							view(names[0]?.parentElement.querySelector(".next-when time")),
						"the first upcoming name and date do not fit in the opening view",
					);
				}
				check(
					names.every((name) => {
						const countdown = name.parentElement.querySelector(".days-left");
						const rowCountdown = document
							.getElementById(name.getAttribute("href").slice(1))
							?.querySelector(".days-left");
						return (
							!countdown ||
							(rowCountdown &&
								getComputedStyle(countdown).color ===
									getComputedStyle(rowCountdown).color)
						);
					}),
					"Next to go and the entry's row colour the days left differently",
				);
			};
			checkUpcomingRows();
			// the key's swatch of each step is the colour of the tiles of that step
			for (const swatch of document.querySelectorAll(".soon-key li")) {
				const step = swatch.getAttribute("data-soon");
				const tile = document.querySelector(
					`.cell[data-soon="${step}"]:not([data-passed]) .cell-press > span`,
				);
				if (tile)
					check(
						getComputedStyle(swatch, "::before").backgroundColor ===
							getComputedStyle(tile).backgroundColor,
						`the key's colour for ${step} is not the colour of its tiles`,
					);
			}

			checkDateControlHint();
			// air by the scale: the controls end and the list begins no further apart than a group's step, and a tile's words
			// take two lines at most
			const checkOpeningTileLayout = () => {
				const step = document.createElement("div");
				step.style.blockSize = "var(--space-6)";
				document.body.append(step);
				const GROUP_STEP = step.getBoundingClientRect().height;
				step.remove();
				const finderBox = document
					.querySelector("#finder")
					.getBoundingClientRect();
				const headBox = document
					.querySelector("#end-date-set .section-head")
					.getBoundingClientRect();
				check(
					headBox.top - finderBox.bottom <= GROUP_STEP + 1,
					"the finder and list are further apart than a group step",
				);
				check(
					[...document.querySelectorAll(".cell-word")].every(
						(word) =>
							Math.round(
								word.getBoundingClientRect().height /
									parseFloat(getComputedStyle(word).lineHeight),
							) <= TILE_LINES,
					),
					"a tile's words take more than two lines",
				);
				if (phone) {
					scrollport.scrollTo(0, scrollport.scrollHeight);
					const foot = document.querySelector("footer").getBoundingClientRect();
					check(
						foot.bottom <= dialStrip.getBoundingClientRect().top + 1,
						"the pinned bar hides the last line of the page",
					);
					scrollport.scrollTo(0, 0);
				}
				const columns =
					getComputedStyle(tiles).gridTemplateColumns.split(" ").length;
				check(
					columns === (phone ? PHONE_TILE_COLUMNS : DESKTOP_TILE_COLUMNS),
					"period tiles use the wrong column count",
				);
				if (phone)
					check(
						[...document.querySelectorAll(".tick-label")].every((node) =>
							painted(node),
						),
						"the narrow date scale hides year labels",
					);
			};
			checkOpeningTileLayout();
			if (!phone) {
				check(
					view(document.querySelector(".plate-axis")),
					"the date plate falls below the desktop view",
				);
				check(
					view(document.querySelector(".sky-stage")) &&
						view(document.querySelector(".ruler")),
					"the horizon and ruler fall outside the desktop opening view",
				);
				for (const name of names) {
					const row = name.parentElement;
					const rowBox = row.getBoundingClientRect();
					const nameBox = name.getBoundingClientRect();
					const dateBox = row
						.querySelector(".next-when")
						.getBoundingClientRect();
					const inset = parseFloat(getComputedStyle(row).paddingTop);
					check(
						nameBox.top >= rowBox.top + inset - 1 &&
							dateBox.bottom <= rowBox.bottom - inset + 1,
						"a deadline name or date exceeds its row inset",
					);
				}
			}
		}
	};
	checkOpeningView();
	const checkMovedDate = () => {
		if (dayMoved) {
			const checkMovedDateControls = () => {
				const dial = document.querySelector("#when");
				const back = document.querySelector("#back");
				const rangeBox = dial.getBoundingClientRect();
				const backBox = back.getBoundingClientRect();
				check(
					rangeBox.bottom <= backBox.top || backBox.right <= rangeBox.left,
					"Back sits over the slider",
				);
				check(
					backBox.left >= 0 && backBox.right <= innerWidth,
					"Back sits outside the date strip",
				);
				if (phone) {
					// Back is a quiet action: smaller than the slider, no smaller than the least target a thumb may be asked to hit
					check(
						backBox.height >= MIN_TARGET && backBox.height < rangeBox.height,
						"Back is not a quiet target smaller than the range",
					);
					const dockView = { bottom: innerHeight, width };
					check(
						inView(dial, dockView, { painted, action: true }) &&
							inView(back, dockView, { painted, action: true }),
						"the moved date controls are covered",
					);
				}
				if (phone && url.searchParams.get("day") === "2025-06") {
					for (const selector of [".hero-cloud", ".sun-zone"]) {
						const box = document
							.querySelector(selector)
							.getBoundingClientRect();
						check(
							box.left >= -1 && box.right <= innerWidth + 1,
							`the early-date drawing is clipped at ${selector}`,
						);
					}
				}
			};
			checkMovedDateControls();
			const sections = document.querySelector("#end-date-set .section-body");
			const visible = [...sections.children].filter((section) =>
				section.checkVisibility(),
			);
			const gap = parseFloat(getComputedStyle(sections).rowGap);
			check(
				visible.every((section, index) => {
					const previous = visible[index - 1] ?? sections;
					const expected = index
						? previous.getBoundingClientRect().bottom + gap
						: previous.getBoundingClientRect().top;
					return Math.abs(section.getBoundingClientRect().top - expected) <= 1;
				}),
				"a hidden period leaves extra space in End date set",
			);
			const checkEndedBy = () => {
				const goneBy = document.querySelector(".gone-by");
				if (url.searchParams.get("day") !== "2025-06") {
					check(!goneBy.hidden, "Ended by is missing");
					const start = scrollport.scrollTop;
					const summary = goneBy.querySelector("summary");
					summary.scrollIntoView({ block: "start" });
					check(view(summary), "Ended by cannot be scrolled into view");
					summary.click();
					check(
						goneBy.open && goneBy.querySelector(".row").checkVisibility(),
						"Ended by rows cannot be reached",
					);
					if (url.searchParams.has("day-moves-to"))
						check(
							goneBy.querySelectorAll(".row").length === WALK_RETIREMENTS,
							"Ended by does not contain seven entries",
						);
					goneBy.open = false;
					scrollport.scrollTop = start;
				} else {
					check(
						document.querySelectorAll("#versions-ahead .row").length ===
							VERSION_DEADLINES &&
							document
								.querySelector("#end-date-set .rows .row")
								.checkVisibility(),
						"past address did not expose expected deadlines",
					);
				}
			};
			checkEndedBy();
			if (url.searchParams.get("day") === "2027-05") {
				const tile = document.querySelector(".cell[data-passed]");
				const month = tile?.querySelector(".cell-when");
				const face = tile?.querySelector(".cell-press > span");
				check(
					Boolean(month?.textContent.trim()),
					"the passed period lost its month range",
				);
				check(
					face && month && contrast(face, month) >= MIN_CONTRAST,
					"the passed period has low text contrast",
				);
			}
		}
	};
	checkMovedDate();
	const checkAboutWindow = () => {
		if (dialog.matches(":modal")) {
			const heading = dialog.querySelector("h2");
			check(
				document.activeElement === heading,
				"About did not focus its title",
			);
			const headingPaint = getComputedStyle(heading);
			check(
				parseFloat(headingPaint.outlineWidth) === 0 &&
					headingPaint.boxShadow === "none",
				"About shows a focus ring on the title",
			);
			const bounds = dialog.getBoundingClientRect();
			const barBottom = document
				.querySelector(".fam")
				.getBoundingClientRect().bottom;
			check(
				bounds.top >= barBottom && bounds.bottom <= innerHeight,
				"About is below the family bar and inside the viewport",
			);
			if (phone)
				check(
					bounds.top === barBottom && bounds.bottom === innerHeight,
					"About fills the phone below the bar",
				);
			const inAbout = (element) =>
				inView(element, { bottom: innerHeight, width }, { painted });
			const close = dialog.querySelector("[data-do=close]");
			const body = dialog.querySelector(".about-sheet-body");
			const last = [...body.querySelectorAll("section a[href]")].at(-1);
			check(
				!/\d+\.\d+\.\d+/.test(body.textContent) &&
					/^v\d+\.\d+\.\d+$/.test(
						document.querySelector(".foot .foot-version")?.textContent,
					),
				"the version stands in the foot, not in About",
			);
			if (last) last.scrollIntoView({ block: "center" });
			check(
				last && inAbout(close) && inAbout(last),
				"About cannot scroll to its last link while Close stays available",
			);
		}
	};
	checkAboutWindow();
	check(
		root.scrollWidth <= innerWidth &&
			scrollport.scrollWidth <= scrollport.clientWidth,
		"register scrolls sideways",
	);
	return failures;
};

export { readRegisterAddress };
