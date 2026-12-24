import assert from "node:assert/strict";

export const dispatchMousePress = async (tab, point) => {
	for (const type of ["mousePressed", "mouseReleased"]) {
		const reply = await tab.send("Input.dispatchMouseEvent", {
			type,
			...point,
			button: "left",
			clickCount: 1,
		});
		assert.equal(reply.message, undefined);
	}
};
