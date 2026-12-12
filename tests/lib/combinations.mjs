// A failed assertion can name the exact row of its input matrix.
export function* combinations(axes) {
	function* walk(entries, values, labels) {
		if (!entries.length) {
			yield { ...values, label: labels.join(", ") };
			return;
		}
		const [[name, choices], ...rest] = entries;
		for (const value of choices) {
			const printed =
				typeof value === "object" ? JSON.stringify(value) : String(value);
			yield* walk(rest, { ...values, [name]: value }, [
				...labels,
				name + "=" + printed,
			]);
		}
	}
	yield* walk(Object.entries(axes), {}, []);
}
