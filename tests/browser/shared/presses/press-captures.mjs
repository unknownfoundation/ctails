import { say, where } from "../../../../scripts/shared/testing/pixels.mjs";

export const buildPressCaptures = ({
	page,
	SOUND,
	WAIT,
	AFTER,
	review,
	tally,
}) => {
	// what a press left: its frame, its errors and, with --sound, the score it played
	const after = async () => {
		const sound = SOUND ? await page.heard() : [];
		tally.heard += sound.length;
		return { png: await page.frame(), errors: page.errors(), sound };
	};
	// two lines of a score are the same sound when every word and number is the same and every moment (+<seconds>) is
	// within TIME_SLACK: a page's timers between two sounds of one press never keep the same time to the millisecond
	const TIME_SLACK = 0.02;
	const MOMENT = /\+(-?[\d.e-]+)/g;
	const sameLine = (l, m) => {
		if (l === m) return true;
		if (
			typeof l !== "string" ||
			typeof m !== "string" ||
			l.replace(MOMENT, "+") !== m.replace(MOMENT, "+")
		)
			return false;
		const tl = [...l.matchAll(MOMENT)].map((x) => Number(x[1])),
			tm = [...m.matchAll(MOMENT)].map((x) => Number(x[1]));
		return tl.every((t, k) => Math.abs(t - tm[k]) <= TIME_SLACK);
	};
	const same = (x, y) =>
		x.png.equals(y.png) &&
		x.sound.length === y.sound.length &&
		x.sound.every((l, k) => sameLine(l, y.sound[k]));
	// how two results part: the picture, or the first line of the score where they part
	const parting = (x, y) => {
		if (!x.png.equals(y.png)) return `the picture, ${say(where(x.png, y.png))}`;
		const i = x.sound.findIndex((l, k) => !sameLine(l, y.sound[k]));
		const k = i < 0 ? x.sound.length : i;
		return `the sound at line ${k + 1} of ${x.sound.length} and ${y.sound.length}: A "${x.sound[k] || "—"}", B "${y.sound[k] || "—"}"`;
	};

	const keep = (meta, x, y, kind = "difference") => {
		if (x?.png && y?.png)
			review?.keep({ ...meta, kind, detail: parting(x, y) }, x.png, y.png);
	};
	// a scene played from its address in one root at one view: the frame after each step, and its script errors
	const play = async (root, scene, [, width, height]) => {
		if (
			!(await page.load(root.url(scene.page, root.address(scene)), {
				width,
				height,
				wait: WAIT,
			}))
		)
			return null;
		if (SOUND) await page.heard();
		const out = [];
		for (const s of scene.steps) {
			try {
				await page.act(s, AFTER);
				out.push(await after());
			} catch (e) {
				out.push({ png: null, errors: [e.message], sound: [] });
				break;
			}
		}
		return out;
	};
	return { after, same, parting, keep, play };
};
