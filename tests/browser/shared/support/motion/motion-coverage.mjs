import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
	listTopLevelDelimiters,
	readCssWithoutComments,
	readDeclarations,
} from "../../../../../scripts/shared/delivery/css-declarations.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "../../../../../scripts/shared/syntax/read-program.mjs";

const WEBKIT_PATTERN = /^-webkit-/;

const ANIMATION_TRANSITION_PATTERN = /^(animation|transition)/;

const NAME_PROPERTY_PATTERN = /-(name|property)$/;

const TEXT_PATTERN = /\.(?:css|mjs|js)$/;

const CALC_VAR_MS_PATTERN = /^(?:calc\(|var\(|-?(?:\d*\.)?\d+(?:ms|s)\b)/;

const INFINITE_PATTERN = /\binfinite\b/;

const TEXT_EXPRESSION = /\.m?js$/;

const source = new URL("../../../../../src/", import.meta.url).pathname;

const policyFile = "shared/styles/motion.css";

const managerFile = "shared/motion/motion.mjs";

const moving = "var(--motion-share)";

const fade = "var(--fade-share)";

const loops = "var(--motion-loop-count)";

const policyProperties = new Set([
	"--motion-preference",
	"--motion-share",
	"--fade-share",
	"--motion-loop-count",
	"--motion-loop-name",
]);

const inactive =
	/^(?:none|initial|inherit|unset|revert(?:-layer)?)(?:\s*!important)?$/;

const motionProperty = /^(?:-webkit-)?(?:animation|transition)(?:-[\w-]+)?$/;

const timingProperty = /-(?:duration|delay)$/;

const sourceFiles = (folder) =>
	readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
		const path = join(folder, entry.name);
		if (entry.isDirectory()) {
			return sourceFiles(path);
		}
		if (TEXT_PATTERN.test(entry.name)) {
			return [
				{ path: relative(source, path), text: readFileSync(path, "utf8") },
			];
		}
		return [];
	});

const splitAt = (text, punctuation) => {
	const pieces = [];
	let start = 0;
	for (const index of listTopLevelDelimiters(text, punctuation)) {
		pieces.push(text.slice(start, index).trim());
		start = index + 1;
	}
	pieces.push(text.slice(start).trim());
	return pieces.filter(Boolean);
};

const readKeyframes = (css, keyframes) => {
	for (const match of css.matchAll(
		/@(?:-webkit-)?keyframes\s+([-\w]+)\s*\{/g,
	)) {
		const name = match[1];
		const start = match.index + match[0].length - 1;
		const block = css.slice(start);
		let depth = 0;
		for (const index of listTopLevelDelimiters(block, "{}")) {
			depth += block[index] === "{" ? 1 : -1;
			if (depth) continue;
			const kind = readDeclarations(block.slice(0, index + 1)).every(
				({ property }) => ["opacity", "visibility"].includes(property),
			)
				? fade
				: moving;
			const previous = keyframes.get(name);
			assert.ok(
				!previous || previous === kind,
				`inconsistent keyframes: ${name}`,
			);
			keyframes.set(name, kind);
			break;
		}
	}
};

const readAnimationKind = (name, keyframes) => {
	if (name === "var(--firefly-motion, none)") return moving;
	return keyframes.get(name);
};

const hasPolicyTiming = (value) =>
	value.includes(moving) || value.includes(fade);

const readShorthandFindings = ({
	path,
	property,
	value,
	keyframes,
	counts,
}) => {
	const whole = property.replace(WEBKIT_PATTERN, "");
	return splitAt(value, ",")
		.filter((declaration) => !inactive.test(declaration))
		.flatMap((declaration) => {
			const [name, duration, , delay] = splitAt(declaration, " \n\t\r");
			const policy = (() => {
				if (whole === "animation") {
					return readAnimationKind(name, keyframes);
				}
				if (["opacity", "visibility"].includes(name)) {
					return fade;
				}
				return moving;
			})();
			const key = [
				path.split("/")[0],
				whole,
				policy === fade ? "fade" : "moving",
			].join("/");
			counts.set(key, (counts.get(key) ?? 0) + 1);
			const timedDelay =
				delay && delay !== loops && CALC_VAR_MS_PATTERN.test(delay);
			const bypasses =
				!(policy && duration?.includes(policy)) ||
				(timedDelay && !delay.includes(policy)) ||
				INFINITE_PATTERN.test(declaration) ||
				(declaration.includes(loops) && policy !== moving);
			return bypasses ? [`${path}: ${property}: ${declaration}`] : [];
		});
};

const bypassesLonghand = ({ whole, value, selector, declarations }) => {
	if (timingProperty.test(whole))
		return splitAt(value, ",").some((time) => !hasPolicyTiming(time));
	if (whole === "animation-iteration-count") return value.includes("infinite");
	if (whole !== "animation-name" && whole !== "transition-property")
		return false;
	// A separately declared name/property still needs a duration fed by the policy.
	return !declarations.some(
		(declaration) =>
			declaration.selector === selector &&
			declaration.property ===
				whole.replace(NAME_PROPERTY_PATTERN, "-duration") &&
			hasPolicyTiming(declaration.value),
	);
};

const readTimingFindings = ({ path, css, keyframes, counts }) => {
	const declarations = readDeclarations(css);
	return declarations.flatMap(({ property, value, selector }) => {
		if (
			(policyProperties.has(property) && path !== policyFile) ||
			(property === "scroll-behavior" && value === "smooth")
		)
			return [`${path}: ${property}: ${value}`];
		if (!motionProperty.test(property) || inactive.test(value)) return [];
		const whole = property.replace(WEBKIT_PATTERN, "");
		if (whole === "animation" || whole === "transition")
			return readShorthandFindings({
				path,
				property,
				value,
				keyframes,
				counts,
			});
		return bypassesLonghand({ whole, value, selector, declarations })
			? [`${path}: ${property}: ${value}`]
			: [];
	});
};

// These frame requests schedule layout, input, announcements or a classified CSS trigger. A new
// frame request must be examined because a repeated drawing loop can bypass both CSS and Web Animations.
const SCHEDULED_FRAMES = {
	"cloudballoon/adapters/browser-time.mjs": 1,
	"cloudballoon/features/flight/managers/entrance.mjs": 3,
	"cloudforest/adapters/page-lifecycle.mjs": 1,
	"cloudforest/features/table/managers/table-scenery.mjs": 1,
	"cloudsoup/features/drawer-and-search-layer/layer-adapter.mjs": 1,
	"cloudsoup/features/drawer-and-search-layer/managers/layer-state.mjs": 2,
	"cloudsoup/features/reference/adapters/reading-layout.mjs": 1,
	"cloudsoup/features/reference/adapters/history-adapter.mjs": 1,
	"cloudsoup/features/reference/managers/panel-tabs.mjs": 1,
	"cloudsunset/adapters/animation-frame.mjs": 1,
	"cloudsunset/adapters/opening-page.mjs": 2,
	"cloudsunset/features/register/managers/dial-intents.mjs": 1,
	"cloudsunset/features/register/managers/row-motion.mjs": 1,
	"shared/windows/bind-notices.mjs": 2,
};

const frameNames = new Set([
	"requestAnimationFrame",
	"schedulePageFrame",
	"scheduleFrame",
	"nextFrame",
]);

const animationEntries = new Set([
	"startMotionAnimation",
	"startTrackedMotion",
	"startAnimation",
	"scrollWithMotion",
]);

const scrollNames = new Set([
	"scrollIntoView",
	"scrollTo",
	"scrollBy",
	"scroll",
]);

const isInstantScroll = (options) => {
	if (!options || options.type === "Literal") return true;
	if (options.type !== "ObjectExpression") return false;
	return options.properties.every(
		(property) =>
			property.type === "Property" &&
			((property.key.name !== "behavior" &&
				readString(property.key) !== "behavior") ||
				["instant", "auto"].includes(readString(property.value))),
	);
};

const readScrollFinding = ({ path, node, name, count }) => {
	const throughLayout =
		path.startsWith("cloudsoup/features/reference/managers/") &&
		node.callee.object?.name === "layout" &&
		name === "scrollTo";
	if (path === managerFile || throughLayout) count("policy scroll");
	else if (isInstantScroll(node.arguments[0])) count("instant scroll");
	else
		return `${path}:${node.loc.start.line}: ${name} bypasses the motion manager`;
};

const readCallFindings = ({ path, node, name, count }) => {
	const findings = [];
	if (["animate", "Animation", "KeyframeEffect"].includes(name)) {
		count("animation");
		if (path !== managerFile)
			findings.push(
				`${path}:${node.loc.start.line}: ${name} bypasses the motion manager`,
			);
	}
	if (animationEntries.has(name)) count(name);
	if (scrollNames.has(name)) {
		const finding = readScrollFinding({ path, node, name, count });
		if (finding) findings.push(finding);
	}
	const property = readString(node.arguments[0]) ?? "";
	if (
		name === "setProperty" &&
		(motionProperty.test(property) ||
			policyProperties.has(property) ||
			property === "scroll-behavior")
	)
		findings.push(`${path}:${node.loc.start.line}: inline motion timing`);
	return findings;
};

const bypassesStyleAssignment = (path, node) => {
	const property = readMemberName(node.left);
	return (
		readMemberName(node.left.object) === "style" &&
		(ANIMATION_TRANSITION_PATTERN.test(property ?? "") ||
			property === "scrollBehavior") &&
		!(
			path === "cloudforest/adapters/token-reads.mjs" &&
			property === "transitionDuration"
		)
	);
};

const readScriptFindings = (path, text, counts) => {
	const findings = [];
	let schedules = 0;
	const site = path.split("/")[0];
	const count = (kind) =>
		counts.set(
			`${site}/script/${kind}`,
			(counts.get(`${site}/script/${kind}`) ?? 0) + 1,
		);
	for (const { node } of readScriptNodes(parseScript(text, path))) {
		if (node.type === "CallExpression" || node.type === "NewExpression") {
			const name = node.callee.name ?? readMemberName(node.callee);
			findings.push(...readCallFindings({ path, node, name, count }));
			if (frameNames.has(name)) {
				schedules++;
				count("frame request");
			}
		}
		if (
			node.type === "AssignmentExpression" &&
			bypassesStyleAssignment(path, node)
		)
			findings.push(`${path}:${node.loc.start.line}: inline motion timing`);
	}
	if (schedules !== (SCHEDULED_FRAMES[path] ?? 0))
		findings.push(
			`${path}: ${schedules} frame requests; expected ${SCHEDULED_FRAMES[path] ?? 0} classified requests`,
		);
	return findings;
};

export const inspectMotion = (files) => {
	const findings = [];
	const counts = new Map();
	const cssFiles = files.filter(({ path }) => path.endsWith(".css"));
	const css = cssFiles.map(({ path, text }) => ({
		path,
		text: readCssWithoutComments(text),
	}));
	const keyframes = new Map();
	for (const file of css) readKeyframes(file.text, keyframes);
	for (const file of css)
		findings.push(
			...readTimingFindings({
				path: file.path,
				css: file.text,
				keyframes,
				counts,
			}),
		);
	for (const file of files.filter(({ path }) => TEXT_EXPRESSION.test(path)))
		findings.push(...readScriptFindings(file.path, file.text, counts));
	return { findings, counts };
};

export const readMotionSourceFiles = () => sourceFiles(source);
