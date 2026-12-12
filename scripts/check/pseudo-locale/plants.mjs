// Each fault goes through the reader that sees it in a build. A wrong finding, or an additional one, fails the plant.
import { scanMarkup } from "./scan.mjs";
import { scanPart } from "./parts.mjs";

// a page of AWS's documentation and the path of it that a link of its own may show as its text
const SOURCE_ADDRESS =
	"https://docs.aws.amazon.com/efs/latest/ug/features.html";
const SOURCE_PATH = "docs.aws.amazon.com/…/features.html";

export const plants = [
	{
		name: "word assigned in a Forest deck face beside a card id",
		site: "cloudforest",
		part: "deck-grove",
		script:
			'const word = "Read"; window.CTales.parts.register("deck-grove", [{id:"oak",face:"<button>"+word+"</button>"}]);',
		want: 'part.js#[0].face:1: <button> text "Read"',
	},
	{
		name: "title separator",
		html: "<title>⟦A⟧ · ⟦B⟧</title>",
		want: '<title> text "·"',
	},
	{
		name: "literal accessible name",
		html: '<button aria-label="Next">⟦N⟧</button>',
		want: '<button> aria-label "Next"',
	},
	{ name: "plural suffix", html: "<p>⟦C⟧s</p>", want: '<p> text "s"' },
	{
		name: "glued unit",
		html: "<output>40ms</output>",
		want: '<output> text "ms"',
	},
	{
		name: "missing-key fallback",
		html: '<span data-label="setup.retry">{setup.retry}</span>',
		want: '<span> text "setup retry"',
	},
	{
		name: "name from a filename",
		html: '<img alt="' + "badger.svg".split(".")[0] + '">',
		want: '<img> alt "badger"',
	},
	{
		name: "a path that is not the one of its own address, written with no word to find it by",
		html: `<a data-address-path href="${SOURCE_ADDRESS}">/1/2</a>`,
		want: `for the abbreviated address of its href, which is "${SOURCE_PATH}"`,
	},
	{
		name: "the address path mark with no href",
		html: "<span data-address-path>⟦Words⟧</span>",
		want: "an element with no href",
	},
	{
		name: "the path of an address with no mark",
		html: `<a href="${SOURCE_ADDRESS}">${SOURCE_PATH}</a>`,
		want: '<a> text "docs aws amazon com features html"',
	},
	{
		name: "the same path, written in a marked link, is no finding",
		html: `<a data-address-path href="${SOURCE_ADDRESS}">${SOURCE_PATH}</a>`,
		want: null,
	},
];

export function provePlants() {
	const failures = [];
	for (const plant of plants) {
		const options = {
			site: plant.site ?? "plant",
			file: plant.script ? "part.js" : "index.html",
			context: {},
		};
		const result = plant.script
			? scanPart({ ...options, name: plant.part, text: plant.script })
			: scanMarkup({ ...options, html: plant.html });
		const isRefused = plant.want !== null;
		const isRight = isRefused
			? result.findings.length === 1 && result.findings[0].endsWith(plant.want)
			: result.findings.length === 0;
		if (!isRight)
			failures.push(
				`plant "${plant.name}" expected ${plant.want ?? "no finding"}, got ${JSON.stringify(result.findings)}`,
			);
	}
	return failures;
}
