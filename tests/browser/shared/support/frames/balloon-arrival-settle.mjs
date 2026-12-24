// The cloud's end starts the sun's reply, so a first animation finish is not the final still scene.
export const settleBalloonFrame = async (limit) => {
	const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
	const deadline = performance.now() + limit;
	let stable = 0;
	while (stable < 2 && performance.now() < deadline) {
		await frame();
		const world = document.querySelector(".world");
		const ready =
			world?.classList.contains("settled") &&
			!world.matches(".entering, .parted, .sun-right, .sun-wrong");
		stable = ready ? stable + 1 : 0;
	}
	return stable === 2;
};
