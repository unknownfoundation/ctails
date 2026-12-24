// Cloudsoup uses the generated About record for its product-specific description and credits.
import {
	renderLicenceNotices,
	renderCreditParagraph,
} from "../../../shared/windows/credits.mjs";
import { PRODUCT } from "../../consts/product.mjs";
import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";
import { renderSourceGroup } from "../../../shared/sources/source-links.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	buildBundledAssetFieldReference,
	readLicenceWordKey,
} from "../../../shared/windows/bundled-credits.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";
import { renderMakerLink as maker } from "../../../shared/windows/render-maker-link.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";

const aboutPartTitlePattern = /^about\.parts\.([a-z]+)\.title$/;

const formatSoupCreditKey = (key) => key.replace("attribution.", "credits.");

const readSoupLicenceKey = (asset) =>
	formatSoupCreditKey(readLicenceWordKey(asset));

const buildCreditRenderer = ({
	renderField,
	renderFieldDay,
	renderLabelledWord,
	formatWordPair,
	bundledAssetCredits,
	awsAddresses,
	siteIdentity,
	renderNamedOutwardLink,
	renderOutwardLink,
	renderNamedSource,
}) => {
	const LICENCE_SET = `${PRODUCT}/index#bundled_assets[].licence`;
	const grouped = bundledAssetCredits;
	const fontCredits = grouped.fontRows;

	const renderAwsLink = (address, key) =>
		renderNamedSource(awsAddresses[address], key);

	const renderProductDescription = () =>
		`<p>${formatWordPair(renderField(siteIdentity.name), renderField(siteIdentity.tagline))}</p>`;

	// The reference uses AWS documentation for its facts.
	const renderDocumentationCredit = () =>
		`<p>${renderAwsLink("documentation", "credits.documentation")}</p>`;

	const renderLicenceLink = (asset) =>
		renderNamedOutwardLink(asset.licence_address, readSoupLicenceKey(asset), {
			labelAttrs: ` data-closed-set="${LICENCE_SET}" data-closed-value="${formatHtmlText(asset.licence)}"`,
		});

	const renderAssetCheckDate = (asset) =>
		renderLabelledWord("credits.assetChecked", {
			fill: { date: renderFieldDay(asset.checkedOn) },
			sources: { date: { day: { field: asset.checkedOn.ref } } },
		});

	const renderFontCredits = () => {
		const { first, hasSharedLicence } = grouped;
		if (!first) return "";
		const heading = hasSharedLicence
			? renderLabelledWord("credits.faces", {
					tag: "p",
					fill: { licence: renderLicenceLink(first) },
					sources: { licence: { label: readSoupLicenceKey(first) } },
				})
			: renderLabelledWord("attribution.fonts", { tag: "p" });
		const rows = fontCredits.map(({ asset, nameKey }) => {
			const source = nameKey
				? renderNamedOutwardLink(
						asset.source_address,
						formatSoupCreditKey(nameKey),
					)
				: renderOutwardLink(
						asset.source_address,
						renderField({
							text: asset.id,
							ref: buildBundledAssetFieldReference(PRODUCT, asset.id, "id"),
						}),
					);
			const links = hasSharedLicence
				? source
				: formatWordPair(source, renderLicenceLink(asset));
			const credit = asset.credit
				? formatWordPair(links, renderField(asset.credit))
				: links;
			return `<p>${asset.checkedOn ? formatWordPair(credit, renderAssetCheckDate(asset)) : credit}</p>`;
		});
		return heading + rows.join("");
	};

	const renderIconCredit = () => {
		const asset = grouped.icon;
		const links = [
			renderAwsLink("architecture_icons", "credits.architectureIcons"),
			renderAwsLink("site_terms", "attribution.siteTerms"),
		];
		if (grouped.hasOwnIconSource) {
			const draw = grouped.iconSourceIsAws
				? renderNamedSource
				: renderNamedOutwardLink;
			links.push(draw(asset.source_address, "credits.iconsPackage"));
		}
		if (grouped.hasOwnIconLicence) {
			links.push(renderLicenceLink(asset));
		}
		const iconLinks = renderSourceGroup(links.join(" "), {
			variant: " card-link",
		});
		const credit = asset?.credit
			? formatWordPair(iconLinks, renderField(asset.credit))
			: iconLinks;
		return renderCreditParagraph(
			`${renderLabelledWord("credits.iconsUse")} ${credit}${asset?.checkedOn ? ` ${renderAssetCheckDate(asset)}` : ""}`,
			"icons",
		);
	};

	const renderCredits = () => {
		const references = formatWordPair(
			renderAwsLink("glossary", "credits.awsGlossary"),
			renderAwsLink("lifecycle_changes", "attribution.lifecycle"),
		);
		return (
			renderLicenceNotices({
				textLicence: renderLabelledWord("attribution.documentationLicence"),
				licenceLink: renderNamedOutwardLink(
					awsAddresses.documentation_licence,
					"credits.licence",
				),
				marks: renderLabelledWord("credits.awsMarks"),
				marksLink: renderSourceGroup(
					renderAwsLink("trademark_guidelines", "credits.trademarkGuidelines"),
					{ variant: " card-link" },
				),
				codeLicence: renderLabelledWord("credits.codeLicence"),
			}) +
			renderFontCredits() +
			renderIconCredit() +
			`<p>${references}</p>` +
			renderLabelledWord("credits.marks", { tag: "p" })
		);
	};
	return { renderCredits, renderProductDescription, renderDocumentationCredit };
};

export const buildAboutControls = (root, trigger) => {
	return {
		paintOpen: (isOpen) => root.classList.toggle("about-opened", isOpen),
		paintOpenerVisible: () => {
			trigger.hidden = false;
		},
	};
};

export const buildAboutView = ({
	renderField,
	renderFieldDay,
	renderLabelledWord,
	formatWordPair,
	aboutWords,
	bundledAssetCredits,
	awsAddresses,
	siteIdentity,
	renderNamedOutwardLink,
	renderOutwardLink,
	renderNamedSource,
}) => {
	const { renderCredits, renderProductDescription, renderDocumentationCredit } =
		buildCreditRenderer({
			renderField,
			renderFieldDay,
			renderLabelledWord,
			formatWordPair,
			bundledAssetCredits,
			awsAddresses,
			siteIdentity,
			renderNamedOutwardLink,
			renderOutwardLink,
			renderNamedSource,
		});

	// Links to the product's About and credits headings must still land inside the shared sheet.
	const renderAddressTarget = (id, label) =>
		`<span id="${formatHtmlText(id)}">${renderLabelledWord(label)}</span>`;
	const renderAboutLabel = (label) => {
		const part = aboutPartTitlePattern.exec(label);
		return part
			? renderAddressTarget(`ab-${part[1]}`, label)
			: renderLabelledWord(label);
	};

	const renderAboutSheet = () => {
		const body = renderAboutBody({
			about: aboutWords,
			product: PRODUCT,
			label: renderAboutLabel,
			description: renderProductDescription(),
			facts: renderDocumentationCredit(),
			credits: renderCredits(),
			maker: maker(
				aboutWords.foot.makerAddress,
				renderLabelledWord,
				renderOutwardLink,
			),
		});

		return renderReadingSheet({
			id: ABOUT_SHEET_ID,
			heading: renderAddressTarget("about-h", "about.project"),
			close: renderLabelledWord("common.close"),
			body,
			initiallyOpen: true,
		});
	};

	return { renderAboutSheet };
};
