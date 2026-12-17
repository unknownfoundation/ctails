// Only the slider moves with width:
// wide it comes before the date's plate, as the sun's line is the thing the plate sits under; on a phone the plate
// comes first, as in the bar.
import { root, dial, input } from "../../../adapters/register-page.mjs";

let wideHero;

const orderHero = () => {
	const focused = document.activeElement;
	if (wideHero.matches) dial.prepend(input);
	else dial.append(input);
	if (focused && focused !== document.activeElement)
		focused.focus({ preventScroll: true });
};

export function bindHeroOrder() {
	wideHero = matchMedia(
		getComputedStyle(root).getPropertyValue("--q-register-wide").trim(),
	);
	if (!wideHero.matches) orderHero();
	wideHero.addEventListener("change", orderHero);
}
