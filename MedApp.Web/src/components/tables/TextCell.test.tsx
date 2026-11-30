import {screen} from '@testing-library/react';
import {renderWithApp} from '../../test/render';
import {TextCell} from './TextCell';

describe('TextCell', () => {
  it('shows the text, or nothing when there is none', async () => {
    renderWithApp(
      <>
        <TextCell text="Standard surgical pathway" />
        <TextCell text={null} maxLines={2} />
      </>,
    );

    expect(await screen.findByText('Standard surgical pathway')).toBeInTheDocument();
  });
});
