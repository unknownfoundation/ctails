// The menu page carries this module's text in its own script, so it imports nothing.

// A question's clock runs for minutes; an entrance is over well before this.
const ENTRANCE_LIMIT_MS = 3000;

const STEP_TIMEOUT_MS = 3000;

const PERCENT = 100;

// Family links end in the site directory and its index page.
const SITE_DIRECTORY_FROM_END = -2;

// Below half height a 16px label is smaller than eight pixels. Allow scrolling instead.
const MIN_HEIGHT_SCALE = 0.5;

// An address may name what this build does not offer; the first offer of that part stands in for it.
const resolveView = (
	query,
	{ sites, devices, orientations, listSections, listChoices },
) => {
	const selectOffered = (part, offered) =>
		offered.includes(query.get(part)) ? query.get(part) : offered[0];
	const site = selectOffered("site", sites);
	const section = selectOffered("section", listSections(site));
	const choices = listChoices(site, section);
	const selected =
		choices.find(
			({ dataset }) =>
				dataset.group === query.get("group") &&
				dataset.value === query.get("choice"),
		) ?? choices[0];
	const device = selectOffered("device", Object.keys(devices));

	return {
		site,
		section,
		group: selected?.dataset.group,
		choice: selected?.dataset.value,
		device,
		orientation: devices[selected?.dataset.device ?? device].rotates
			? selectOffered("orientation", orientations)
			: undefined,
	};
};

const formatViewAddress = (view) =>
	`?${new URLSearchParams(Object.entries(view).filter(([, value]) => value !== undefined))}`;

const findReadyControl = (page, selector) => {
	const control = page?.querySelector(selector);

	return control && !control.disabled ? control : null;
};

const setAnimationStart = (document, press) => {
	for (const motion of document?.getAnimations?.() ?? []) {
		if (!press) {
			motion.currentTime = 0;
			if (
				motion.playState === "paused" &&
				Number.isFinite(motion.effect.getComputedTiming().endTime)
			)
				motion.play();
		} else if (
			motion.playState === "running" &&
			motion.effect.getComputedTiming().endTime <= ENTRANCE_LIMIT_MS
		)
			motion.finish();
	}
};

const applyPress = (control, { MouseEvent }) => {
	const { left, top, width, height } = control.getBoundingClientRect();
	control.dispatchEvent(
		new MouseEvent("click", {
			bubbles: true,
			cancelable: true,
			clientX: left + width / 2,
			clientY: top + height / 2,
		}),
	);
};

const findSitePlayer = (apis) =>
	Object.values(apis ?? {}).find((api) => typeof api?.play === "function");

const buildFrame = (page, address, title) => {
	const frame = page.createElement("iframe");
	frame.setAttribute("title", title);
	frame.src = address;

	return frame;
};

// The sounds are played by the site's own player, on a page of the site kept out of sight.
const buildSoundPlayer = (page, familyGlobalName) => {
	let frame = null;
	let player;
	let buttons = [];
	return {
		open: (panel) => {
			for (const button of buttons) button.disabled = true;
			player = undefined;
			frame?.remove();
			frame = null;
			const { player: address } = panel.dataset;
			if (!address) return;
			frame = buildFrame(page, address, "Sound player");
			frame.className = "player";
			frame.setAttribute("tabindex", "-1");
			frame.setAttribute("aria-hidden", "true");
			buttons = panel.querySelectorAll(".sound");
			const opened = frame;
			frame.addEventListener("load", () => {
				if (frame !== opened) return;
				player = findSitePlayer(opened.contentWindow?.[familyGlobalName]);
				for (const button of buttons) button.disabled = !player;
			});
			panel.append(frame);
		},
		play: (name) => player?.play(name),
	};
};

const keepSiteChoiceInMenu = (document, chooseSite) => {
	for (const link of document?.querySelectorAll?.("a.fam-item[href]") ?? []) {
		if (
			link.getAttribute("target") === "_blank" ||
			link.hasAttribute("aria-current")
		)
			continue;
		link.addEventListener("click", (event) => {
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
				return;
			event.preventDefault();
			const address = link.getAttribute("href");
			chooseSite(address.split("/").at(SITE_DIRECTORY_FROM_END));
		});
	}
};

const bindStage = (page, origin, chooseSite) => {
	const findById = (id) => page.querySelector(`#${id}`);
	const frameRoom = findById("frame-room");
	const scaleNote = findById("scale");
	let size;
	let frame = null;
	let pending = null;
	let deadline;
	const description = findById("description");

	const applyScale = () => {
		const pictured = frame ?? pending;
		if (!pictured) return;
		const panel = page.querySelector(".panel:not([hidden])");
		const stacked = findById("stage").offsetTop > panel.offsetTop;
		const top = stacked
			? 0
			: frameRoom.getBoundingClientRect().top + origin.scrollY;
		const available = (origin.innerHeight - top) / size.height;
		const scale = Math.min(
			1,
			frameRoom.clientWidth / size.width,
			Math.max(MIN_HEIGHT_SCALE, available),
		);
		pictured.style.transform = `scale(${scale})`;
		frameRoom.style.height = `${size.height * scale}px`;
		scaleNote.textContent = `${size.width} × ${size.height} · Shown at ${Math.round(scale * PERCENT)}%`;
	};

	const cancelOpening = () => {
		origin.clearTimeout(deadline);
		pending?.remove();
		pending = null;
		frameRoom.removeAttribute("aria-busy");
	};

	const openFrame = (link, requestedSize, animation) => {
		cancelOpening();
		const { frame: address, press } = link.dataset;
		description.textContent = link.dataset.description;
		const focused = page.activeElement;
		const opened = buildFrame(page, address, link.textContent);

		opened.style.width = `${requestedSize.width}px`;
		opened.style.height = `${requestedSize.height}px`;
		if (!frame) size = requestedSize;
		pending = opened;
		frameRoom.setAttribute("aria-busy", "true");
		opened.style.opacity = "0";
		opened.style.pointerEvents = "none";
		opened.setAttribute("tabindex", "-1");
		// A dialog may take focus before the rest of the state is ready.
		const restoreMenuFocus = () => {
			if (pending === opened && page.activeElement === opened)
				focused?.focus({ preventScroll: true });
		};
		opened.onfocus = restoreMenuFocus;
		const show = () => {
			if (pending !== opened) return;
			origin.clearTimeout(deadline);
			restoreMenuFocus();
			opened.onfocus = null;
			frame?.remove();
			pending = null;
			frame = opened;
			size = requestedSize;
			opened.style.opacity = "";
			opened.style.pointerEvents = "";
			opened.removeAttribute("tabindex");
			frameRoom.removeAttribute("aria-busy");
			applyScale();
		};
		const pressWhenReady = () => {
			if (pending !== opened) return;
			const control = findReadyControl(opened.contentDocument, press);
			if (!control) {
				origin.requestAnimationFrame(pressWhenReady);
				return;
			}
			control.scrollIntoView({
				block: "center",
				inline: "nearest",
				behavior: "instant",
			});
			applyPress(control, opened.contentWindow);
			show();
		};
		const readRelease = () => opened.contentWindow?.[frameRoom.dataset.release];
		const showWhenReady = () => {
			if (pending !== opened) return;
			restoreMenuFocus();
			if (readRelease()) {
				origin.requestAnimationFrame(showWhenReady);
				return;
			}
			if (animation) setAnimationStart(opened.contentDocument, press);
			if (press) origin.requestAnimationFrame(pressWhenReady);
			else show();
		};
		opened.addEventListener("load", () => {
			if (pending !== opened && frame !== opened) return;
			keepSiteChoiceInMenu(opened.contentDocument, chooseSite);
			showWhenReady();
		});
		deadline = origin.setTimeout(() => {
			if (pending !== opened) return;
			cancelOpening();
			description.textContent = press
				? `Could not press ${link.textContent} (${press}).`
				: `Could not open ${link.textContent}.`;
		}, STEP_TIMEOUT_MS);
		frameRoom.append(opened);
		if (!frame) applyScale();
	};

	const closeFrame = () => {
		cancelOpening();
		frame = null;
		frameRoom.replaceChildren();
	};

	new origin.ResizeObserver(applyScale).observe(findById("stage"));
	origin.addEventListener("resize", applyScale);
	return { openFrame, closeFrame };
};

const readOffers = ({ links, panels, device, orientation }) => {
	const listOffers = (part) =>
		links
			.filter(({ dataset }) => dataset.part === part)
			.map(({ dataset }) => dataset.value);
	const findPanel = (site, section) =>
		panels.find(
			({ dataset }) => dataset.site === site && dataset.section === section,
		);
	return {
		findPanel,
		sites: listOffers("site"),
		devices: Object.fromEntries(
			[...device.querySelectorAll("option")].map((option) => [
				option.value,
				option.dataset,
			]),
		),
		orientations: [...orientation.querySelectorAll("option")].map(
			({ value }) => value,
		),
		listSections: (site) =>
			listOffers("section").filter((section) => findPanel(site, section)),
		listChoices: (site, section) => [
			...findPanel(site, section).querySelectorAll(".menu-link"),
		],
	};
};

export const startMenu = (
	familyGlobalName,
	{ page = document, origin = window } = {},
) => {
	const findById = (id) => page.querySelector(`#${id}`);
	const links = [...page.querySelectorAll(".menu-link")];
	const panels = [...page.querySelectorAll(".panel")];
	const stage = findById("stage");
	const stateLink = findById("open-state");
	const playButton = findById("play-again");
	const device = findById("device");
	const orientation = findById("orientation");
	const soundPlayer = buildSoundPlayer(page, familyGlobalName);

	const offers = readOffers({ links, panels, device, orientation });
	const { findPanel } = offers;
	const { openFrame, closeFrame } = bindStage(page, origin, (site) => {
		const destination = links.find(
			({ dataset }) => dataset.part === "site" && dataset.value === site,
		);
		destination?.click();
	});

	const linkAddress = (view, { part, value, group }) => {
		const query = new URLSearchParams(formatViewAddress(view));
		query.set(part, value);
		if (part === "choice") query.set("group", group);
		if (part === "section" && value !== view.section) {
			query.delete("choice");
			query.delete("group");
		}
		return formatViewAddress(resolveView(query, offers));
	};
	const showLinks = (view, panel) => {
		for (const link of links) {
			const { part, value } = link.dataset;
			if (part === "choice" && !panel.contains(link)) continue;
			if (part === "section")
				link.parentElement.hidden = !findPanel(view.site, value);
			link.setAttribute("href", linkAddress(view, link.dataset));
			if (
				view[part] === value &&
				(part !== "choice" || link.dataset.group === view.group)
			)
				link.setAttribute("aria-current", "true");
			else link.removeAttribute("aria-current");
		}
	};

	const findCurrentLink = (part, { site, section, group, [part]: value }) =>
		links.find(
			(link) =>
				link.dataset.part === part &&
				link.dataset.value === value &&
				(part !== "choice" ||
					(link.dataset.group === group &&
						findPanel(site, section).contains(link))),
		);

	const showView = () => {
		const view = resolveView(
			new URLSearchParams(origin.location.search),
			offers,
		);
		const panel = findPanel(view.site, view.section);
		const choice = findCurrentLink("choice", view);
		// The address keeps the reader's device while a picture borrows a smaller frame.
		const requiredDevice = choice?.dataset.device;
		findById("device-label").textContent = requiredDevice
			? "Mobile only"
			: "Device";
		const siteName = findCurrentLink("site", view).textContent;
		page.title = [
			siteName,
			choice?.dataset.heading,
			choice?.textContent ?? findCurrentLink("section", view).textContent,
		]
			.filter(Boolean)
			.join(" · ");
		device.disabled = Boolean(requiredDevice);
		device.value = requiredDevice ?? view.device;
		orientation.disabled = !offers.devices[device.value].rotates;
		orientation.value = view.orientation ?? "landscape";
		for (const candidate of panels) candidate.hidden = candidate !== panel;
		showLinks(view, panel);
		stage.hidden = view.choice === undefined;
		findById("dimensions").hidden = stage.hidden;
		soundPlayer.open(panel);
		if (stage.hidden) {
			closeFrame();
			return;
		}
		const { width, height, rotates } = offers.devices[device.value];
		const requestedSize =
			rotates && orientation.value === "landscape"
				? { width: Number(height), height: Number(width) }
				: { width: Number(width), height: Number(height) };
		choice.scrollIntoView({
			block: "nearest",
			inline: "nearest",
			behavior: "instant",
		});
		stateLink.textContent = choice.dataset.press
			? "Open starting page in a new tab"
			: "Open in a new tab";
		stateLink.setAttribute("href", choice.dataset.open);
		const animation = view.section === "animations";
		playButton.textContent = animation ? "Play again" : "Open again";
		playButton.onclick = () => openFrame(choice, requestedSize, animation);
		openFrame(choice, requestedSize, animation);
	};

	page.addEventListener("click", (event) => {
		const sound = event.target.closest(".sound");
		if (sound) soundPlayer.play(sound.dataset.sound);
		const link = event.target.closest(".menu-link");
		const isNewTab =
			event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
		if (!link || isNewTab) return;
		event.preventDefault();
		const address = link.getAttribute("href");
		if (address !== origin.location.search)
			origin.history.pushState(null, "", address);
		showView();
	});
	for (const list of [device, orientation])
		list.onchange = () => {
			const query = new URLSearchParams(origin.location.search);
			query.set(list.id, list.value);
			origin.history.pushState(
				null,
				"",
				formatViewAddress(resolveView(query, offers)),
			);
			showView();
		};
	origin.addEventListener("popstate", showView);
	showView();
};
