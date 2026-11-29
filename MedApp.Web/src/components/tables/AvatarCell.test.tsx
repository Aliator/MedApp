import {screen} from '@testing-library/react';
import {renderWithApp} from '../../test/render';
import {AvatarCell} from './AvatarCell';
import {CompactRowContext} from './RowCards';

/** The box holding the name and the line under it. */
const textBox = async (name: string) => (await screen.findByText(name)).parentElement!.parentElement!;

describe('AvatarCell', () => {
  it('shows the avatar, the name and the secondary text', async () => {
    renderWithApp(<AvatarCell primaryText="Freya Ahmed" secondaryText="ID: f184a7b8" />);

    expect(await screen.findByRole('img', {name: 'Freya Ahmed'})).toBeInTheDocument();
    expect(screen.getByText('Freya Ahmed')).toBeInTheDocument();
    expect(screen.getByText('ID: f184a7b8')).toBeInTheDocument();
  });

  it('can do without secondary text', async () => {
    renderWithApp(<AvatarCell primaryText="a.hartwell" />);

    expect(await screen.findByText('a.hartwell')).toBeInTheDocument();
    expect(screen.getByRole('img', {name: 'a.hartwell'})).toBeInTheDocument();
  });

  it('lets its text take the width left beside the avatar on a compact row (a phone), to be cut short there', async () => {
    renderWithApp(
      <CompactRowContext.Provider value>
        <AvatarCell primaryText="Freya Ahmed" secondaryText="Synthetic Person, a long job title" />
      </CompactRowContext.Provider>,
    );

    expect(await textBox('Freya Ahmed')).toHaveAttribute('data-size', 'fill');
  });

  it('keeps its text to its own width on a wider row', async () => {
    renderWithApp(<AvatarCell primaryText="Freya Ahmed" secondaryText="Synthetic Person, a long job title" />);

    expect(await textBox('Freya Ahmed')).not.toHaveAttribute('data-size', 'fill');
  });
});
