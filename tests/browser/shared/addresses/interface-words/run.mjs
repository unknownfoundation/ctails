// Open the pseudo-locale build at every registered address and read the rendered interface words.
// Usage: [<product>|all] [--port=N] [--only=path.html] [--shard=i/n] [--root=folder] [--plant]
import { BUILT_EVIDENCE } from "../../../../../scripts/check/built-evidence/settings.mjs";
import { buildCheckContext } from "../../../../../scripts/shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../../../../scripts/shared/config/check-context.mjs";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { listProductsByName } from "../../../../../src/shared/build/places.mjs";
import { PSEUDO_BUILD } from "../../../../../scripts/build/pseudo-locale/settings.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../../../../scripts/shared/config/repository-layout.mjs";
import { readContentAttributes } from "../../../../../scripts/check/interface-words/read-source-words.mjs";
import { buildRecordReader } from "../../../../../scripts/check/texts/read-records.mjs";
import { buildPseudoLocaleTree } from "../../../../../scripts/build/pseudo-locale/pseudo-locale.mjs";
import { browser, viewsOf } from "../../browser-session.mjs";
import {
	knownAs,
	ROOT,
	roots,
	RUN_FAILED,
} from "../../../../../scripts/shared/testing/roots.mjs";
import { stateSelector } from "../../selection.mjs";
import { addressPage } from "../page.mjs";
import {
	forestStateLabels,
	reachedState,
	registeredAddresses,
} from "../registered.mjs";
import { factsForAddress, pageFacts } from "./facts.mjs";
import { observeInterfaceWords } from "./observe.mjs";
import { findStateWords } from "./words.mjs";

const VIEWS = viewsOf("360,1440").map(([, width, height], index) => ({
	width,
	height,
	mobile: index === 0,
}));
const DEFAULT_PORT = "9731";
const LAST_PORT = 65535;

const plantWords = () => {
	const plant = document.createElement("p");
	plant.id = "word-plant";
	plant.textContent = "Literal runtime word";
	plant.setAttribute("aria-label", "Literal runtime attribute");
	const style = document.createElement("style");
	style.textContent =
		'#word-plant::before { content: "Literal generated word"; }';
	document.head.append(style);
	document.body.append(plant);
};

export const planInterfaceWordVisits = (products, { root, select }) => {
	return products.map((product) => {
		const addresses = select(registeredAddresses(product, root));
		return {
			product,
			addresses,
			views: VIEWS.map((view) => ({
				view,
				visits: addresses.map((address) => ({
					address,
					observation: {
						product,
						address: knownAs(address),
						width: view.width,
						height: view.height,
						action: "interface words",
						kind: "interface words",
					},
				})),
			})),
		};
	});
};

export const generatedContentAttributes = (dist) => {
	const { readFileText, listGeneratedFiles } = buildCheckContext(
		[],
		CHECK_CONTEXT,
	);
	// The pseudo build lives under the ignored scratch folder.
	const styles = listGeneratedFiles(dist, (name) => name.endsWith(".css")).map(
		readFileText,
	);
	return [...readContentAttributes(styles)];
};

export const runInterfaceWords = async ({
	tab,
	root = ROOT,
	products,
	select = stateSelector([]),
	plan,
	plant = false,
	report,
	onObservation,
}) => {
	const page = addressPage(tab);
	let planned = 0;
	let states = 0,
		attempted = 0,
		measured = 0,
		texts = 0,
		findings = 0,
		proved = 0;
	for (const { product, addresses, views } of plan ??
		planInterfaceWordVisits(products, { root, select })) {
		if (!addresses.length) continue;
		const prove = states === 0 && !plant;
		states += addresses.length;
		const built = buildPseudoLocaleTree({
			root,
			site: product,
			reviewAddresses: true,
			settings: { ...PSEUDO_BUILD, budgetFile: WEIGHT_BUDGETS_FILE },
		});
		try {
			const { b } = roots(product, ["--root=" + built.root], {
				comparison: false,
			});
			const labels =
				product === "cloudforest" ? forestStateLabels(built.root) : undefined;
			const sources = pageFacts(root, product);
			const attributes = generatedContentAttributes(built.dist);
			const baselineFacts = factsForAddress(sources, "file:///");
			const context = {
				resolve: buildRecordReader(product, root, BUILT_EVIDENCE),
				product,
			};
			for (const { view, visits } of views) {
				planned += visits.length;
				await page.setViewport(view);
				for (const { address, observation } of visits) {
					const { state = "" } = address;
					const at = { page: address.page, state, width: view.width };
					const name = knownAs(address);
					const url = b.url(address.page, state);
					attempted++;
					try {
						if (
							!statSync(join(built.dist, address.page), {
								throwIfNoEntry: false,
							})?.isFile()
						)
							throw new Error("the build wrote no page");
						const hasQuery = new URL(url).searchParams.has("q");
						const facts = hasQuery
							? factsForAddress(sources, url)
							: baselineFacts;
						await page.open(url);
						const condition = reachedState;
						const args = [product, name, view.mobile, labels];
						await page.until(
							condition,
							"the page did not reach its registered state",
							...args,
						);
						await page.read(() => document.fonts.ready.then(() => true));
						if (
							!(
								product === "cloudforest" &&
								new URL(url).searchParams.get("state") === "shuffle"
							)
						)
							await tab.settle();
						if (plant) await page.read(plantWords);
						const observations = await page.read(
							observeInterfaceWords,
							attributes,
						);
						page.clean();
						if (!observations.length)
							throw new Error("the browser read no text or content");
						texts += observations.length;
						for (const finding of findStateWords(
							observations,
							at,
							facts,
							context,
						)) {
							findings++;
							report(finding);
						}
						if (prove && address === addresses[0]) {
							await page.read(plantWords);
							const planted = (
								await page.read(observeInterfaceWords, attributes)
							).filter((observation) => observation.selector === "#word-plant");
							const expected = [
								["text", "Literal runtime word"],
								["aria-label", "Literal runtime attribute"],
								["::before content", "Literal generated word"],
							].map(
								([target, text]) =>
									`${name} [state ${JSON.stringify(state)}, width ${view.width}] #word-plant ${target} "${text}"`,
							);
							assert.deepEqual(
								findStateWords(planted, at, facts, context),
								expected,
								"interface-word plants",
							);
							proved += expected.length;
						}
						measured++;
						onObservation?.(observation);
					} catch (error) {
						findings++;
						report(
							`${name} [state ${JSON.stringify(state)}, width ${view.width}] ${error.message}`,
						);
					}
				}
			}
		} finally {
			built.close();
		}
	}
	assert.ok(attempted === planned, "a registered state was missed");
	return { states, attempted, measured, texts, proved, findings };
};

export const stateWordSummary = ({
	states,
	attempted,
	measured,
	texts,
	proved,
	findings,
}) => {
	return `interface-word states: ${states} states selected, ${attempted} views checked, ${measured} views measured, ${texts} texts read, ${proved} plants proved, ${findings} findings`;
};

export const runInterfaceWordCommand = async (args) => {
	let tab;
	try {
		const {
			positionals: [product = "all", extra],
			values,
		} = parseArgs({
			args,
			allowPositionals: true,
			options: {
				port: { type: "string", default: DEFAULT_PORT },
				plant: { type: "boolean" },
				only: { type: "string" },
				shard: { type: "string" },
				root: { type: "string", default: ROOT },
			},
		});
		if (extra || (product !== "all" && !listProductsByName().includes(product)))
			throw new Error(
				"choose all or one of " + listProductsByName().join(", "),
			);
		const port = Number(values.port);
		if (!/^\d+$/.test(values.port) || port < 1 || port > LAST_PORT)
			throw new Error("invalid debugging port " + values.port);
		const selection = [
			values.only && "--only=" + values.only,
			values.shard && "--shard=" + values.shard,
		].filter(Boolean);
		const pick = stateSelector(selection);
		const products = product === "all" ? listProductsByName() : [product];
		const select =
			values.plant && !values.only
				? (states) => pick(states).slice(0, 1)
				: pick;
		tab = await browser(port, { steady: true, watchConsole: true });
		const result = await runInterfaceWords({
			tab,
			root: values.root,
			products,
			select,
			plant: values.plant,
			report: (message) => console.log("FOUND " + message),
		});
		if (!result.states) throw new Error("no registered states selected");
		console.log(stateWordSummary(result));
		return Number(result.findings > 0);
	} catch (error) {
		console.error("interface-word states: " + error.message);
		return RUN_FAILED;
	} finally {
		if (tab) await tab.close();
	}
};
