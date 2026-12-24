export function applyRestoredTime(table) {
	table.runningSince = null;
	table.visible = true;
	table.covers = ["pause"];
	delete table.answerDeadline;
}
