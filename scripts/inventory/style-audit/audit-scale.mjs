// Scale decisions consume measured facts, not report rows.
import { PX_PER_REM } from "./unit-conversions.mjs";
import { MOTION_ROLES } from "./motion-roles.mjs";

const NEAR = 0.5; // a length within half a pixel of a step is on it
const CURVE_NEAR = 0.005; // a curve's numbers within this of a step's are on it
const HAIRLINE = 1; // a space of a pixel or less is a nudge
const TYPE_FLOOR = 16; // no type under the scale's first step
const WORLD_FLOOR = "--d-4"; // a world's motion is watched: never shorter than this step
const LOOP = 2000; // a duration this long with no named role is a resting loop
const BIG_RADIUS = 100; // a radius this large draws a disc
const ROUND_RADIUS = 400;
// the scale's steps, by kind, read from the shared tokens: [name, px or ms]
const STEP = {
	type: /^--t-\d$/,
	space: /^--s-\d$/,
	radius: /^--r-\d$/,
	duration: /^--d-\d$/,
};
const KEYWORD_CURVES = {
	ease: [0.25, 0.1, 0.25, 1],
	"ease-in": [0.42, 0, 1, 1],
	"ease-out": [0, 0, 0.58, 1],
	"ease-in-out": [0.42, 0, 0.58, 1],
	linear: [0, 0, 1, 1],
};
const SYMMETRY = 0.12; // a curve this near its mirror, starting flat, moves from place to place
const FLAT_START = 0.2;
const BEZIER_END_Y = 3;

const nearestStep = (steps, v) =>
	steps.reduce(
		(best, s) => (Math.abs(s[1] - v) < Math.abs(best[1] - v) ? s : best),
		steps[0],
	);

export function readAuditScale(scaleTokens) {
	const SCALE = { type: [], space: [], radius: [], duration: [] };
	const CURVES = [];
	for (const item of scaleTokens.items)
		for (const t of item.tokens || []) {
			if (!t.name) continue;
			for (const [kind, pattern] of Object.entries(STEP))
				if (pattern.test(t.name))
					SCALE[kind].push([
						t.name,
						kind === "duration"
							? parseFloat(t.$value)
							: parseFloat(t.$value) *
								(t.$value.endsWith("rem") ? PX_PER_REM : 1),
					]);
			const c = /^cubic-bezier\(([^)]*)\)$/.exec(t.$value);
			if (t.name.startsWith("--e-") && c)
				CURVES.push([t.name, c[1].split(",").map(Number)]);
		}
	return {
		steps: SCALE,
		curves: CURVES,
		milliseconds: Object.fromEntries(SCALE.duration),
	};
}
export function lengthInPixels(len) {
	const m = /^(-?[\d.]+)(px|rem|em)$/.exec(len.trim());
	if (!m) return null;
	const n = parseFloat(m[1]);
	return { px: m[2] === "px" ? n : n * PX_PER_REM, unit: m[2] };
}
function readCurve(text) {
	const m = /cubic-bezier\(([^)]*)\)/.exec(text);
	if (m) return m[1].split(",").map(Number);
	return KEYWORD_CURVES[text.trim()] || null;
}
function classifyCurveNumbers(c, written, curves) {
	if (written.trim() === "linear")
		return [
			"no step",
			"linear moves without ease: take `--e-out` (or `--e-in-out` for a move from place to place)",
		];
	for (const [n, s] of curves)
		if (s.every((x, i) => Math.abs(x - c[i]) < CURVE_NEAR))
			return [n, "on the scale"];
	const hasOvershoot = c[1] > 1 || c[BEZIER_END_Y] > 1,
		isSymmetric = Math.abs(c[0] - (1 - c[2])) < SYMMETRY && c[1] < FLAT_START;
	return [
		"no step",
		`take \`${hasOvershoot ? "--e-settle" : isSymmetric ? "--e-in-out" : "--e-out"}\``,
	];
}

// A length classification has a value, step, action and an on/off-scale verdict.
export function classifyLength(category, value, { steps }) {
	const v = lengthInPixels(value);
	let step,
		action,
		isOffScale = false;
	if (
		category === "radius" &&
		(/^(999|9999)px$|^50%$|^62rem$|^100(0)?px$/.test(value) ||
			(v && v.px >= ROUND_RADIUS))
	) {
		step = "`--r-round`";
		action = "on the scale";
	} else if (category === "radius" && v && v.px >= BIG_RADIUS) {
		step = "no step";
		isOffScale = true;
		action = "a disc drawn by a radius: take `--r-round`";
	} else if (value === "inherit") {
		step = "inherits";
		action = "no value of its own";
	} else if (!v) {
		const parts = [...value.matchAll(/(-?[\d.]+)(px|rem)\b/g)].map((m) =>
			Math.abs(parseFloat(m[1]) * (m[2] === "rem" ? PX_PER_REM : 1)),
		);
		const categorySteps = steps[category] || [];
		const offParts = parts.filter(
			(p) => !categorySteps.some((s) => Math.abs(s[1] - p) < NEAR),
		);
		if (/cq[wh]|vw|svh|%/.test(value) && !/^max\(/.test(value)) {
			step = "no step";
			isOffScale = true;
			action =
				"relative to its box: keep only inside a drawing, else take a step";
		} else if (/^max\(/.test(value)) {
			step = "fluid";
			action = "a page edge: its floor is a step; keep";
		} else if (/\/\s*-?2\s*\)/.test(value) || /\/\s*-?2\s*[+-]/.test(value)) {
			step = "geometry";
			action = "centring by half a size: drawing geometry, keep";
		} else if (!offParts.length) {
			step = "built of steps";
			action = "on the scale";
		} else {
			step = "no step";
			isOffScale = true;
			action = `off-scale part ${[...new Set(offParts)].map((p) => +p.toFixed(2) + " px → `" + nearestStep(categorySteps, p)[0] + "`").join(", ")}`;
		}
	} else {
		const nearestLength = nearestStep(steps[category], Math.abs(v.px));
		if (Math.abs(Math.abs(v.px) - nearestLength[1]) < NEAR) {
			step = "`" + nearestLength[0] + "`";
			action = v.px < 0 ? "on the scale (negative)" : "on the scale";
		} else if (category === "space" && Math.abs(v.px) <= HAIRLINE) {
			step = "no step";
			isOffScale = true;
			action = "a hairline nudge: drop it";
		} else {
			step = "no step";
			isOffScale = true;
			action =
				category === "type" && v.px < TYPE_FLOOR
					? "under the floor: take `--t-1`"
					: `take \`${nearestLength[0]}\` (${nearestLength[1]})`;
		}
	}
	const shown = v
		? `${+v.px.toFixed(2)} px${v.unit === "em" ? " (em)" : ""}`
		: "`" + value + "`";
	return { shown, step, action, isOffScale };
}

export function classifyDuration(key, firstSpelling, { steps, milliseconds }) {
	const [value, kind, written] = key.split("|"),
		ms = parseFloat(value);
	const spelling = kind === "computed" ? firstSpelling : written,
		role = MOTION_ROLES[spelling];
	const exact = steps.duration.find((s) => Math.abs(s[1] - ms) < HAIRLINE);
	let tempo = role ? role[0] : "?",
		take = role
			? role[1]
			: exact
				? exact[0]
				: nearestStep(steps.duration, ms)[0],
		what = role ? role[2] : "",
		verdict,
		isOffScale = false;
	if (kind === "computed") {
		tempo = "world";
		take = "spread within `--d-6`";
		what = what || "a stagger (a computed delay)";
		verdict = "keep the whole spread inside its scene's step";
		isOffScale = true;
	} else if (ms >= LOOP && !role) {
		tempo = "loop";
		take = "none";
		what = "a resting loop";
		verdict = "the scale has no loop; slow and small";
		isOffScale = true;
	} else if (kind === "delay" || take === "none") {
		verdict = exact
			? "a delay on a step"
			: "a delay off the scale: none, or `--d-1`";
		if (!exact) isOffScale = true;
	} else {
		const t = milliseconds[take],
			parts = [];
		if (tempo === "world" && ms < milliseconds[WORLD_FLOOR])
			parts.push("**too short** for the world");
		else if (t && ms < t - HAIRLINE) parts.push(`too short: ${ms} → ${t} ms`);
		else if (t && ms > t + HAIRLINE)
			parts.push(`too long for its tempo: ${ms} → ${t} ms`);
		if (!parts.length) parts.push("on the scale");
		else isOffScale = true;
		verdict = parts.join("; ");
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
}

export function classifyCurve(value, { curves }) {
	const curve = readCurve(value);
	const [step, action] = curve
		? classifyCurveNumbers(curve, value, curves)
		: ["no step", "steps(): take `--e-out`"];
	return { step, action, isOffScale: step === "no step" };
}
