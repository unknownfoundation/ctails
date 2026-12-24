// Open the pseudo-locale build at every registered address and read the rendered interface words.
// Usage: [<product>|all] [--port=N] [--only=path.html] [--shard=i/n] [--root=folder] [--plant]
import { BUILT_EVIDENCE } from "../../../../../../scripts/check/built-evidence/settings.mjs";
import { buildCheckContext } from "../../../../../../scripts/shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../../../../../scripts/shared/config/check-context.mjs";
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { listProductsByName } from "../../../../../../src/shared/build/places.mjs";
import { PSEUDO_BUILD } from "../../../../../../scripts/build/pseudo-locale/settings.mjs";
import { WEIGHT_BUDGETS_FILE } from "../../../../../../scripts/shared/config/repository-layout.mjs";
import { readContentAttributes } from "../../../../../../scripts/check/interface-words/read-source-words.mjs";
import { buildRecordReader } from "../../../../../../scripts/check/texts/read-records.mjs";
import { buildPseudoLocaleTree } from "../../../../../../scripts/build/pseudo-locale/pseudo-locale.mjs";
import { browser, viewsOf } from "../../browser-session.mjs";
import {
	knownAs,
	ROOT,
	roots,
	RUN_FAILED,
} from "../../../../../../scripts/shared/testing/roots.mjs";
import { stateSelector } from "../../selection.mjs";
import { addressPage } from "../page.mjs";
import { reachedState, registeredAddresses } from "../registered.mjs";
import { forestStateLabels } from "../forest-state-labels.mjs";
import { factsForAddress, pageFacts } from "./facts.mjs";
import { observeInterfaceWords } from "./observe.mjs";
import { findStateWords } from "./words.mjs";

const prepareBRootsProductRootBuilt = ({ product, built, root }) => {
	const { b } = roots(product, [`--root=${built.root}`], {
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
	return { b, labels, sources, attributes, baselineFacts, context };
};

const prepareStatsyncJoinBuiltDistAddress = async ({
	built,
	address,
	url,
	sources,
	baselineFacts,
	page,
	product,
	name,
	view,
	labels,
	tab,
	plant,
	attributes,
	at,
	context,
	report,
	stepState,
}) => {
	if (
		!statSync(join(built.dist, address.page), {
			throwIfNoEntry: false,
		})?.isFile()
	)
		throw new Error("the build wrote no page");
	const hasQuery = new URL(url).searchParams.has("q");
	const facts = hasQuery ? factsForAddress(sources, url) : baselineFacts;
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
	const observations = await page.read(observeInterfaceWords, attributes);
	page.clean();
	if (!observations.length)
		throw new Error("the browser read no text or content");
	stepState.texts += observations.length;
	for (const finding of findStateWords({
		observations,
		pageState: at,
		facts,
		options: context,
	})) {
		stepState.findings++;
		report(finding);
	}
	return { facts };
};

const checkProveAddressAddressesPageRead = async ({
	prove,
	address,
	addresses,
	page,
	attributes,
	name,
	state,
	view,
	at,
	facts,
	context,
	onObservation,
	observation,
	stepState,
}) => {
	if (prove && address === addresses[0]) {
		await page.read(plantWords);
		const planted = (await page.read(observeInterfaceWords, attributes)).filter(
			(matchedObservation) => matchedObservation.selector === "#word-plant",
		);
		const expected = [
			["text", "Literal runtime word"],
			["aria-label", "Literal runtime attribute"],
			["::before content", "Literal generated word"],
		].map(
			([target, text]) =>
				`${name} [state ${JSON.stringify(state)}, width ${view.width}] #word-plant ${target} "${text}"`,
		);
		assert.deepEqual(
			findStateWords({
				observations: planted,
				pageState: at,
				facts,
				options: context,
			}),
			expected,
			"interface-word plants",
		);
		stepState.proved += expected.length;
	}
	stepState.measured++;
	onObservation?.(observation);
};

const TEXT_PATTERN = /^\d+$/;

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
	const readTexts = () => {
		return texts;
	};
	const writeTexts = (value) => {
		texts = value;
	};
	const readFindings = () => {
		return findings;
	};
	const writeFindings = (value) => {
		findings = value;
	};
	const readProved = () => {
		return proved;
	};
	const writeProved = (value) => {
		proved = value;
	};
	const readMeasured = () => {
		return measured;
	};
	const writeMeasured = (value) => {
		measured = value;
	};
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
			const { b, labels, sources, attributes, baselineFacts, context } =
				prepareBRootsProductRootBuilt({ product, built, root });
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
						const { facts } = await prepareStatsyncJoinBuiltDistAddress({
							built,
							address,
							url,
							sources,
							baselineFacts,
							page,
							product,
							name,
							view,
							labels,
							tab,
							plant,
							attributes,
							at,
							context,
							report,
							stepState: Object.defineProperties(
								{},
								{
									texts: {
										get: readTexts,
										set: writeTexts,
										enumerable: true,
										configurable: true,
									},
									findings: {
										get: readFindings,
										set: writeFindings,
										enumerable: true,
										configurable: true,
									},
								},
							),
						});
						await checkProveAddressAddressesPageRead({
							prove,
							address,
							addresses,
							page,
							attributes,
							name,
							state,
							view,
							at,
							facts,
							context,
							onObservation,
							observation,
							stepState: Object.defineProperties(
								{},
								{
									proved: {
										get: readProved,
										set: writeProved,
										enumerable: true,
										configurable: true,
									},
									measured: {
										get: readMeasured,
										set: writeMeasured,
										enumerable: true,
										configurable: true,
									},
								},
							),
						});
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

const runInterfaceWordCommand = async (args) => {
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
				`choose all or one of ${listProductsByName().join(", ")}`,
			);
		const port = Number(values.port);
		if (!TEXT_PATTERN.test(values.port) || port < 1 || port > LAST_PORT)
			throw new Error(`invalid debugging port ${values.port}`);
		const selection = [
			values.only && `--only=${values.only}`,
			values.shard && `--shard=${values.shard}`,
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
			report: (message) => {
				process.stdout.write(`FOUND ${message}\n`);
			},
		});
		if (!result.states) throw new Error("no registered states selected");
		process.stdout.write(`${stateWordSummary(result)}\n`);
		return Number(result.findings > 0);
	} catch (error) {
		process.stderr.write(`interface-word states: ${error.message}\n`);
		return RUN_FAILED;
	} finally {
		if (tab) await tab.close();
	}
};

if (import.meta.main) {
	process.exitCode = await runInterfaceWordCommand(process.argv.slice(2));
}
