export function navigation(view,books,icon) {
  return `<nav class="nav" aria-label="Navigation principale">${[
    ["home", "home", "Aujourd’hui"],
    ["map", "map", "Ma carte"],
    ["mix", "headphones", "Écoute"],
    ["library", "book", "Bibliothèque"],
    ["programs", "layers", "Programmes"],
  ]
    .map(
      ([id, i, label]) =>
        `<button data-action="nav" data-view="${id}" ${(view === id || (view === "new" && id === "programs") || (view === "books" && books.navigationTab() === id)) ? 'aria-current="page"' : ""}>${id==="mix"?headphones:icon(i)}<span>${label}</span></button>`,
    )
    .join("")}</nav>`;
}
const headphones = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><path d="M3 16v-4a9 9 0 0 1 18 0v4"/><rect x="3" y="12" width="5" height="9" rx="2.4"/><rect x="16" y="12" width="5" height="9" rx="2.4"/></svg>';
