import { addressIdentity } from "./plan.mjs";

const checkSeenHasJsonStringifyPlanned = ({
	seen,
	identity,
	problems,
	resolved,
}) => {
	if (!seen.has(JSON.stringify(["planned", identity])))
		problems.push(`missing planned observation ${identity}`);
	if (!resolved.has(identity))
		problems.push(`missing result for planned observation ${identity}`);
};

const ADDRESSES =
	/^built-addresses: (\d+) addresses selected, (\d+) views checked, (\d+) views measured, (\d+) Forest cases checked, (\d+) Balloon cases checked, (\d+) skipped, (\d+) kinds, (\d+) findings in \d+ ms$/;

const ADDRESS_OBSERVATION = "address observation: ";

const OBSERVATION_STATUSES = new Set([
	"planned",
	"attempted",
	"measured",
	"missing",
	"failed",
	"due",
]);

const OBSERVATION_KINDS = new Set([
	"view",
	"case",
	"family key",
	"interface words",
]);

export const readAddressCounts = (line) => {
	const match = ADDRESSES.exec(line);
	if (!match) return null;
	const values = match.slice(1).map(Number);
	if (!values.every(Number.isSafeInteger)) return null;
	const [
		selected,
		checked,
		measured,
		plays,
		balloon,
		skipped,
		kinds,
		findings,
	] = values;
	return {
		"addresses selected": selected,
		"views checked": checked,
		"views measured": measured,
		"Forest cases checked": plays,
		"Balloon cases checked": balloon,
		skipped,
		kinds,
		findings,
	};
};

const readObservation = (line, scope, problems) => {
	let observation;
	try {
		observation = JSON.parse(line.slice(ADDRESS_OBSERVATION.length));
	} catch (error) {
		problems.push(`malformed address observation: ${error.message}`);
		return null;
	}
	const { product, address, action, width, height, status, kind } =
		observation ?? {};
	if (
		!(
			OBSERVATION_STATUSES.has(status) &&
			OBSERVATION_KINDS.has(kind) &&
			[product, address, action].every(
				(part) => typeof part === "string" && part,
			) &&
			[width, height].every((size) => Number.isSafeInteger(size) && size > 0) &&
			address.startsWith(`${product}/`)
		)
	) {
		problems.push(`unexpected address observation for ${scope}: ${line}`);
		return null;
	}
	return { ...observation, identity: addressIdentity(observation) };
};

const resolveObservations = ({ observations, expected, plan, problems }) => {
	const seen = new Set();
	const resolved = new Map();
	for (const row of observations) {
		const { identity, status, kind } = row;
		const planned = expected.get(identity);
		if (!planned || planned.kind !== kind) {
			problems.push(
				`unexpected address observation for ${plan.scope}: ${identity} (${kind})`,
			);
			continue;
		}
		const key = JSON.stringify([status, identity]);
		if (seen.has(key))
			problems.push(`duplicate ${status} observation ${identity}`);
		seen.add(key);
		if (status === "planned" || status === "attempted") continue;
		if (resolved.has(identity))
			problems.push(`conflicting observation results for ${identity}`);
		resolved.set(identity, status);
		if (
			(planned.reason && (status !== "due" || row.reason !== planned.reason)) ||
			(!planned.reason && status === "due")
		) {
			problems.push(`unexpected due result for ${identity}`);
		}
	}
	return { seen, resolved };
};

export const checkAddressObservations = (
	lines,
	plan,
	{ exit, totals, problems },
) => {
	const expected = new Map(
		plan.observations.map((row) => [addressIdentity(row), row]),
	);
	const observations = lines
		.filter((line) => line.startsWith(ADDRESS_OBSERVATION))
		.map((line) => readObservation(line, plan.scope, problems))
		.filter(Boolean);
	const { seen, resolved } = resolveObservations({
		observations,
		expected,
		plan,
		problems,
	});
	for (const identity of expected.keys()) {
		checkSeenHasJsonStringifyPlanned({ seen, identity, problems, resolved });
	}
	if (
		exit === 0 &&
		[...resolved.values()].some(
			(status) => status === "missing" || status === "failed",
		)
	) {
		problems.push("exit 0 with missing or failed address observations");
	}
	const measured = [...resolved].filter(
		([identity, status]) =>
			status === "measured" && expected.get(identity).kind === "view",
	).length;
	const selected = totals["addresses selected"];
	const checked = totals["views checked"];
	const terminalMeasured = totals["views measured"];
	if (
		selected !== plan.selected ||
		checked !== plan.views ||
		terminalMeasured !== measured
	) {
		problems.push(
			`${plan.selected} addresses planned, ${selected} selected, ${plan.views} views planned, ${checked} checked, ${terminalMeasured} measured (observed ${measured})`,
		);
	}
	for (const [product, planned] of [
		["Forest", plan.forest],
		["Balloon", plan.balloon],
	]) {
		const actual = totals[`${product} cases checked`];
		if (actual !== planned)
			problems.push(`${product} cases planned ${planned}, checked ${actual}`);
	}
	if (totals.skipped !== plan.skips.length)
		problems.push(
			`${plan.skips.length} skips planned, ${totals.skipped} reported`,
		);
	return observations;
};
