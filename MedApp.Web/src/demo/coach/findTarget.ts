export type CoachTarget =
  | {css: string; area?: boolean}
  | {
      name: string;
      kind?: TargetKind;
      after?: string;
      inNav?: boolean;
      area?: boolean;
    };

export type TargetKind = 'button' | 'link' | 'menuitem' | 'heading' | 'field' | 'tab' | 'any';

const KINDS: Record<TargetKind, string> = {
  button: 'button, [role=button], [role=radio], [role=combobox]',
  link: 'a',
  menuitem: '[role=menuitem]',
  heading: 'h1, h2, h3',
  field: 'label',
  tab: '[role=tab]',
  any: 'button, a, [role=menuitem], [role=tab], h1, h2, h3, label, [role=region], [role=textbox]',
};

export const COACH_CARD_ATTRIBUTE = 'data-coach-card';

/** A side nav row: its whole pill (icon, label and the menu button at its end), or its link where it has nothing else. */
const NAV_ROW = '.astryx-side-nav-item';
/** The side nav: the open one, or on a phone the drawer's (`.astryx-side-nav` there is the top bar, as wide as the window). */
const SIDE_NAV = '.astryx-side-nav, .astryx-mobile-nav nav';

const normalise = (text: string) => text.replace(/\s+/g, ' ').trim();

export function nameOf(element: Element): string {
  return normalise(element.getAttribute('aria-label') ?? (element as HTMLElement).innerText ?? element.textContent ?? '');
}

export function isShown(element: Element): boolean {
  if (element.getClientRects().length === 0) return false;
  const style = getComputedStyle(element);
  return style.visibility !== 'hidden' && style.display !== 'none';
}

const inCard = (element: Element) => element.closest(`[${COACH_CARD_ATTRIBUTE}]`) !== null;
const inNav = (element: Element) => element.closest('nav') !== null;
const placeMatches = (element: Element, target: {kind?: TargetKind; inNav?: boolean}) =>
  target.kind === 'menuitem' || inNav(element) === (target.inNav ?? false);

/** The side nav an element is in (to set the tour's card beside it), or null. */
export function sideNavOf(element: Element): Element | null {
  return element.closest(SIDE_NAV);
}

/**
 * The whole side nav row whose own link or button this is (the row's first control), or null. Not for anything else in
 * the row: its menu button, or the items of the menu that opens from it (which Astryx keeps inside the row).
 */
export function navRowOf(element: Element): Element | null {
  const row = element.closest(NAV_ROW);
  return row && (row === element || row.firstElementChild === element) ? row : null;
}

function widen(element: Element, area: boolean | undefined): Element {
  if (area) return element.closest('.astryx-section') ?? element;
  if (element.tagName === 'LABEL') return element.parentElement ?? element;
  return element;
}

function match(target: CoachTarget, root: ParentNode): Element | null {
  if ('css' in target) return [...root.querySelectorAll(target.css)].find((e) => isShown(e) && !inCard(e)) ?? null;
  const heading = target.after
    ? [...root.querySelectorAll('h1, h2, h3')].find((h) => isShown(h) && nameOf(h) === target.after)
    : undefined;
  if (target.after && !heading) return null;
  return (
    [...root.querySelectorAll(KINDS[target.kind ?? 'any'])].find(
      (e) =>
        nameOf(e) === target.name &&
        placeMatches(e, target) &&
        !inCard(e) &&
        isShown(e) &&
        (!heading || (heading.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0),
    ) ?? null
  );
}

/**
 * What a mark points at, while it's showing: what to highlight (a side nav item's whole row, a heading's section for
 * `area`, a label's field, else the match), and what to click (the same, but a side nav item's own link or button).
 */
export function locate(target: CoachTarget, root: ParentNode = document): {highlight: Element; control: HTMLElement} | null {
  const found = match(target, root);
  if (!found) return null;
  const control = widen(found, target.area);
  return {highlight: navRowOf(control) ?? control, control: control as HTMLElement};
}

export function findTarget(target: CoachTarget, root: ParentNode = document): Element | null {
  return locate(target, root)?.highlight ?? null;
}

/** What a mark clicks (`locate`'s control), or, to bring a menu up, one that's hidden. */
export function findClickable(target: CoachTarget, root: ParentNode = document): HTMLElement | null {
  const shown = locate(target, root);
  if (shown) return shown.control;
  if ('css' in target) return root.querySelector<HTMLElement>(target.css);
  return (
    [...root.querySelectorAll<HTMLElement>(KINDS[target.kind ?? 'any'])].find(
      (e) => nameOf(e) === target.name && placeMatches(e, target) && !inCard(e),
    ) ?? null
  );
}
