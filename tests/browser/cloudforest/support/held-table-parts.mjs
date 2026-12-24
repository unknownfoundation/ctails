import { basename } from "node:path";
import { findScriptAddress } from "../../../../scripts/shared/delivery/script-addresses.mjs";
import { forestBuildIndex } from "./table-page.mjs";

const holdPart = (file) => {
	const head = document.head;
	const append = head.appendChild;
	const held = [];
	head.appendChild = {
		appendChild(node) {
			if (
				node instanceof HTMLScriptElement &&
				new URL(node.src).pathname.endsWith(`/parts/${file}`)
			) {
				held.push(node);
				return node;
			}
			return append.call(this, node);
		},
	}.appendChild;
	window.startCheckHeldParts = held;
	window.releaseStartCheckPart = () => {
		head.appendChild = append;
		return Promise.all(
			held.map(
				(script) =>
					new Promise((resolve, reject) => {
						script.addEventListener("load", resolve, { once: true });
						script.addEventListener("error", reject, { once: true });
						append.call(head, script);
					}),
			),
		);
	};
};

export const holdTablePart = async (activePage, file) => {
	const address = findScriptAddress(new URL(`parts/${file}`, forestBuildIndex));
	await activePage.js(`(${holdPart})(${JSON.stringify(basename(address))})`);
};

export const releaseTableParts = (activePage) =>
	activePage.js("window.releaseStartCheckPart()");
