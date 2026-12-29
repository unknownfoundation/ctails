import {
	buildOverviewGroups,
	buildBriefServices,
	readWholeServiceStatus,
} from "./engine/area-reference-services.mjs";
import { buildComparisonControls } from "./adapters/comparison-layout.mjs";
import {
	buildDrawerSideControls,
	buildReadingControls,
} from "./adapters/reading-layout.mjs";
import {
	PANEL_CHOOSE,
	RECORD_FORM_RULES,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_ELSE,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
} from "../../consts/record-kinds.mjs";
import { buildReferencePreparation } from "./engine/build-reference-preparation.mjs";
import { buildCardFieldRenderer } from "./views/card-field-renderer.mjs";
import { resolveSectionSearchKind } from "./engine/card-sections.mjs";
import {
	listOrderedReferencePages,
	resolveAdjacentCards,
} from "./engine/steps.mjs";
import { buildRowDisclosure } from "./managers/build-row-disclosure.mjs";
import { buildComparisonFitting } from "./managers/fit-comparison-tables.mjs";
import { bindHistory } from "./managers/history.mjs";
import { buildHeaderSizing } from "./managers/measure-header-sizes.mjs";
import { bindPageClicks } from "./managers/page-clicks.mjs";
import { buildPanelTabs } from "./managers/panel-tabs.mjs";
import { buildOpeningAreaControls } from "./managers/reveal-current-area.mjs";
import { showView } from "./managers/show-view.mjs";
import { showFromAddress } from "./managers/start-from-address.mjs";
import { buildBriefAndEmptyAreas } from "./views/brief-and-empty-areas.mjs";
import { buildComparisonFitView } from "./views/comparison-fit-view.mjs";
import { buildComparisonPresentation } from "./comparison-presentation.mjs";
import { buildNamedItems } from "./views/named-items.mjs";
import { buildOverview } from "./views/overview.mjs";
import { buildPanelView } from "./views/panel.mjs";
import { buildReadingView } from "./views/reading-view.mjs";
import { buildServiceCard } from "./views/service-card.mjs";
import { buildSideColumn } from "./views/side-column.mjs";
import { buildSourceListView } from "./views/source-list.mjs";
import { buildStatementLines } from "./statement-presentation.mjs";
import { renderCardNavigationBar } from "./views/steps-bar.mjs";

export {
	buildDrawerSideControls,
	listOrderedReferencePages,
	PANEL_CHOOSE,
	RECORD_FORM_RULES,
	RECORD_FORM_COMPONENTS,
	RECORD_FORM_ELSE,
	RECORD_FORM_SETTINGS,
	RECORD_FORM_TYPES,
	RECORD_FORM_USE,
	resolveAdjacentCards,
	resolveSectionSearchKind,
};

export const bindReference = ({
	page,
	onLocalTarget,
	keyboard,
	onAddressChange,
}) => {
	const readingControls = buildReadingControls(page, keyboard);
	const readingView = buildReadingView(page);
	const { bindPanelTabs, applyCurrentPanel } = buildPanelTabs(
		readingControls,
		readingView,
	);
	const { bindComparisonTables, applyTableFits } = buildComparisonFitting(
		buildComparisonControls(page),
		buildComparisonFitView(page),
		applyCurrentPanel,
	);
	const rows = buildRowDisclosure(readingControls);
	const headers = buildHeaderSizing(readingControls, readingView);
	const opening = buildOpeningAreaControls(readingControls, applyTableFits);
	bindPageClicks(readingControls, rows.applyRowOpen);
	bindPanelTabs();
	bindComparisonTables();
	bindHistory({
		layout: readingControls,
		presentation: {
			rows,
			applyCurrentPanel,
			stopOpeningLayout: opening.stopOpeningLayout,
		},
		onLocalTarget,
		onAddressChange,
	});
	return {
		showFromAddress: (intents) =>
			showFromAddress({
				layout: readingControls,
				view: readingView,
				presentation: {
					showAddressedView: (target) =>
						showView({
							layout: readingControls,
							view: readingView,
							presentation: { applyTableFits, rows, applyCurrentPanel },
							target,
						}),
					headers,
					opening,
					applyCurrentPanel,
				},
				openingActions: intents,
			}),
	};
};

export const buildReferencePage = (inputs, signs) => {
	const presentation = { ...inputs, ...signs };
	const statements = buildStatementLines(presentation);
	const details = { ...presentation, ...statements };
	const overview = buildOverview(presentation);
	const brief = buildBriefAndEmptyAreas(details);
	const prepared = buildReferencePreparation(inputs);
	const sources = buildSourceListView(presentation);
	const buildCardView = () => {
		const cardPresentation = {
			...presentation,
			renderField: buildCardFieldRenderer(presentation.renderField),
		};
		const cardDetails = {
			...cardPresentation,
			...buildStatementLines(cardPresentation),
		};
		const comparison = buildComparisonPresentation(cardDetails);
		const panels = buildPanelView({
			...cardDetails,
			...comparison,
			...buildNamedItems(cardDetails),
		});
		return buildServiceCard({
			...cardDetails,
			renderFormerNames: overview.renderFormerNames,
			...prepared,
			...panels,
			...sources,
		});
	};
	const sideColumn = buildSideColumn(presentation);
	return {
		renderOverview: (area, path) =>
			overview.renderOverview(area, path, buildOverviewGroups(area)),
		renderServiceRow: (input) =>
			overview.renderServiceRow({
				...input,
				status: readWholeServiceStatus(input.card),
			}),
		renderBriefArea: (area, path) =>
			brief.renderBriefArea(area, path, buildBriefServices(area)),
		renderEmptyArea: brief.renderEmptyArea,
		renderSourceList: (addresses, cardId, { pricing, costId } = {}) =>
			sources.renderSourceList(
				inputs.buildSourceList(addresses, pricing, costId),
				cardId,
			),
		renderRetirementNote: (entry) =>
			buildCardView().renderRetirementNote(entry),
		renderServiceCard: ({ service, area, path, group }) => {
			const article = prepared.buildServiceArticle(service, area, group);
			return buildCardView().renderServiceCard({
				card: service,
				pagePath: path,
				article: {
					...article,
					sources: inputs.buildSourceList(
						article.pagesStoodOn,
						service.pricingPage,
						article.costId,
					),
				},
			});
		},
		renderSideColumn: (page, masthead) =>
			sideColumn.renderSideColumn(
				page.at,
				prepared.buildReferenceNavigation(page),
				masthead,
			),
		renderCardNavigationBar: (page) => {
			const buildStep = (view) => {
				if (!view) return null;
				const isOtherArea = view.area.id !== page.area.id;
				let contextName = null;
				if (isOtherArea) contextName = view.area.name;
				else if (view.card.group !== page.card.group)
					contextName = inputs.groupById.get(view.card.group).name;
				return {
					href: inputs.buildRelativeAddress(
						page.at,
						inputs.buildCardPagePath(view.area.id, view.card.id),
					),
					shortName: view.card.shortName,
					contextName,
				};
			};
			return renderCardNavigationBar(
				{
					previous: buildStep(page.steps.previous),
					next: buildStep(page.steps.next),
				},
				presentation,
			);
		},
	};
};
