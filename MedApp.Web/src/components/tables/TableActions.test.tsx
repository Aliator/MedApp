import {screen, waitFor} from '@testing-library/react';
import type {ReactNode} from 'react';
import {isDisabled, renderWithApp} from '../../test/render';
import {AppIcon} from '../shared/icons';
import {CompactRowContext} from './RowCards';
import {TableActions, type TableAction} from './TableActions';

const actions = (onDelete = vi.fn()): TableAction[] => [
  {label: 'View', icon: AppIcon.View, href: '/patients/p1'},
  {label: 'Delete', icon: AppIcon.Delete, onClick: onDelete, isDestructive: true},
  {label: 'Reset', icon: AppIcon.Password, onClick: () => {}, isDisabled: true},
];

const compact = (ui: ReactNode) => <CompactRowContext.Provider value>{ui}</CompactRowContext.Provider>;

describe('TableActions', () => {
  it('links, runs and disables actions', async () => {
    const onDelete = vi.fn();
    const {user, router} = renderWithApp(<TableActions actions={actions(onDelete)} />, {path: '/patients'});

    await user.click(await screen.findByRole('button', {name: 'Delete'}));
    expect(onDelete).toHaveBeenCalledOnce();
    expect(isDisabled(screen.getByRole('button', {name: 'Reset'}))).toBe(true);

    await user.click(await screen.findByRole('link', {name: 'View'}));
    await waitFor(() => expect(router.state.location.pathname).toBe('/patients/p1'));
  });

  it('marks a destructive action, and names each in its tooltip', async () => {
    const {user} = renderWithApp(<TableActions actions={actions()} />);

    expect(await screen.findByRole('button', {name: 'Delete'})).toHaveAttribute('data-variant', 'destructive');
    expect(screen.getByRole('link', {name: 'View'})).toHaveAttribute('data-variant', 'ghost');
    await user.hover(screen.getByRole('button', {name: 'Delete'}));
    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('Delete'));
  });

  it('folds more than two actions into one Actions menu on a compact row (a phone)', async () => {
    const onDelete = vi.fn();
    const {user} = renderWithApp(compact(<TableActions actions={actions(onDelete)} />));

    const menu = await screen.findByRole('button', {name: 'Actions'});
    for (const name of ['View', 'Delete', 'Reset']) {
      expect(screen.queryByRole('button', {name})).not.toBeInTheDocument();
      expect(screen.queryByRole('link', {name})).not.toBeInTheDocument();
    }

    await user.click(menu);
    expect(await screen.findByRole('menuitem', {name: 'View'})).toBeInTheDocument();
    expect(screen.getByRole('menuitem', {name: 'Reset'})).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('menuitem', {name: 'Delete'}));
    expect(onDelete).toHaveBeenCalledOnce();
  });

  it('keeps two actions as buttons on a compact row', async () => {
    renderWithApp(compact(<TableActions actions={actions().slice(0, 2)} />));

    expect(await screen.findByRole('button', {name: 'Delete'})).toBeInTheDocument();
    expect(screen.getByRole('link', {name: 'View'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Actions'})).not.toBeInTheDocument();
  });

  it('keeps every action as a button on a wider row', async () => {
    renderWithApp(<TableActions actions={actions()} />);

    expect(await screen.findByRole('button', {name: 'Reset'})).toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Actions'})).not.toBeInTheDocument();
  });
});
