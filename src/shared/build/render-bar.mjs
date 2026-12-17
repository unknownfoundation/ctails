// The bar provides the banner landmark because the product masthead belongs inside the main region.
import { buildSourceFileReader } from "./source-files.mjs";
import { posix } from "node:path";
import { formatHtmlText } from "../markup/escape.mjs";
import { writeBuildProblem } from "./problems.mjs";
import { readFamilyWord } from "./words.mjs";
import { CROSS_PRODUCT_OUTPUT } from "./places.mjs";

const PAGE_FILE = /\.html$/;
const COMMENT = /<!--[\s\S]*?-->\s*/g;
const ADDRESS = /(href|src)="([^"]+)"/g;
const KEPT = /^(?:[a-z]+:|#)/i;
// Preserve template spacing around localized text.
const WORD =
	/(<([a-z]+)\b[^>]*?) data-word="([^"]+)"([^>]*>)(\s*)([^<]*?)(\s*)(<\/\2>)/g;
const ARIA = / aria-label="[^"]*" data-word-aria="([^"]+)"/g;
const PART = /^(.+):(first|rest)$/;
const HOLDS_PARTS =
	/(<[a-z]+\b[^>]*?)(>\s*<[a-z]+\b[^>]*\bdata-word="([^"\s:]+):first")/g;
const SPACE = " ";

const readPageOwner = (path) => path.split("/")[0];

const formatBarWords = (mark) => {
	return mark
		.split(SPACE)
		.map((key) => {
			const [, whole, part] = PART.exec(key) || [undefined, key];
			const word = readFamilyWord(whole);

			if (word === undefined) {
				writeBuildProblem(
					`the bar names the word "${whole}", which the family's locales do not hold`,
				);

				return "";
			}
			if (!part) return word;

			const spaceIndex = word.indexOf(SPACE);

			return part === "first"
				? word.slice(0, spaceIndex)
				: word.slice(spaceIndex + 1);
		})
		.join(SPACE);
};

const renderBarWords = ({ open, mark, close, before, used }) => {
	const keys = mark.split(SPACE);

	if (!used || keys.some((key) => PART.test(key)))
		return `${open}${close}${before}${formatHtmlText(formatBarWords(mark))}`;
	for (const key of keys) used.add(key);
	if (keys.length === 1)
		return `${open} data-label="${formatHtmlText(mark)}"${close}${before}${formatHtmlText(formatBarWords(mark))}`;

	return `${open}${close}${before}${keys.map((key) => `<span data-label="${formatHtmlText(key)}">${formatHtmlText(formatBarWords(key))}</span>`).join(SPACE)}`;
};

const renderBar = (page, { banner = false, used = null, templatePath }) => {
	let current = 0;
	const renderPartLabel = (all, open, ...captures) => {
		if (!used) return all;

		const [rest, key] = captures;

		used.add(key);

		return `${open} data-label="${formatHtmlText(key)}"${rest}`;
	};
	const markup = buildSourceFileReader()
		.read(templatePath, "utf8")
		.replace(COMMENT, "")
		.replace(HOLDS_PARTS, renderPartLabel)
		.replace(
			ARIA,
			(_all, mark) => ` aria-label="${formatHtmlText(formatBarWords(mark))}"`,
		)
		.replace(
			/ data-word-href="([^"]+)"/g,
			(_all, key) => ` href="${formatHtmlText(formatBarWords(key))}"`,
		)
		.replace(WORD, (_all, open, ...captures) => {
			// Splitting a name across spans can leave a trailing gap in the template.
			const [_tag, mark, close, space, text, after, end] = captures;
			const before = text ? space : "";

			return `${renderBarWords({ open, mark, close, before, used })}${text ? after : space}${end}`;
		})
		.replace(ADDRESS, (all, attribute, url) => {
			if (KEPT.test(url)) return all;

			const target = posix.join(CROSS_PRODUCT_OUTPUT, url);
			const relativeAddress = posix.relative(page, target);

			if (
				attribute === "href" &&
				PAGE_FILE.test(target) &&
				readPageOwner(target) === readPageOwner(page)
			) {
				current++;

				return `href="${relativeAddress}" aria-current="page"`;
			}
			if (attribute === "href" && PAGE_FILE.test(target)) {
				const label = formatBarWords(
					`masthead.cloud bar.products.${readPageOwner(target)}`,
				);

				return `href="${relativeAddress}" aria-label="${formatHtmlText(label)}"`;
			}

			return `${attribute}="${relativeAddress}"`;
		});

	if (current !== 1)
		writeBuildProblem(`the bar names this page ${current} times`);

	return banner ? `<header>\n${markup.trim()}\n</header>` : markup.trim();
};

export { renderBar };
