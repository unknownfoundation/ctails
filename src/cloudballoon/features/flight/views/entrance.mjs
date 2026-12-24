// Paint the entrance as its clouds part and settle.
export const paintEntranceSettled = (world) => world.classList.add("settled");

export const paintEntranceStarted = (world) => world.classList.add("entering");

export const paintCloudsParted = (world) => world.classList.add("parted");

export const paintEntranceFinished = (world) =>
	world.classList.remove("entering", "parted");
