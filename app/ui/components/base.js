export const button = (label, action, cls = "", data = "") =>
  `<button class="btn ${cls}" data-action="${action}" ${data}>${label}</button>`;
export const title = (label) =>
  `<header class="page-title"><h1>${label}</h1></header>`;
