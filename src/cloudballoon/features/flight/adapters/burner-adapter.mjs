export const buildBurnerMotion = (aerostat) => {
	const lift = aerostat.parentElement;
	return {
		readLiftHeight() {
			const translation = getComputedStyle(aerostat).translate.split(" ");
			return translation.length > 1 ? -parseFloat(translation[1]) : 0;
		},
		writeLiftHeight(height, fallShare) {
			const isFalling = fallShare !== undefined;
			lift.classList.toggle("is-falling", isFalling);
			if (isFalling) lift.style.setProperty("--up-fall-share", fallShare);
			lift.style.setProperty("--up", `${height.toFixed(1)}px`);
		},
		readHeight: () => aerostat.getBoundingClientRect().height,
		readEdges() {
			const sky = aerostat.closest(".sky");
			const clipsOverflow = getComputedStyle(sky).overflowY !== "visible";
			return {
				bottom: aerostat.getBoundingClientRect().bottom,
				edge: clipsOverflow ? sky.getBoundingClientRect().top : 0,
			};
		},
		writeLiftStarted: () => lift.classList.add("is-up"),
		writeLiftEnded: () => lift.classList.remove("is-up", "is-falling"),
		writeFlameShown: () => aerostat.classList.add("is-puff"),
		writeFlameHidden: () => aerostat.classList.remove("is-puff"),
		bindLiftEnd(callback) {
			aerostat.addEventListener("transitionend", (event) => {
				if (event.propertyName === "translate") callback();
			});
		},
		scheduleHold: (callback, duration) => setTimeout(callback, duration),
		clearHold: (hold) => clearTimeout(hold),
	};
};
