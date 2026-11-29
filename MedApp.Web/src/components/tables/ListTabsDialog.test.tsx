import {screen, waitFor, within} from '@testing-library/react';
import {useState} from 'react';
import type {FavouriteValues, ListTab} from '../../app/favourites';
import {isDisabled, openDialog, renderWithApp} from '../../test/render';
import {configFor, filtersFrom, valuesFrom, type ListFilterField} from './ListFilterBar';
import {ListTabsDialog, type ListTabsDialogProps} from './ListTabsDialog';

const fields: ListFilterField[] = [
  {kind: 'text', key: 'title', label: 'Pathway'},
  {kind: 'choice', key: 'status', label: 'Status', options: [{value: 'Open', label: 'Open'}, {value: 'Done', label: 'Done'}], isMultiple: true},
  {kind: 'flag', key: 'overdue', label: 'Overdue', operator: 'only'},
];

const TABS: ListTab[] = [
  {id: 'default:Open', label: 'Open', values: {status: 'Open'}, isDefault: true},
  {id: 'default:Overdue', label: 'Overdue', values: {overdue: true}, isDefault: true},
  {id: 'a1', label: 'Mine', values: {title: 'knee'}, isDefault: false},
];

/** The dialog as `ListFilterBar` holds it: open, its tabs in state, moved as `onMove` says. */
function renderDialog({tabs = TABS, isCustomised = false, current = {}}: {tabs?: ListTab[]; isCustomised?: boolean; current?: FavouriteValues} = {}) {
  const handlers = {
    onClose: vi.fn<ListTabsDialogProps['onClose']>(),
    onAdd: vi.fn<ListTabsDialogProps['onAdd']>(),
    onEdit: vi.fn<ListTabsDialogProps['onEdit']>(),
    onRemove: vi.fn<ListTabsDialogProps['onRemove']>(),
    onMove: vi.fn<ListTabsDialogProps['onMove']>(),
    onReset: vi.fn<ListTabsDialogProps['onReset']>(),
  };
  function Harness() {
    const [shown, setShown] = useState(tabs);
    return (
      <ListTabsDialog
        isOpen
        tabs={shown}
        isCustomised={isCustomised}
        config={configFor(fields)}
        toFilters={(values) => filtersFrom(fields, values)}
        toValues={(filters) => valuesFrom(fields, filters)}
        current={current}
        label="Search pathways"
        {...handlers}
        onMove={(id, to) => {
          handlers.onMove(id, to);
          setShown((before) => {
            const next = before.filter((tab) => tab.id !== id);
            next.splice(to, 0, before.find((tab) => tab.id === id)!);
            return next;
          });
        }}
      />
    );
  }
  return {...renderWithApp(<Harness />), ...handlers};
}

const dialog = () => within(openDialog()!);
const listed = () => dialog().getAllByRole('listitem').map((item) => item.textContent ?? '');
const powerSearch = () => openDialog()!.querySelector('.astryx-power-search');

describe('ListTabsDialog', () => {
  it('lists the tabs in order, saying which the person added, and closes with Done or Close', async () => {
    const {user, onClose} = renderDialog();

    await waitFor(() => expect(openDialog()).not.toBeNull());
    expect(dialog().getByText('Edit Favourites')).toBeInTheDocument();
    const items = listed();
    expect(items).toHaveLength(3);
    expect(items[0]).toContain('1. Open');
    expect(items[0]).not.toContain('Added by you');
    expect(items[1]).toContain('2. Overdue');
    expect(items[2]).toContain('3. Mine');
    expect(items[2]).toContain('Added by you');

    await user.click(dialog().getByRole('button', {name: 'Done'}));
    expect(onClose).toHaveBeenCalledOnce();
    // The footer's Close (the dialog's own close button in its header has the same name).
    await user.click(dialog().getAllByRole('button', {name: 'Close'}).at(-1)!);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('adds a tab with a name and its search, starting from the search showing', async () => {
    const {user, onAdd} = renderDialog({current: {status: 'Open', overdue: true}});

    await user.click(await screen.findByRole('button', {name: 'Add Favourite'}));
    expect(dialog().getByText('Add Favourite')).toBeInTheDocument();
    // A name is needed first.
    expect(isDisabled(dialog().getByRole('button', {name: 'Save Favourite'}))).toBe(true);
    await waitFor(() => expect(powerSearch()).toHaveTextContent(/Status: is\s*Open/));
    expect(powerSearch()).toHaveTextContent(/Overdue/);
    const name = dialog().getByRole('textbox', {name: /Name/});
    await user.type(name, '  ');
    expect(isDisabled(dialog().getByRole('button', {name: 'Save Favourite'}))).toBe(true);
    await user.clear(name);
    await user.type(name, 'Open and late');
    await user.click(dialog().getByRole('button', {name: 'Save Favourite'}));

    expect(onAdd).toHaveBeenCalledWith('Open and late', expect.objectContaining({status: 'Open', overdue: true}));
    // Back to the list.
    expect(await screen.findByRole('button', {name: 'Add Favourite'})).toBeInTheDocument();
  });

  it('edits a tab’s name and search, from what it has', async () => {
    const {user, onEdit} = renderDialog();

    await user.click(await screen.findByRole('button', {name: 'Edit Open'}));
    expect(dialog().getByText('Edit Favourite')).toBeInTheDocument();
    const name = dialog().getByRole('textbox', {name: /Name/});
    expect(name).toHaveValue('Open');
    await waitFor(() => expect(powerSearch()).toHaveTextContent(/Status: is\s*Open/));
    await user.clear(name);
    await user.type(name, 'Still open');
    await user.click(dialog().getByRole('button', {name: 'Save Favourite'}));

    expect(onEdit).toHaveBeenCalledWith('default:Open', 'Still open', expect.objectContaining({status: 'Open'}));
    expect(await screen.findByRole('button', {name: 'Edit Open'})).toBeInTheDocument();
  });

  it('goes back to the list from an edit without saving it', async () => {
    const {user, onEdit, onAdd} = renderDialog();

    await user.click(await screen.findByRole('button', {name: 'Edit Mine'}));
    await user.type(dialog().getByRole('textbox', {name: /Name/}), ' too');
    await user.click(dialog().getByRole('button', {name: 'Back'}));

    expect(await screen.findByRole('button', {name: 'Add Favourite'})).toBeInTheDocument();
    expect(onEdit).not.toHaveBeenCalled();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it('removes a tab, but a list keeps one', async () => {
    const {user, onRemove, unmount} = renderDialog();

    await user.click(await screen.findByRole('button', {name: 'Remove Overdue'}));
    expect(onRemove).toHaveBeenCalledWith('default:Overdue');
    unmount();

    const only = renderDialog({tabs: [TABS[0]]});
    const remove = await screen.findByRole('button', {name: 'Remove Open'});
    expect(isDisabled(remove)).toBe(true);
    expect(remove).toHaveAccessibleDescription('A list keeps one favourite at least');
    await only.user.click(remove);
    expect(only.onRemove).not.toHaveBeenCalled();
  });

  it('moves a tab with the keyboard from its handle', async () => {
    const {user, onMove} = renderDialog();

    await user.click(await screen.findByRole('button', {name: /Reorder.*1\. Open/}));
    await user.keyboard('{ArrowDown}');

    expect(onMove).toHaveBeenCalledWith('default:Open', 1);
    await waitFor(() => expect(listed()[0]).toContain('1. Overdue'));
    expect(listed()[1]).toContain('2. Open');
  });

  it('resets to the defaults after asking, and only once something changed', async () => {
    const {unmount} = renderDialog();
    expect(isDisabled(await screen.findByRole('button', {name: 'Reset to Default'}))).toBe(true);
    unmount();

    const customised = renderDialog({isCustomised: true});
    await customised.user.click(await screen.findByRole('button', {name: 'Reset to Default'}));
    expect(dialog().getByText('Reset Favourites')).toBeInTheDocument();
    expect(dialog().getByText(/The favourites you added, and your changes to its own, are removed\./)).toBeInTheDocument();
    await customised.user.click(dialog().getByRole('button', {name: 'Back'}));
    expect(customised.onReset).not.toHaveBeenCalled();

    await customised.user.click(await screen.findByRole('button', {name: 'Reset to Default'}));
    await customised.user.click(dialog().getByRole('button', {name: 'Reset'}));

    expect(customised.onReset).toHaveBeenCalledOnce();
    expect(await screen.findByRole('button', {name: 'Add Favourite'})).toBeInTheDocument();
  });
});
