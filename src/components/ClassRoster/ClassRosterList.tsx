import { Button, Card, StatusBadge } from '../common';
import type { DatedClass } from '../../lib/classSchedule';
import type { RosterEntry } from '../../services/classRosterService';
import styles from './ClassRoster.module.scss';

interface ClassRosterListProps {
  date: Date;
  classes: DatedClass[];
  entries: RosterEntry[];
  status: 'loading' | 'ready' | 'error';
  saveFailed?: boolean;
  /** Leave out for a day that has not happened yet. */
  onMark?: (bookingId: string, attended: boolean | null) => void;
  onPreviousDay: () => void;
  onNextDay: () => void;
}

const TYPE_LABELS: Partial<Record<RosterEntry['bookingType'], string>> = {
  trial: 'Trial',
  'day-pass': 'Day pass',
};

export const ClassRosterList = ({
  date,
  classes,
  entries,
  status,
  saveFailed = false,
  onMark,
  onPreviousDay,
  onNextDay,
}: ClassRosterListProps) => (
  <Card variant="raised">
    <section aria-label="Class roster">
      <div className={styles.rosterHeader}>
        <Button variant="ghost" size="compact" onClick={onPreviousDay} aria-label="Previous day">
          &larr;
        </Button>
        <h3 className={styles.rosterDate} aria-live="polite">
          {date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long' })}
        </h3>
        <Button variant="ghost" size="compact" onClick={onNextDay} aria-label="Next day">
          &rarr;
        </Button>
      </div>

      {status === 'loading' && <p className={styles.rosterNote}>Loading bookings...</p>}
      {status === 'error' && (
        <p className={styles.rosterNote} role="alert">
          We could not load the bookings. Please refresh the page.
        </p>
      )}
      {saveFailed && (
        <p className={styles.rosterNote} role="alert">
          We could not save that. Please try again.
        </p>
      )}
      {status === 'ready' && classes.length === 0 && (
        <p className={styles.rosterNote}>No classes on this day.</p>
      )}

      {status === 'ready' &&
        classes.map((item) => {
          const booked = entries.filter((entry) => entry.classId === item.classId);
          return (
            <div key={item.classId} className={styles.rosterClass}>
              <div className={styles.rosterClassHeader}>
                <h4 className={styles.rosterClassName}>
                  {item.time} {item.className}
                </h4>
                <span className={styles.rosterCount}>
                  {booked.length} / {item.maxCapacity}
                </span>
              </div>
              {booked.length === 0 ? (
                <p className={styles.rosterEmpty}>No bookings yet.</p>
              ) : (
                <ul className={styles.rosterPeople}>
                  {booked.map((entry) => {
                    const typeLabel = TYPE_LABELS[entry.bookingType];
                    return (
                      <li key={entry.bookingId} className={styles.rosterPerson}>
                        <div className={styles.rosterName}>
                          <span>{entry.name}</span>
                          {typeLabel && <StatusBadge label={typeLabel} />}
                        </div>
                        {onMark && (
                          <div className={styles.rosterMarks} role="group" aria-label={`Attendance for ${entry.name}`}>
                            {([[true, 'Here'], [false, 'Missed']] as const).map(([value, label]) => (
                              <Button
                                key={label}
                                variant={entry.attended === value ? 'primary' : 'ghost'}
                                size="compact"
                                aria-pressed={entry.attended === value}
                                onClick={() => onMark(entry.bookingId, entry.attended === value ? null : value)}
                              >
                                {label}
                              </Button>
                            ))}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
    </section>
  </Card>
);
