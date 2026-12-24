// A changed visible count can play the recount motion.
import { paintRestartedAnimation } from "../../../shared/animation.mjs";

export const paintCount = (target, text, animate) => {
	if (!target || target.textContent === text) return;
	target.textContent = text;
	if (animate) paintRestartedAnimation(target, "is-recount");
	else target.classList.remove("is-recount");
};
