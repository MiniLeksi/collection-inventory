// Regression tests for bug B-001 (docs/bugs.md): typing the next manga while the previous one was still saving
// got wiped, because the form cleared itself only after saving finished.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AddMangaForm } from './AddMangaForm';

/** A save we finish by hand, so the test controls exactly when "saving" ends. */
function pendingSave() {
  let finish: (saved: boolean) => void = () => {};
  const onAdd = () => new Promise<boolean>((resolve) => (finish = resolve));
  return { onAdd, finish: (saved: boolean) => finish(saved) };
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Author'), 'Gege Akutami');
  await user.type(screen.getByLabelText(/Volume/), '1');
  await user.click(screen.getByRole('button', { name: 'Add manga' }));
}

describe('AddMangaForm', () => {
  it('B-001: keeps what I type for the next manga while the previous one is still saving', async () => {
    const user = userEvent.setup();
    const save = pendingSave();
    render(<AddMangaForm onAdd={save.onAdd} />);

    await fillAndSubmit(user, 'Jujutsu Kaisen');
    // The form is ready for the next one at once...
    expect(screen.getByLabelText('Name')).toHaveValue('');
    await user.type(screen.getByLabelText('Name'), 'Chainsaw Man');
    // ...and finishing the first save must not wipe it.
    save.finish(true);
    await screen.findByDisplayValue('Chainsaw Man');
    expect(screen.getByLabelText('Name')).toHaveValue('Chainsaw Man');
  });

  it('puts the typed values back when saving fails, so nothing has to be typed again', async () => {
    const user = userEvent.setup();
    const save = pendingSave();
    render(<AddMangaForm onAdd={save.onAdd} />);

    await fillAndSubmit(user, 'Jujutsu Kaisen');
    save.finish(false);

    expect(await screen.findByDisplayValue('Jujutsu Kaisen')).toBeInTheDocument();
    expect(screen.getByLabelText('Author')).toHaveValue('Gege Akutami');
  });
});
