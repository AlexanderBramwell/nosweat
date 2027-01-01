import { useEffect, useMemo, useState } from 'react';
import { useTenant } from '../../contexts/TenantContext';
import { classesOnDate, type DatedClass } from '../../lib/classSchedule';
import { classRosterService, type RosterEntry } from '../../services/classRosterService';
import { ClassRosterList } from './ClassRosterList';

/** Every class on one day, with the people booked into it. Opens on today. */
export const ClassRoster = () => {
  const { gym, schedule } = useTenant();
  const [date, setDate] = useState(() => new Date());
  const [loaded, setLoaded] = useState<{
    classes: DatedClass[];
    entries: RosterEntry[];
    status: 'ready' | 'error';
  } | null>(null);

  const [saveFailed, setSaveFailed] = useState(false);

  const classes = useMemo(() => classesOnDate(schedule, date), [schedule, date]);

  useEffect(() => {
    if (!gym) return;
    let current = true;
    classRosterService
      .getRoster(gym.id, classes.map((item) => item.classId))
      .then((entries) => {
        if (current) setLoaded({ classes, entries, status: 'ready' });
      })
      .catch((error) => {
        console.error('Error loading the class list:', error);
        if (current) setLoaded({ classes, entries: [], status: 'error' });
      });
    return () => {
      current = false;
    };
  }, [gym, classes]);

  // Names loaded for another day are never shown against this one.
  const view = loaded?.classes === classes ? loaded : null;

  const markAttendance = async (bookingId: string, attended: boolean | null) => {
    setSaveFailed(false);
    try {
      await classRosterService.markAttendance(bookingId, attended);
      setLoaded((previous) => previous && {
        ...previous,
        entries: previous.entries.map((entry) =>
          entry.bookingId === bookingId ? { ...entry, attended } : entry),
      });
    } catch (error) {
      console.error('Error saving attendance:', error);
      setSaveFailed(true);
    }
  };

  const moveDay = (days: number) => {
    setSaveFailed(false);
    setDate((previous) => {
      const next = new Date(previous);
      next.setDate(previous.getDate() + days);
      return next;
    });
  };

  return (
    <ClassRosterList
      date={date}
      classes={classes}
      entries={view?.entries ?? []}
      status={view?.status ?? 'loading'}
      saveFailed={saveFailed}
      onMark={date <= new Date() ? markAttendance : undefined}
      onPreviousDay={() => moveDay(-1)}
      onNextDay={() => moveDay(1)}
    />
  );
};
