// A hidden thing: a press on the home masthead's bowl and three short names rise out of the soup and sink back. The
// letters are made at the press and removed when the last has sunk (nothing of them stands in the page at rest); a
// press while they are up does nothing; the logo stays a picture, not a control.
// The same plays once when the page opens on the overview, as every site's logo does at --logo-start, as well as at
// a press.
import { $, css } from "../../../adapters/reference-page.mjs";

let areaMasthead;

let bowlLogo;

function raiseBowlLetters() {
	if (!bowlLogo.offsetWidth || $(".soup-bits", areaMasthead)) return;
	const letterContainer = document.createElement("span");
	letterContainer.className = "soup-bits";
	letterContainer.setAttribute("aria-hidden", "true");
	letterContainer.style.left = bowlLogo.offsetLeft + "px";
	letterContainer.style.top = bowlLogo.offsetTop + "px";
	letterContainer.style.width = bowlLogo.offsetWidth + "px";
	letterContainer.style.height = bowlLogo.offsetHeight + "px";
	areaMasthead.dataset.bowlNames.split(" ").forEach((name) => {
		const letter = document.createElement("b");
		letter.textContent = name;
		letterContainer.appendChild(letter);
	});
	areaMasthead.appendChild(letterContainer);
	letterContainer.lastChild.addEventListener("animationend", () => {
		letterContainer.remove();
	});
}

export function bindBowlLetters() {
	areaMasthead = $(".mh-home");
	bowlLogo = areaMasthead && $(".masthead-logo", areaMasthead);
	if (bowlLogo && areaMasthead.dataset.bowlNames) {
		bowlLogo.addEventListener("click", raiseBowlLetters);
		const logoStart = css("--logo-start");
		const MS_PER_SECOND = 1000;
		window.setTimeout(
			raiseBowlLetters,
			parseFloat(logoStart) * (logoStart.endsWith("ms") ? 1 : MS_PER_SECOND),
		);
	}
}
