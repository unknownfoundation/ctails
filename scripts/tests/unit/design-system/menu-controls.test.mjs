import assert from "node:assert/strict";
import { it } from "node:test";
import { REVIEW_RELEASE } from "../../../../src/shared/build/review-addresses.mjs";
import { startMenu } from "../../../design-system/menu-controls.mjs";
import { buildSiteMenu } from "../../../design-system/read-site-menu.mjs";
import { renderMenuPage } from "../../../design-system/render-menu-page.mjs";
import { builtDocument } from "../../../../tests/fixtures/shared/built-document.mjs";

it("replays a held entrance from zero and leaves a held table alone for a press", async () => {
	for (const [query, pressed] of [
		["?section=animations&choice=logo-pressed", false],
		["?section=animations", true],
	]) {
		const menu = openMenu(query);
		const frame = menu.readFrame();
		const start = buildStart();
		const held = buildMotion(900);
		held.playState = "paused";
		held.play = () => {
			assert.equal(held.currentTime, 0);
			held.playState = "running";
		};
		const loop = buildMotion(Infinity);
		loop.playState = "paused";
		start.contentDocument.getAnimations = () => [held, loop];
		start.control.disabled = false;
		Object.assign(frame, start);
		await frame.fire("load");
		if (pressed) menu.runFrame();
		assert.equal(held.playState, pressed ? "paused" : "running");
		assert.equal(held.currentTime, pressed ? 450 : 0);
		assert.equal(loop.playState, "paused");
		assert.equal(start.presses.length, Number(pressed));
	}
});
it("turns a phone-only frame even when the chosen device is Desktop", async () => {
	const menu = openMenu("?device=desktop&choice=areas-menu");
	assert.equal(menu.readFrame().style.width, "360px");
	await menu.select("orientation", "landscape");
	assert.equal(menu.readFrame().style.width, "740px");
	await menu.choose("choice", "overview");
	assert.equal(menu.readFrame().style.width, "1440px");
});
const pages = {
	"apple/index.html": { params: { sound: {} } },
	"pear/index.html": { params: { sound: {} } },
};

const buildMenu = (site, declarations) =>
	buildSiteMenu(
		{ pages, ...declarations },
		{
			site,
			name: site,
			soundParameter: "sound",
			colourGroups: [
				{ title: "Skin", colours: [{ name: "--red", value: "#c00" }] },
			],
		},
	);

const menus = [
	buildMenu("apple", {
		states: [
			["overview", "ripe"],
			["about", "green"],
			["areas-menu", "basket"],
		].map(([choice, state]) => ({
			page: "apple/index.html",
			state: `?state=${state}`,
			choice,
			device: state === "basket" ? "mobile" : undefined,
			shows: `The ${state} fruit on its tree.`,
		})),
		animations: [
			{
				choice: "page-opens",
				page: "apple/index.html",
				state: "",
				press: ".stalk",
				plays: "Press the stalk. The apple falls.",
			},
			{
				choice: "logo-pressed",
				page: "apple/index.html",
				state: "",
				plays: "The apple rolls.",
			},
		],
		sounds: [{ name: "choose" }],
	}),
	buildMenu("pear", {
		states: [
			{
				page: "pear/index.html",
				state: "?state=ripe",
				choice: "overview",
				shows: "The ripe pear on its tree.",
			},
		],
	}),
];

const openMenu = (search = "", roomWidth = 1440) => {
	const page = builtDocument(renderMenuPage(menus));
	const listeners = new Map();
	const frames = [];
	const visits = [search];
	const timers = new Set();
	const origin = {
		innerHeight: 1200,
		scrollY: 0,
		location: { search },
		history: {
			pushState: (_state, _title, address) => {
				visits.push(address);
				origin.location.search = address;
			},
		},
		addEventListener: (type, listener) => listeners.set(type, listener),
		requestAnimationFrame: (callback) => frames.push(callback),
		setTimeout: (callback) => {
			timers.add(callback);
			return callback;
		},
		clearTimeout: (callback) => timers.delete(callback),
		ResizeObserver: class {
			constructor(callback) {
				origin.applyResize = callback;
			}
			observe() {
				// The test calls the callback itself.
			}
		},
	};
	const room = page.querySelector("#frame-room");
	room.getBoundingClientRect = () => ({ top: 0 });
	room.clientWidth = roomWidth;
	startMenu("Orchard", { page, origin });
	return {
		page,
		origin,
		visits,
		room,
		expire: () => {
			for (const callback of [...timers]) callback();
		},
		runFrame: () => frames.shift()(),
		resize: () => listeners.get("resize")?.(),
		select: async (name, value) => {
			const list = page.querySelector(`#${name}`);
			list.value = value;
			await list.fire("change");
		},
		goBack: () => {
			visits.pop();
			origin.location.search = visits.at(-1);
			listeners.get("popstate")();
		},
		readFrame: () => room.querySelector("iframe"),
		choose: (part, value) =>
			page
				.querySelectorAll(`[data-part="${part}"][data-value="${value}"]`)
				.find((link) => !link.closest("[hidden]"))
				.click(),
		listCurrent: () =>
			page
				.querySelectorAll("[aria-current]")
				.filter((link) => !link.closest("[hidden]"))
				.map(({ dataset }) => dataset.value),
	};
};

it("opens the first state of the first site at the widest size, silent, with its own address beside it", () => {
	const menu = openMenu();

	assert.equal(menu.readFrame().src, "apple/index.html?state=ripe&sound=off");
	assert.equal(menu.readFrame().style.width, "1440px");
	assert.equal(menu.readFrame().getAttribute("title"), "Overview");
	assert.equal(
		menu.page.querySelector("#open-state").getAttribute("href"),
		"apple/index.html?state=ripe",
	);
	assert.deepEqual(menu.listCurrent(), ["apple", "pages", "overview"]);
	assert.equal(menu.page.querySelector("#play-again").hidden, true);
});

it("keeps every choice in the address, so a sent address and the back button show the same view", async () => {
	const menu = openMenu();
	await menu.choose("choice", "about");
	await menu.select("device", "mobile");
	const sent = menu.origin.location.search;

	assert.deepEqual(Object.fromEntries(new URLSearchParams(sent)), {
		site: "apple",
		section: "pages",
		choice: "about",
		device: "mobile",
		orientation: "portrait",
	});
	const opened = openMenu(sent);
	assert.equal(
		opened.readFrame().src,
		"apple/index.html?state=green&sound=off",
	);
	assert.equal(opened.readFrame().style.width, "360px");
	assert.equal(opened.readFrame().style.height, "740px");

	menu.goBack();
	assert.equal(menu.readFrame().style.width, "1440px");
	menu.goBack();
	assert.equal(menu.readFrame().src, "apple/index.html?state=ripe&sound=off");
});

it("shows the first offer for each part of an address it does not know", () => {
	const menu = openMenu(
		"?site=plum&section=roots&choice=none&device=unknown&orientation=sideways",
	);
	assert.equal(menu.page.querySelector("#device").value, "desktop");

	assert.deepEqual(menu.listCurrent(), ["apple", "pages", "overview"]);
});

it("leaves a click that asks for a new tab to the browser", async () => {
	const menu = openMenu();
	const link = menu.page.querySelector('[data-value="about"]');

	assert.equal(await link.fire("click", { metaKey: true }), true);
	assert.deepEqual(menu.visits, [""]);
	assert.equal(await link.fire("click"), false);
});

it("shrinks a frame to a narrow centre, says the scale and never enlarges a frame", () => {
	const menu = openMenu("", 720);
	const note = menu.page.querySelector("#scale");

	assert.equal(menu.readFrame().style.transform, "scale(0.5)");
	assert.equal(menu.room.style.height, "450px");
	assert.equal(note.textContent, "1440 × 900 · Shown at 50%");
	menu.room.clientWidth = 2000;
	menu.origin.applyResize();
	assert.equal(menu.readFrame().style.transform, "scale(1)");
	assert.equal(note.textContent, "1440 × 900 · Shown at 100%");
});

it("offers a site only the sections it has something for", async () => {
	const menu = openMenu("?section=animations");
	const isOffered = (section) =>
		!menu.page
			.querySelector(`[data-part="section"][data-value="${section}"]`)
			.closest("[hidden]");
	assert.equal(isOffered("sounds"), true);
	await menu.choose("site", "pear");

	assert.deepEqual(menu.listCurrent(), ["pear", "pages", "overview"]);
	assert.equal(isOffered("animations"), false);
	assert.equal(isOffered("sounds"), false);
	assert.equal(isOffered("colours"), true);
});

const buildStart = () => {
	const presses = [];
	const control = {
		disabled: true,
		scrollIntoView: () => {
			control.scrolled = true;
		},
		getBoundingClientRect: () => ({ left: 10, top: 20, width: 30, height: 40 }),
		dispatchEvent: ({ type, clientX, clientY }) =>
			presses.push([type, clientX, clientY]),
	};
	return {
		presses,
		control,
		contentWindow: {
			MouseEvent: class {
				constructor(type, point) {
					Object.assign(this, { type, ...point });
				}
			},
		},
		contentDocument: {
			querySelector: (selector) => (selector === ".stalk" ? control : null),
			getAnimations: () => [],
		},
	};
};

const buildMotion = (endTime) => ({
	playState: "running",
	get finished() {
		return assert.fail("the menu never waits for the clock");
	},
	currentTime: 450,
	effect: { getComputedTiming: () => ({ endTime }) },
	finish() {
		this.currentTime = endTime;
		this.playState = "finished";
	},
});

it("finishes only the entrance before the frame appears, then presses on the next picture, also on replay", async () => {
	const menu = openMenu("?section=animations");
	const clock = buildMotion(120000);
	const idle = buildMotion(Infinity);
	const entrance = buildMotion(600);
	const ended = buildMotion(900);
	ended.playState = "finished";
	ended.currentTime = 900;
	for (const attempt of [1, 2]) {
		if (attempt === 2) await menu.page.querySelector("#play-again").click();
		const frame = menu.room.querySelectorAll("iframe").at(-1);
		const start = buildStart();
		const motion = attempt === 1 ? entrance : buildMotion(320);
		start.contentDocument.getAnimations = () => [motion, clock, idle, ended];
		start.control.disabled = false;
		Object.assign(frame, start);
		await frame.fire("load");
		assert.equal(menu.readFrame(), frame);
		assert.equal(frame.style.opacity, "");
		assert.equal(motion.playState, "finished");
		assert.equal(ended.currentTime, 900);
		assert.equal(clock.currentTime, 450);
		assert.deepEqual(start.presses, []);
		menu.runFrame();
		assert.ok(start.control.scrolled);
		assert.deepEqual(start.presses, [["click", 25, 40]]);
		assert.equal(idle.playState, "running");
		assert.equal(clock.playState, "running");
		assert.equal(clock.currentTime, 450);
	}
});

it("plays an unpressed animation from the start on reveal and replay", async () => {
	const menu = openMenu("?section=animations&choice=logo-pressed");
	for (const attempt of [1, 2]) {
		if (attempt === 2) await menu.page.querySelector("#play-again").click();
		const opened = menu.room.querySelectorAll("iframe").at(-1);
		const motion = buildMotion(700);
		opened.contentDocument = { getAnimations: () => [motion] };
		await opened.fire("load");
		assert.equal(menu.readFrame(), opened);
		assert.equal(motion.currentTime, 0);
		assert.equal(motion.playState, "running");
	}
});

it("lets the page enable the trigger and ignores a press after another choice", async () => {
	const menu = openMenu("?section=animations");
	const start = buildStart();
	Object.assign(menu.readFrame(), start);
	await menu.readFrame().fire("load");
	menu.runFrame();
	assert.deepEqual(start.presses, []);
	start.control.disabled = false;
	await menu.choose("choice", "logo-pressed");
	menu.runFrame();
	assert.deepEqual(start.presses, []);
});

it("plays a sound through the site's own player and switches its sound on first", async () => {
	const menu = openMenu("?section=sounds");
	const played = [];
	let isOn = false;
	const button = menu.page.querySelector(".sound");
	assert.equal(button.disabled, true);
	assert.equal(menu.readFrame(), null);
	assert.equal(menu.page.querySelector("#stage").hidden, true);

	const player = menu.page.querySelector(".player");
	assert.equal(player.src, "apple/index.html?state=ripe");
	player.contentWindow = {
		Orchard: {
			parts: {},
			appleSound: {
				isOn: () => isOn,
				applySoundPreference: (value) => {
					isOn = value;
				},
				play: (name) => played.push([name, isOn]),
			},
		},
	};
	await player.fire("load");
	await button.click();

	assert.deepEqual(played, [["choose", true]]);
});

it("keeps the reader's place when a page takes the focus as it opens", async () => {
	const menu = openMenu();
	const link = menu.page.querySelector('[data-value="about"]');
	link.focus();
	await link.click();
	menu.page.activeElement = menu.readFrame();
	await menu.readFrame().fire("load");

	assert.equal(menu.page.activeElement, link);
});

const holdPage = (frame) => {
	frame.contentWindow = {
		[REVIEW_RELEASE]: () => {
			delete frame.contentWindow[REVIEW_RELEASE];
		},
	};
};

it("keeps the previous picture until the latest choice has finished preparing", async () => {
	const menu = openMenu();
	const first = menu.readFrame();
	await first.fire("load");
	await menu.choose("choice", "about");
	assert.equal(menu.readFrame(), first);
	assert.equal(menu.room.getAttribute("aria-busy"), "true");
	const skipped = menu.room.querySelectorAll("iframe").at(-1);
	const link = menu.page.querySelector("#device");
	link.focus();
	await menu.select("device", "mobile");
	const wanted = menu.room.querySelectorAll("iframe").at(-1);
	assert.notEqual(wanted, skipped);
	await skipped.fire("load");
	assert.equal(menu.room.style.height, "900px");
	holdPage(wanted);
	menu.page.activeElement = wanted;
	await wanted.fire("load");
	assert.equal(menu.readFrame(), first);
	assert.equal(menu.page.activeElement, link);
	menu.page.activeElement = wanted;
	await wanted.fire("focus");
	assert.equal(menu.page.activeElement, link);
	assert.equal(wanted.hidden, false);
	assert.notEqual(wanted.style.display, "none");
	assert.equal(wanted.style.opacity, "0");
	assert.equal(wanted.style.pointerEvents, "none");
	assert.equal(wanted.getAttribute("tabindex"), "-1");
	assert.equal(wanted.style.width, "360px");
	assert.equal(wanted.style.height, "740px");
	menu.page.activeElement = wanted;
	menu.runFrame();
	assert.equal(menu.page.activeElement, link);
	assert.equal(menu.readFrame(), first);
	wanted.contentWindow[REVIEW_RELEASE]();
	menu.runFrame();
	assert.deepEqual(menu.room.querySelectorAll("iframe"), [wanted]);
	assert.equal(wanted.hidden, false);
	assert.equal(menu.room.getAttribute("aria-busy"), null);
	assert.equal(wanted.style.opacity, "");
	assert.equal(wanted.style.pointerEvents, "");
	assert.equal(wanted.getAttribute("tabindex"), null);
	assert.equal(wanted.style.width, "360px");
});

it("shows even a silent page at the limit and ignores the earlier load after it", async () => {
	const menu = openMenu();
	const first = menu.readFrame();
	await first.fire("load");
	await menu.choose("site", "pear");
	const silent = menu.room.querySelectorAll("iframe").at(-1);
	assert.equal(menu.readFrame(), first);
	holdPage(silent);
	menu.expire();
	assert.equal(menu.readFrame(), silent);
	assert.equal(silent.hidden, false);
	assert.equal(silent.contentWindow[REVIEW_RELEASE], undefined);
	assert.equal(menu.room.getAttribute("aria-busy"), null);
	await first.fire("load");
	assert.equal(menu.readFrame(), silent);
});

it("says what the reader will see above the frame, including a press and a history visit", async () => {
	const menu = openMenu();
	const sentence = menu.page.querySelector("#description");
	assert.equal(sentence.textContent, "The ripe fruit on its tree.");
	await menu.choose("choice", "about");
	assert.equal(sentence.textContent, "The green fruit on its tree.");
	await menu.choose("section", "animations");
	assert.equal(sentence.textContent, "Press the stalk. The apple falls.");
	await menu.choose("choice", "logo-pressed");
	assert.equal(sentence.textContent, "The apple rolls.");
	menu.goBack();
	assert.equal(sentence.textContent, "Press the stalk. The apple falls.");
});

it("labels the device and orientation lists and opens all five frames at the named size", async () => {
	const menu = openMenu();
	const select = (name) => menu.page.querySelector(`select#${name}`);
	const device = select("device"),
		orientation = select("orientation");
	assert.equal(
		menu.page.querySelector('label[for="device"]').textContent,
		"Device",
	);
	assert.equal(
		menu.page.querySelector('label[for="orientation"]').textContent,
		"Orientation",
	);
	assert.deepEqual(
		device.querySelectorAll("option").map((o) => o.textContent),
		["Desktop", "Tablet", "Mobile"],
	);
	assert.deepEqual(
		orientation.querySelectorAll("option").map((o) => o.textContent),
		["Portrait", "Landscape"],
	);
	assert.equal(orientation.closest("[hidden]"), null);
	assert.ok(orientation.disabled);
	assert.equal(orientation.value, "landscape");
	for (const [product, position, w, h] of [
		["desktop", null, 1440, 900],
		["tablet", "portrait", 768, 1024],
		["tablet", "landscape", 1024, 768],
		["mobile", "landscape", 740, 360],
		["mobile", "portrait", 360, 740],
	]) {
		if (device.value !== product) await menu.select("device", product);
		if (position && orientation.value !== position)
			await menu.select("orientation", position);
		assert.equal(orientation.disabled, !position);
		const frame = menu.readFrame();
		assert.equal(frame.style.width, `${w}px`);
		assert.equal(frame.style.height, `${h}px`);
		assert.equal(
			menu.page.querySelector("#scale").textContent,
			`${w} × ${h} · Shown at 100%`,
		);
	}
});

it("keeps landscape between devices and restores the controls on a history visit", async () => {
	const menu = openMenu("?device=tablet&orientation=landscape");
	const device = menu.page.querySelector("#device"),
		orientation = menu.page.querySelector("#orientation");
	assert.equal(menu.readFrame().style.width, "1024px");
	await menu.select("device", "mobile");
	assert.equal(menu.readFrame().style.width, "740px");
	assert.equal(orientation.value, "landscape");
	assert.equal(
		new URLSearchParams(menu.origin.location.search).get("orientation"),
		"landscape",
	);
	await menu.select("device", "desktop");
	assert.ok(orientation.disabled);
	assert.equal(orientation.value, "landscape");
	menu.goBack();
	assert.equal(device.value, "mobile");
	assert.equal(orientation.value, "landscape");
	assert.equal(menu.readFrame().style.height, "360px");
	await menu.select("device", "desktop");
	await menu.select("device", "tablet");
	assert.equal(orientation.value, "portrait");
});

it("fits the entire page below the controls and measures again on resize even after scrolling", () => {
	const menu = openMenu();
	menu.room.getBoundingClientRect = () => ({ top: 140 - menu.origin.scrollY });
	menu.origin.innerHeight = 680;
	menu.resize();
	assert.equal(menu.readFrame().style.transform, "scale(0.6)");
	assert.equal(menu.room.style.height, "540px");
	menu.origin.scrollY = 160;
	menu.origin.innerHeight = 590;
	menu.resize();
	assert.equal(menu.readFrame().style.transform, "scale(0.5)");
	menu.origin.innerHeight = 240;
	menu.resize();
	assert.equal(menu.room.style.height, "450px");
	menu.room.clientWidth = 360;
	menu.resize();
	assert.equal(menu.room.style.height, "225px");
});

it("fits the whole window height when the choices stand above the stage", () => {
	const menu = openMenu("?device=tablet", 768);
	menu.page.querySelector(".panel:not([hidden])").offsetTop = 0;
	menu.page.querySelector("#stage").offsetTop = 300;
	menu.room.getBoundingClientRect = () => ({ top: 390 });
	menu.origin.innerHeight = 768;
	menu.resize();
	assert.equal(menu.room.style.height, "768px");
});

it("keeps a family switch in the menu while a new tab and local links keep their destinations", async () => {
	const menu = openMenu();
	const frame = menu.readFrame();
	const site = builtDocument(
		'<html><body><a class="fam-item" href="../pear/index.html"><span>Other site</span></a><a href="quiz.html">Quiz</a><a class="fam-item" href="../pear/index.html" target="_blank">Separate tab</a><a class="fam-item" href="index.html" aria-current="page">Current site</a></body></html>',
	);
	frame.contentDocument = site;
	await frame.fire("load");
	const [other, inside, tab, current] = site.querySelectorAll("a");
	assert.equal(await other.fire("click"), false);
	for (const link of [inside, tab, current])
		assert.equal(await link.fire("click"), true);
});

it("opens a phone-only picture on Mobile and brings the chosen tablet back on the next visit", async () => {
	const menu = openMenu("?device=tablet&orientation=landscape");
	const device = menu.page.querySelector("#device");
	const orientation = menu.page.querySelector("#orientation");
	await menu.choose("choice", "areas-menu");
	assert.equal(menu.readFrame().style.width, "740px");
	assert.equal(device.value, "mobile");
	assert.equal(device.disabled, true);
	assert.equal(orientation.disabled, false);
	assert.equal(
		new URLSearchParams(menu.origin.location.search).get("device"),
		"tablet",
	);
	const shared = openMenu(menu.origin.location.search);
	assert.equal(shared.readFrame().style.width, "740px");
	assert.equal(shared.page.querySelector("#device").disabled, true);
	await menu.choose("choice", "overview");
	assert.equal(device.disabled, false);
	assert.equal(device.value, "tablet");
	assert.equal(menu.readFrame().style.width, "1024px");
});
