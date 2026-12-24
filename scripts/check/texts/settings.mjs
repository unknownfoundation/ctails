// This policy is supplied at the command boundary.
export default Object.freeze([
	{
		site: "cloudforest",
		element: "g.w-all",
		text: "{{body}}{{head}}",
		why: "SVG fragment slots replaced by drawing elements when the podium is drawn",
		files: ["cloudforest/parts/end.js#drawings.place-animal"],
	},
	{
		site: "cloudforest",
		element: "g",
		text: "{{head}}{{arms}}{{eyes}}",
		why: "SVG fragment slots replaced by drawing elements when the podium is drawn",
		files: ["cloudforest/parts/end.js#drawings.place-head"],
	},
	{
		site: "cloudsunset",
		element: "span.cell-when",
		text: "⁠–⁠",
		why: "joins the two months on a period tile",
		between: "time",
		files: ["cloudsunset/index.html"],
	},
	{
		site: "cloudsunset",
		element: "span.sub-when",
		text: "⁠–⁠",
		why: "joins the two months in a group heading",
		between: "time",
		files: ["cloudsunset/index.html"],
	},
]);
