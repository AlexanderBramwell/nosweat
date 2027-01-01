import { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useTenant } from '../contexts/TenantContext';
import { usePermissions } from '../hooks/usePermissions';
import { useIsBuilder } from '../contexts/BrandingOverrideContext';
import { Section, Container, Card, Button, Modal, EmptyStatePreview, StatusBadge } from '../components/common';
import { EditIcon, DeleteIcon } from '../components/common/Icons';
import { SAMPLE_WORKOUT, generateSampleMonth } from '../data/sampleContent';
import { WODEditorEnhanced } from '../components/WODEditor/WODEditorEnhanced';
import { CoachAnalytics } from '../components/CoachAnalytics/CoachAnalytics';
import { workoutService } from '../services/workoutService';
import { analyticsService } from '../services/analyticsService';
import type { WorkoutDB, WorkoutFormData, MuscleGroup } from '../types';
import { nextTabIndex } from '../lib/modalFocus';
import styles from './CoachDashboard.module.scss';

// Calendar helper functions
const getMonthDays = (date: Date): (Date | null)[] => {
  const year = date.getFullYear();
  const month = date.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);

  // Get the day of week for the first day (0 = Sunday, adjust for Monday start)
  let startPadding = firstDay.getDay() - 1;
  if (startPadding < 0) startPadding = 6; // Sunday becomes 6

  const days: (Date | null)[] = [];

  // Add padding for days before the first of the month
  for (let i = 0; i < startPadding; i++) {
    days.push(null);
  }

  // Add all days of the month
  for (let day = 1; day <= lastDay.getDate(); day++) {
    days.push(new Date(year, month, day));
  }

  // Add padding to complete the last week
  while (days.length % 7 !== 0) {
    days.push(null);
  }

  return days;
};

const getWorkoutsForDate = (date: Date, workouts: WorkoutDB[]): WorkoutDB[] => {
  const dateStr = date.toISOString().split('T')[0];
  return workouts.filter(w => w.date === dateStr);
};

const isSameDay = (date1: Date, date2: Date): boolean => {
  return date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate();
};

const CoachDashboard = () => {
  const { user, logout } = useAuth();
  const { gym } = useTenant();
  const permissions = usePermissions();
  const isBuilder = useIsBuilder();
  const sampleData = useMemo(() => isBuilder ? generateSampleMonth() : null, [isBuilder]);
  const [activeTab, setActiveTab] = useState<'overview' | 'create' | 'manage' | 'analytics'>(isBuilder ? 'manage' : 'overview');
  const [manageFilter, setManageFilter] = useState<'all' | 'drafts' | 'published'>('all');
  const draftsSectionRef = useRef<HTMLDivElement>(null);
  const [scrollToDrafts, setScrollToDrafts] = useState(false);
  const [workouts, setWorkouts] = useState<WorkoutDB[]>(sampleData?.workouts ?? []);
  const [todaysWorkout, setTodaysWorkout] = useState<WorkoutDB | null>(sampleData?.workouts.find(w => w.date === new Date().toISOString().split('T')[0]) ?? null);
  const [editingWorkout, setEditingWorkout] = useState<WorkoutDB | null>(null);
  const [isLoading, setIsLoading] = useState(!isBuilder);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const today = new Date();
    const day = today.getDay();
    const diff = day === 0 ? -6 : 1 - day; // Adjust to Monday
    const monday = new Date(today);
    monday.setDate(today.getDate() + diff);
    return monday;
  });
  const [newWorkoutDate, setNewWorkoutDate] = useState<string | null>(null);
  const [workoutMuscleGroups, setWorkoutMuscleGroups] = useState<Record<string, MuscleGroup[]>>(
    (sampleData?.muscleGroups as Record<string, MuscleGroup[]>) ?? {}
  );
  const [isEditorModalOpen, setIsEditorModalOpen] = useState(false);
  const [modalEditingWorkout, setModalEditingWorkout] = useState<WorkoutDB | null>(null);
  const [modalNewDate, setModalNewDate] = useState<string | null>(null);

  useEffect(() => {
    if (!isBuilder) loadWorkouts();
  }, [isBuilder]);

  useEffect(() => {
    if (activeTab === 'manage' && scrollToDrafts) {
      draftsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setScrollToDrafts(false);
    }
  }, [activeTab, scrollToDrafts, manageFilter]);

  const openManage = (filter: 'all' | 'drafts' | 'published' = 'all') => {
    setManageFilter(filter);
    setActiveTab('manage');
    if (filter === 'drafts') setScrollToDrafts(true);
  };

  const loadWorkouts = async () => {
    setIsLoading(true);
    try {
      const [today, all] = await Promise.all([
        workoutService.getTodaysWorkout(),
        workoutService.getAllWorkouts(90), // Fetch more workouts for calendar view
      ]);
      setTodaysWorkout(today);
      setWorkouts(all);

      // Load muscle group data for each workout
      const muscleGroupsMap: Record<string, MuscleGroup[]> = {};
      await Promise.all(
        all.map(async (workout) => {
          const topMuscles = await analyticsService.getTopMuscleGroupsForWorkout(workout, 3);
          muscleGroupsMap[workout.id] = topMuscles;
        })
      );
      setWorkoutMuscleGroups(muscleGroupsMap);
    } catch (error) {
      console.error('Error loading workouts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateWorkout = async (workout: WorkoutFormData) => {
    try {
      if (!gym) throw new Error('Gym not loaded');
      await workoutService.createWorkout(gym.id, workout);
      await loadWorkouts();
      setActiveTab('overview');
    } catch (error) {
      console.error('Failed to create workout:', error);
      alert('Failed to create workout. Please try again.');
    }
  };

  const handleUpdateWorkout = async (workout: WorkoutFormData) => {
    if (editingWorkout) {
      try {
        await workoutService.updateWorkout(editingWorkout.id, workout);
        await loadWorkouts();
        setEditingWorkout(null);
        setActiveTab('manage');
      } catch (error) {
        console.error('Failed to update workout:', error);
        alert('Failed to update workout. Please try again.');
      }
    }
  };

  const handlePublishWorkout = async (id: string) => {
    try {
      await workoutService.updateWorkout(id, { status: 'published' });
      await loadWorkouts();
    } catch (error) {
      console.error('Failed to publish workout:', error);
      alert('Failed to publish workout. Please try again.');
    }
  };

  const handleDeleteWorkout = async (id: string) => {
    if (!permissions.canDeleteWorkouts) {
      alert('Only admins can delete workouts');
      return;
    }
    if (confirm('Are you sure you want to delete this workout?')) {
      await workoutService.deleteWorkout(id);
      await loadWorkouts();
    }
  };

  const handleLogout = () => {
    logout();
    window.location.href = '/';
  };

  // Calendar navigation
  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentMonth(prev => {
      const newDate = new Date(prev);
      newDate.setMonth(prev.getMonth() + (direction === 'next' ? 1 : -1));
      return newDate;
    });
  };

  const navigateWeek = (direction: 'prev' | 'next') => {
    setCurrentWeekStart(prev => {
      const newDate = new Date(prev);
      newDate.setDate(prev.getDate() + (direction === 'next' ? 7 : -7));
      return newDate;
    });
  };

  const getWeekDays = (): Date[] => {
    const days: Date[] = [];
    for (let i = 0; i < 7; i++) {
      const day = new Date(currentWeekStart);
      day.setDate(currentWeekStart.getDate() + i);
      days.push(day);
    }
    return days;
  };

  // Modal handlers for editing from manage page
  const openEditModal = (workout: WorkoutDB) => {
    setModalEditingWorkout(workout);
    setModalNewDate(null);
    setIsEditorModalOpen(true);
  };

  const openCreateModal = (date: Date) => {
    setModalEditingWorkout(null);
    setModalNewDate(date.toISOString().split('T')[0]);
    setIsEditorModalOpen(true);
  };

  const closeEditorModal = () => {
    setIsEditorModalOpen(false);
    setModalEditingWorkout(null);
    setModalNewDate(null);
  };

  const handleModalSave = async (workout: WorkoutFormData) => {
    try {
      if (modalEditingWorkout) {
        await workoutService.updateWorkout(modalEditingWorkout.id, workout);
      } else {
        if (!gym) throw new Error('Gym not loaded');
        await workoutService.createWorkout(gym.id, workout);
      }
      await loadWorkouts();
      closeEditorModal();
    } catch (error) {
      console.error('Failed to save workout:', error);
      alert('Failed to save workout. Please try again.');
    }
  };

  // Muscle group display helpers
  const getMuscleGroupColor = (mg: MuscleGroup): string => {
    const colors: Record<MuscleGroup, string> = {
      shoulders: '#f97316', // orange
      back: '#3b82f6',      // blue
      chest: '#ef4444',     // red
      arms: '#8b5cf6',      // purple
      legs: '#22c55e',      // green
      core: '#eab308',      // yellow
      'full body': '#607d8b'  // blue-grey
    };
    return colors[mg] || '#64748b';
  };

  const getMuscleGroupAbbr = (mg: MuscleGroup): string => {
    const abbrs: Record<MuscleGroup, string> = {
      shoulders: 'SH',
      back: 'BK',
      chest: 'CH',
      arms: 'AR',
      legs: 'LG',
      core: 'CO',
      'full body': 'FB'
    };
    return abbrs[mg] || mg.substring(0, 2).toUpperCase();
  };

  // Calculate weekly muscle group distribution
  const getWeeklyMuscleDistribution = (weekStart: Date): { muscle: MuscleGroup; count: number; percentage: number }[] => {
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    const muscleCount: Record<MuscleGroup, number> = {
      shoulders: 0, back: 0, chest: 0, arms: 0, legs: 0, core: 0, 'full body': 0
    };

    workouts.forEach(workout => {
      const workoutDate = new Date(workout.date);
      if (workoutDate >= weekStart && workoutDate <= weekEnd) {
        const muscles = workoutMuscleGroups[workout.id] || [];
        muscles.forEach(mg => {
          if (muscleCount[mg] !== undefined) {
            muscleCount[mg]++;
          } else {
            // Handle potentially unknown muscle groups gracefully
            muscleCount[mg] = 1;
          }
        });
      }
    });

    const total = Object.values(muscleCount).reduce((a, b) => a + b, 0);

    return (Object.entries(muscleCount) as [MuscleGroup, number][])
      .map(([muscle, count]) => ({
        muscle,
        count,
        percentage: total > 0 ? (count / total) * 100 : 0
      }))
      .filter(item => item.count > 0)
      .sort((a, b) => b.count - a.count);
  };

  // Get week start for a given date (Monday)
  const getWeekStartForDate = (date: Date): Date => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    d.setHours(0, 0, 0, 0);
    return d;
  };

  if (!user) return null;

  return (
    <Section spacing="relaxed" background="default">
      <Container>
        <div className={styles.coachDashboard}>
          <div className={styles.coachDashboardHeader}>
            <div>
              <h1 className={styles.coachDashboardTitle}>Workouts</h1>
              <p className={styles.coachDashboardSubtitle}>
                Welcome back, {user.name}!
              </p>
            </div>
            <Button variant="secondary" onClick={handleLogout}>
              Sign Out
            </Button>
          </div>

          <div
            className={styles.navigationTabs}
            role="tablist"
            tabIndex={0}
            aria-label="Workouts"
            onKeyDown={(event) => {
              const tabs = ['overview', 'create', 'manage', 'analytics'] as const;
              const next = nextTabIndex(tabs.indexOf(activeTab), event.key, tabs.length);
              if (next === null) return;
              event.preventDefault();
              if (tabs[next] === 'manage') openManage('all');
              else setActiveTab(tabs[next]);
            }}
          >
            <button
              className={`${styles.navigationTab} ${activeTab === 'overview' ? styles.navigationTabActive : ''}`}
              onClick={() => setActiveTab('overview')}
              role="tab"
              aria-selected={activeTab === 'overview'}
            >
              Overview
            </button>
            <button
              className={`${styles.navigationTab} ${activeTab === 'create' ? styles.navigationTabActive : ''}`}
              onClick={() => {
                setEditingWorkout(null);
                setActiveTab('create');
              }}
              role="tab"
              aria-selected={activeTab === 'create'}
            >
              Create Workout
            </button>
            <button
              className={`${styles.navigationTab} ${activeTab === 'manage' ? styles.navigationTabActive : ''}`}
              onClick={() => openManage('all')}
              role="tab"
              aria-selected={activeTab === 'manage'}
            >
              Manage Workouts
            </button>
            <button
              className={`${styles.navigationTab} ${activeTab === 'analytics' ? styles.navigationTabActive : ''}`}
              onClick={() => setActiveTab('analytics')}
              role="tab"
              aria-selected={activeTab === 'analytics'}
            >
              Analytics
            </button>
          </div>

          <div className={styles.tabPanelContainer}>
            {activeTab === 'overview' && (
              <div className={styles.tabPanel}>
                <h2 className={styles.coachSectionHeading}>Today&apos;s Workout</h2>
                {todaysWorkout ? (
                  <Card variant="raised">
                    <div className={styles.workoutPreview}>
                      <h3>{todaysWorkout.title}</h3>
                      <p className={styles.workoutType}>{todaysWorkout.type.toUpperCase()}</p>
                      <p>{todaysWorkout.description}</p>
                      {todaysWorkout.metcon && todaysWorkout.metcon.length > 0 && (
                        <div className={styles.movements}>
                          {todaysWorkout.metcon.map((m, i) => (
                            <div key={i}>• {m}</div>
                          ))}
                        </div>
                      )}
                      <Button
                        variant="outline"
                        size="compact"
                        onClick={() => {
                          setEditingWorkout(todaysWorkout);
                          setActiveTab('create');
                        }}
                      >
                        <EditIcon size={16} />
                        <span style={{ marginLeft: '0.5rem' }}>Edit</span>
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <EmptyStatePreview
                    title="Today's Workout"
                    description="This is what today's workout will look like once you create one. Add warmup, strength, metcon, and cooldown sections."
                    action={
                      <Button variant="primary" size="compact" onClick={() => setActiveTab('create')}>
                        Create Workout
                      </Button>
                    }
                  >
                    <Card variant="raised">
                      <div className={styles.workoutPreview}>
                        <h3>{SAMPLE_WORKOUT.title}</h3>
                        <p className={styles.workoutType}>{SAMPLE_WORKOUT.type.toUpperCase()}</p>
                        <p>{SAMPLE_WORKOUT.description}</p>
                        {SAMPLE_WORKOUT.metcon && SAMPLE_WORKOUT.metcon.length > 0 && (
                          <div className={styles.movements}>
                            {SAMPLE_WORKOUT.metcon.map((m, i) => (
                              <div key={i}>• {m}</div>
                            ))}
                          </div>
                        )}
                      </div>
                    </Card>
                  </EmptyStatePreview>
                )}

                <h2 className={styles.coachSectionHeading}>Quick Stats</h2>
                <div className={styles.statsGrid}>
                  <Card variant="raised" hoverable onClick={() => openManage('published')}>
                    <div className={styles.statCard}>
                      <div className={styles.statValue}>
                        {workouts.filter(w => w.status === 'published').length}
                      </div>
                      <div className={styles.statLabel}>Published</div>
                      <div className={styles.statCta}>View Calendar &rarr;</div>
                    </div>
                  </Card>
                  <Card variant="raised" hoverable onClick={() => openManage('drafts')}>
                    <div className={styles.statCard}>
                      <div className={styles.statValue}>
                        {workouts.filter(w => w.status === 'draft').length}
                      </div>
                      <div className={styles.statLabel}>Drafts</div>
                      <div className={styles.statCta}>Review Drafts &rarr;</div>
                    </div>
                  </Card>
                </div>
              </div>
            )}

            {activeTab === 'create' && (
              <div className={styles.tabPanel}>
                <WODEditorEnhanced
                  initialData={editingWorkout || (newWorkoutDate ? { date: newWorkoutDate } : undefined)}
                  onSave={editingWorkout ? handleUpdateWorkout : handleCreateWorkout}
                  onCancel={() => {
                    setNewWorkoutDate(null);
                    setActiveTab('overview');
                  }}
                  isEditing={!!editingWorkout}
                />
              </div>
            )}

            {activeTab === 'analytics' && (
              <div className={styles.tabPanel}>
                <CoachAnalytics />
              </div>
            )}

            {activeTab === 'manage' && (
              <div className={styles.tabPanel}>
                {isLoading ? (
                  <p>Loading...</p>
                ) : (
                  <>
                    <div className={styles.manageFilters} role="tablist" aria-label="Workout status">
                      {([
                        ['all', 'All'],
                        ['drafts', 'Drafts'],
                        ['published', 'Published'],
                      ] as const).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="tab"
                          aria-selected={manageFilter === value}
                          className={`${styles.manageFilter} ${manageFilter === value ? styles.manageFilterActive : ''}`}
                          onClick={() => setManageFilter(value)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {manageFilter !== 'published' && (
                      <div ref={draftsSectionRef} className={styles.draftsSection} id="draft-workouts">
                        <h2 className={styles.coachSectionHeading}>Draft workouts</h2>
                        {(() => {
                          const draftWorkouts = workouts.filter(w => w.status === 'draft');
                          if (draftWorkouts.length === 0) {
                            return (
                              <Card variant="raised">
                                <p>No draft workouts found.</p>
                                <Button variant="primary" onClick={() => setActiveTab('create')}>
                                  Create New Workout
                                </Button>
                              </Card>
                            );
                          }
                          return (
                            <div className={styles.draftsList}>
                              {draftWorkouts.map(workout => (
                                <Card key={workout.id} variant="raised" hoverable>
                                  <div className={styles.draftItem}>
                                    <div className={styles.draftInfo}>
                                      <div className={styles.draftTitleRow}>
                                        <h3>{workout.title}</h3>
                                        <StatusBadge label="Draft" variant="warning" />
                                      </div>
                                      <div className={styles.draftMeta}>
                                        <span className={styles.draftDate}>
                                          {new Date(workout.date).toLocaleDateString('en-GB', {
                                            weekday: 'short',
                                            month: 'short',
                                            day: 'numeric'
                                          })}
                                        </span>
                                        <span className={styles.draftType}>{workout.type.toUpperCase()}</span>
                                      </div>
                                      {workout.description && (
                                        <p className={styles.draftDescription}>{workout.description}</p>
                                      )}
                                    </div>
                                    <div className={styles.draftActions}>
                                      <Button
                                        variant="outline"
                                        size="compact"
                                        onClick={() => openEditModal(workout)}
                                      >
                                        <EditIcon size={16} />
                                        Edit
                                      </Button>
                                      <Button
                                        variant="primary"
                                        size="compact"
                                        onClick={() => handlePublishWorkout(workout.id)}
                                      >
                                        Publish
                                      </Button>
                                      {permissions.canDeleteWorkouts && (
                                        <Button
                                          variant="ghost"
                                          size="compact"
                                          onClick={() => handleDeleteWorkout(workout.id)}
                                        >
                                          <DeleteIcon size={16} />
                                          Delete
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                </Card>
                              ))}
                            </div>
                          );
                        })()}
                      </div>
                    )}

                    {manageFilter !== 'drafts' && (
                    <>
                    {/* Desktop: Monthly Calendar View */}
                    <div className={styles.calendarDesktop}>
                      <div className={styles.calendarHeader}>
                        <Button variant="ghost" size="compact" onClick={() => navigateMonth('prev')}>
                          &larr; Prev
                        </Button>
                        <h2 className={styles.calendarTitle}>
                          {currentMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                        </h2>
                        <Button variant="ghost" size="compact" onClick={() => navigateMonth('next')}>
                          Next &rarr;
                        </Button>
                      </div>

                      <div className={styles.calendarWeekdays}>
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                          <div key={day} className={styles.calendarWeekday}>{day}</div>
                        ))}
                        <div className={styles.calendarWeekday}>Week Focus</div>
                      </div>

                      {/* Render calendar week by week with summary */}
                      {(() => {
                        const days = getMonthDays(currentMonth);
                        const weeks: (Date | null)[][] = [];
                        for (let i = 0; i < days.length; i += 7) {
                          weeks.push(days.slice(i, i + 7));
                        }

                        return weeks.map((week, weekIndex) => {
                          // Get the first valid day of the week to calculate distribution
                          const firstValidDay = week.find(d => d !== null);
                          const weekStart = firstValidDay ? getWeekStartForDate(firstValidDay) : null;
                          const weekDistribution = weekStart ? getWeeklyMuscleDistribution(weekStart) : [];

                          return (
                            <div key={weekIndex} className={styles.calendarWeekRow}>
                              <div className={styles.calendarWeekDays}>
                                {week.map((day, dayIndex) => {
                                  const today = new Date();
                                  const isToday = day && isSameDay(day, today);
                                  const dayWorkouts = day
                                    ? getWorkoutsForDate(day, workouts).filter((workout) => manageFilter !== 'published' || workout.status === 'published')
                                    : [];
                                  const isOutOfMonth = day && day.getMonth() !== currentMonth.getMonth();

                                  return (
                                    <div
                                      key={dayIndex}
                                      className={
                                        `${styles.calendarDay} ${!day ? styles.calendarDayEmpty : ''} ${isToday ? styles.calendarDayToday : ''} ${isOutOfMonth ? styles.calendarDayOutOfMonth : ''}`
                                      }
                                      onClick={() => day && !isOutOfMonth && dayWorkouts.length === 0 && openCreateModal(day)}
                                    >
                                      {day && (
                                        <>
                                          <div className={styles.calendarDayNumber}>{day.getDate()}</div>
                                          <div className={styles.calendarDayWorkouts}>
                                            {dayWorkouts.map(workout => (
                                              <div
                                                key={workout.id}
                                                className={`${styles.workoutCard} ${workout.status === 'draft' ? styles.workoutCardDraft : styles.workoutCardPublished}`}
                                                onClick={(e) => {
                                                  e.stopPropagation();
                                                  openEditModal(workout);
                                                }}
                                              >
                                                <span className={styles.workoutCardTitle}>{workout.title}</span>
                                                {workout.status === 'draft' && (
                                                  <StatusBadge label="Draft" variant="warning" className={styles.workoutCardBadge} />
                                                )}
                                                <div className={styles.workoutCardMeta}>
                                                  <span className={styles.workoutCardType}>{workout.type.toUpperCase()}</span>
                                                  {workoutMuscleGroups[workout.id] && workoutMuscleGroups[workout.id].length > 0 && (
                                                    <div className={styles.muscleGroupIndicators}>
                                                      {workoutMuscleGroups[workout.id].map(mg => (
                                                        <span
                                                          key={mg}
                                                          className={styles.muscleGroupDot}
                                                          style={{ backgroundColor: getMuscleGroupColor(mg) }}
                                                          title={mg}
                                                        />
                                                      ))}
                                                    </div>
                                                  )}
                                                </div>
                                              </div>
                                            ))}
                                          </div>
                                          {dayWorkouts.length === 0 && (
                                            <div className={styles.calendarDayAdd}>+</div>
                                          )}
                                        </>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                              <div className={styles.weekSummary}>
                                {weekDistribution.length > 0 ? (
                                  <>
                                    {/* Primary Focus Highlight */}
                                    <div
                                      className={styles.weekFocusHighlight}
                                      style={{
                                        backgroundColor: getMuscleGroupColor(weekDistribution[0].muscle),
                                        boxShadow: `0 0 12px ${getMuscleGroupColor(weekDistribution[0].muscle)}40`
                                      }}
                                    >
                                      <span className={styles.weekFocusLabel}>
                                        {weekDistribution[0].muscle.toUpperCase()}
                                      </span>
                                      <span className={styles.weekFocusPercent}>
                                        {Math.round(weekDistribution[0].percentage)}%
                                      </span>
                                    </div>
                                    {/* Distribution Bar */}
                                    <div className={styles.weekSummaryBar}>
                                      {weekDistribution.map(({ muscle, percentage }) => (
                                        <div
                                          key={muscle}
                                          className={styles.weekSummarySegment}
                                          style={{
                                            backgroundColor: getMuscleGroupColor(muscle),
                                            width: `${percentage}%`
                                          }}
                                          title={`${muscle}: ${Math.round(percentage)}%`}
                                        />
                                      ))}
                                    </div>
                                    {/* Secondary muscles */}
                                    <div className={styles.weekSummaryLabels}>
                                      {weekDistribution.slice(1, 3).map(({ muscle, count }) => (
                                        <span
                                          key={muscle}
                                          className={styles.weekSummaryLabel}
                                          style={{ color: getMuscleGroupColor(muscle) }}
                                        >
                                          {muscle.slice(0, 3).toUpperCase()} {count}×
                                        </span>
                                      ))}
                                    </div>
                                  </>
                                ) : (
                                  <span className={styles.weekSummaryEmpty}>No data</span>
                                )}
                              </div>
                            </div>
                          );
                        });
                      })()}
                    </div>

                    {/* Mobile: Week View */}
                    <div className={styles.calendarMobile}>
                      <div className={styles.calendarHeader}>
                        <Button variant="ghost" size="compact" onClick={() => navigateWeek('prev')}>
                          &larr;
                        </Button>
                        <h2 className={styles.calendarTitle}>
                          {currentWeekStart.toLocaleDateString('en-GB', { month: 'short', day: 'numeric' })} - {(() => {
                            const endDate = new Date(currentWeekStart);
                            endDate.setDate(currentWeekStart.getDate() + 6);
                            return endDate.toLocaleDateString('en-GB', { month: 'short', day: 'numeric', year: 'numeric' });
                          })()}
                        </h2>
                        <Button variant="ghost" size="compact" onClick={() => navigateWeek('next')}>
                          &rarr;
                        </Button>
                      </div>

                      {/* Mobile Weekly Summary */}
                      {(() => {
                        const weekDistribution = getWeeklyMuscleDistribution(currentWeekStart);
                        return weekDistribution.length > 0 && (
                          <div className={styles.mobileWeekSummary}>
                            <div className={styles.mobileWeekSummaryHeader}>Week Focus</div>
                            {/* Primary Focus Highlight */}
                            <div
                              className={styles.mobileWeekFocusHighlight}
                              style={{
                                backgroundColor: getMuscleGroupColor(weekDistribution[0].muscle),
                                boxShadow: `0 0 16px ${getMuscleGroupColor(weekDistribution[0].muscle)}50`
                              }}
                            >
                              <span className={styles.mobileWeekFocusLabel}>
                                {weekDistribution[0].muscle.toUpperCase()}
                              </span>
                              <span className={styles.mobileWeekFocusPercent}>
                                {Math.round(weekDistribution[0].percentage)}%
                              </span>
                            </div>
                            {/* Distribution Bar */}
                            <div className={styles.mobileWeekSummaryBar}>
                              {weekDistribution.map(({ muscle, percentage }) => (
                                <div
                                  key={muscle}
                                  className={styles.weekSummarySegment}
                                  style={{
                                    backgroundColor: getMuscleGroupColor(muscle),
                                    width: `${percentage}%`
                                  }}
                                />
                              ))}
                            </div>
                            {/* Secondary muscles */}
                            <div className={styles.mobileWeekSummaryLabels}>
                              {weekDistribution.slice(1).map(({ muscle, count }) => (
                                <span
                                  key={muscle}
                                  className={styles.mobileWeekSummaryLabel}
                                  style={{ backgroundColor: getMuscleGroupColor(muscle) }}
                                >
                                  {muscle.slice(0, 3).toUpperCase()} {count}×
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                      <div className={styles.weekView}>
                        {getWeekDays().map((day, index) => {
                          const today = new Date();
                          const isToday = isSameDay(day, today);
                          const dayWorkouts = getWorkoutsForDate(day, workouts).filter((workout) => manageFilter !== 'published' || workout.status === 'published');

                          return (
                            <div
                              key={index}
                              className={`${styles.weekDay} ${isToday ? styles.weekDayToday : ''}`}
                            >
                              <div className={styles.weekDayHeader}>
                                <span className={styles.weekDayName}>
                                  {day.toLocaleDateString('en-GB', { weekday: 'short' })}
                                </span>
                                <span className={styles.weekDayNumber}>{day.getDate()}</span>
                              </div>
                              <div className={styles.weekDayWorkouts}>
                                {dayWorkouts.map(workout => (
                                  <div
                                    key={workout.id}
                                    className={`${styles.workoutCard} ${workout.status === 'draft' ? styles.workoutCardDraft : styles.workoutCardPublished}`}
                                    onClick={() => openEditModal(workout)}
                                  >
                                    <span className={styles.workoutCardTitle}>{workout.title}</span>
                                    {workout.status === 'draft' && (
                                      <StatusBadge label="Draft" variant="warning" className={styles.workoutCardBadge} />
                                    )}
                                    <div className={styles.workoutCardMeta}>
                                      <span className={styles.workoutCardType}>{workout.type.toUpperCase()}</span>
                                      {workoutMuscleGroups[workout.id] && workoutMuscleGroups[workout.id].length > 0 && (
                                        <div className={styles.muscleGroupIndicators}>
                                          {workoutMuscleGroups[workout.id].map(mg => (
                                            <span
                                              key={mg}
                                              className={styles.muscleGroupBadge}
                                              style={{ backgroundColor: getMuscleGroupColor(mg) }}
                                            >
                                              {getMuscleGroupAbbr(mg)}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                ))}
                                {dayWorkouts.length === 0 && (
                                  <button
                                    className={styles.addWorkoutBtn}
                                    onClick={() => openCreateModal(day)}
                                  >
                                    + Add Workout
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    </>
                    )}
                  </>
                )}
              </div>
            )}

          </div>
        </div>

        {/* Editor Modal for Manage Workouts page */}
        <Modal isOpen={isEditorModalOpen} onClose={closeEditorModal} size="wide">
          <WODEditorEnhanced
            initialData={modalEditingWorkout || (modalNewDate ? { date: modalNewDate } : undefined)}
            onSave={handleModalSave}
            onCancel={closeEditorModal}
            isEditing={!!modalEditingWorkout}
          />
        </Modal>
      </Container>
    </Section>
  );
};

export default CoachDashboard;
