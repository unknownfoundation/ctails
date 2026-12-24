// The Sunset boards name painted faces, text lines and the plate's body edge.
import assert from "node:assert/strict";
import { pixelsAt } from "../../../../scripts/shared/testing/pixels.mjs";

const GEOMETRY_TOLERANCE = 1;
const LIST_GAP = 8;
const ICON_ART = 24;
const ICON_FRAME = 30;
const CORAL = "242,122,93";
const BOARD = Object.freeze({
	tolerance: GEOMETRY_TOLERANCE,
	gap: LIST_GAP,
	art: ICON_ART,
	icon: ICON_FRAME,
});

const reviewGeometry = (address, phone, board) => {
	const box = (selector) =>
		document.querySelector(selector).getBoundingClientRect();
	const close = (left, right) => Math.abs(left - right) <= board.tolerance;
	const failures = [];
	const check = (holds, rule, measured) => {
		if (!holds)
			failures.push("SM.01 " + rule + " — " + JSON.stringify(measured));
	};
	const url = new URL(address, location.href);
	if (!url.hash && !url.search) {
		check(
			box(".next").bottom <= box(".sky-stage").top,
			"D14 the menu comes before the stage",
			[box(".next").bottom, box(".sky-stage").top],
		);
		if (!phone) {
			const clearances = [
				box(".next").top - box("header").bottom,
				box(".sky-stage").top - box(".next").bottom,
			];
			check(
				close(...clearances),
				"D02 equal clearances from the bar to the plate and from the plate to the stage",
				clearances,
			);
		}
	}
	if (url.searchParams.get("q") === "zzzz") {
		const face = document.querySelector(".find-clear > span");
		const { backgroundColor, color } = getComputedStyle(face);
		check(
			backgroundColor === "rgb(242, 122, 93)" && color === "rgb(30, 24, 48)",
			"D11 Clear has the Main coral face and dark ink",
			[backgroundColor, color],
		);
	}
	if (url.hash) {
		const row = document.querySelector(
			".row:has(.row-knob[aria-expanded=true])",
		);
		const face = (link) => link.getBoundingClientRect();
		const icon = row.querySelector(".row-head img");
		if (row.id === "lambda-nodejs22-x") {
			check(
				Boolean(icon),
				"D08 the Lambda row retains its AWS artwork",
				row.id,
			);
		}
		if (icon) {
			const frame = icon.parentElement;
			const { borderTopLeftRadius, backgroundColor } = getComputedStyle(frame);
			const art = [face(icon).width, face(icon).height];
			const frameSize = [face(frame).width, face(frame).height];
			check(
				art.every((value) => close(value, board.art)) &&
					frameSize.every((value) => close(value, board.icon)) &&
					borderTopLeftRadius === "6px" &&
					backgroundColor === "rgb(94, 76, 148)",
				"D08 artwork has a 30 px dusk frame",
				{ art, frameSize, borderTopLeftRadius, backgroundColor },
			);
		}
		const readDay = row.querySelector(
			'.source-links [data-label="card.announcementReadOn"]',
		);
		if (["data-pipeline", "aws-cli-v1", "sdk-java-v1"].includes(row.id)) {
			check(
				readDay?.textContent.trim() === "AWS announcement read on 21 Nov 2026",
				"D15 the card identifies the day its announcement was read",
				readDay?.textContent,
			);
		}
		if (readDay) {
			const announcement = readDay.parentElement.querySelector(".source-link");
			const gap = face(readDay).top - face(announcement).bottom;
			check(
				close(gap, board.gap),
				"D15 read day is below its announcement with an 8 px gap",
				gap,
			);
		}
	}
	return failures;
};

const checkCoralJoin = async ({ page, tab }) => {
	const ABOVE_JOIN = 5;
	const JOIN_INSET = 3;
	const { join, top, bottom } = await page.read((above) => {
		const cloud = document.querySelector(".hero-cloud path:last-child");
		const stage = document.querySelector(".sky-stage");
		stage.scrollIntoView({ block: "center", behavior: "instant" });
		const cloudBox = cloud.getBoundingClientRect();
		const stageBox = stage.getBoundingClientRect();
		return {
			join: Math.round(cloudBox.right),
			top: Math.floor(cloudBox.bottom) - above,
			bottom: Math.floor(stageBox.bottom),
		};
	}, ABOVE_JOIN);
	const columns = [join - JOIN_INSET, join + JOIN_INSET].map((x) =>
		Array.from({ length: bottom - top }, (_, index) => [x, top + index]),
	);
	const frame = await tab.frame();
	const coralRows = columns.map((points) =>
		pixelsAt(frame, points).flatMap((pixel, index) =>
			pixel.toString() === CORAL ? [points[index][1]] : [],
		),
	);
	const lowestStripe = (rows) =>
		rows.filter((row, index) => rows.at(-1) - row === rows.length - index - 1);
	const [cloudStripe, sunStripe] = coralRows.map(lowestStripe);
	return cloudStripe.length > 0 &&
		cloudStripe.toString() === sunStripe.toString()
		? null
		: "SM.01 D09 the lowest coral stripe joins the cloud and sun — " +
				JSON.stringify(coralRows);
};

const checkReadyQuestion = async (page) => {
	const selector = "#infrastructure-composer [data-web-search]";
	const context = await page.read((selector) => {
		const link = document.querySelector(selector);
		const day = document.querySelector(".dial-date");
		const initial = link.href;
		const firstPeriod = document.querySelector(".cell[data-group] .cell-press");
		firstPeriod.click();
		const changed = link.href;
		const field = document.querySelector("#q");
		field.value = "Infrastructure Composer";
		field.dispatchEvent(new Event("input", { bubbles: true }));
		const row = document.querySelector("#infrastructure-composer");
		const knob = row.querySelector(".row-knob");
		if (knob.getAttribute("aria-expanded") !== "true") knob.click();
		link.addEventListener(
			"click",
			(event) => {
				event.preventDefault();
				window.sunsetQuestionAtPress = {
					url: link.href,
					trusted: event.isTrusted,
				};
			},
			{ once: true },
		);
		link.scrollIntoView({ block: "center", behavior: "instant" });
		return { initial, changed, target: link.target, day: day.dateTime };
	}, selector);
	await page.until(
		(selector) => {
			const link = document.querySelector(selector);
			const { left, top, width, height } = link.getBoundingClientRect();
			const hit = document.elementFromPoint(left + width / 2, top + height / 2);
			return link.checkVisibility() && link.contains(hit);
		},
		"D12 Search the web did not become a visible pointer target",
		selector,
	);
	await page.pointer(selector);
	const activation = await page.until(
		() => window.sunsetQuestionAtPress,
		"D12 Search the web did not receive a click",
	);
	assert.equal(
		activation.trusted,
		true,
		"D12 Search the web received a real pointer click",
	);
	const address = activation.url;
	const prompt = address ? new URL(address).searchParams.getAll("q") : [];
	const expected =
		"AWS Infrastructure Composer (Ended 7 Dec 2026) → AWS Toolkit for Visual Studio Code. What stopped working?";
	return context.initial !== context.changed &&
		new URL(context.initial).searchParams.get("q") &&
		context.changed === address &&
		context.target === "_blank" &&
		context.day >= "2026-12-07" &&
		prompt.length === 1 &&
		prompt[0] === expected
		? null
		: "RR.02 SM.01 D12 the changed day prepares the question before activation — " +
				JSON.stringify({ ...context, prompt });
};

const sunsetReviewFindings = async ({ page, tab, address, view }) => {
	const failures = await page.read(reviewGeometry, address, view.mobile, BOARD);
	if (address.endsWith("#infrastructure-composer"))
		failures.push(await checkReadyQuestion(page));
	if (address.endsWith("/index.html")) {
		failures.push(await checkCoralJoin({ page, tab }));
		await page.read(() => {
			document.activeElement.blur();
			document.scrollingElement.scrollTop = 0;
			document.body.scrollTop = 0;
		});
		const start = await page.read(
			() => document.querySelector(".hero").getBoundingClientRect().top,
		);
		await tab.key(" ");
		try {
			await page.until(
				(top) =>
					document.querySelector(".hero").getBoundingClientRect().top < top,
				"SM.03 D13 Space scrolls from body focus",
				start,
			);
		} catch (error) {
			failures.push(error.message);
		} finally {
			await page.read(() => {
				document.scrollingElement.scrollTop = 0;
				document.body.scrollTop = 0;
			});
		}
	}
	return failures.filter(Boolean);
};

export const checkSunsetReview = async (context) => {
	const failures = await sunsetReviewFindings(context);
	assert.deepEqual(failures, [], failures.join("; "));
};
