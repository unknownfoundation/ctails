import { readInlineScriptAnchors } from "../../../../check/source-links/read-script-evidence.mjs";
import {
	INERT_INLINE_NOTE,
	listScriptAttributes,
} from "../../../../shared/testing/fixtures/inline-script-values.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	PAGE,
	SCRIPT,
	aws,
	approved,
	sourceLinkReport,
	readSourceScript as readScript,
	checkNoScriptFindings,
} from "../../../../shared/testing/fixtures/source-link-values.mjs";

const CLEAN_SCRIPT_ANCHOR_SUMMARY_PATTERN =
	/2 anchors read, 0 source-link exceptions used, 0 findings$/;

const external = "https://example.org/guide";

const sameTab = "leaves its product without a new tab";

const unsafe = "outside link needs a safe new-tab relation";

const sourceChip =
	"source chip needs the family source component with a destination name and safe new-tab link";

const outsideDestination = [
	'const link = document.createElement("a");',
	`link.setAttribute("HREF", "${external}");`,
];

const labelWithPropertyText = `textContent: "Guide, href: 'index.html', end"`;

it("reads template and concatenated attributes and the anchor API used by scripts", async () => {
	const runtime = [
		`node.innerHTML = \`<a href="\${"../cloudsoup/index.html"}">Soup</a>\`;`,
		"node.innerHTML = '<a href=\"' + '../cloudsoup/index.html' + '\">Soup</a>';",
		"const anchor = document.createElement('a'); anchor.href = '../cloudsoup/index.html'; node.append(anchor);",
		"const labelled = document.createElement('a'); labelled.setAttribute('href', '../cloudsoup/index.html'); node.append(labelled);",
		`node.innerHTML = \`<a href="\${url}" target="_blank">\${url}</a>\`;`,
	].join("\n");
	const result = await sourceLinkReport({
		[PAGE]: approved,
		[SCRIPT]: runtime,
	});

	assert.equal(result.code, 1, result.stderr);
	for (const line of [1, 2, 3, 4])
		assert.ok(
			result.lines.some(
				(text) =>
					text.includes(`${SCRIPT}:${line}:`) &&
					text.includes("without a new tab"),
			),
			result.lines.join("\n"),
		);
	assert.ok(
		result.lines.some(
			(text) =>
				text.includes(`${SCRIPT}:5:`) && text.includes("shows a raw address"),
		),
	);
});

it("finds an AWS destination stored in a script constant and assigned to a runtime anchor", async () => {
	const script = `const destination = '${aws}';\nconst next = buildTableElement('a', '', 'Guide'); next.href = destination; next.target = '_blank';`;
	const result = await sourceLinkReport({ [PAGE]: approved, [SCRIPT]: script });

	assert.equal(result.code, 1, result.stderr);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${SCRIPT}:2: AWS link must use`),
		),
	);
});

for (const makeAnchor of ["document.createElement", "buildTableElement"]) {
	for (const tag of ["a", "A"]) {
		it(`checks the destination of an HTML anchor made by ${makeAnchor}("${tag}")`, async () => {
			const result = await readScript(
				`const link = ${makeAnchor}("${tag}");\nlink.href = "${external}";`,
			);

			assert.deepEqual(result.lines.slice(0, -1), [
				`source-links: ${SCRIPT}:2: ${sameTab}: ${external}`,
			]);
			assert.equal(result.code, 1, result.stderr);
		});
	}
}

for (const [attribute, assignments, reason] of [
	["HREF", [`link.setAttribute("HREF", "${external}");`], sameTab],
	[
		"TARGET",
		[
			`link.href = "${external}";`,
			'link.target = "_blank";',
			'link.rel = "noopener";',
			'link.textContent = "Guide";',
			'link.setAttribute("TARGET", "_self");',
		],
		sameTab,
	],
	[
		"ReL",
		[
			`link.href = "${external}";`,
			'link.target = "_blank";',
			'link.rel = "noopener";',
			'link.textContent = "Guide";',
			'link.setAttribute("ReL", "opener");',
		],
		unsafe,
	],
	[
		"ClAsS",
		[
			`link.href = "${external}";`,
			'link.target = "_blank";',
			'link.rel = "noopener";',
			'link.textContent = "Guide";',
			'link.setAttribute("ClAsS", "source-link");',
		],
		sourceChip,
	],
]) {
	it(`applies the ${attribute} attribute written to a script-created anchor`, async () => {
		const result = await readScript(
			['const link = document.createElement("a");', ...assignments].join("\n"),
		);

		assert.deepEqual(result.lines.slice(0, -1), [
			`source-links: ${SCRIPT}:2: ${reason}: ${external}`,
		]);
		assert.equal(result.code, 1, result.stderr);
	});
}

it("keeps an outside destination when Object.assign writes href text into the label", async () => {
	const result = await readScript(
		[
			...outsideDestination,
			`Object.assign(link, {${labelWithPropertyText}});`,
		].join("\n"),
	);

	assert.deepEqual(result.lines.slice(0, -1), [
		`source-links: ${SCRIPT}:2: ${sameTab}: ${external}`,
	]);
	assert.equal(result.code, 1, result.stderr);
});

it("accepts an internal destination written as an actual Object.assign href property", async () => {
	await checkNoScriptFindings([
		...outsideDestination,
		`Object.assign(link, {${labelWithPropertyText}, href: "index.html"});`,
	]);
});

for (const attribute of ["href", "HREF"]) {
	const destination = [
		'const link = document.createElement("a");',
		'link.href = "index.html";',
	];
	const setter = `link.setAttribute("${attribute}", "${external}");`;

	it(`ignores a ${attribute} setter example in a JavaScript string`, async () => {
		await checkNoScriptFindings([
			...destination,
			`const example = '${setter}';`,
		]);
	});

	it(`reports the outside destination from a live ${attribute} setter`, async () => {
		const result = await readScript([...destination, setter].join("\n"));

		assert.deepEqual(result.lines.slice(0, -1), [
			`source-links: ${SCRIPT}:3: ${sameTab}: ${external}`,
		]);
		assert.equal(result.code, 1, result.stderr);
	});
}

it("keeps script-created anchor class values case-sensitive", async () => {
	await checkNoScriptFindings([
		'const link = document.createElement("a");',
		`link.href = "${external}";`,
		'link.target = "_blank";',
		'link.rel = "noopener";',
		'link.textContent = "Guide";',
		'link.setAttribute("CLASS", "Source-link");',
	]);
});

it("keeps JavaScript anchor methods, identifiers and properties case-sensitive", async () => {
	await checkNoScriptFindings([
		'const custom = document.CreateElement("a");',
		`custom.href = "${external}";`,
		'const link = document.createElement("a");',
		'link.href = "index.html";',
		`link.SetAttribute("href", "${external}");`,
		`Link.setAttribute("href", "${external}");`,
		`link.HREF = "${external}";`,
		`Object.assign(link, {HREF: "${external}"});`,
	]);
});

it("keeps the assigned destination when an uppercase HREF write follows as a line comment", async () => {
	await checkNoScriptFindings([
		'const link = document.createElement("a");',
		`link.href = "index.html"; // link.setAttribute("HREF", "${external}");`,
	]);
});

it("reports the write line when Object.assign sets an external destination", async () => {
	const script = [
		"const link = document.createElement('a');",
		"Object.assign(link, {href: 'https://example.org/guide', textContent: 'Guide'});",
	].join("\n");
	const result = await sourceLinkReport({ [PAGE]: approved, [SCRIPT]: script });

	assert.equal(result.code, 1, result.last);
	assert.ok(
		result.lines.some((line) =>
			line.includes(`${SCRIPT}:2: leaves its product`),
		),
	);
});

const linkScript = "node.innerHTML = '<a href=\"index.html\">Home</a>';";

const readPage = (html) => sourceLinkReport({ [PAGE]: html });

const oneAnchor =
	/1 source-law pages read, 0 loader parts read, 0 scripts read, 1 anchors read, 0 source-link exceptions used, 0 findings$/;

it("source links preserves the count beside an inert inline note", async () => {
	const live = `<script type="  text/javascript  ">${linkScript}</script>`;
	for (const firstLine of ["", INERT_INLINE_NOTE]) {
		const result = await readPage(`${firstLine}\n${live}`);
		assert.equal(result.code, 0, result.stderr);
		assert.match(result.last, oneAnchor);
	}
});

it("source links reads both a linked body and a Unicode-padded type", async () => {
	const body =
		'<script src="page.js">' +
		linkScript +
		"</script>" +
		'<script type="\u00a0module\u00a0">' +
		linkScript +
		"</script>";
	const result = await readPage(body);

	assert.equal(result.code, 0, result.stderr);
	assert.match(result.last, CLEAN_SCRIPT_ANCHOR_SUMMARY_PATTERN);
});

it("source links keeps commented anchor markup out of a live script's count", async () => {
	const body =
		linkScript +
		"\nnode.innerHTML = '<!-- <a href=\"https://example.test/guide\">Guide</a> -->';";
	const result = await readPage(`<script>${body}</script>`);

	assert.equal(result.code, 0, result.stderr);
	assert.match(result.last, oneAnchor);
});

for (const [envelope, html, anchors, pageAnchors = anchors] of [
	["a closing tag with a space", `<script>${linkScript}</script >`, 0],
	[
		"markup following a greater-than sign in an attribute",
		"<script data-example=\"> <a href='extra.html'>Extra</a>\">" +
			linkScript +
			"</script>",
		2,
	],
	[
		"markup in a textarea",
		`<textarea><script>${linkScript}</script></textarea>`,
		1,
	],
	[
		"a spaced closing tag in a string",
		`<script>const text = '</script >';\n${linkScript}</script>`,
		1,
		2,
	],
]) {
	it(`source links keeps the inline boundary for ${envelope}`, async () => {
		const result = await readPage(html);

		assert.equal(readInlineScriptAnchors(html).length, anchors);
		assert.equal(
			result.last,
			"source-links: 1 source-law pages read, 0 loader parts read, 0 scripts read, " +
				pageAnchors +
				" anchors read, 0 source-link exceptions used, " +
				(pageAnchors ? "0 findings" : "1 finding"),
		);
		assert.equal(result.code, pageAnchors ? 0 : 1, result.stderr);
		assert.deepEqual(
			result.lines.slice(0, -1),
			pageAnchors
				? []
				: ["source-links: read no anchors: the built pages contain no links"],
		);
	});
}

const checkSourceLinkScript = async (source) => {
	const body = source + linkScript;
	const result = await readPage(`<script>${body}</script>`);

	assert.equal(result.code, 0, result.stderr);
	assert.match(result.last, oneAnchor);
};

it("source links keeps comment delimiters in separate script literals", async () => {
	await checkSourceLinkScript("const open = \"<!--\"; const close = '-->';\n");
});

it("source links masks a markup comment spanning a template expression", async () => {
	await checkSourceLinkScript(
		`const caption = \`<!-- \${title} <a href='other.html'>Other</a> -->\`;\n`,
	);
});

it("source links applies its script type and src policy", async () => {
	for (const { attributes } of listScriptAttributes()) {
		const result = await readPage(
			`\n<script${attributes}>${linkScript}</script>`,
		);
		assert.equal(result.code, 0, `${attributes} ${result.stderr}`);
		assert.match(result.last, oneAnchor, attributes);
	}
});
