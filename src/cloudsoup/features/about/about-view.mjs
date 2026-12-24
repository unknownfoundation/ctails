// Cloudsoup uses the generated About record for its product-specific description and credits.

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { isAwsHost } from "../../../shared/sources/source-addresses.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";
import { renderMakerLink as maker } from "../../../shared/windows/render-maker-link.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";

const aboutPartTitlePattern = /^about\.parts\.([a-z]+)\.title$/;

const PRODUCT = "cloudsoup";

export function bindAboutControls(root, trigger) {
	return {
		paintOpen: (isOpen) => root.classList.toggle("about-opened", isOpen),
		showOpener: () => {
			trigger.hidden = false;
		},
	};
}

function buildCreditRenderer({
	renderField,
	renderFieldDay,
	renderLabelledWord,
	formatWordPair,
	bundledAssets,
	awsAddresses,
	siteIdentity,
	renderNamedOutwardLink,
	renderOutwardLink,
	renderNamedSource,
}) {
	const ICON_ASSET = "architecture-icons";
	const FONT_WORDS = Object.freeze({
		"atkinson-hyperlegible": "credits.atkinson",
		besley: "credits.besley",
		fraunces: "credits.fraunces",
		fredoka: "credits.fredoka",
		outfit: "credits.outfit",
		"source-serif-4": "credits.sourceSerif",
	});
	const LICENCE_SET = "cloudsoup/index#bundled_assets[].licence";
	const LICENCE_WORDS = Object.freeze({
		"aws-icon-terms": "credits.architectureIcons",
		"cc-by-4.0": "credits.attributionLicence",
		"cc-by-sa-4.0": "credits.ownLicence",
		mit: "credits.mitLicence",
		"ofl-1.1": "credits.facesLicence",
	});

	const renderAwsLink = (address, key) =>
		renderNamedSource(awsAddresses[address], key);

	const renderNotice = (kind, inner) => `<p data-notice="${kind}">${inner}</p>`;

	const renderProductDescription = () =>
		`<p>${formatWordPair(renderField(siteIdentity.name), renderField(siteIdentity.tagline))}</p>`;

	// The reference uses AWS documentation for its facts.
	const renderDocumentationCredit = () =>
		`<p>${renderAwsLink("documentation", "credits.documentation")}</p>`;

	const renderLicenceLink = (asset) =>
		renderNamedOutwardLink(asset.licenceAddress, LICENCE_WORDS[asset.licence], {
			labelAttrs: ` data-closed-set="${LICENCE_SET}" data-closed-value="${formatHtmlText(asset.licence)}"`,
		});

	const renderAssetCheckDate = (asset) =>
		renderLabelledWord("credits.assetChecked", {
			fill: { date: renderFieldDay(asset.checkedOn) },
			sources: { date: { day: { field: asset.checkedOn.ref } } },
		});

	function renderFontCredits() {
		const fonts = bundledAssets.filter((asset) => asset.id !== ICON_ASSET);
		if (!fonts.length) return "";
		const first = fonts[0];
		const hasSharedLicence = fonts.every(
			(asset) =>
				asset.licence === first.licence &&
				asset.licenceAddress === first.licenceAddress,
		);
		const heading = hasSharedLicence
			? renderLabelledWord("credits.faces", {
					tag: "p",
					fill: { licence: renderLicenceLink(first) },
					sources: { licence: { label: LICENCE_WORDS[first.licence] } },
				})
			: renderLabelledWord("attribution.fonts", { tag: "p" });
		const rows = fonts.map((asset) => {
			const source = Object.hasOwn(FONT_WORDS, asset.id)
				? renderNamedOutwardLink(asset.sourceAddress, FONT_WORDS[asset.id])
				: renderOutwardLink(
						asset.sourceAddress,
						renderField({
							text: asset.id,
							ref: `${PRODUCT}/index.json#bundled_assets[id=${asset.id}].id`,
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
	}

	function renderIconCredit() {
		const asset = bundledAssets.find(
			(candidateAsset) => candidateAsset.id === ICON_ASSET,
		);
		const contractual = new Set(Object.values(awsAddresses));
		const links = [
			renderAwsLink("architecture_icons", "credits.architectureIcons"),
			renderAwsLink("site_terms", "attribution.siteTerms"),
		];
		if (asset && !contractual.has(asset.sourceAddress)) {
			const draw = isAwsHost(new URL(asset.sourceAddress).hostname)
				? renderNamedSource
				: renderNamedOutwardLink;
			links.push(draw(asset.sourceAddress, "credits.iconsPackage"));
		}
		if (
			asset &&
			!contractual.has(asset.licenceAddress) &&
			asset.licenceAddress !== asset.sourceAddress
		) {
			links.push(renderLicenceLink(asset));
		}
		const iconLinks = `<span class="source-links card-link">${links.join(" ")}</span>`;
		const credit = asset?.credit
			? formatWordPair(iconLinks, renderField(asset.credit))
			: iconLinks;
		return renderNotice(
			"icons",
			`${renderLabelledWord("credits.iconsUse")} ${credit}${asset?.checkedOn ? ` ${renderAssetCheckDate(asset)}` : ""}`,
		);
	}

	function renderCredits() {
		const references = formatWordPair(
			renderAwsLink("glossary", "credits.awsGlossary"),
			renderAwsLink("lifecycle_changes", "attribution.lifecycle"),
		);
		return (
			renderNotice(
				"text-licence",
				`${renderLabelledWord("attribution.documentationLicence")} ${renderNamedOutwardLink(awsAddresses.documentation_licence, "credits.licence")}`,
			) +
			renderNotice(
				"marks",
				`${renderLabelledWord("credits.awsMarks")} <span class="source-links card-link">${renderAwsLink("trademark_guidelines", "credits.trademarkGuidelines")}</span>`,
			) +
			renderNotice("code-licence", renderLabelledWord("credits.codeLicence")) +
			renderFontCredits() +
			renderIconCredit() +
			`<p>${references}</p>` +
			renderLabelledWord("credits.marks", { tag: "p" })
		);
	}
	return { renderCredits, renderProductDescription, renderDocumentationCredit };
}

export function buildAboutView({
	renderField,
	renderFieldDay,
	renderLabelledWord,
	formatWordPair,
	aboutWords,
	bundledAssets,
	awsAddresses,
	siteIdentity,
	renderNamedOutwardLink,
	renderOutwardLink,
	renderNamedSource,
}) {
	const { renderCredits, renderProductDescription, renderDocumentationCredit } =
		buildCreditRenderer({
			renderField,
			renderFieldDay,
			renderLabelledWord,
			formatWordPair,
			bundledAssets,
			awsAddresses,
			siteIdentity,
			renderNamedOutwardLink,
			renderOutwardLink,
			renderNamedSource,
		});

	// Links to the product's About and credits headings must still land inside the shared sheet.
	const renderAddressTarget = (id, label) =>
		`<span id="${formatHtmlText(id)}">${renderLabelledWord(label)}</span>`;
	function renderAboutLabel(label) {
		const part = aboutPartTitlePattern.exec(label);
		return part
			? renderAddressTarget(`ab-${part[1]}`, label)
			: renderLabelledWord(label);
	}

	function renderAboutSheet() {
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
			id: "about",
			heading: renderAddressTarget("about-h", "about.project"),
			close: renderLabelledWord("common.close"),
			body,
			initiallyOpen: true,
		});
	}

	return { renderAboutSheet };
}
