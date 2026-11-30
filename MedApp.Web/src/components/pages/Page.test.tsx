import {Button} from '@astryxdesign/core/Button';
import {fireEvent, screen, waitFor, within} from '@testing-library/react';
import {renderWithApp} from '../../test/render';
import {DialogFrame} from '../modals/DialogFrame';
import {Page, useIsNarrow, useIsNarrowWindow} from './Page';
import {HalfViewContext} from './halfView';

describe('Page', () => {
  it('shows the header and content', async () => {
    renderWithApp(
      <Page title="Patients">
        <p>Table goes here</p>
      </Page>,
    );

    expect(await screen.findByRole('heading', {name: 'Patients'})).toBeInTheDocument();
    expect(screen.getByText('Table goes here')).toBeInTheDocument();
  });

  it('shows a spinner with the loading message instead of the content while loading', async () => {
    renderWithApp(
      <Page title="Patients" isLoading loadingMessage="Loading patients...">
        <p>Table goes here</p>
      </Page>,
    );

    expect(await screen.findByText('Loading patients...')).toBeInTheDocument();
    expect(screen.queryByText('Table goes here')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', {name: 'Patients'})).toBeInTheDocument();
  });

  it('shows its banner between the header and the content', async () => {
    renderWithApp(
      <Page title="View Patient" banner={<p>Who it is about</p>} fill>
        <p>Details go here</p>
      </Page>,
    );

    const heading = await screen.findByRole('heading', {name: 'View Patient'});
    const banner = screen.getByText('Who it is about');
    expect(heading.compareDocumentPosition(banner) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(banner.compareDocumentPosition(screen.getByText('Details go here')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('keeps a long page’s header at the top while the page scrolls under it, with a line once it has scrolled', async () => {
    renderWithApp(
      // What scrolls the page (the main area, or a half), as the app shell has it.
      <section data-testid="scroller" style={{overflowY: 'auto', height: '200px'}}>
        <Page title="Account Settings" actions={<Button label="Save" />}>
          <p>A long page</p>
        </Page>
      </section>,
    );

    const header = (await screen.findByRole('heading', {name: 'Account Settings'})).closest<HTMLElement>('[data-page-header]')!;
    expect(header.style.position).toBe('sticky');
    expect(within(header).getByRole('button', {name: 'Save'})).toBeInTheDocument();
    expect(header.style.boxShadow).toBe('');
    // Scrolled: the line under it shows; back at the top, it goes.
    const scroller = screen.getByTestId('scroller');
    scroller.scrollTop = 120;
    fireEvent.scroll(scroller);
    await waitFor(() => expect(header.style.boxShadow).toContain('var(--color-border)'));
    scroller.scrollTop = 0;
    fireEvent.scroll(scroller);
    await waitFor(() => expect(header.style.boxShadow).toBe(''));
  });

  it('leaves a fill page’s header as it is: its cards scroll, not the page', async () => {
    renderWithApp(
      <Page title="Patients" fill>
        <p>Table goes here</p>
      </Page>,
    );

    expect((await screen.findByRole('heading', {name: 'Patients'})).closest('[data-page-header]')).toBeNull();
  });

  it('renders its dialogs even while loading', async () => {
    renderWithApp(<Page title="Patients" isLoading dialogs={<p>A dialog</p>} />);

    expect(await screen.findByText('A dialog')).toBeInTheDocument();
  });
});

describe('useIsNarrow', () => {
  function Shows() {
    return <output>{useIsNarrow() ? 'narrow' : 'wide'}</output>;
  }

  it('is narrow in a half view, whatever the window', async () => {
    renderWithApp(
      <>
        <Shows />
        <HalfViewContext.Provider value={{isHalf: true}}>
          <Shows />
        </HalfViewContext.Provider>
      </>,
    );

    expect(await screen.findByText('wide')).toBeInTheDocument();
    expect(screen.getByText('narrow')).toBeInTheDocument();
  });

  it("goes by the window alone in a dialog, which sits over the whole window, even one opened from a half view", async () => {
    renderWithApp(
      <HalfViewContext.Provider value={{isHalf: true}}>
        <Shows />
        <DialogFrame isOpen title="Synthetic dialog" onClose={() => {}}>
          <Shows />
        </DialogFrame>
      </HalfViewContext.Provider>,
    );

    const dialog = await screen.findByRole('dialog', {name: 'Synthetic dialog'});
    expect(within(dialog).getByText('wide')).toBeInTheDocument();
    // The page behind it is still narrow, in its half.
    expect(screen.getAllByText('narrow')).toHaveLength(1);
  });
});

describe('useIsNarrowWindow', () => {
  it('ignores a half view, for a dialog choosing its own size', async () => {
    function Shows() {
      return <output>{useIsNarrowWindow() ? 'narrow' : 'wide'}</output>;
    }
    renderWithApp(
      <HalfViewContext.Provider value={{isHalf: true}}>
        <Shows />
      </HalfViewContext.Provider>,
    );

    expect(await screen.findByText('wide')).toBeInTheDocument();
  });
});
