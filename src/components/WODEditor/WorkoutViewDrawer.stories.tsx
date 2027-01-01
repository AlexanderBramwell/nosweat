import type { Meta, StoryObj } from '@storybook/react-vite';
import { WorkoutViewDrawer } from './WorkoutViewDrawer';
import { mockWorkout } from '../../../.storybook/mockData';

const meta = {
  title: 'Coach/WorkoutViewDrawer',
  component: WorkoutViewDrawer,
  parameters: { layout: 'fullscreen' },
  args: {
    workout: mockWorkout,
    canEdit: true,
    onEdit: () => {},
    onClose: () => {},
  },
} satisfies Meta<typeof WorkoutViewDrawer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ReadOnly: Story = { args: { canEdit: false } };
