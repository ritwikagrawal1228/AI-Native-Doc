export const pageSizes = ["A4", "Letter", "Legal"] as const;
export const orientations = ["portrait", "landscape"] as const;
export type PageSetup = { size: (typeof pageSizes)[number]; orientation: (typeof orientations)[number] };

export const defaultPageSetup: PageSetup = { size: "A4", orientation: "portrait" };

// ponytail: per-browser localStorage, not synced to collaborators; store it on the doc if setup must be shared.
const storageKey = (docId: string) => `page-setup:${docId}`;

export function loadPageSetup(docId: string): PageSetup {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(docId)) ?? "null");
    if (pageSizes.includes(saved?.size) && orientations.includes(saved?.orientation)) {
      return { size: saved.size, orientation: saved.orientation };
    }
  } catch {
    // Unreadable or blocked storage falls back to the default.
  }
  return defaultPageSetup;
}

export function savePageSetup(docId: string, setup: PageSetup) {
  try {
    localStorage.setItem(storageKey(docId), JSON.stringify(setup));
  } catch {
    // Storage disabled: the choice still applies to this page.
  }
}

export const pageRule = ({ size, orientation }: PageSetup) => `@page { size: ${size} ${orientation}; }`;
