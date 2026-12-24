export const examplePositions = () => {
	return [
		...document.querySelectorAll(
			".rules-page .rules-sections li:has(> .rule-picture)",
		),
	].map((row) => {
		const [image, text] = [...row.children].map((element) =>
			element.getBoundingClientRect(),
		);
		return {
			imageStarts: image.right <= text.left && image.top < text.bottom,
			left: image.left,
		};
	});
};
