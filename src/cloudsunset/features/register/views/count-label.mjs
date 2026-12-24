// A changed visible count can play the recount motion.
import { play } from "../../../views/animation.mjs";
export const readCount = (scope) => scope.querySelector(".sub-n");

export function paintCount(target, text, animate) {
	if (!target || target.textContent === text) return;
	target.textContent = text;
	if (animate) play(target, "is-recount");
	else target.classList.remove("is-recount");
}
