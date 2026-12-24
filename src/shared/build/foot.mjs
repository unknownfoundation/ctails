// A shared footer template keeps the family controls consistent across products.
import { readPageProduct } from "./places.mjs";
import { NEW_TAB_ATTRIBUTES } from "../markup/link-target.mjs";
import { buildSourceFileReader } from "./source-files.mjs";
import { formatHtmlText } from "../markup/escape.mjs";
import { writeBuildProblem } from "./problems.mjs";

const emptyListEntry = /<li>\s*<\/li>/;

const SHORT_COMMIT_LENGTH = 7;

// A specimen without a version leaves the version item out.
const versionItem =
	/\s*<li class="foot-version" data-label="about\.foot\.version"><\/li>/;

const buildSlot = /\s*<ul class="foot-in foot-build">\s*<li>\s*<\/li>\s*<\/ul>/;

const comment = /<!--[\s\S]*?-->\s*/g;

const footer = /<footer class="foot">[\s\S]*?<\/footer>/;

const OPENING = '<footer class="foot">';

const scenePattern = /<div class="foot-scene" aria-hidden="true">\s*<\/div>/;

const line = /(<(?:li|span) data-label="about\.foot\.lines\.(\d)">)[^<]*/g;

const maker = /(<a class="foot-maker" href=")[^"]*"/;

const leavingMarkPattern =
	/&#8288;<svg class="foot-out"[\s\S]*?<\/svg><span class="foot-says" data-label="common\.newTab">[^<]*<\/span>/;

const says = /(<span class="foot-says" data-label="common\.newTab">)[^<]*/;

// Remove the surrounding template whitespace with an absent link so the optional link leaves no gap.
const linkItem =
	/\s*<li class="foot-link-list-item"><a class="foot-link" href=""><\/a><\/li>/;

const LINK_ADDRESS = 'href=""';

const DOCUMENT_ORIGIN = "https://family.invalid";

const LINK_END = "></a>";

const aboutButtonPattern =
	/<button class="press-control foot-about" type="button"><span class="press-face" data-label="about\.foot\.button">[^<]*<\/span><\/button>/;

const aboutButtonLabel = /(data-label="about\.foot\.button">)[^<]*/;

const isExternalToProduct = (linkAddress, page) => {
	const document = new URL(page, DOCUMENT_ORIGIN);
	const destination = new URL(linkAddress, document);

	return (
		destination.origin !== document.origin ||
		readPageProduct(destination.pathname) !== readPageProduct(document.pathname)
	);
};

const renderFootScene = (svg) =>
	`<div class="foot-scene" aria-hidden="true">${svg}</div>`;

// Sites supply raw locale text. The family escapes it when writing footer text.
const renderFoot = ({
	aboutWords,
	recordWord,
	scene,
	newTab,
	classNames = "",
	attributes = "",
	mark,
	about,
	aboutClass = "",
	aboutAttributes = "",
	buildVersion,
	buildDate,
	buildCommit,
	presentation,
}) => {
	if (!presentation) return "";
	const { markup, linkPresentations } = presentation;

	const commit = buildCommit?.slice(0, SHORT_COMMIT_LENGTH);
	const buildLine =
		buildDate && commit
			? aboutWords.foot.build.replace(/\{(date|commit)\}/g, (_match, key) =>
					key === "date" ? buildDate : commit,
				)
			: buildDate || commit;
	const [pattern] = linkItem.exec(markup);
	const newTabText = formatHtmlText(newTab);
	const leaving =
		mark ??
		leavingMarkPattern
			.exec(markup)[0]
			.replace(says, (_match, open) => `${open} ${newTabText}`);
	const items = linkPresentations
		.map(({ href: linkAddress, word, outside }) => {
			return pattern
				.replace(
					LINK_ADDRESS,
					() =>
						`href="${formatHtmlText(linkAddress)}"${outside ? NEW_TAB_ATTRIBUTES : ""}`,
				)
				.replace(
					LINK_END,
					() => `>${formatHtmlText(word)}${outside ? leaving : ""}</a>`,
				);
		})
		.join("");

	recordWord("about.foot.button");

	return markup
		.replace(buildSlot, (slot) =>
			buildLine
				? slot.replace(
						emptyListEntry,
						() => `<li>${formatHtmlText(buildLine)}</li>`,
					)
				: "",
		)
		.replace(OPENING, `<footer class="foot${classNames}"${attributes}>`)
		.replace(scenePattern, () => scene)
		.replace(line, (_match, tag, lineIndex) => {
			recordWord(`about.foot.lines.${lineIndex}`);

			return tag + formatHtmlText(aboutWords.foot.lines[Number(lineIndex)]);
		})
		.replace(
			maker,
			(_match, open) =>
				`${open}${formatHtmlText(aboutWords.foot.makerAddress)}"${NEW_TAB_ATTRIBUTES}`,
		)
		.replace(says, (_match, open) => `${open} ${newTabText}`)
		.replace(leavingMarkPattern, (match) => mark ?? match)
		.replace(linkItem, () => items)
		.replace(
			aboutButtonPattern,
			(button) =>
				about ??
				button
					.replace(
						'class="press-control foot-about"',
						() => `class="press-control foot-about${aboutClass}"`,
					)
					.replace('type="button"', () => `type="button"${aboutAttributes}`)
					.replace(
						aboutButtonLabel,
						(_match, open) => open + formatHtmlText(aboutWords.foot.button),
					),
		)
		.replace(versionItem, (item) => {
			if (buildVersion === undefined) return "";
			recordWord("about.foot.version");

			return item.replace(
				"></li>",
				` data-label-fill="${formatHtmlText(JSON.stringify({ version: { setting: "package.json#version" } }))}">${formatHtmlText(
					aboutWords.foot.version.replace("{version}", () => buildVersion),
				)}</li>`,
			);
		});
};

export const buildFootPresentation = ({
	page,
	templatePath,
	template = buildSourceFileReader().read(templatePath, "utf8"),
	links = [],
}) => {
	for (const link of links) {
		if (
			typeof link?.href !== "string" ||
			!link.href ||
			typeof link.word !== "string" ||
			!link.word
		)
			throw new Error("renderFoot: a link needs an href and a word");
	}
	if (links.length && !page)
		throw new Error("renderFoot: links need the page they stand on");

	const found = footer.exec(template.replace(comment, ""));

	if (
		!(
			found &&
			scenePattern.test(found[0]) &&
			leavingMarkPattern.test(found[0]) &&
			aboutButtonPattern.test(found[0]) &&
			linkItem.test(found[0])
		)
	) {
		writeBuildProblem(
			"the shared foot.html has no footer with a scene, a leaving mark, a link item and a button where the build looks",
		);

		return null;
	}
	if (!buildSlot.test(found[0]))
		throw new Error("the shared foot.html has no build slot");

	return {
		markup: found[0],
		linkPresentations: links.map((link) => ({
			...link,
			outside: isExternalToProduct(link.href, page),
		})),
	};
};

export { renderFoot, renderFootScene };
