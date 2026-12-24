export default [
  {
    "alternative": null,
    "field": "groups[].comparison.columns[].kind",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "number",
      "range",
      "choice",
      "flag",
      "written"
    ]
  },
  {
    "alternative": null,
    "field": "services[].parts.component_groups[].comparison.columns[].kind",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "number",
      "range",
      "choice",
      "flag",
      "written"
    ]
  },
  {
    "alternative": null,
    "field": "services[].parts.type_groups[].comparison.columns[].kind",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "number",
      "range",
      "choice",
      "flag",
      "written"
    ]
  },
  {
    "alternative": null,
    "field": "services[].retirements[].scope",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "service",
      "feature",
      "region",
      "version"
    ]
  },
  {
    "alternative": null,
    "field": "services[].retirements[].status",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "announced",
      "closed-to-new",
      "ending",
      "ended"
    ]
  },
  {
    "alternative": null,
    "field": "services[].statements[].kind",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "definition",
      "purpose",
      "picture",
      "use",
      "instead",
      "limit",
      "constraint",
      "requires",
      "practice",
      "access",
      "reach",
      "pays-for",
      "grows-when",
      "cost-vs"
    ]
  },
  {
    "alternative": null,
    "field": "services[].tier",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "areas",
    "values": [
      "full",
      "brief"
    ]
  },
  {
    "alternative": null,
    "field": "abbreviations[].owner.kind",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "index",
    "values": [
      "service",
      "term"
    ]
  },
  {
    "alternative": null,
    "field": "bundled_assets[].licence",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "index",
    "values": [
      "aws-icon-terms",
      "cc-by-4.0",
      "cc-by-sa-4.0",
      "mit",
      "ofl-1.1"
    ]
  },
  {
    "alternative": null,
    "field": "product",
    "nullable": false,
    "product": "cloudsoup",
    "schema": "index",
    "values": [
      "cloudsoup"
    ]
  }
];
