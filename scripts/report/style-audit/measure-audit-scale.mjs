// Judge measured scale values independently of their report presentation.
import { PX_PER_REM } from "./convert-style-units.mjs";
import { MOTION_ROLES } from "./read-motion-roles.mjs";

const CUBIC_BEZIER_VALUE = /^cubic-bezier\(([^)]*)\)$/;
const LENGTH_VALUE = /^(-?[\d.]+)(px|rem|em)$/;
const CUBIC_BEZIER_FUNCTION = /cubic-bezier\(([^)]*)\)/;
const STRUCTURAL_LENGTH_VALUE = /^(999|9999)px$|^50%$|^62rem$|^100(0)?px$/;
const RELATIVE_LENGTH_UNIT = /cq[wh]|vw|svh|%/;
const MAX_FUNCTION_PREFIX = /^max\(/;
const FINAL_HALVING_TERM = /\/\s*-?2\s*\)/;
const HALVING_TERM_BEFORE_ADDITION = /\/\s*-?2\s*[+-]/;

const KEYWORD_CURVES = {
	ease: [0.25, 0.1, 0.25, 1],
	"ease-in": [0.42, 0, 1, 1],
	"ease-out": [0, 0, 0.58, 1],
	"ease-in-out": [0.42, 0, 0.58, 1],
	linear: [0, 0, 1, 1],
};
const BEZIER_END_Y = 3;

const findNearestStep = (steps, pixels) =>
	steps.reduce(
		(best, step) =>
			Math.abs(step[1] - pixels) < Math.abs(best[1] - pixels) ? step : best,
		steps[0],
	);

const writeScaleToken = (token, { scale, curveSamples, policy }) => {
	if (!token.name) return;
	for (const [kind, pattern] of Object.entries(policy.step))
		if (pattern.test(token.name))
			scale[kind].push([
				token.name,
				kind === "duration"
					? parseFloat(token.$value)
					: parseFloat(token.$value) *
						(token.$value.endsWith("rem") ? PX_PER_REM : 1),
			]);

	const curveMatch = CUBIC_BEZIER_VALUE.exec(token.$value);

	if (token.name.startsWith("--easing-") && curveMatch)
		curveSamples.push([token.name, curveMatch[1].split(",").map(Number)]);
};

export const readAuditScale = (scaleTokens, policy) => {
	const scale = { type: [], space: [], radius: [], duration: [] };
	const curveSamples = [];

	for (const item of scaleTokens.items)
		for (const token of item.tokens || []) {
			writeScaleToken(token, { scale, curveSamples, policy });
		}

	return {
		steps: scale,
		policy,
		curves: curveSamples,
		milliseconds: Object.fromEntries(scale.duration),
	};
};
export const parseLengthInPixels = (lengthText) => {
	const match = LENGTH_VALUE.exec(lengthText.trim());

	if (!match) return null;

	const amount = parseFloat(match[1]);

	return {
		px: match[2] === "px" ? amount : amount * PX_PER_REM,
		unit: match[2],
	};
};
const readCurve = (text) => {
	const match = CUBIC_BEZIER_FUNCTION.exec(text);

	if (match) return match[1].split(",").map(Number);

	return KEYWORD_CURVES[text.trim()] || null;
};
const readCurveNumberKinds = (curveValues, written, { curves, policy }) => {
	if (written.trim() === "linear")
		return [
			"no step",
			"linear moves without ease: take `--easing-out` (or `--easing-in-out` for a move from place to place)",
		];
	for (const [curveName, curvePoints] of curves)
		if (
			curvePoints.every(
				(point, i) => Math.abs(point - curveValues[i]) < policy.curveNear,
			)
		)
			return [curveName, "on the scale"];

	const hasOvershoot = curveValues[1] > 1 || curveValues[BEZIER_END_Y] > 1,
		isSymmetric =
			Math.abs(curveValues[0] - (1 - curveValues[2])) < policy.symmetry &&
			curveValues[1] < policy.flatStart;

	const selectEasingToken = () => {
		if (hasOvershoot) {
			return "--easing-settle";
		}
		if (isSymmetric) {
			return "--easing-in-out";
		}
		return "--easing-out";
	};
	return ["no step", `take \`${selectEasingToken()}\``];
};

const readLengthExpression = (category, value, { steps, policy }) => {
	let step,
		action,
		isOffScale = false;

	const parts = [...value.matchAll(/(-?[\d.]+)(px|rem)\b/g)].map((match) =>
		Math.abs(parseFloat(match[1]) * (match[2] === "rem" ? PX_PER_REM : 1)),
	);
	const categorySteps = steps[category] || [];
	const offParts = parts.filter(
		(pixels) =>
			!categorySteps.some(
				(nearbyStep) => Math.abs(nearbyStep[1] - pixels) < policy.near,
			),
	);

	if (RELATIVE_LENGTH_UNIT.test(value) && !MAX_FUNCTION_PREFIX.test(value)) {
		step = "no step";
		isOffScale = true;
		action =
			"relative to its box: keep only inside a drawing, else take a step";
	} else if (MAX_FUNCTION_PREFIX.test(value)) {
		step = "fluid";
		action = "a page edge: its floor is a step; keep";
	} else if (
		FINAL_HALVING_TERM.test(value) ||
		HALVING_TERM_BEFORE_ADDITION.test(value)
	) {
		step = "geometry";
		action = "centring by half a size: drawing geometry, keep";
	} else if (!offParts.length) {
		step = "built of steps";
		action = "on the scale";
	} else {
		step = "no step";
		isOffScale = true;
		action = `off-scale part ${[...new Set(offParts)].map((pixels) => `${Number(pixels.toFixed(2))} px → \`${findNearestStep(categorySteps, pixels)[0]}\``).join(", ")}`;
	}

	return { step, action, isOffScale };
};

const readAbsoluteLength = (category, length, { steps, policy }) => {
	let step,
		action,
		isOffScale = false;

	const nearestLength = findNearestStep(steps[category], Math.abs(length.px));

	if (Math.abs(Math.abs(length.px) - nearestLength[1]) < policy.near) {
		step = `\`${nearestLength[0]}\``;
		action = length.px < 0 ? "on the scale (negative)" : "on the scale";
	} else if (category === "space" && Math.abs(length.px) <= policy.hairline) {
		step = "no step";
		isOffScale = true;
		action = "a hairline nudge: drop it";
	} else {
		step = "no step";
		isOffScale = true;
		action =
			category === "type" && length.px < policy.typeFloor
				? "under the floor: take `--type-1`"
				: `take \`${nearestLength[0]}\` (${nearestLength[1]})`;
	}

	return { step, action, isOffScale };
};

export const readLengthKind = (category, value, { steps, policy }) => {
	const length = parseLengthInPixels(value);
	let judgment;

	if (
		category === "radius" &&
		(STRUCTURAL_LENGTH_VALUE.test(value) ||
			(length && length.px >= policy.roundRadius))
	) {
		judgment = {
			step: "`--radius-round`",
			action: "on the scale",
			isOffScale: false,
		};
	} else if (category === "radius" && length && length.px >= policy.bigRadius) {
		judgment = {
			step: "no step",
			action: "a disc drawn by a radius: take `--radius-round`",
			isOffScale: true,
		};
	} else if (value === "inherit") {
		judgment = {
			step: "inherits",
			action: "no value of its own",
			isOffScale: false,
		};
	} else {
		judgment = length
			? readAbsoluteLength(category, length, { steps, policy })
			: readLengthExpression(category, value, { steps, policy });
	}

	const shown = length
		? `${Number(length.px.toFixed(2))} px${length.unit === "em" ? " (em)" : ""}`
		: `\`${value}\``;

	return { shown, ...judgment };
};

const readTempoVerdict = (ms, { tempo, take, milliseconds, policy }) => {
	const targetMilliseconds = milliseconds[take],
		parts = [];

	if (tempo === "world" && ms < milliseconds[policy.worldFloor])
		parts.push("**too short** for the world");
	else if (targetMilliseconds && ms < targetMilliseconds - policy.hairline)
		parts.push(`too short: ${ms} → ${targetMilliseconds} ms`);
	else if (targetMilliseconds && ms > targetMilliseconds + policy.hairline)
		parts.push(`too long for its tempo: ${ms} → ${targetMilliseconds} ms`);

	return {
		verdict: parts.length ? parts.join("; ") : "on the scale",
		isOffScale: parts.length > 0,
	};
};

export const readDurationKind = (
	key,
	firstSpelling,
	{ steps, milliseconds, policy },
) => {
	const [value, kind, written] = key.split("|"),
		ms = parseFloat(value);
	const spelling = kind === "computed" ? firstSpelling : written,
		role = MOTION_ROLES[spelling];
	const exact = steps.duration.find(
		(step) => Math.abs(step[1] - ms) < policy.hairline,
	);
	const resolveTake = () => {
		if (role) {
			return role[1];
		}
		if (exact) {
			return exact[0];
		}
		return findNearestStep(steps.duration, ms)[0];
	};
	let tempo = role ? role[0] : "?",
		take = resolveTake(),
		what = role ? role[2] : "",
		verdict,
		isOffScale = false;

	if (kind === "computed") {
		tempo = "world";
		take = "spread within `--duration-6`";
		what = what || "a stagger (a computed delay)";
		verdict = "keep the whole spread inside its scene's step";
		isOffScale = true;
	} else if (ms >= policy.loop && !role) {
		tempo = "loop";
		take = "none";
		what = "a resting loop";
		verdict = "the scale has no loop; slow and small";
		isOffScale = true;
	} else if (kind === "delay" || take === "none") {
		verdict = exact
			? "a delay on a step"
			: "a delay off the scale: none, or `--duration-1`";
		if (!exact) isOffScale = true;
	} else {
		({ verdict, isOffScale } = readTempoVerdict(ms, {
			tempo,
			take,
			milliseconds,
			policy,
		}));
	}

	return {
		value: kind === "computed" ? "computed" : `${ms} ms`,
		spelling,
		what,
		tempo,
		exact,
		take,
		verdict,
		isOffScale,
	};
};

export const readCurveKind = (value, { curves, policy }) => {
	const curve = readCurve(value);
	const [step, action] = curve
		? readCurveNumberKinds(curve, value, { curves, policy })
		: ["no step", "steps(): take `--easing-out`"];

	return { step, action, isOffScale: step === "no step" };
};
