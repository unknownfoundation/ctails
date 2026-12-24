// Measure and draw the displacement of rows after a disclosure.
export function readFollowingRows(row, limit) {
	const item = row.parentElement;
	const siblings = [...item.parentElement.children];
	const firstFollowing = siblings.indexOf(item) + 1;
	return siblings.slice(firstFollowing, firstFollowing + limit);
}

export const readRowTop = (row) => row.getBoundingClientRect().top;

export function paintRowDisplacement(row, displacement) {
	row.style.setProperty("--flip", displacement + "px");
	row.classList.add("is-flip");
}

export const paintRowDisplacementEnd = (row) => row.classList.remove("is-flip");
