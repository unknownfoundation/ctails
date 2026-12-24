import { setTimeout as wait } from "node:timers/promises";

const ANIMATION_SETTLE_MS = 150;

export const animationIds = (started, loopsOnly, { activeOnly = true } = {}) =>
	[...started.values()]
		.filter(
			({ animation, active }) =>
				(!activeOnly || active) &&
				animation.type !== "CSSTransition" &&
				(!loopsOnly ||
					(animation.source && animation.source.iterations === undefined)),
		)
		.map(({ animation }) => animation.id);

export const observeAnimations = async (session, page) => {
	const started = new Map();
	const send = (method, options) => session.send(method, options);
	session.on("Animation.animationStarted", ({ animation }) => {
		started.set(animation.id, { animation, active: true });
	});
	session.on("Animation.animationCanceled", ({ id }) => {
		const record = started.get(id);
		if (record) record.active = false;
	});
	await send("Animation.enable");
	const sendToAnimations = async (method, parameters, ids) => {
		if (!ids.length) return [];
		try {
			await send(method, { ...parameters, animations: ids });
			return ids;
		} catch (error) {
			if (!error.message.includes("Could not find animation with given id"))
				throw error;
		}
		const held = [];
		for (const id of ids) {
			try {
				await send(method, { ...parameters, animations: [id] });
				held.push(id);
			} catch (error) {
				if (!error.message.includes("Could not find animation with given id"))
					throw error;
				const record = started.get(id);
				if (record) record.active = false;
			}
		}
		return held;
	};
	const hold = async (at, { loopsOnly = false } = {}) => {
		const holdPageAnimations = () =>
			page.evaluate(
				({ at: heldAt, loopsOnly: holdLoopsOnly }) => {
					for (const animation of document.getAnimations()) {
						if (
							holdLoopsOnly &&
							animation.effect?.getTiming().iterations !== Infinity
						)
							continue;
						if (!holdLoopsOnly && animation instanceof CSSTransition) {
							animation.finish();
							continue;
						}
						animation.pause();
						animation.currentTime = heldAt;
					}
				},
				{ at, loopsOnly },
			);
		if (!loopsOnly)
			await send("Animation.setPlaybackRate", { playbackRate: 0 });
		await holdPageAnimations();
		await wait(ANIMATION_SETTLE_MS);
		const ids = animationIds(started, loopsOnly);
		if (loopsOnly) {
			const paused = await sendToAnimations(
				"Animation.setPaused",
				{ paused: true },
				ids,
			);
			await holdPageAnimations();
			await page.evaluate(
				() =>
					new Promise((resolve) =>
						requestAnimationFrame(() => requestAnimationFrame(resolve)),
					),
			);
			return (
				await sendToAnimations(
					"Animation.seekAnimations",
					{ currentTime: at },
					paused,
				)
			).length;
		}
		const paused = await sendToAnimations(
			"Animation.setPaused",
			{ paused: true },
			ids,
		);
		const held = await sendToAnimations(
			"Animation.seekAnimations",
			{ currentTime: at },
			paused,
		);
		await holdPageAnimations();
		return held.length;
	};
	return {
		hold,
		restartAnimations: async () => {
			started.clear();
			await send("Animation.setPlaybackRate", { playbackRate: 1 });
		},
		animations: ({ activeOnly = false } = {}) =>
			animationIds(started, false, { activeOnly })
				.map((id) => started.get(id).animation)
				.map(
					({ name, type, source = {} }) =>
						`${name || type} (${type}) delay ${source.delay} ms, ${source.duration} ms × ${source.iterations ?? "infinite"}, ${source.direction}, ${source.easing}`,
				)
				.sort((first, second) => {
					const firstText = String(first);
					const secondText = String(second);
					return (
						Number(firstText > secondText) - Number(firstText < secondText)
					);
				}),
	};
};
