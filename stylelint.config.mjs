// Close to the CSS lint of the Obsidian community plugin scanner.
/** @type {import("stylelint").Config} */
export default {
	extends: ["stylelint-config-recommended"],
	rules: {
		"shorthand-property-no-redundant-values": true,
		// The scanner does not use this rule. It reports state rules (such as :hover)
		// against layout rules that set other properties, which is not a real conflict.
		"no-descending-specificity": null,
	},
};
