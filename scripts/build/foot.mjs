// The family's foot, its template (the family’s views/navigation/foot.html) read as it stands: its comments dropped,
// its words the shared about.json (each counted as used), the maker's address filled, and the product's own parts set
// in: its scene, and where the product has them, its classes and attributes on the footer, its leaving mark on the
// maker's link, its own links between the maker's and "About this page", and its "About this page" control. Nobody
// writes the foot's markup but the template. A product's own link that leaves the product (a web address) opens a new
// tab with the leaving mark and words of the maker's link.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join } from "node:path";
import { E } from "../../src/shared/lib/escape.mjs";
import { CROSS_PRODUCT_ROOT } from "./places.mjs";
import { warn } from "./problems.mjs";

const SHORT_COMMIT_LENGTH = 7;
// the site's version, as package.json names it; a specimen with no version drops the item
const VERSION_ITEM =
	/\s*<li class="ft-version" data-label="about\.foot\.version"><\/li>/;
const BUILD_SLOT = /\s*<ul class="ft-in ft-build">\s*<li>\s*<\/li>\s*<\/ul>/;
const TEMPLATE = join(CROSS_PRODUCT_ROOT, "views/navigation/foot.html");
const COMMENT = /<!--[\s\S]*?-->\s*/g;
const FOOTER = /<footer class="ft">[\s\S]*?<\/footer>/;
const OPENING = '<footer class="ft">';
const SCENE = /<div class="ft-scene" aria-hidden="true">\s*<\/div>/;
const LINE = /(<(?:li|span) data-label="about\.foot\.lines\.(\d)">)[^<]*/g;
const MAKER = /(<a class="ft-maker" href=")[^"]*/;
const MARK =
	/&#8288;<svg class="ft-out"[\s\S]*?<\/svg><span class="ft-says" data-label="common\.newTab">[^<]*<\/span>/;
const SAYS = /(<span class="ft-says" data-label="common\.newTab">)[^<]*/;
// the item that is the pattern of a product's own link, with the white space before it so that no link leaves no trace
const LINK_ITEM =
	/\s*<li class="ft-link-li"><a class="ft-link" href=""><\/a><\/li>/;
const LINK_ADDRESS = 'href=""';
const DOCUMENT_ORIGIN = "https://family.invalid";

const NEW_TAB_ATTRIBUTES = ' target="_blank" rel="noopener"';
const LINK_END = "></a>";
const BUTTON =
	/<button class="pr ft-about" type="button"><span class="pr-face" data-label="about\.foot\.button">[^<]*<\/span><\/button>/;

function leavesProduct(href, page) {
	const document = new URL(page, DOCUMENT_ORIGIN);
	const destination = new URL(href, document);
	return (
		destination.origin !== document.origin ||
		destination.pathname.split("/")[1] !== document.pathname.split("/")[1]
	);
}

// the family's scene box, holding a product's drawing
const sceneOf = (svg) =>
	`<div class="ft-scene" aria-hidden="true">${svg}</div>`;

// `ABOUT` and `used` the site's words; `scene` its scene whole (sceneOf() for the family's box); `newTab` its word for
// a new tab, as the page writes it; and where the product has its own: `cls` more classes and `attrs` attributes of the
// footer, `mark` the maker's leaving mark and hidden words, `about` the "About this page" control, or `aboutClass` and
// `aboutAttrs` for the family's button, and `links` the product's own links, `[{ href, word }]`: the address as the page
// writes it and the word as the product's locale writes it, each its own item between the maker's and About; a link inside
// the product opens in the same tab, and one that leaves it in a new tab, with the maker's leaving mark
function foot({
	page,
	ABOUT,
	used,
	scene,
	newTab,
	cls = "",
	attrs = "",
	mark,
	about,
	aboutClass = "",
	aboutAttrs = "",
	buildVersion,
	buildDate,
	buildCommit,
	template = openSourceFiles().read(TEMPLATE, "utf8"),
	links = [],
}) {
	for (const link of links) {
		if (
			typeof link?.href !== "string" ||
			!link.href ||
			typeof link.word !== "string" ||
			!link.word
		)
			throw new Error("foot: a link needs an href and a word");
	}
	if (links.length && !page)
		throw new Error("foot: links need the page they stand on");
	const found = FOOTER.exec(template.replace(COMMENT, ""));
	if (
		!found ||
		!SCENE.test(found[0]) ||
		!MARK.test(found[0]) ||
		!BUTTON.test(found[0]) ||
		!LINK_ITEM.test(found[0])
	) {
		warn(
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
	// a link that leaves the product wears what the maker's link wears: a new tab and the leaving mark with its words
	const leaving =
		mark ??
		MARK.exec(found[0])[0].replace(SAYS, (_m, open) => `${open} ${newTab}`);
	const items = links
		.map(({ href, word }) => {
			const outside = leavesProduct(href, page);
			return pattern
				.replace(
					LINK_ADDRESS,
					() => `href="${E(href)}"${outside ? NEW_TAB_ATTRIBUTES : ""}`,
				)
				.replace(LINK_END, () => `>${word}${outside ? leaving : ""}</a>`);
		})
		.join("");
	used.add("about.foot.button");
	const button = `<button class="pr ft-about${aboutClass}" type="button"${aboutAttrs}><span class="pr-face" data-label="about.foot.button">${E(ABOUT.foot.button)}</span></button>`;
	return found[0]
		.replace(BUILD_SLOT, (slot) =>
			buildLine
				? slot.replace(/<li>\s*<\/li>/, () => "<li>" + E(buildLine) + "</li>")
				: "",
		)
		.replace(OPENING, `<footer class="ft${cls}"${attrs}>`)
		.replace(SCENE, () => scene)
		.replace(LINE, (_m, tag, n) => {
			used.add(`about.foot.lines.${n}`);
			return tag + E(ABOUT.foot.lines[Number(n)]);
		})
		.replace(MAKER, (_m, open) => open + E(ABOUT.foot.makerAddress))
		.replace(SAYS, (_m, open) => `${open} ${newTab}`)
		.replace(MARK, (m) => mark ?? m)
		.replace(LINK_ITEM, () => items)
		.replace(BUTTON, () => about ?? button)
		.replace(VERSION_ITEM, (item) => {
			if (buildVersion === undefined) return "";
			used.add("about.foot.version");
			return item.replace(
				"></li>",
				` data-label-fill="${E(JSON.stringify({ version: { setting: "package.json#version" } }))}">${E(
					ABOUT.foot.version.replace("{version}", () => buildVersion),
				)}</li>`,
			);
		});
}

export { foot, sceneOf };
