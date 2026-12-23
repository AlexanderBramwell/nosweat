import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { ownerHomePath } from '../../lib/ownerHomePath';
import styles from './PlatformDashboard.module.scss';

const PlatformDashboard = () => {
  const [to, setTo] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void ownerHomePath().then((path) => {
      if (!cancelled) setTo(path);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!to) {
    return (
      <div className={styles.platformDashLoadingState}>
        <div className={styles.platformDashLoadingStateSpinner}>
          <div className={styles.platformDashSpinnerIcon} />
          <span>Loading dashboard...</span>
        </div>
      </div>
    );
  }

  return <Navigate to={to} replace />;
};

export default PlatformDashboard;
