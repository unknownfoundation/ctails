// Array's default sort compares the string forms in UTF-16 code-unit order.
export const compareAsText = (first, second) => {
	const firstText = String(first);
	const secondText = String(second);
	return Number(firstText > secondText) - Number(firstText < secondText);
};
