import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Section, Container, Button, EmptyStatePreview } from '../components/common';
import { AuthModal } from '../components/AuthModal';
import { TrialModal } from '../components/TrialModal';
import { useAuth } from '../contexts/AuthContext';
import { useTenant, useGymPath } from '../contexts/TenantContext';
import { useIsBuilder } from '../contexts/BrandingOverrideContext';
import { SAMPLE_SCHEDULE } from '../data/sampleContent';
import type { ClassSchedule } from '../types';
import { isPrimaryClass, getClassTypes, classifyClass } from '../utils/classType';
import styles from './Schedule.module.scss';

const Schedule = () => {
  const { isAuthenticated, user } = useAuth();
  const { schedule, isDemoGym, gym } = useTenant();
  const gymPath = useGymPath();
  const navigate = useNavigate();
  const isOwner = Boolean(user && gym && (user.id === gym.owner_id || user.role === 'admin'));
  const isBuilder = useIsBuilder();
  // On the demo gym, class names are genericised to "Group Training".
  const groupLabel = isDemoGym ? 'Group Training' : 'CrossFit';

  const displaySchedule = useMemo(
    () => (schedule.length > 0 ? schedule : (isBuilder ? SAMPLE_SCHEDULE : [])),
    [schedule, isBuilder],
  );
  const isSample = schedule.length === 0 && isBuilder;

  const weeklySchedule: ClassSchedule[] = useMemo(() =>
    displaySchedule.map(entry => ({
      id: entry.id,
      day: entry.day_of_week,
      time: entry.start_time,
      className: entry.class_name,
      coach: undefined,
      capacity: entry.max_capacity,
    })), [displaySchedule]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isTrialModalOpen, setIsTrialModalOpen] = useState(false);
  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
  const dayLabels = {
    monday: 'MON',
    tuesday: 'TUES',
    wednesday: 'WEDS',
    thursday: 'THURS',
    friday: 'FRI',
    saturday: 'SAT',
    sunday: 'SUN',
  };

  // Get unique time slots and sort them
  const timeSlots = Array.from(new Set(weeklySchedule.map(cls => cls.time))).sort((a, b) => {
    const timeToMinutes = (time: string) => {
      const [timePart, period] = time.split(' ');
      const [rawHours, minutes] = timePart.split(':').map(Number);
      let hours = rawHours;
      if (period === 'PM' && hours !== 12) hours += 12;
      if (period === 'AM' && hours === 12) hours = 0;
      return hours * 60 + minutes;
    };
    return timeToMinutes(a) - timeToMinutes(b);
  });

  const getClassForTimeAndDay = (time: string, day: string): ClassSchedule | undefined => {
    return weeklySchedule.find(cls => cls.time === time && cls.day === day);
  };

  const cellStyleByType: Record<string, string> = {
    specialty: styles.cellSpecialty,
    both: styles.cellBoth,
    'open-gym': styles.cellOpenGym,
    crossfit: styles.cellCrossFit,
  };
  const getClassTypeStyle = (className: string): string => cellStyleByType[classifyClass(className)];

  const getBadgeForClassType = (classType: string): { badge: string; label: string } => {
    if (isPrimaryClass(classType)) {
      return { badge: styles.badgeCF, label: isDemoGym ? 'GT' : 'CF' };
    }
    if (classType.toLowerCase().includes('open gym')) {
      return { badge: styles.badgeOG, label: 'OG' };
    }
    return { badge: styles.badgeSpecialty, label: 'SP' };
  };

  const handleBookClass = () => {
    if (isAuthenticated) {
      navigate(`${gymPath('/dashboard')}?tab=booking`);
      return;
    }
    setIsAuthModalOpen(true);
  };

  return (
    <>
      <Section spacing="generous" background="bold" className={styles.scheduleHero}>
        <Container>
          <div className={styles.heroContent}>
            <h1 className={styles.title}>Weekly Schedule</h1>
            <p className={styles.subtitle}>
              Choose from our variety of classes throughout the week. All fitness levels welcome!
            </p>
            {!isAuthenticated && (
              <div className={styles.infoCard}>
                <span className={styles.infoContent}>
                  <svg className={styles.infoIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="16" x2="12" y2="12"/>
                    <line x1="12" y1="8" x2="12.01" y2="8"/>
                  </svg>
                  <span className={styles.infoText}>Please sign in to book a class</span>
                </span>
                <Button variant="outline" size="compact" onClick={() => setIsAuthModalOpen(true)}>
                  Sign In
                </Button>
              </div>
            )}
            {isOwner && (
              <div className={styles.ownerScheduleActions}>
                <Button as="a" href={gymPath('/gym-admin?tab=schedule&add=1')} variant="primary" size="compact">
                  Add Class
                </Button>
              </div>
            )}
            <div className={styles.legend}>
              <div className={styles.legendItem}>
                <span className={`${styles.legendColor} ${styles.legendCrossFit}`}></span>
                <span>{groupLabel}</span>
              </div>
              <div className={styles.legendItem}>
                <span className={`${styles.legendColor} ${styles.legendOpenGym}`}></span>
                <span>Open Gym</span>
              </div>
              <div className={styles.legendItem}>
                <span className={`${styles.legendColor} ${styles.legendSpecialty}`}></span>
                <span>Specialty</span>
              </div>
            </div>
          </div>
        </Container>
      </Section>

      {isSample ? (
        <EmptyStatePreview
          title="Class Schedule"
          description="Show your weekly timetable with class types, times, and booking. Add classes to your schedule from the dashboard."
        >
          <Section spacing="relaxed">
            <Container size="contentWide">
              <div className={styles.scheduleGrid}>
                <div className={styles.scheduleHeader}>
                  <div className={styles.timeHeaderCell}></div>
                  {daysOfWeek.map(day => (
                    <div key={day} className={styles.dayHeaderCell}>
                      {dayLabels[day as keyof typeof dayLabels]}
                    </div>
                  ))}
                </div>
                {timeSlots.map(time => (
                  <div key={time} className={styles.scheduleRow}>
                    <div className={styles.timeCell}>{time}</div>
                    {daysOfWeek.map(day => {
                      const classInfo = getClassForTimeAndDay(time, day);
                      return (
                        <div
                          key={`${time}-${day}`}
                          className={`${styles.classCell} ${classInfo ? getClassTypeStyle(classInfo.className) : styles.cellEmpty}`}
                        >
                          {classInfo ? (
                            <div className={styles.cellContent}>
                              <div className={styles.cellClassName}>
                                <div className={styles.desktopSingleClass}>
                                  <span className={getBadgeForClassType(classInfo.className).badge}>
                                    {getBadgeForClassType(classInfo.className).label}
                                  </span>
                                  <span>{classInfo.className}</span>
                                </div>
                              </div>
                            </div>
                          ) : (
                            <span className={styles.emptyCellContent}>-</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </Container>
          </Section>
        </EmptyStatePreview>
      ) : (
      <Section spacing="relaxed">
        <Container size="contentWide">
          {/* Desktop/Tablet Grid View */}
          {weeklySchedule.length === 0 ? (
            <div className={`${styles.scheduleGrid} ${styles.noClasses}`}>
              No classes scheduled
            </div>
          ) : (
          <div className={styles.scheduleGrid}>
            <div className={styles.scheduleHeader}>
              <div className={styles.timeHeaderCell}></div>
              {daysOfWeek.map(day => (
                <div key={day} className={styles.dayHeaderCell}>
                  {dayLabels[day as keyof typeof dayLabels]}
                </div>
              ))}
            </div>

            {timeSlots.map(time => (
              <div key={time} className={styles.scheduleRow}>
                <div className={styles.timeCell}>{time}</div>
                {daysOfWeek.map(day => {
                  const classInfo = getClassForTimeAndDay(time, day);
                  return (
                    <div
                      key={`${time}-${day}`}
                      className={`${styles.classCell} ${
                        classInfo ? getClassTypeStyle(classInfo.className) : styles.cellEmpty
                      }`}
                    >
                      {classInfo ? (
                        <div className={styles.cellContent}>
                          <div className={styles.cellClassName}>
                            {classInfo.className.includes('|') ? (
                              <div className={styles.desktopSplitClass}>
                                {getClassTypes(classInfo.className).map((part, idx) => {
                                  const badgeInfo = getBadgeForClassType(part);
                                  return (
                                    <div key={idx} className={styles.desktopClassPart}>
                                      <span className={badgeInfo.badge}>{badgeInfo.label}</span>
                                      <span>{part.trim()}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className={styles.desktopSingleClass}>
                                <span className={getBadgeForClassType(classInfo.className).badge}>
                                  {getBadgeForClassType(classInfo.className).label}
                                </span>
                                <span>{classInfo.className}</span>
                              </div>
                            )}
                          </div>
                          {classInfo.coach && (
                            <span className={styles.cellCoach}>{classInfo.coach}</span>
                          )}
                        </div>
                      ) : (
                        <span className={styles.emptyCellContent}>-</span>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          )}

          {/* Mobile Card View */}
          <div className={styles.scheduleMobile}>
            {daysOfWeek.map(day => {
              const dayClasses = timeSlots
                .map(time => ({ time, classInfo: getClassForTimeAndDay(time, day) }))
                .filter(item => item.classInfo);

              return (
                <div key={day} className={styles.dayCard}>
                  <h3 className={styles.dayCardHeader}>
                    {dayLabels[day as keyof typeof dayLabels]}
                  </h3>
                  <div className={styles.dayCardClasses}>
                    {dayClasses.length > 0 ? (
                      dayClasses.map(({ time, classInfo }) => {
                        return (
                          <div
                            key={`${time}-${day}`}
                            className={`${styles.mobileClassItem} ${
                              classInfo ? getClassTypeStyle(classInfo.className) : ''
                            }`}
                          >
                            <div className={styles.mobileClassTime}>{time}</div>
                          <div className={styles.mobileClassName}>
                            {classInfo?.className.includes('|') ? (
                              <div className={styles.splitClassName}>
                                {getClassTypes(classInfo.className).map((part, idx) => {
                                  const badgeInfo = getBadgeForClassType(part);
                                  return (
                                    <div key={idx} className={styles.classNamePart}>
                                      <span className={badgeInfo.badge}>{badgeInfo.label}</span>
                                      <span>{part.trim()}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className={styles.singleClassName}>
                                <span className={getBadgeForClassType(classInfo?.className || '').badge}>
                                  {getBadgeForClassType(classInfo?.className || '').label}
                                </span>
                                <span>{classInfo?.className}</span>
                              </div>
                            )}
                          </div>
                          {classInfo?.coach && (
                            <div className={styles.mobileClassCoach}>{classInfo.coach}</div>
                          )}
                          </div>
                        );
                      })
                    ) : (
                      <div className={styles.noClasses}>No classes scheduled</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className={styles.scheduleFooter}>
            <div className={styles.footerContent}>
              <h3>Ready to Join a Class?</h3>
              <p>Book your spot or start with a free trial class today!</p>
              <div className={styles.footerActions}>
                <Button variant="primary" size="prominent" onClick={handleBookClass}>
                  Book a Class
                </Button>
                <Button variant="outline" size="prominent" onClick={() => setIsTrialModalOpen(true)}>
                  Free Trial
                </Button>
              </div>
            </div>
          </div>
        </Container>
      </Section>
      )}

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode="login"
      />

      <TrialModal
        isOpen={isTrialModalOpen}
        onClose={() => setIsTrialModalOpen(false)}
      />

    </>
  );
};

export default Schedule;
