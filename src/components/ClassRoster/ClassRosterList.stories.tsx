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
      { bookingId: '1', classId: 'a', name: 'Alex Morgan', bookingType: 'membership', attended: true },
      { bookingId: '2', classId: 'a', name: 'Jordan Blake', bookingType: 'trial', attended: false },
      { bookingId: '3', classId: 'a', name: 'Sam Rivera', bookingType: 'day-pass', attended: null },
    ],
    status: 'ready',
    onMark: () => {},
    onPreviousDay: () => {},
    onNextDay: () => {},
  },
} satisfies Meta<typeof ClassRosterList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const WithBookings: Story = {};
export const FutureDay: Story = { args: { onMark: undefined } };
export const NoClasses: Story = { args: { classes: [], entries: [] } };
export const LoadError: Story = { args: { entries: [], status: 'error' } };
