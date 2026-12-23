import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTenant } from '../../contexts/TenantContext';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { authFetch } from '../../lib/auth';
import { Card } from '../common';
import Modal from '../common/Modal/Modal';
import { EXPORT_TABLES, convertToCSV, gymExportFilter, rowsForGym } from '../../lib/gymExport';
import styles from './DataManagement.module.scss';

function downloadCSV(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const DataManagement: React.FC = () => {
  const { gym } = useTenant();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  if (!gym || !user) return null;

  const isOwner = user.id === gym.owner_id;

  const handleExport = async () => {
    setIsExporting(true);
    setMessage(null);
    let exportedCount = 0;

    try {
      for (const { table, label } of EXPORT_TABLES) {
        setExportProgress(`Exporting ${label}...`);

        const filter = gymExportFilter(table, gym.id);
        const { data, error } = await supabase.from(table).select('*').eq(filter.column, filter.value);

        if (error) {
          console.error(`Error exporting ${table}:`, error);
          continue;
        }

        const ownRows = rowsForGym(table, (data || []) as Record<string, unknown>[], gym.id);
        if (ownRows.length > 0) {
          const csv = convertToCSV(ownRows);
          downloadCSV(`${gym.slug}_${table}.csv`, csv);
          exportedCount++;
          // Small delay between downloads so the browser doesn't block them
          await new Promise(r => setTimeout(r, 300));
        }
      }

      setExportProgress('');
      if (exportedCount > 0) {
        setMessage({ type: 'success', text: `Exported ${exportedCount} table${exportedCount > 1 ? 's' : ''} as CSV.` });
      } else {
        setMessage({ type: 'success', text: 'No data found to export.' });
      }
      setTimeout(() => setMessage(null), 5000);
    } catch (error) {
      console.error('Export error:', error);
      setMessage({ type: 'error', text: 'Failed to export data. Please try again.' });
      setExportProgress('');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    setMessage(null);

    try {
      await authFetch('/api/gyms/delete', { gymId: gym.id });

      // Redirect to platform home after deletion
      navigate('/');
    } catch (error) {
      console.error('Delete error:', error);
      setMessage({ type: 'error', text: 'Failed to delete gym. Please try again.' });
      setShowDeleteModal(false);
      setDeleteConfirmText('');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseDeleteModal = () => {
    if (!isDeleting) {
      setShowDeleteModal(false);
      setDeleteConfirmText('');
    }
  };

  const isDeleteConfirmed = deleteConfirmText.toLowerCase() === 'delete';

  return (
    <div className={styles.dataManagement}>
      {message && (
        <div className={`${styles.dataMessage} ${styles[message.type]}`}>
          {message.text}
        </div>
      )}

      {/* Data Export */}
      <Card className={styles.dataSection}>
        <h2 className={styles.dataSectionTitle}>Export Data</h2>
        <p className={styles.dataSectionDescription}>
          Download this gym's data as CSV files. Each table is exported as a
          separate file, and only this gym's rows are included.
        </p>
        <p className={styles.tableList}>
          Includes: gym info, branding, features, programs, schedule, stats,
          memberships, promo codes, members, bookings, workouts, payments,
          trial memberships, coach services, service bookings, Stripe customers,
          and member subscriptions. Sign-in accounts are not exported.
        </p>
        <button
          className={styles.exportButton}
          onClick={handleExport}
          disabled={isExporting}
        >
          {isExporting ? 'Exporting...' : 'Export All Data'}
        </button>
        {exportProgress && (
          <p className={styles.exportProgress}>{exportProgress}</p>
        )}
      </Card>

      {/* Danger Zone - only visible to gym owner */}
      {isOwner && (
        <Card className={`${styles.dataSection} ${styles.dangerZone}`}>
          <h2 className={styles.dangerTitle}>Danger Zone</h2>
          <p className={styles.dangerDescription}>
            Permanently delete your gym and all associated data including members,
            sign-in accounts, gym files, bookings, programs, and schedules.
            Anonymised payment records are kept for tax. This action cannot be undone.
          </p>
          <button
            className={styles.dangerButton}
            onClick={() => setShowDeleteModal(true)}
          >
            Delete My Gym
          </button>
        </Card>
      )}

      {/* Delete Confirmation Modal */}
      <Modal isOpen={showDeleteModal} onClose={handleCloseDeleteModal} size="compact">
        <div className={styles.confirmModal}>
          <h2 className={styles.confirmTitle}>Delete Gym</h2>
          <p className={styles.confirmText}>
            You are about to permanently delete <strong>{gym.name}</strong> and
            all its data. This includes all members, sign-in accounts, gym files,
            bookings, programs, schedules, and settings. Anonymised payment
            records are kept for tax.
          </p>
          <div className={styles.confirmWarning}>
            This action is permanent and cannot be undone. We recommend exporting
            your data first.
          </div>
          <div className={styles.confirmInputGroup}>
            <label htmlFor="delete-confirm">
              Type <strong>delete</strong> to confirm
            </label>
            <input
              type="text"
              id="delete-confirm"
              className={styles.confirmInput}
              value={deleteConfirmText}
              onChange={(e) => setDeleteConfirmText(e.target.value)}
              placeholder="delete"
              autoComplete="off"
              disabled={isDeleting}
            />
          </div>
          <div className={styles.confirmActions}>
            <button
              className={styles.cancelButton}
              onClick={handleCloseDeleteModal}
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              className={styles.dangerButton}
              onClick={handleDelete}
              disabled={!isDeleteConfirmed || isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Permanently Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default DataManagement;
