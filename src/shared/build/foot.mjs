// A shared footer template keeps the family controls consistent across products.
import { NEW_TAB_ATTRIBUTES } from "../markup/link-target.mjs";
import { buildSourceFileReader } from "./source-files.mjs";
import { formatHtmlText } from "../markup/escape.mjs";
import { writeBuildProblem } from "./problems.mjs";

const EMPTY_LIST_ENTRY = /<li>\s*<\/li>/;
const SHORT_COMMIT_LENGTH = 7;
// A specimen without a version leaves the version item out.
const VERSION_ITEM =
	/\s*<li class="ft-version" data-label="about\.foot\.version"><\/li>/;
const BUILD_SLOT = /\s*<ul class="ft-in ft-build">\s*<li>\s*<\/li>\s*<\/ul>/;
const COMMENT = /<!--[\s\S]*?-->\s*/g;
const FOOTER = /<footer class="ft">[\s\S]*?<\/footer>/;
const OPENING = '<footer class="ft">';
const SCENE = /<div class="ft-scene" aria-hidden="true">\s*<\/div>/;
const LINE = /(<(?:li|span) data-label="about\.foot\.lines\.(\d)">)[^<]*/g;
const MAKER = /(<a class="ft-maker" href=")[^"]*/;
const MARK =
	/&#8288;<svg class="ft-out"[\s\S]*?<\/svg><span class="ft-says" data-label="common\.newTab">[^<]*<\/span>/;
const SAYS = /(<span class="ft-says" data-label="common\.newTab">)[^<]*/;
// Remove the surrounding template whitespace with an absent link so the optional link leaves no gap.
const LINK_ITEM =
	/\s*<li class="ft-link-li"><a class="ft-link" href=""><\/a><\/li>/;
const LINK_ADDRESS = 'href=""';
const DOCUMENT_ORIGIN = "https://family.invalid";

const LINK_END = "></a>";
const BUTTON =
	/<button class="press-control ft-about" type="button"><span class="press-face" data-label="about\.foot\.button">[^<]*<\/span><\/button>/;

const isExternalToProduct = (href, page) => {
	const document = new URL(page, DOCUMENT_ORIGIN);
	const destination = new URL(href, document);

	return (
		destination.origin !== document.origin ||
		destination.pathname.split("/")[1] !== document.pathname.split("/")[1]
	);
};

const renderFootScene = (svg) =>
	`<div class="ft-scene" aria-hidden="true">${svg}</div>`;

// Sites supply raw locale text. The family escapes it when writing footer text.
const renderFoot = ({
	page,
	ABOUT,
	used,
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

	const found = FOOTER.exec(template.replace(COMMENT, ""));

	if (
		!(
			found &&
			SCENE.test(found[0]) &&
			MARK.test(found[0]) &&
			BUTTON.test(found[0]) &&
			LINK_ITEM.test(found[0])
		)
	) {
		writeBuildProblem(
			"the shared foot.html has no footer with a scene, a leaving mark, a link item and a button where the build looks",
		);

		return "";
	}
	if (!BUILD_SLOT.test(found[0]))
		throw new Error("the shared foot.html has no build slot");

	const commit = buildCommit?.slice(0, SHORT_COMMIT_LENGTH);
	const buildLine =
		buildDate && commit
			? ABOUT.foot.build.replace(/\{(date|commit)\}/g, (_, key) =>
					key === "date" ? buildDate : commit,
				)
			: buildDate || commit;
	const [pattern] = LINK_ITEM.exec(found[0]);
	const newTabText = formatHtmlText(newTab);
	const leaving =
		mark ??
		MARK.exec(found[0])[0].replace(
			SAYS,
			(_match, open) => `${open} ${newTabText}`,
		);
	const items = links
		.map(({ href, word }) => {
			const outside = isExternalToProduct(href, page);

			return pattern
				.replace(
					LINK_ADDRESS,
					() =>
						`href="${formatHtmlText(href)}"${outside ? NEW_TAB_ATTRIBUTES : ""}`,
				)
				.replace(
					LINK_END,
					() => `>${formatHtmlText(word)}${outside ? leaving : ""}</a>`,
				);
		})
		.join("");

	used.add("about.foot.button");

	const button = `<button class="press-control ft-about${aboutClass}" type="button"${aboutAttributes}><span class="press-face" data-label="about.foot.button">${formatHtmlText(ABOUT.foot.button)}</span></button>`;

	return found[0]
		.replace(BUILD_SLOT, (slot) =>
			buildLine
				? slot.replace(
						EMPTY_LIST_ENTRY,
						() => `<li>${formatHtmlText(buildLine)}</li>`,
					)
				: "",
		)
		.replace(OPENING, `<footer class="ft${classNames}"${attributes}>`)
		.replace(SCENE, () => scene)
		.replace(LINE, (_match, tag, lineIndex) => {
			used.add(`about.foot.lines.${lineIndex}`);

			return tag + formatHtmlText(ABOUT.foot.lines[Number(lineIndex)]);
		})
		.replace(
			MAKER,
			(_match, open) => open + formatHtmlText(ABOUT.foot.makerAddress),
		)
		.replace(SAYS, (_match, open) => `${open} ${newTabText}`)
		.replace(MARK, (match) => mark ?? match)
		.replace(LINK_ITEM, () => items)
		.replace(BUTTON, () => about ?? button)
		.replace(VERSION_ITEM, (item) => {
			if (buildVersion === undefined) return "";
			used.add("about.foot.version");

			return item.replace(
				"></li>",
				` data-label-fill="${formatHtmlText(JSON.stringify({ version: { setting: "package.json#version" } }))}">${formatHtmlText(
					ABOUT.foot.version.replace("{version}", () => buildVersion),
				)}</li>`,
			);
		});
};

export { renderFoot, renderFootScene };
