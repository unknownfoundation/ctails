// A popover outside a native modal is inert even when it paints above the modal.
import { logError } from "../logger.mjs";
import { bindViewportResize } from "../adapters/screen.mjs";

const PAGE_HEADING = "h1";

const applyNoticeRoom = ({ root, view, plate, isOpen }) => {
	if (!isOpen()) return;
	const inset = parseFloat(view.getComputedStyle(plate).bottom);
	root.style.setProperty(
		"--notice-room",
		`calc(${plate.offsetHeight + inset}px + var(--notice-offset))`,
	);
};

// An opener that left the page cannot take focus back, so the page's heading does.
const applyOpenerFocus = (opener, document) => {
	if (opener.isConnected !== false) {
		opener.focus({ preventScroll: true });

		return;
	}

	const heading = document.querySelector(PAGE_HEADING);

	if (!heading) return;
	if (!heading.hasAttribute("tabindex")) heading.setAttribute("tabindex", "-1");
	heading.focus({ preventScroll: true });
};

const bindNoticePlacement = (document, { host, plate, isOpen }) => {
	const modals = new Set();

	const applyNoticePlacement = () => {
		const parent =
			[...modals].findLast((dialog) => dialog.matches(":modal")) ??
			document.body;

		if (host.parentElement === parent) return;

		const wasOpen = isOpen();
		const focused = document.activeElement;

		if (wasOpen) plate.hidePopover();
		parent.append(host);
		if (wasOpen) {
			plate.showPopover();
			if (plate.contains(focused)) focused.focus({ preventScroll: true });
		}
	};

	document.addEventListener(
		"beforetoggle",
		(event) => {
			const dialog = event.target;

			if (dialog.localName !== "dialog") return;
			if (event.newState === "open") modals.add(dialog);
			else modals.delete(dialog);
			queueMicrotask(applyNoticePlacement);
		},
		true,
	);

	return applyNoticePlacement;
};

const paintNotice = (
	message,
	{
		plate,
		words,
		retry,
		close,
		acknowledge,
		applyFocusReturn,
		isOpen,
		isError,
		isRetryPending,
	},
) => {
	if (!message) {
		applyFocusReturn();
		plate.inert = true;
		plate.removeAttribute("data-enter");
		plate.setAttribute("data-leave", "");

		return;
	}
	plate.inert = false;
	plate.removeAttribute("data-leave");
	plate.dataset.kind = isError ? "error" : "info";
	words.textContent = message.words;
	if (message.label) words.dataset.label = message.label;
	else delete words.dataset.label;

	applyFocusReturn();
	retry.hidden = close.hidden = close.parentElement.hidden = !isError;
	acknowledge.hidden = isError;
	if (isRetryPending) retry.setAttribute("aria-disabled", "true");
	else retry.removeAttribute("aria-disabled");
	if (!isOpen()) {
		plate.setAttribute("data-enter", "");
		plate.showPopover();
	}
};

export const bindNotices = (document) => {
	const root = document.documentElement;
	const view = document.defaultView;
	const host = document.getElementById("page-notices");
	const plate = host.querySelector(".page-notice");
	const words = plate.querySelector(".notice-words");
	const retry = plate.querySelector("[data-notice-retry]");
	const close = plate.querySelector(".notice-close");
	const acknowledge = plate.querySelector("[data-notice-acknowledge]");
	const [alert, status] = host.querySelectorAll("[role]");
	let error = null,
		informationNotice = null,
		returnFocus = null,
		announcement = 0;
	const readCurrentNotice = () => error ?? informationNotice;
	const isOpen = () => plate.matches(":popover-open");

	const noticeRoom = { root, view, plate, isOpen };
	const onNoticeResize = () => applyNoticeRoom(noticeRoom);

	const applyNoticePlacement = bindNoticePlacement(document, {
		host,
		plate,
		isOpen,
	});

	document.addEventListener("focusin", (event) => {
		if (!host.contains(event.target)) returnFocus = event.target;
	});
	new view.ResizeObserver(onNoticeResize).observe(plate);
	bindViewportResize(onNoticeResize, view);

	const applyNoticeAnnouncement = (message) => {
		alert.textContent = status.textContent = "";

		const revision = ++announcement;

		if (!message) return;

		const region = message.retry ? alert : status;

		// Leave an empty paint between identical announcements.
		view.requestAnimationFrame(() =>
			view.requestAnimationFrame(() => {
				if (announcement === revision) region.textContent = message.words;
			}),
		);
	};

	const applyNoticeFocus = (message, isError) => {
		const active = document.activeElement;
		const shouldReturnFocus =
			!message || (isError ? active === acknowledge : active !== acknowledge);
		if (shouldReturnFocus && plate.contains(active) && returnFocus)
			applyOpenerFocus(returnFocus, document);
	};

	plate.addEventListener("animationend", (event) => {
		if (event.target !== plate) return;
		if (!readCurrentNotice()) {
			plate.hidePopover();
			root.style.removeProperty("--notice-room");
		}
		plate.removeAttribute("data-enter");
		plate.removeAttribute("data-leave");
	});

	const render = () => {
		const message = readCurrentNotice();

		applyNoticePlacement();
		applyNoticeAnnouncement(message);
		const isError = Boolean(error);
		paintNotice(message, {
			plate,
			words,
			retry,
			close,
			acknowledge,
			applyFocusReturn: () => applyNoticeFocus(message, isError),
			isOpen,
			isError,
			isRetryPending: Boolean(error?.isRetryPending),
		});
		if (message) onNoticeResize();
	};

	const onNoticeDismiss = () => {
		if (error) error = null;
		else informationNotice = null;
		render();
	};

	retry.addEventListener("click", async () => {
		const message = error;

		if (!message || message.isRetryPending) return;
		message.isRetryPending = true;
		retry.setAttribute("aria-disabled", "true");
		try {
			await message.retry();
			if (error === message) onNoticeDismiss();
		} catch (failure) {
			logError(failure);
			// A failure after the notice was closed is still announced; only a newer error already speaks for itself.
			if (!error || error === message) applyNoticeAnnouncement(message);
		} finally {
			if (error === message) retry.removeAttribute("aria-disabled");
			message.isRetryPending = false;
		}
	});
	close.addEventListener("click", onNoticeDismiss);
	acknowledge.addEventListener("click", onNoticeDismiss);

	return {
		show: (message) => {
			if (message.retry) {
				if (
					error?.isRetryPending &&
					error.owner === message.owner &&
					error.words === message.words
				)
					return;
				error = { ...message, isRetryPending: false };
			} else {
				if (
					informationNotice?.owner === message.owner &&
					informationNotice.words === message.words
				)
					return;
				informationNotice = message;
				if (error) return;
			}
			render();
		},
		withdraw: (owner) => {
			if (informationNotice && informationNotice.owner === owner) {
				if (!error) {
					onNoticeDismiss();

					return;
				}
				informationNotice = null;
			}
			if (error && error.owner === owner) onNoticeDismiss();
		},
		hasNoticeFrom: (owner) =>
			error?.owner === owner || informationNotice?.owner === owner,
		controls: () => {
			return readCurrentNotice()
				? [...plate.querySelectorAll("button:not([hidden])")]
				: [];
		},
	};
};
