import assert from "node:assert/strict";
import { test, usingBrowser } from "../support/register-case.mjs";
import {
	checkBalloonVerdictLinks,
	measureBalloonVerdictLinks,
} from "../../cloudballoon/support/verdict-links.mjs";
import { PHONE, VIEWS, builtAddress } from "../support/look/catalogue-page.mjs";

const checkOk = ({ seen, product, width }) => {
	assert.ok(
		seen.some(
			(page) =>
				page.product === product && page.width === width && page.oneLine.length,
		),
		`${product} shows a source link of one line at ${width}`,
	);
};

const checkCompact = ({
	link,
	width,
	caseCompactWidth,
	caseCompactPadding,
	caseChipSpacing,
	caseCompactMarkGap,
	caseCompactMarkSize,
	caseChipMarkSize,
	caseChipTarget,
	caseChipFace,
	caseWcagMinimumTarget,
}) => {
	const compact = link.compact && width <= caseCompactWidth;
	const inset = compact || link.packed ? caseCompactPadding : caseChipSpacing;
	assert.deepEqual(link.padding, [inset, inset]);
	assert.equal(link.markGap, compact ? caseCompactMarkGap : caseChipSpacing);
	assert.equal(link.markSize, compact ? caseCompactMarkSize : caseChipMarkSize);
	assert.ok(
		Math.abs(link.height - (link.large ? caseChipTarget : caseChipFace)) <= 1,
	);
	assert.ok(link.height >= caseWcagMinimumTarget);
};

export const registerSourceLinkSpacingCases = ({
	pages: casePages,
	seen,
	compactWidth: caseCompactWidth,
	compactPadding: caseCompactPadding,
	chipSpacing: caseChipSpacing,
	compactMarkGap: caseCompactMarkGap,
	compactMarkSize: caseCompactMarkSize,
	chipMarkSize: caseChipMarkSize,
	chipTarget: caseChipTarget,
	chipFace: caseChipFace,
	wcagMinimumTarget: caseWcagMinimumTarget,
	inlineChipGap: caseInlineChipGap,
	stackedChipGap: caseStackedChipGap,
	narrowPhone: caseNarrowPhone,
	measureHeadingMarks,
	liveBindings,
}) => {
	test("shares type and corner with full-height faces in Forest verdicts", () => {
		for (const product of Object.keys(casePages))
			for (const { width } of VIEWS) {
				checkOk({ seen, product, width });
			}
		const sizes = new Set(
			seen.flatMap((page) => page.oneLine.map((link) => link.size)),
		);
		assert.equal(
			sizes.size,
			1,
			`sizes of source links: ${[...sizes].join(" / ")}`,
		);
		for (const { oneLine, width } of seen)
			for (const link of oneLine) {
				checkCompact({
					link,
					width,
					caseCompactWidth,
					caseCompactPadding,
					caseChipSpacing,
					caseCompactMarkGap,
					caseCompactMarkSize,
					caseChipMarkSize,
					caseChipTarget,
					caseChipFace,
					caseWcagMinimumTarget,
				});
			}
	});

	for (const placement of ["entry", "rail"]) {
		test(`keeps even ${placement} chip padding and 8 px mark gaps at both widths`, () => {
			for (const { width } of VIEWS) {
				const links = seen
					.filter(
						(page) => page.product === "cloudsunset" && page.width === width,
					)
					.flatMap((page) =>
						page.placed.filter((link) => link.placement === placement),
					);
				assert.ok(links.length, `Sunset shows ${placement} chips at ${width}`);
				for (const link of links) {
					const inset = link.packed ? caseCompactPadding : caseChipSpacing;
					assert.deepEqual(
						link.padding,
						[inset, inset],
						`${placement} padding at ${width}`,
					);
					assert.equal(
						link.markGap,
						caseChipSpacing,
						`${placement} mark gap at ${width}`,
					);
				}
			}
		});
	}

	test("separates inline chips by 8 px and stacked 32 px faces by 12 px on every product", () => {
		for (const product of Object.keys(casePages))
			for (const { width } of VIEWS) {
				assert.ok(
					seen.some(
						(page) =>
							page.product === product &&
							page.width === width &&
							page.gaps.length,
					),
					`${product} shows a neighbouring pair at ${width}`,
				);
			}
		for (const { product, address, width, gaps } of seen) {
			const state = `${product} ${address} at ${width}`;
			for (const { large, inline, pixels } of gaps) {
				assert.equal(
					Math.round(pixels),
					inline || large ? caseInlineChipGap : caseStackedChipGap,
					state,
				);
			}
		}
	});

	const checkBalloonVerdictRow = async (view) => {
		assert.ok(
			await liveBindings.tab.load(
				builtAddress("cloudballoon", casePages.cloudballoon[0]),
				view,
			),
		);
		checkBalloonVerdictLinks(
			await liveBindings.tab.js(`(${measureBalloonVerdictLinks})()`),
			view.width,
		);
	};

	for (const view of [caseNarrowPhone, ...VIEWS])
		test(
			`keeps three Balloon verdict source links on one row at ${view.width}`,
			usingBrowser(checkBalloonVerdictRow.bind(null, view)),
		);

	test("puts the source row after section content with single-line and wrapped headings at 360", async () => {
		const evidence = [];
		for (const address of [
			"storage/aws-backup/index.html",
			"storage/amazon-efs/index.html",
		]) {
			assert.ok(
				await liveBindings.tab.load(builtAddress("cloudsoup", address), PHONE),
				`${address} opens`,
			);
			const headings = await liveBindings.tab.js(
				`(${measureHeadingMarks.toString()})()`,
			);
			evidence.push(...headings.map((heading) => ({ address, ...heading })));
		}
		for (const [lines, description] of [
			[1, "a heading that fits alone"],
			[2, "a heading that wraps"],
		]) {
			const sample = evidence.filter((heading) => heading.lines === lines);
			assert.ok(
				sample.length > 0,
				`Cloud Soup shows ${description} with a source row at 360`,
			);
			for (const { address, text, bottom, mark, followsBody } of sample) {
				assert.ok(
					mark >= bottom && followsBody,
					`${address}: ${text} ends with Search the web`,
				);
			}
		}
	});
};
