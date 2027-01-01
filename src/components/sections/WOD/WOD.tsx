import { useState, useEffect } from 'react';
import { Section, Container, Card, Button, EmptyStatePreview } from '../../common';
import { WeeklyVolume } from '../../WeeklyVolume';
import { workoutService } from '../../../services/workoutService';
import { useAuth } from '../../../contexts/AuthContext';
import { useFeature, useGymPath, useTenant } from '../../../contexts/TenantContext';
import { useIsBuilder } from '../../../contexts/BrandingOverrideContext';
import { SAMPLE_WORKOUT, SAMPLE_STATS } from '../../../data/sampleContent';
import type { WorkoutDB } from '../../../types';
import styles from './WOD.module.scss';

const WOD = () => {
  const { user } = useAuth();
  const { gym, stats, isDemoGym } = useTenant();
  const gymPath = useGymPath();
  const isBuilder = useIsBuilder();
  const hasClassBooking = useFeature('class_booking');
  const [workout, setWorkout] = useState<WorkoutDB | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadTodaysWorkout();
  }, []);

  const loadTodaysWorkout = async () => {
    try {
      const data = await workoutService.getTodaysWorkout();
      setWorkout(data);
    } catch (error) {
      console.error('Error loading workout:', error);
      setWorkout(null);
    } finally {
      setIsLoading(false);
    }
  };

  // Classes are booked from the timetable, the same way as on the schedule page.
  const bookingHref = user ? `${gymPath('/dashboard')}?tab=booking` : gymPath('/schedule');

  const wodTypeLabels: Record<string, string> = {
    amrap: 'AMRAP',
    fortime: 'For Time',
    emom: 'EMOM',
    strength: 'Strength',
    endurance: 'Endurance',
    tabata: 'Tabata',
  };

  if (isLoading) {
    return (
      <Section spacing="relaxed" background="surface" id="wod">
        <Container>
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            Loading today&apos;s workout...
          </div>
        </Container>
      </Section>
    );
  }

  // On the demo gym, show the sample workout to visitors too (as real content,
  // not the builder "Preview" ghost) so the feature is visible.
  const showSample = isBuilder || isDemoGym;
  const displayWorkout = workout ?? (showSample ? SAMPLE_WORKOUT : null);
  const displayStats = stats.length > 0 ? stats : (showSample ? SAMPLE_STATS : []);
  const isSample = !workout && isBuilder;

  if (!displayWorkout) {
    return (
      <Section spacing="relaxed" background="surface" id="wod">
        <Container>
          <div style={{ textAlign: 'center', padding: '2rem' }}>
            No workout scheduled for today. Check back later!
          </div>
        </Container>
      </Section>
    );
  }

  const wodContent = (
    <Section spacing="relaxed" background="surface" id="wod">
      <Container>
        <div className={styles.wodSectionHeader}>
          <h2 className={styles.wodSectionTitle}>Today at {gym?.name || 'the gym'}</h2>
          <p className={styles.wodSectionSubtitle}>
            {displayStats.length >= 2
              ? `Join one of our ${displayStats[0].value}${displayStats[0].suffix || ''} weekly classes with our team of ${displayStats[1].value} certified coaches`
              : 'Join our expert-led classes and start your fitness journey today'}
          </p>
        </div>

        <div className={styles.wodContentWrapper}>
          {/* WOD Section */}
          <div className={styles.wodWrapper}>
            <Card variant="raised" padding="spacious">
          <div className={styles.wodCard}>
            <div className={styles.wodHeader}>
              <h3 className={styles.wodTitle}>{displayWorkout.title}</h3>
              <span className={styles.wodType}>{wodTypeLabels[displayWorkout.type]}</span>
            </div>

            <div className={styles.wodDate}>
              {new Date(displayWorkout.date).toLocaleDateString('en-GB', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </div>

            <p className={styles.wodDescription}>{displayWorkout.description}</p>

            <div className={styles.wodMovements}>
              {displayWorkout.metcon && displayWorkout.metcon.length > 0 ? (
                displayWorkout.metcon.map((movement, index) => (
                  <div key={index} className={styles.wodMovementItem}>
                    <span className={styles.wodBullet}>•</span>
                    <span>{movement}</span>
                  </div>
                ))
              ) : (
                displayWorkout.movements.map((movement, index) => (
                  <div key={index} className={styles.wodMovementItem}>
                    <span className={styles.wodBullet}>•</span>
                    <span>{movement}</span>
                  </div>
                ))
              )}
            </div>

            {displayWorkout.duration && (
              <div className={styles.wodMeta}>
                <span className={styles.wodMetaLabel}>Time Cap:</span>
                <span className={styles.wodMetaValue}>{displayWorkout.duration}</span>
              </div>
            )}

            <div className={styles.wodFooter}>
              <p className={styles.wodNote}>
                Scale as needed. All movements can be modified to match your fitness level.
                Ask your coach for scaling options!
              </p>
            </div>

            {hasClassBooking && (
              <div className={styles.bookingSection}>
                <Button variant="primary" as="a" href={bookingHref}>
                  Book a Class
                </Button>
              </div>
            )}
          </div>
          </Card>
          </div>

          {/* Stats Sidebar */}
          <div className={styles.wodSidebar}>
            {/* Weekly Volume */}
            <WeeklyVolume />

            <div className={styles.wodStatsCard}>
              <h3 className={styles.wodSidebarTitle}>Why Train With Us</h3>

              {/* Stats */}
              {displayStats[0] && (
                <>
                  <div className={styles.statItem}>
                    <div className={`${styles.statValue} ${styles.statValueGradient}`}>
                      {displayStats[0].value}
                      {displayStats[0].suffix && <span className={styles.wodSuffix}>{displayStats[0].suffix}</span>}
                    </div>
                    <div className={styles.statLabel}>{displayStats[0].label}</div>
                  </div>
                  <Button variant="outline" as="a" href={gymPath('/schedule')} className={styles.wodStatAction}>
                    View Full Schedule
                  </Button>
                </>
              )}

              {displayStats[1] && (
                <div className={styles.statItem}>
                  <div className={styles.statValue}>
                    {displayStats[1].value}
                    {displayStats[1].suffix && <span className={styles.wodSuffix}>{displayStats[1].suffix}</span>}
                  </div>
                  <div className={styles.statLabel}>{displayStats[1].label}</div>
                </div>
              )}

              {/* Learn Our Story CTA at bottom */}
              <Button variant="primary" as="a" href={gymPath('/about')} className={styles.wodSidebarAction}>
                Learn Our Story
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );

  if (isSample) {
    return (
      <EmptyStatePreview
        title="Workout of the Day"
        description="Display today's workout with movements and time caps. Coaches can create workouts from the Coach Dashboard."
      >
        {wodContent}
      </EmptyStatePreview>
    );
  }

  return wodContent;
};

export default WOD;
