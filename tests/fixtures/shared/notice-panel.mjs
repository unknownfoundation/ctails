import assert from "node:assert/strict";

const noticeElement = () => {
	const attributes = new Map();
	return Object.assign(new EventTarget(), {
		attributes,
		dataset: {},
		textContent: "",
		setAttribute: (name, value) => attributes.set(name, value),
		removeAttribute: (name) => attributes.delete(name),
	});
};

export const openNoticePanel = () => {
	const words = noticeElement();
	const [retry, close, acknowledge, alert, status] = Array.from(
		{ length: 5 },
		noticeElement,
	);
	close.parentElement = noticeElement();
	const buttons = [acknowledge, retry, close];
	const frames = [];
	let open = false;
	let onPlateResize;
	const plate = Object.assign(noticeElement(), {
		offsetHeight: 40,
		matches: (selector) => selector === ":popover-open" && open,
		querySelector: (selector) =>
			({
				".notice-words": words,
				"[data-notice-retry]": retry,
				".notice-close": close,
				"[data-notice-acknowledge]": acknowledge,
			})[selector],
		querySelectorAll: (selector) =>
			selector.endsWith(":not([hidden])")
				? buttons.filter((button) => !button.hidden)
				: buttons,
		contains: (node) => buttons.includes(node),
		showPopover: () => {
			open = true;
		},
		hidePopover: () => {
			open = false;
		},
	});
	const body = {
		append(child) {
			child.parentElement = body;
		},
	};
	const host = {
		parentElement: body,
		querySelector: () => plate,
		querySelectorAll: () => [alert, status],
		contains: (node) => plate.contains(node),
	};
	class ResizeObserver {
		constructor(resize) {
			onPlateResize = resize;
		}
		observe(plateToObserve) {
			assert.ok(plateToObserve === plate);
		}
	}
	const view = Object.assign(new EventTarget(), {
		ResizeObserver,
		getComputedStyle: () => ({ bottom: "8px" }),
		requestAnimationFrame: (draw) => frames.push(draw),
	});
	const room = new Map();
	const document = Object.assign(new EventTarget(), {
		body,
		defaultView: view,
		getElementById: () => host,
		documentElement: {
			style: {
				setProperty: (name, value) => room.set(name, value),
				removeProperty: (name) => room.delete(name),
			},
		},
	});
	const drawFrame = () => {
		for (const draw of frames.splice(0)) draw();
	};
	return {
		words,
		plate,
		retry,
		close,
		acknowledge,
		alert,
		status,
		document,
		host,
		drawFrame,
		room,
		resizeNotice: () => onPlateResize(),
		resizeViewport: () => view.dispatchEvent(new Event("resize")),
	};
};
