import {findClickable, findTarget, nameOf, sideNavOf} from './findTarget';

/** A side nav row as Astryx draws one with a menu: the row round its link and its menu button, the menu inside it. */
const NAV_ROW =
  '<nav class="astryx-side-nav"><div class="astryx-side-nav-item" id="row"><a href="/patients">Patients</a><span><button aria-label="Patients options"></button><div role="menu"><div role="menuitem">Pin</div></div></span></div></nav>';

function page(html: string) {
  document.body.innerHTML = html;
  return document.body;
}

describe('findTarget', () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      return (this.closest('[hidden]') ? [] : [{}]) as unknown as DOMRectList;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  it('names an element by its aria-label, else its text', () => {
    const root = page('<button aria-label="Close half view">×</button><button> Finish   Stage </button>');
    const [labelled, plain] = root.querySelectorAll('button');
    expect(nameOf(labelled)).toBe('Close half view');
    expect(nameOf(plain)).toBe('Finish Stage');
  });

  it('finds a button by name outside the side nav unless asked for the nav', () => {
    page('<nav><a href="/patients">Patients</a></nav><main><a href="/x">Patients</a></main>');
    expect(findTarget({name: 'Patients', kind: 'link'})).toHaveAttribute('href', '/x');
    expect(findTarget({name: 'Patients', kind: 'link', inNav: true})).toHaveAttribute('href', '/patients');
  });

  it('finds a menu item wherever its menu is', () => {
    page('<nav><div role="menu"><div role="menuitem">Pin</div></div></nav>');
    expect(findTarget({name: 'Pin', kind: 'menuitem'})?.textContent).toBe('Pin');
  });

  it('takes only a match after the named heading', () => {
    page('<h2>Samples</h2><button id="a">Record</button><h2>Consent</h2><button id="b">Record</button>');
    expect(findTarget({name: 'Record', kind: 'button', after: 'Consent'})).toHaveAttribute('id', 'b');
    expect(findTarget({name: 'Record', kind: 'button', after: 'Missing'})).toBeNull();
  });

  it('skips hidden matches and the tour card itself', () => {
    page('<div hidden><button>Next</button></div><div data-coach-card><button>Next</button></div>');
    expect(findTarget({name: 'Next', kind: 'button'})).toBeNull();
  });

  it('widens a heading to its section, and a label to its field', () => {
    page('<div class="astryx-section" id="s"><h2>Consent</h2></div><div id="f"><label>Who</label><button>Choose</button></div>');
    expect(findTarget({name: 'Consent', kind: 'heading', area: true})).toHaveAttribute('id', 's');
    expect(findTarget({name: 'Who', kind: 'field'})).toHaveAttribute('id', 'f');
  });

  it('highlights a side nav item’s whole row (icon, label and menu button), but clicks its own link', () => {
    page(NAV_ROW);
    expect(findTarget({name: 'Patients', kind: 'link', inNav: true})).toHaveAttribute('id', 'row');
    expect(findClickable({name: 'Patients', kind: 'link', inNav: true})).toHaveAttribute('href', '/patients');
  });

  it('highlights the whole row of a nav item found by CSS too, and clicks its own button', () => {
    page('<nav class="astryx-side-nav"><div class="astryx-side-nav-item" id="row"><button data-notepad-toggle>Notepad</button><span><button aria-label="Notepad options"></button></span></div></nav>');
    expect(findTarget({css: '[data-notepad-toggle]'})).toHaveAttribute('id', 'row');
    expect(findClickable({css: '[data-notepad-toggle]'})).toHaveAttribute('data-notepad-toggle');
  });

  it('leaves a nav row’s menu button, the items of its menu, and a row that is its own link as they are', () => {
    page(`${NAV_ROW}<nav class="astryx-side-nav"><a class="astryx-side-nav-item" id="account" href="/account">a.user</a></nav>`);
    expect(findTarget({name: 'Patients options', kind: 'button', inNav: true})).toHaveAttribute('aria-label', 'Patients options');
    expect(findTarget({name: 'Pin', kind: 'menuitem'})).toHaveAttribute('role', 'menuitem');
    expect(findTarget({name: 'a.user', kind: 'link', inNav: true})).toHaveAttribute('id', 'account');
  });

  it('knows the side nav (or a phone’s drawer) a target is in, and nothing else counts', () => {
    page(
      '<nav class="astryx-side-nav" id="side"><a>Patients</a></nav><dialog class="astryx-mobile-nav" open><nav id="drawer"><a>Pathways</a></nav></dialog><nav id="crumbs"><a>Home</a></nav>',
    );
    const [patients, pathways, home] = document.querySelectorAll('a');
    expect(sideNavOf(patients)).toHaveAttribute('id', 'side');
    expect(sideNavOf(pathways)).toHaveAttribute('id', 'drawer');
    expect(sideNavOf(home)).toBeNull();
  });

  it('finds by CSS', () => {
    page('<button aria-label="Notifications, 3 unread"></button>');
    expect(findTarget({css: '[aria-label^="Notifications"]'})).not.toBeNull();
  });

  it('can still click a hidden button to bring its menu up', () => {
    page('<nav><div hidden><button aria-label="Patients options"></button></div></nav>');
    expect(findTarget({name: 'Patients options', kind: 'button', inNav: true})).toBeNull();
    expect(findClickable({name: 'Patients options', kind: 'button', inNav: true})).toHaveAttribute('aria-label', 'Patients options');
  });
});
