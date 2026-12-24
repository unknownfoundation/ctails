// Measure painted source controls at rest, under the pointer and under keyboard focus.
const STATIC_SAMPLE_COUNT = 8;

const LIVE_ANSWERS = ".question.is-current.has-verdict";

const STATIC_ANSWERS = ".question";

const controlSelector = (answers) => `${answers} .source-link`;

const measureSources = (selector, active) => {
	const controls = [...document.querySelectorAll(selector)];
	const control = controls[active];
	const question = control.closest(".question");
	const findings = [];
	const boxes = controls
		.filter((item) => item.closest(".question") === question)
		.map((item) => {
			const name = item.textContent.trim();
			const face = item;
			const body = item.getBoundingClientRect();
			const painted = face?.getBoundingClientRect();
			const style = getComputedStyle(item);
			const visible = (rect) =>
				rect && rect.right > rect.left && rect.bottom > rect.top;
			if (
				style.visibility !== "visible" ||
				!visible(body) ||
				!visible(painted)
			) {
				findings.push(`${name} has no visible source box`);
				return null;
			}
			const ring =
				style.outlineStyle === "none"
					? 0
					: Math.max(
							0,
							parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset),
						);
			return {
				item,
				name,
				left: Math.min(body.left - ring, painted.left),
				right: Math.max(body.right + ring, painted.right),
				top: Math.min(body.top - ring, painted.top),
				bottom: Math.max(body.bottom + ring, painted.bottom),
			};
		});
	if (boxes.length < 2) findings.push("fewer than two sources in the verdict");
	const box = boxes.find((candidate) => candidate?.item === control);
	if (box)
		for (const other of boxes) {
			if (
				other &&
				other !== box &&
				box.left < other.right &&
				other.left < box.right &&
				box.top < other.bottom &&
				other.top < box.bottom
			)
				findings.push(`${box.name} overlaps ${other.name}`);
		}
	return findings;
};

export const checkVerdictSources = async (
	page,
	{ required, staticSources = false },
) => {
	const selector = controlSelector(
		staticSources ? STATIC_ANSWERS : LIVE_ANSWERS,
	);
	const { root } = await page.send("DOM.getDocument");
	const { nodeIds } = await page.send("DOM.querySelectorAll", {
		nodeId: root.nodeId,
		selector,
	});
	if (!(nodeIds.length || required)) return { read: 0, findings: [] };
	const findings = [];
	if (staticSources) {
		const missing = await page.js(`[...document.querySelectorAll('.question')]
      .filter(question => !question.querySelector('.answer[open]') || question.querySelectorAll('.source-link').length < 2).length`);
		const count = await page.js(
			"document.querySelectorAll('.question').length",
		);
		if (count !== STATIC_SAMPLE_COUNT)
			findings.push(`${count} static verdicts, expected eight`);
		if (missing)
			findings.push(
				`${missing} static verdicts have fewer than two visible source controls`,
			);
	}
	if (nodeIds.length < 2)
		findings.push("fewer than two verdict source controls");
	for (const [index, nodeId] of nodeIds.entries()) {
		try {
			for (const [name, forcedPseudoClasses] of [
				["hover", ["hover"]],
				["focus", ["focus", "focus-visible"]],
			]) {
				await page.send("CSS.forcePseudoState", {
					nodeId,
					forcedPseudoClasses,
				});
				const sourceFindings = await page.js(`(async () => {
          const selector = ${JSON.stringify(selector)};
          const control = document.querySelectorAll(selector)[${index}];
          await new Promise(resolve => requestAnimationFrame(resolve));
          await Promise.all(control.getAnimations({ subtree: true }).map(animation => animation.finished));
          return (${measureSources})(selector, ${index});
        })()`);
				findings.push(
					...sourceFindings.map((finding) => `${name}: ${finding}`),
				);
			}
		} finally {
			await page.send("CSS.forcePseudoState", {
				nodeId,
				forcedPseudoClasses: [],
			});
		}
	}
	return { read: nodeIds.length, findings };
};
