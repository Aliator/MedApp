import {Button} from '@astryxdesign/core/Button';
import {screen, waitFor} from '@testing-library/react';
import {renderWithApp} from '../../test/render';
import {AlertMessage} from '../shared/AlertMessage';
import {HalfViewContext} from './halfView';
import {PageHeader} from './PageHeader';

/** The nearest element around `element` that holds `other` too. */
function commonParent(element: HTMLElement, other: HTMLElement) {
  let parent = element.parentElement!;
  while (!parent.contains(other)) parent = parent.parentElement!;
  return parent;
}

describe('PageHeader', () => {
  it('shows the title as the page heading, with the subtitle and actions', async () => {
    renderWithApp(<PageHeader title="Patients" subtitle="60 patients registered" actions={<Button label="Search" />} />);

    expect(await screen.findByRole('heading', {level: 1, name: 'Patients'})).toBeInTheDocument();
    expect(screen.getByText('60 patients registered')).toBeInTheDocument();
    expect(screen.getByRole('button', {name: 'Search'})).toBeInTheDocument();
  });

  it('heads a section within a page at level 2', async () => {
    renderWithApp(<PageHeader title="Started" level={2} />);

    expect(await screen.findByRole('heading', {level: 2, name: 'Started'})).toBeInTheDocument();
    expect(screen.queryByRole('heading', {level: 1})).not.toBeInTheDocument();
  });

  it('wraps its actions under the title, and among themselves, when they don’t fit beside it', async () => {
    renderWithApp(
      <PageHeader
        title="Patients"
        actions={
          <>
            <Button label="Export" />
            <Button label="Add Patient" />
          </>
        }
      />,
    );

    const heading = await screen.findByRole('heading', {level: 1, name: 'Patients'});
    const exportButton = screen.getByRole('button', {name: 'Export'});
    const add = screen.getByRole('button', {name: 'Add Patient'});
    // A fragment's buttons sit in one group that wraps, so they wrap among themselves…
    const actions = commonParent(exportButton, add);
    expect(actions).toHaveAttribute('data-wrap', 'wrap');
    expect(actions).not.toContainElement(heading);
    // …and the line holding the title and the actions wraps, so they go under the title.
    expect(commonParent(heading, add)).toHaveAttribute('data-wrap', 'wrap');
    expect(heading.compareDocumentPosition(exportButton) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows a page message in the header, between the title and the actions', async () => {
    renderWithApp(
      <PageHeader
        title="Patients"
        subtitle="Everyone registered with the centre"
        message={<AlertMessage label="Patients not loaded" message="The patients could not be loaded." />}
        actions={<Button label="Search" />}
      />,
    );

    const heading = await screen.findByRole('heading', {level: 1, name: 'Patients'});
    const alert = screen.getByRole('alert');
    // In the title's own line, not beside the subtitle under it (the owner, 19 November 2026).
    expect(heading.parentElement).toContainElement(alert);
    expect(heading.parentElement).not.toContainElement(screen.getByText('Everyone registered with the centre'));
    expect(alert).toHaveTextContent('The patients could not be loaded.');
    expect(heading.compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(alert.compareDocumentPosition(screen.getByRole('button', {name: 'Search'})) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // It starts from no width and takes what's left (with a minimum), so a long message wraps its own words beside the
    // title rather than taking a line of its own and pushing the actions under it; the title's line wraps it under the
    // title only where even that doesn't fit.
    const space = alert.closest<HTMLElement>('[style*="flex-basis"]')!;
    expect(space.style.flexBasis).toBe('0px');
    expect(space.style.minInlineSize).toBe('12rem');
    expect(heading.parentElement).toHaveAttribute('data-wrap', 'wrap');
  });

  it('keeps no room for a message when there is none', async () => {
    renderWithApp(<PageHeader title="Patients" actions={<Button label="Search" />} />);

    const heading = await screen.findByRole('heading', {level: 1, name: 'Patients'});
    expect(document.querySelector('[style*="flex-basis"]')).toBeNull();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(heading.parentElement).not.toHaveAttribute('data-wrap');
  });

  it('ends with a button that closes its half, in a half view', async () => {
    const onClose = vi.fn();
    const {user} = renderWithApp(
      <HalfViewContext.Provider value={{isHalf: true, onClose}}>
        <PageHeader title="Patients" actions={<Button label="Search" />} />
        <PageHeader title="Started" level={2} />
      </HalfViewContext.Provider>,
    );

    await user.click(await screen.findByRole('button', {name: 'Close half view'}));
    expect(onClose).toHaveBeenCalledOnce();
    // Only the page's own header has it, not a section's.
    expect(screen.getAllByRole('button', {name: 'Close half view'})).toHaveLength(1);
    // Outside the part that wraps, so it stays top right when the actions go under the title.
    const close = screen.getByRole('button', {name: 'Close half view'});
    const heading = screen.getByRole('heading', {level: 1, name: 'Patients'});
    const row = commonParent(screen.getByRole('button', {name: 'Search'}), heading);
    expect(row.contains(close)).toBe(false);
    expect(heading.compareDocumentPosition(close) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('has no Close half view on a page on its own', async () => {
    renderWithApp(<PageHeader title="Patients" />);

    await screen.findByRole('heading', {name: 'Patients'});
    expect(screen.queryByRole('button', {name: 'Close half view'})).not.toBeInTheDocument();
  });

  it('has no back button unless asked for one', async () => {
    renderWithApp(<PageHeader title="Patients" />);

    await screen.findByRole('heading', {name: 'Patients'});
    expect(screen.queryByRole('link', {name: 'Back'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button', {name: 'Back'})).not.toBeInTheDocument();
  });

  it('navigates back to backHref', async () => {
    const {user, router} = renderWithApp(<PageHeader title="Add patient" backHref="/patients" />, {path: '/patients/add'});

    await user.click(await screen.findByRole('link', {name: 'Back'}));

    await waitFor(() => expect(router.state.location.pathname).toBe('/patients'));
  });

  it('puts Back under the title, beside the subtitle, saying where it goes in its tooltip', async () => {
    const {user} = renderWithApp(<PageHeader title="Add patient" subtitle="A new record" backHref="/patients" backLabel="Back to patients" />, {
      path: '/patients/add',
    });

    const back = await screen.findByRole('link', {name: 'Back'});
    const heading = screen.getByRole('heading', {name: 'Add patient'});
    expect(heading.compareDocumentPosition(back) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(commonParent(back, screen.getByText('A new record'))).not.toContainElement(heading);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(back);

    await waitFor(() => expect(screen.getByRole('tooltip')).toHaveTextContent('Back to patients'));
  });

  it('marks Back, so a Shift- or Ctrl-click on it stays in its own half (HalfViewClicks)', async () => {
    renderWithApp(<PageHeader title="Add patient" backHref="/patients" />, {path: '/patients/add'});

    const back = await screen.findByRole('link', {name: 'Back'});
    expect(back.closest('[data-page-back]')).not.toBeNull();
  });

  it('calls onBack', async () => {
    const onBack = vi.fn();
    const {user} = renderWithApp(<PageHeader title="Edit patient" onBack={onBack} backLabel="Back to patient" />);

    await user.click(await screen.findByRole('button', {name: 'Back'}));

    expect(onBack).toHaveBeenCalledOnce();
  });
});
