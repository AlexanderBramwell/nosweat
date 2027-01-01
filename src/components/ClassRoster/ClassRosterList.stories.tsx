import type { Meta, StoryObj } from '@storybook/react-vite';
import { ClassRosterList } from './ClassRosterList';

const meta = {
  title: 'Coach/ClassRoster',
  component: ClassRosterList,
  args: {
    date: new Date('2026-01-15T12:00:00'),
    classes: [
      { classId: 'a', time: '6:00 AM', className: 'Group Training', maxCapacity: 16, classDateISO: '2026-01-15T06:00:00Z' },
      { classId: 'b', time: '5:30 PM', className: 'Open Gym', maxCapacity: 12, classDateISO: '2026-01-15T17:30:00Z' },
    ],
    entries: [
      { bookingId: '1', classId: 'a', name: 'Alex Morgan', bookingType: 'membership' },
      { bookingId: '2', classId: 'a', name: 'Jordan Blake', bookingType: 'trial' },
      { bookingId: '3', classId: 'a', name: 'Sam Rivera', bookingType: 'day-pass' },
    ],
    status: 'ready',
    onPreviousDay: () => {},
    onNextDay: () => {},
  },
} satisfies Meta<typeof ClassRosterList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithBookings: Story = {};
export const NoClasses: Story = { args: { classes: [], entries: [] } };
export const LoadError: Story = { args: { entries: [], status: 'error' } };
