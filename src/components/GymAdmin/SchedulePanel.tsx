import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTenant } from '../../contexts/TenantContext';
import { useMessage } from '../../hooks/useMessage';
import {
  SCHEDULE_DAYS,
  SCHEDULE_DAY_LABELS,
  draftFromEntry,
  emptyClassDraft,
  groupClassesByDay,
  timeInputValue,
  validateClassDraft,
  type ClassDraft,
  type ScheduleDay,
} from '../../lib/classSchedule';
import { scheduleService, type ScheduleCoach } from '../../services/scheduleService';
import type { GymScheduleEntry } from '../../types/tenant';
import { Button, Card } from '../common';
import styles from './SchedulePanel.module.scss';

interface SchedulePanelProps {
  startAdding?: boolean;
}

const SchedulePanel: React.FC<SchedulePanelProps> = ({ startAdding = false }) => {
  const { gym, refreshTenant } = useTenant();
  const { message, showSuccess, showError } = useMessage();
  const [classes, setClasses] = useState<GymScheduleEntry[]>([]);
  const [coaches, setCoaches] = useState<ScheduleCoach[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draft, setDraft] = useState<ClassDraft | null>(startAdding ? emptyClassDraft() : null);
  const [isSaving, setIsSaving] = useState(false);
  const hasLoadedRef = useRef(false);

  const gymId = gym?.id ?? null;

  const load = useCallback(async () => {
    if (!gymId) return;
    if (!hasLoadedRef.current) setIsLoading(true);
    try {
      const [rows, coachRows] = await Promise.all([
        scheduleService.listClasses(gymId),
        scheduleService.listCoaches(gymId).catch(() => []),
      ]);
      setClasses(rows);
      setCoaches(coachRows);
      hasLoadedRef.current = true;
    } catch {
      showError('Could not load the class schedule.');
    } finally {
      setIsLoading(false);
    }
  }, [gymId, showError]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (startAdding) setDraft((current) => current ?? emptyClassDraft());
  }, [startAdding]);

  const grouped = useMemo(() => groupClassesByDay(classes), [classes]);
  const coachName = (coachId: string | null) =>
    coaches.find((coach) => coach.id === coachId)?.full_name || null;

  const updateDraft = (field: keyof ClassDraft, value: string) => {
    setDraft((current) => (current ? { ...current, [field]: value } : current));
  };

  const handleSave = async () => {
    if (!gym || !draft) return;
    const problem = validateClassDraft(draft);
    if (problem) {
      showError(problem);
      return;
    }
    setIsSaving(true);
    try {
      await scheduleService.saveClass(gym.id, draft);
      await refreshTenant();
      await load();
      setDraft(null);
      showSuccess(draft.id ? 'Class updated.' : 'Class added. It now repeats every week.');
    } catch {
      showError('Could not save the class.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (entry: GymScheduleEntry) => {
    if (!gym) return;
    const confirmed = window.confirm(
      `Delete ${entry.class_name} on ${SCHEDULE_DAY_LABELS[entry.day_of_week]} at ${timeInputValue(entry.start_time)}? This removes the weekly class.`,
    );
    if (!confirmed) return;
    try {
      await scheduleService.deleteClass(gym.id, entry.id);
      await refreshTenant();
      await load();
      if (draft?.id === entry.id) setDraft(null);
      showSuccess('Class deleted.');
    } catch {
      showError('Could not delete the class.');
    }
  };

  if (!gym || isLoading) {
    return (
      <div className={styles.schedulePanel} id="owner-schedule">
        <p className={styles.loadingText}>Loading the class schedule...</p>
      </div>
    );
  }

  return (
    <div className={styles.schedulePanel} id="owner-schedule">
      {message && (
        <div className={`${styles.panelMessage} ${styles[message.type]}`}>{message.text}</div>
      )}

      <div className={styles.panelIntro}>
        <h2 className={styles.panelTitle}>Schedule</h2>
        <p className={styles.panelSubtitle}>
          Add the classes that repeat each week. Members see them on the public timetable and can book from their dashboard.
        </p>
      </div>

      <div className={styles.panelActions}>
        <Button variant="primary" onClick={() => setDraft(emptyClassDraft())}>
          Add Class
        </Button>
      </div>

      {draft && (
        <Card className={styles.classCard}>
          <h3 className={styles.className}>{draft.id ? 'Edit class' : 'Add Class'}</h3>
          <p className={styles.formHint}>Classes repeat weekly on the day you choose.</p>
          <div className={styles.formGrid}>
            <div className={styles.formField}>
              <label htmlFor="class-name">Class name</label>
              <input
                id="class-name"
                className={styles.formInput}
                value={draft.class_name}
                onChange={(event) => updateDraft('class_name', event.target.value)}
                placeholder="Group Training"
              />
            </div>
            <div className={styles.formField}>
              <label htmlFor="class-day">Day</label>
              <select
                id="class-day"
                className={styles.formSelect}
                value={draft.day_of_week}
                onChange={(event) => updateDraft('day_of_week', event.target.value as ScheduleDay)}
              >
                {SCHEDULE_DAYS.map((day) => (
                  <option key={day} value={day}>{SCHEDULE_DAY_LABELS[day]}</option>
                ))}
              </select>
            </div>
            <div className={styles.formField}>
              <label htmlFor="class-start">Start time</label>
              <input
                id="class-start"
                type="time"
                className={styles.formInput}
                value={draft.start_time}
                onChange={(event) => updateDraft('start_time', event.target.value)}
              />
            </div>
            <div className={styles.formField}>
              <label htmlFor="class-end">End time</label>
              <input
                id="class-end"
                type="time"
                className={styles.formInput}
                value={draft.end_time}
                onChange={(event) => updateDraft('end_time', event.target.value)}
              />
            </div>
            <div className={styles.formField}>
              <label htmlFor="class-capacity">Capacity</label>
              <input
                id="class-capacity"
                type="number"
                min="1"
                className={styles.formInput}
                value={draft.max_capacity}
                onChange={(event) => updateDraft('max_capacity', event.target.value)}
              />
            </div>
          </div>
          <div className={styles.formField}>
            <label htmlFor="class-coach">Coach</label>
            <select
              id="class-coach"
              className={styles.formSelect}
              value={draft.coach_id}
              onChange={(event) => updateDraft('coach_id', event.target.value)}
            >
              <option value="">No coach assigned</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>{coach.full_name || 'Coach'}</option>
              ))}
            </select>
          </div>
          <div className={styles.formActions}>
            <Button variant="primary" onClick={() => void handleSave()} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save'}
            </Button>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={isSaving}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {classes.length === 0 && !draft && (
        <Card className={styles.emptyCard}>
          <p>No classes scheduled yet. Add the first class to publish the weekly timetable.</p>
          <Button variant="primary" onClick={() => setDraft(emptyClassDraft())}>Add Class</Button>
        </Card>
      )}

      {SCHEDULE_DAYS.map((day) => {
        const dayClasses = grouped[day];
        if (dayClasses.length === 0) return null;
        return (
          <section key={day} className={styles.dayGroup}>
            <h3 className={styles.dayTitle}>{SCHEDULE_DAY_LABELS[day]}</h3>
            {dayClasses.map((entry) => (
              <Card key={entry.id} className={styles.classCard}>
                <div className={styles.classHeader}>
                  <div>
                    <p className={styles.className}>{entry.class_name}</p>
                    <p className={styles.classMeta}>
                      {timeInputValue(entry.start_time)}
                      {entry.end_time ? `–${timeInputValue(entry.end_time)}` : ''}
                      {` · ${entry.max_capacity} places`}
                      {coachName(entry.coach_id) ? ` · ${coachName(entry.coach_id)}` : ''}
                    </p>
                  </div>
                  <div className={styles.classButtons}>
                    <Button variant="outline" size="compact" onClick={() => setDraft(draftFromEntry(entry))}>
                      Edit
                    </Button>
                    <Button variant="ghost" size="compact" onClick={() => void handleDelete(entry)}>
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </section>
        );
      })}
    </div>
  );
};

export default SchedulePanel;
