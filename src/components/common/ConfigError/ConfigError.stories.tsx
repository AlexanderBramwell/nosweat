import type { Meta, StoryObj } from '@storybook/react-vite';
import ConfigError from './ConfigError';

const meta = {
  title: 'Common/ConfigError',
  component: ConfigError,
  parameters: { layout: 'fullscreen' },
  args: { missing: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'] },
} satisfies Meta<typeof ConfigError>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MissingUrlAndKey: Story = {};

export const MissingUrl: Story = {
  args: { missing: ['VITE_SUPABASE_URL'] },
};

export const MissingAnonKey: Story = {
  args: { missing: ['VITE_SUPABASE_ANON_KEY'] },
};
