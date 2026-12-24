export const balloonStaticReading = () => {
	const STATIC_SAMPLE_COUNT = 8;
	const visible = (element) =>
		element?.checkVisibility({ visibilityProperty: true }) &&
		!element.closest("[hidden]");
	const sections = ["#home", ".questions", "#end", "#dialog-about"].map(
		(selector) => document.querySelector(selector),
	);
	const samples = [...document.querySelectorAll(".question")];
	return (
		sections.every(
			(section, index) =>
				visible(section) &&
				(!index ||
					(Math.floor(
						sections[index - 1].compareDocumentPosition(section) /
							Node.DOCUMENT_POSITION_FOLLOWING,
					) %
						2) *
						Node.DOCUMENT_POSITION_FOLLOWING),
		) &&
		samples.length === STATIC_SAMPLE_COUNT &&
		samples.every((question) => {
			const evidence = [...question.querySelectorAll("[data-explanation]")];
			return (
				visible(question) &&
				visible(question.querySelector(".stem")) &&
				visible(question.querySelector(".answer[open] .static-answer")) &&
				evidence.length > 0 &&
				evidence.some(
					(region) => region.querySelectorAll(".source-link").length === 2,
				) &&
				evidence.every((region) => {
					const links = [...region.querySelectorAll(".source-link")];
					return (
						visible(region) &&
						links.length <= 2 &&
						links.every(
							(link) =>
								visible(link) &&
								link.hasAttribute("data-stands-on") &&
								link.hasAttribute("data-field-aria"),
						)
					);
				})
			);
		}) &&
		!visible(document.querySelector("#dialog-about header button")) &&
		!visible(document.querySelector(".fam-sound"))
	);
};
