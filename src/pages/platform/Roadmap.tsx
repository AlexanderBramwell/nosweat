import { useMemo } from 'react';
import {
  ROADMAP_FEATURES,
  STATUS_CONFIG,
  CATEGORY_LABELS,
  type FeatureStatus,
} from '../../components/roadmap/roadmapData';
import styles from './Roadmap.module.scss';

const Roadmap = () => {
  const statusGroups = useMemo(() => {
    return Object.entries(STATUS_CONFIG)
      .sort(([, a], [, b]) => a.order - b.order)
      .map(([status, config]) => ({
        status: status as FeatureStatus,
        ...config,
        features: ROADMAP_FEATURES.filter((feature) => feature.status === status),
      }));
  }, []);

  return (
    <div className={styles.roadmapPage}>
      <header className={styles.roadmapHeader}>
        <h1 className={styles.roadmapTitle}>Roadmap</h1>
        <p className={styles.roadmapSubtitle}>
          See what we are building next.
        </p>
      </header>

      <div className={styles.roadmapContent}>
        {statusGroups.map((group) => (
          <section key={group.status} className={styles.statusSection}>
            <div className={styles.statusHeader}>
              <span
                className={styles.statusDot}
                style={{ background: group.color }}
              />
              <span className={styles.statusLabel}>{group.label}</span>
              <span className={styles.statusCount}>
                {group.features.length}
              </span>
            </div>

            <div className={styles.featuresGrid}>
              {group.features.map((feature) => (
                <div key={feature.id} className={styles.featureCard}>
                  <div className={styles.featureTop}>
                    <div className={styles.featureInfo}>
                      <h3 className={styles.featureTitle}>{feature.title}</h3>
                      <p className={styles.featureDescription}>
                        {feature.description}
                      </p>
                    </div>
                  </div>

                  <div className={styles.featureFooter}>
                    <span className={styles.categoryBadge}>
                      {CATEGORY_LABELS[feature.category]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};

export default Roadmap;
