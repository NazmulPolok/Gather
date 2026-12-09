import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { TextField } from '@/components/ui/TextField';

import { renderWithTheme } from './utils';

function Controlled(props: Partial<React.ComponentProps<typeof TextField>>) {
  const [value, setValue] = useState('');
  return <TextField label="Name" value={value} onChangeText={setValue} {...props} />;
}

describe('TextField', () => {
  it('shows a live character counter', async () => {
    await renderWithTheme(<Controlled maxLength={10} />);
    expect(screen.getByText('0/10')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Name'), 'abc');
    expect(screen.getByText('3/10')).toBeOnTheScreen();
  });

  it('shows the error instead of the helper text', async () => {
    await renderWithTheme(<Controlled helper="Helpful" error="Required" />);
    expect(screen.getByText('Required')).toBeOnTheScreen();
    expect(screen.queryByText('Helpful')).toBeNull();
  });

  it('toggles password visibility', async () => {
    await renderWithTheme(<Controlled label="Password" password />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
  });

  it('clears the value with the clear button', async () => {
    await renderWithTheme(<Controlled clearable />);
    await fireEvent.changeText(screen.getByLabelText('Name'), 'abc');
    await fireEvent.press(screen.getByRole('button', { name: 'Clear Name' }));
    expect(screen.getByLabelText('Name').props.value).toBe('');
  });

  it('renders a fixed prefix inside the input group', async () => {
    await renderWithTheme(<Controlled prefix="gather.app/c/" />);
    expect(screen.getByText('gather.app/c/')).toBeOnTheScreen();
  });
});
