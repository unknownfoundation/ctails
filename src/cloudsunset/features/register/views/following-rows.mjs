// Draw the displacement of rows after a disclosure.
export const paintRowDisplacement = (row, displacement) => {
	row.style.setProperty("--flip", `${displacement}px`);
	row.classList.add("is-flip");
};

export const paintRowDisplacementEnd = (row) => row.classList.remove("is-flip");
