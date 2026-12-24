// Drive the same mapped keys using each product's registered addresses.
import assert from "node:assert/strict";
import { reachedState } from "./registered.mjs";

const prepareCases = ({ url, product, address }) => {
	const cases = [];
	const check = (name, run) => {
		cases.push({ name, run });
	};
	const query = new URL(url).searchParams;
	const about = ABOUT.get(product);
	if (query.get("dialog") === "about" && about) {
		check("Space closes About", async (page) => {
			await page.key(" ");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				"FR.26 Space did not close the reading window",
				about,
			);
		});
		check("Escape closes About", async (page, view) => {
			await page.open(url);
			await page.until(
				reachedState,
				"FR.26 the reading window did not reopen",
				product,
				address,
				view.mobile,
			);
			await page.key("Escape");
			await page.until(
				(selector) => !document.querySelector(selector).open,
				"FR.26 Escape did not close the reading window",
				about,
			);
		});
	}
	if (product === "cloudballoon" && query.get("dialog") === "away") {
		check("Escape closes the return window", async (page) => {
			await page.key("Escape");
			await page.until(
				() => !document.querySelector("#dialog-away").open,
				"FR.26 Escape did not close the return window",
			);
		});
	}
	if (
		product === "cloudballoon" &&
		query.get("state") === "setup" &&
		!query.has("load") &&
		!query.has("dialog")
	) {
		check("Space selects the focused quiz time", async (page) => {
			const selector =
				'#dialog-set input[name="time"]:not(:checked):not(:disabled)';
			const choice = await page.read((targetSelector) => {
				const radio = document.querySelector(targetSelector);
				radio?.focus();
				return radio?.value;
			}, selector);
			assert.ok(
				choice,
				"N114 the quiz setup has an unchecked native time control",
			);
			await page.key(" ");
			await page.until(
				(value) =>
					document.querySelector("#dialog-set").open &&
					document.querySelector('#dialog-set input[name="time"]:checked')
						?.value === value,
				"N114 Space did not select the native quiz time control",
				choice,
			);
		});
	}
	if (
		product === "cloudballoon" &&
		["right", "wrong", "late"].includes(query.get("state")) &&
		!query.has("dialog")
	) {
		check("Space advances the answered question", async (page) => {
			await page.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"FR.29 Space did not advance the answered quiz question",
			);
		});
	}
	if (product === "cloudballoon" && query.get("state") === "summit") {
		check("Space starts a new quiz from the summit", async (page) => {
			await page.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"FM.02 Space did not start a new quiz",
			);
		});
	}
	return { cases, check, query };
};

const checkProductCloudballoonQueryGetState = ({
	product,
	query,
	check,
	address,
	url,
}) => {
	if (product === "cloudballoon" && query.get("state") === "end") {
		check("Space starts a new quiz from the report", async (page) => {
			await page.key(" ");
			await page.until(
				() => document.querySelector(".world").dataset.state === "question",
				"OW.07 Space did not start a new quiz",
			);
		});
	}
	if (address === "cloudforest/index.html") {
		check("Enter on a game opens the first setting", async (page) => {
			await openForestSetupByKey(
				page,
				"last-card",
				"OW.18 the first setting did not open",
			);
		});
		check("Space takes Next on the first Set the table page", async (page) => {
			await page.key(" ");
			await waitForForestSetupStep(
				page,
				"2",
				"N114 Space did not take Next on the first Set the table page",
			);
		});
	}
	if (
		product === "cloudforest" &&
		address === "cloudforest/index.html?state=paused"
	) {
		check("Escape resumes play and pauses it again", async (page, view) => {
			await page.key("Escape");
			await page.until(
				() => document.querySelector("#table").dataset.cover === "",
				"FM.03 Escape did not resume play",
			);
			await page.key("Escape");
			await page.until(
				() => document.querySelector("#table").dataset.cover === "paused",
				"FM.03 Escape did not pause play",
			);
			await page.open(url);
			await page.until(
				reachedState,
				"FM.03 the pause fixture did not reopen",
				product,
				address,
				view.mobile,
			);
		});
		check("Enter wakes the paused owl", async (page) => {
			await page.key("Enter");
			assert.ok(
				await page.read(() =>
					Boolean(document.querySelector('#cover [data-owl-mood="wake"]')),
				),
				"FR.27 Enter did not wake the paused owl",
			);
		});
		check("Space resumes the paused table", async (page) => {
			await page.key(" ");
			await page.until(
				() => !document.querySelector("#table").dataset.cover,
				"FR.26 Space did not resume play",
			);
		});
	}
	if (address === "cloudforest/index.html?state=suit") {
		check("Escape leaves the suit choice open", async (page) => {
			await page.key("Escape");
			assert.equal(
				await page.read(
					() => document.querySelector("#table").dataset.gameState,
				),
				"suit",
				"FM.03 Escape dismissed the suit choice",
			);
		});
	}
};

const ABOUT = new Map([
	["cloudsoup", "#about"],
	["cloudballoon", "#dialog-about"],
	["cloudforest", "#about"],
	["cloudsunset", "#about"],
]);

export const waitForForestSetupStep = (page, step, failure) =>
	page.until(
		(expected) =>
			document.querySelector("#set:modal")?.dataset.page === expected,
		failure,
		step,
	);

export const openForestSetupByKey = async (page, game, failure) => {
	await page.read(
		(kind) => document.querySelector(`.game-open[data-game="${kind}"]`).focus(),
		game,
	);
	await page.key("Enter");
	await waitForForestSetupStep(page, "1", failure);
};

export const pageKeyCases = ({ product, address, url }) => {
	const { cases, check, query } = prepareCases({ url, product, address });
	checkProductCloudballoonQueryGetState({
		product,
		query,
		check,
		address,
		url,
	});
	if (product === "cloudsoup" && address === "cloudsoup/storage/index.html") {
		check("Space keeps native reading-page scrolling", async (page) => {
			const spaceAvailable = await page.read(() => {
				window.__pageSpace = null;
				document.addEventListener(
					"keydown",
					(event) => {
						window.__pageSpace = !event.defaultPrevented;
					},
					{ once: true },
				);
				return document.scrollingElement.scrollHeight > innerHeight;
			});
			await page.key(" ");
			assert.equal(
				await page.read(() => window.__pageSpace),
				true,
				"FR.26 the reading page consumed Space",
			);
			if (spaceAvailable)
				await page.until(
					() => scrollY > 0,
					"FR.26 Space did not scroll the reading page",
				);
		});
	}
	return cases;
};
