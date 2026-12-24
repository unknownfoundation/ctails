export default {
	pages: {
		"cloudsoup/security/index.html": {
			name: "The area of Security",
			is: "The area's overview: its groups, each a card of its services' rows, each row a link to its card's page.",
			hash: "a group (ov-<group>)",
		},
		"cloudsoup/security/aws-cloudhsm/index.html": {
			name: "The card of CloudHSM",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-kms/index.html": {
			name: "The card of AWS KMS",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-certificate-manager/index.html": {
			name: "The card of ACM",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-private-ca/index.html": {
			name: "The card of AWS Private CA",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/security/aws-secrets-manager/index.html": {
			name: "The card of Secrets Manager",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-firewall-manager/index.html": {
			name: "The card of Firewall Manager",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/security/aws-network-firewall/index.html": {
			name: "The card of Network Firewall",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-shield/index.html": {
			name: "The card of AWS Shield",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-waf/index.html": {
			name: "The card of AWS WAF",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/amazon-detective/index.html": {
			name: "The card of Detective",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/security/amazon-guardduty/index.html": {
			name: "The card of GuardDuty",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/amazon-inspector/index.html": {
			name: "The card of Inspector",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/amazon-macie/index.html": {
			name: "The card of Macie",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/aws-artifact/index.html": {
			name: "The card of Artifact",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
		"cloudsoup/security/aws-security-hub/index.html": {
			name: "The card of Security Hub",
			is: "The card, on a page of its own.",
			hash: "a panel, a section or a part of the card",
		},
		"cloudsoup/security/amazon-security-lake/index.html": {
			name: "The card of Security Lake",
			is: "The card, on a page of its own.",
			hash: "a heading within the card",
		},
	},
	states: [
		{
			page: "cloudsoup/security/index.html",
			state: "",
			shows: "The Security overview groups its services by purpose.",
			plays:
				"once the masthead's plates have come into register, the abbreviations in its masthead rise out of the bowl and sink back",
		},
		{
			page: "cloudsoup/security/aws-cloudhsm/index.html",
			state: "",
			shows: "the card of CloudHSM",
		},
		{
			page: "cloudsoup/security/aws-kms/index.html",
			state: "",
			shows: "the card of AWS KMS",
		},
		{
			page: "cloudsoup/security/aws-certificate-manager/index.html",
			state: "",
			shows: "the card of ACM",
		},
		{
			page: "cloudsoup/security/aws-private-ca/index.html",
			state: "",
			shows: "the card of AWS Private CA",
		},
		{
			page: "cloudsoup/security/aws-secrets-manager/index.html",
			state: "",
			shows: "the card of Secrets Manager",
		},
		{
			page: "cloudsoup/security/aws-firewall-manager/index.html",
			state: "",
			shows: "the card of Firewall Manager",
		},
		{
			page: "cloudsoup/security/aws-network-firewall/index.html",
			state: "",
			shows: "the card of Network Firewall",
		},
		{
			page: "cloudsoup/security/aws-shield/index.html",
			state: "",
			shows: "the card of AWS Shield",
		},
		{
			page: "cloudsoup/security/aws-waf/index.html",
			state: "",
			shows: "the card of AWS WAF",
		},
		{
			page: "cloudsoup/security/amazon-detective/index.html",
			state: "",
			shows: "the card of Detective",
		},
		{
			page: "cloudsoup/security/amazon-guardduty/index.html",
			state: "",
			shows: "the card of GuardDuty",
		},
		{
			page: "cloudsoup/security/amazon-inspector/index.html",
			state: "",
			shows: "the card of Inspector",
		},
		{
			page: "cloudsoup/security/amazon-macie/index.html",
			state: "",
			shows: "the card of Macie",
		},
		{
			page: "cloudsoup/security/aws-artifact/index.html",
			state: "",
			shows: "the card of Artifact",
		},
		{
			page: "cloudsoup/security/aws-security-hub/index.html",
			state: "",
			shows: "the card of Security Hub",
		},
		{
			page: "cloudsoup/security/amazon-security-lake/index.html",
			state: "",
			shows: "the card of Security Lake",
		},
	],
};
