import assert from "node:assert/strict";
import { test } from "../../shared/support/register-case.mjs";
import { setHandCount } from "../support/table-page.mjs";

const registerSeparatesExportedVerdictFactsKeepsCases = ({
	caseWidths,
	open,
	read,
	visible,
	caseFlash,
	liveBindings,
}) => {
	test("separates exported verdict facts and keeps their order and sources", async () => {
		const verdicts = [
			[
				"long-explanation",
				"Application Load Balancers evaluate rules in priority order to route requests to target groups",
				"../cloudsoup/networking/elastic-load-balancing/index.html#elastic-load-balancing_2f_listener-rule-purpose",
				"https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html",
			],
			[
				"longest-explanation",
				"Durability: 99.8% to 99.9% durability. Maximum IOPS per volume: 40 to 200 IOPS. Maximum throughput per volume: 40 to 90 MiB/s. Maximum volume size: 1 TiB. Supports boot volume: yes",
				"../cloudsoup/storage/amazon-ebs/index.html#amazon-ebs_2f_magnetic_3a_durability",
				"https://docs.aws.amazon.com/ebs/latest/userguide/what-is-ebs.html",
			],
		];
		for (const width of caseWidths)
			for (const [face, explanation, soup, source] of verdicts) {
				await open(
					`?screen=table&game=last-card&state=wrong&example=${face}`,
					width,
				);
				const verdict = await read(() => {
					const why = document.querySelector("#question-window .why");
					const facts = why.querySelector(".from");
					return {
						explanation: facts.textContent,
						visible: facts.checkVisibility(),
						sources: [...why.querySelectorAll("a")]
							.filter((link) =>
								/^(Cloud Soup|AWS page)$/.test(link.textContent.trim()),
							)
							.map((link) => link.getAttribute("href")),
					};
				});
				assert.equal(verdict.explanation, explanation, `${width} ${face}`);
				assert.equal(verdict.visible, true, `${width} ${face}`);
				assert.deepEqual(verdict.sources, [soup, source], `${width} ${face}`);
			}
	});

	test("keeps the question kind off both the selectable Flash face and its question", async () => {
		for (const width of caseWidths) {
			for (const state of ["question", "answer-shown", "time-up"]) {
				await open(`?screen=table&game=flash&state=${state}`, width);
				assert.equal(
					await visible('#question-window [data-label^="kind."]'),
					0,
					state,
				);
				assert.equal(await visible("#question-heading"), 1);
			}
			await open(`${caseFlash}&seats=3`, width);
			assert.equal(
				await visible('.flash-board .field [data-label^="kind."]'),
				0,
			);
			const face = await read(
				() =>
					document.querySelector(".flash-board button").closest("li").dataset
						.recordId,
			);
			await liveBindings.page.js(
				"document.querySelector('.flash-board button').click()",
			);
			assert.equal(
				await liveBindings.page.js(
					"document.querySelector('#question-window .question-panel').dataset.card",
				),
				face,
			);
		}
	});
};

export const registerCollectAndVerdictCases = ({
	widths: caseWidths,
	open,
	desktop: caseDesktop,
	read,
	near,
	physicalCardRadius: casePhysicalCardRadius,
	pictureInsetTolerance: casePictureInsetTolerance,
	visible,
	flash: caseFlash,
	liveBindings,
}) => {
	test("keeps Collect artwork inside a cream frame without covering its edges", async () => {
		for (const width of caseWidths) {
			await open("?screen=table&game=collect&state=your-turn", width);
			if (width === caseDesktop)
				await setHandCount(liveBindings.page, { seat: "turn", count: 12 });
			const frames = await read(() =>
				[...document.querySelectorAll(".collect-face .caption .icon-backing")]
					.filter((icon) => icon.checkVisibility())
					.map((icon) => {
						const card = icon.closest(".card");
						const style = getComputedStyle(icon);
						const slot = card.closest(".hand > li");
						const covered = Boolean(
							slot?.matches(":not(:nth-last-child(1 of :not(.gone,.drawn)))"),
						);
						const sizer = document.createElement("span");

						sizer.style.inlineSize = "var(--collect-icon-size)";
						card.append(sizer);

						const iconSize = sizer.getBoundingClientRect().width;

						sizer.remove();

						const box = icon.getBoundingClientRect();
						const picture = icon.querySelector("img,svg");
						const art = picture.getBoundingClientRect();
						const pictureStyle = getComputedStyle(picture);
						const paint = (paintStyle) => ({
							clip: paintStyle.clip,
							clipPath: paintStyle.clipPath,
							maskImage: paintStyle.maskImage,
							maskBorder: paintStyle.getPropertyValue(
								"-webkit-mask-box-image-source",
							),
							overflow: [paintStyle.overflowX, paintStyle.overflowY],
							overflowMargin: paintStyle.getPropertyValue(
								"overflow-clip-margin",
							),
							transforms: [
								paintStyle.transform,
								paintStyle.translate,
								paintStyle.rotate,
								paintStyle.scale,
							],
						});

						// The cream underneath leaves all four edges of the service picture visible.
						return {
							radius: parseFloat(style.borderRadius),
							surface: style.backgroundColor,
							drawnOver: ["::before", "::after"].some(
								(side) =>
									!["normal", "none"].includes(
										getComputedStyle(icon, side).content,
									),
							),
							isPictureVisible: picture.checkVisibility({
								visibilityProperty: true,
								opacityProperty: true,
							}),
							picturePaint: paint(pictureStyle),
							framePaint: paint(style),
							objectFit: pictureStyle.objectFit,
							insets: [
								art.left - box.left,
								art.top - box.top,
								box.right - art.right,
								box.bottom - art.bottom,
							],
							width: icon.offsetWidth,
							iconSize,
							covered,
						};
					}),
			);
			const isUnclipped = ({
				clip,
				clipPath,
				maskImage,
				maskBorder,
				overflow,
				transforms,
			}) =>
				clip === "auto" &&
				[clipPath, maskImage, ...transforms].every(
					(value) => value === "none",
				) &&
				["", "none"].includes(maskBorder) &&
				overflow.every((value) =>
					["visible", "hidden", "clip"].includes(value),
				);
			assert.ok(
				frames.length > 0 &&
					frames.every((frame) => near(frame.radius, casePhysicalCardRadius)),
				JSON.stringify(frames),
			);
			assert.ok(
				frames.some((frame) => !frame.covered),
				"The sample includes an uncovered card",
			);
			assert.ok(
				frames.every(
					(frame) =>
						frame.surface === "rgb(251, 246, 234)" &&
						!frame.drawnOver &&
						frame.isPictureVisible &&
						isUnclipped(frame.picturePaint) &&
						isUnclipped(frame.framePaint) &&
						!(
							frame.framePaint.overflow.includes("clip") &&
							frame.framePaint.overflowMargin.includes("content-box")
						) &&
						["fill", "contain", "scale-down"].includes(frame.objectFit) &&
						// The frame can hide its overflow because the art sits inside all four edges.
						frame.insets.every(
							(inset) => Math.abs(inset - 2) <= casePictureInsetTolerance,
						) &&
						near(frame.width, frame.iconSize),
				),
				JSON.stringify(frames),
			);
			await open("?screen=table&game=collect&state=your-turn", width);
			assert.ok(
				await read(() =>
					[...document.querySelectorAll(".collect-aim .icon-backing")].every(
						(icon) =>
							getComputedStyle(icon).backgroundColor === "rgba(0, 0, 0, 0)",
					),
				),
			);
		}
	});

	registerSeparatesExportedVerdictFactsKeepsCases({
		caseWidths,
		open,
		read,
		visible,
		caseFlash,
		liveBindings,
	});
};
