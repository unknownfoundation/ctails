import assert from "node:assert/strict";
import { it } from "node:test";
import {
	PAGE,
	EXCEPTIONS,
	away,
	approved,
	sourceLinkReport,
	inspectSourceLinks,
} from "../../../../shared/testing/fixtures/source-link-values.mjs";

it("uses one canonical waiver in both builds and refuses a moved occurrence", async () => {
	const assembledPage = "assembly/cloudballoon/index.html";
	const address = "https://example.org/guide";
	const row = [PAGE, "page", "new-tab", PAGE, 2, address];
	const buildPageMarkup = (offset) =>
		'<a href="index.html">Home</a>\n' +
		"\n".repeat(offset) +
		`<a href="${address}">Guide</a>`;

	for (const offset of [0, 1]) {
		const root = {
			[EXCEPTIONS]: [row],
			"src/cloudballoon/build/config.mjs": {},
			[PAGE]: buildPageMarkup(offset),
			[assembledPage]: buildPageMarkup(offset),
		};
		for (const [file, flags] of [
			[PAGE, []],
			[assembledPage, ["--assembled=assembly"]],
		]) {
			const result = await inspectSourceLinks(root, {
				args: ["cloudballoon", ...flags],
			});
			assert.equal(result.code, offset, result.lines.join("\n"));
			if (offset) {
				assert.ok(
					result.lines.some((line) =>
						line.includes(file + ":3: leaves its product"),
					),
				);
				assert.ok(
					result.lines.some((line) => line.includes("unused exception")),
				);
				assert.match(result.last, /0 source-link exceptions used, 2 findings/);
			} else
				assert.match(result.last, /1 source-link exceptions used, 0 findings/);
		}
	}
});

it("refuses a retired count waiver even when the matching fault has moved", async () => {
	const moved = '\n<a href="https://example.org/">Guide</a>';
	const result = await sourceLinkReport({ [PAGE]: moved }, [
		[PAGE, "page", "new-tab", 1],
	]);

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some((line) =>
			line.includes(
				"expected a built file, output kind, rule, path, line and address",
			),
		),
	);
	assert.ok(
		result.lines.some((line) => line.includes(PAGE + ":2: leaves its product")),
	);
});

it("reconciles exceptions by exact occurrence rather than count", async () => {
	const { checkSourceLinkExceptions } = await import(
		"../../../../check/source-links/check-source-link-exceptions.mjs"
	);
	const first = {
		path: PAGE,
		kind: "page",
		rule: "new-tab",
		site: "cloudballoon",
		line: 2,
		address: away,
		message: "leaves its product",
	};
	const second = { ...first, line: 3 };
	const other = { ...first, address: "https://example.org/" };
	const row = [PAGE, "page", "new-tab", PAGE, 2, away];
	const old = [PAGE, "page", "new-tab", 1];
	const checkInput = (problems, allowed) =>
		checkSourceLinkExceptions({
			problems,
			allowed,
			label: EXCEPTIONS,
			sites: ["cloudballoon"],
		}).findings;

	assert.match(
		checkInput([second], [old]).join("\n"),
		/index\.html:3:.*leaves its product/,
	);
	assert.deepEqual(checkInput([first], [row]), []);
	for (const moved of [second, other]) {
		const findings = checkInput([moved], [row]);
		assert.ok(
			findings.some((finding) =>
				finding.includes(
					`:${moved.line}: leaves its product: ${moved.address}`,
				),
			),
		);
		assert.ok(findings.some((finding) => finding.includes("unused exception")));
	}
	assert.match(
		checkInput([first, first], [row]).join("\n"),
		/index\.html:2:.*leaves its product/,
	);
	assert.match(checkInput([], [row]).join("\n"), /unused exception/);
	assert.deepEqual(checkInput([], []), []);
});

it("labels a compact exception registry diagnostic by row, not a fictitious line", async () => {
	const result = await sourceLinkReport({
		[PAGE]: approved,
		[EXCEPTIONS]: '[["bad"]]',
	});

	assert.equal(result.code, 1);
	assert.match(result.lines.join("\n"), /source-link-exceptions\.mjs: row 1:/);
});

it("refuses an unknown waiver product before filtering the scope", async () => {
	const unknown = PAGE.replaceAll("cloudballoon", "cloudinvented");
	const sibling = PAGE.replaceAll("cloudballoon", "cloudsoup");
	const buildAllowanceRow = (file) => [file, "page", "new-tab", file, 1, away];
	const root = {
		[EXCEPTIONS]: [buildAllowanceRow(unknown), buildAllowanceRow(sibling)],
		[PAGE]: '<a href="index.html">Home</a>',
		"src/cloudballoon/build/config.mjs": {},
		"src/cloudsunset/build/config.mjs": {},
		"dist/cloudsunset/index.html": '<a href="index.html">Home</a>',
	};

	for (const scope of [
		[],
		["cloudballoon"],
		["cloudballoon", "--dry"],
		["cloudsunset"],
	]) {
		const result = await inspectSourceLinks(root, { args: scope });
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(
			result.lines.join("\n"),
			/source-link-exceptions\.mjs: row 1:.*cloudinvented/,
		);
		assert.doesNotMatch(
			result.lines.join("\n"),
			/source-link-exceptions\.mjs: row 2:/,
		);
	}
});
