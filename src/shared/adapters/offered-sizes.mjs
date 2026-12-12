// The choices of a length a page offers (a quiz's questions, a game's rounds), from the size of the pool they are drawn
// from and a rule of bounds. A module for the page and for the test runner alike: it imports nothing and runs nothing
// when loaded.

export const SIZE_KIND = Object.freeze({
	none: "none",
	line: "line",
	list: "list",
});

const isWholeSizeNumber = (value) => Number.isInteger(value) && value >= 0;

// The rule of bounds is { least, most, step, dataLeast }: the site's least, most and step (its sizes are the least and
// each step above it), and the data's own least length where the data has one (null or absent where it has none; the
// quiz's is `sitting_size`). The data's least is the first size and the least the pool must reach; the rule's steps
// above it follow, never steps restarted from it: a least of 25 on steps of 20 up to 100 gives 25, 40, 60, 80, 100.
// The pool's size is the count the choices are drawn from, never what is left unanswered of it.
//   none  the pool is below the least: nothing is offered and the thing runs on the whole pool; sizes is empty
//   line  one size fits (the pool is from the least to below the next step): it is said as a line; sizes holds it
//   list  two or more sizes fit: sizes holds them, up to the pool and the most
export function calculateOfferedSizes(poolSize, bounds) {
	if (!isWholeSizeNumber(poolSize))
		throw new Error(
			`offeredSizes: the pool size ${String(poolSize)} is not a whole number from 0`,
		);
	const { least: siteLeast, most, step, dataLeast = null } = bounds;
	if (dataLeast !== null && !isWholeSizeNumber(dataLeast))
		throw new Error(
			`offeredSizes: the data's least ${String(dataLeast)} is not a whole number from 0`,
		);
	const least = dataLeast ?? siteLeast;
	if (!Number.isInteger(least) || least < 1)
		throw new Error(
			`offeredSizes: the least ${String(least)} is not a whole number from 1`,
		);
	if (!Number.isInteger(siteLeast) || siteLeast < 1)
		throw new Error(
			`offeredSizes: the least ${String(siteLeast)} is not a whole number from 1`,
		);
	if (!Number.isInteger(step) || step < 1)
		throw new Error(
			`offeredSizes: the step ${String(step)} is not a whole number from 1`,
		);
	if (!Number.isInteger(most) || most < least)
		throw new Error(
			`offeredSizes: the most ${String(most)} is below the least ${least}`,
		);
	const ceiling = Math.min(most, poolSize);
	const sizes = [];
	if (least <= ceiling) sizes.push(least);
	for (let size = siteLeast; size <= ceiling; size += step)
		if (size > least) sizes.push(size);
	if (!sizes.length) return { kind: SIZE_KIND.none, sizes };
	return { kind: sizes.length === 1 ? SIZE_KIND.line : SIZE_KIND.list, sizes };
}
