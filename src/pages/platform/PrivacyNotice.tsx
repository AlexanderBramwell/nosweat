import styles from './TermsOfService.module.scss';

const PrivacyNotice = () => {
  return (
    <div className={styles.termsPage}>
      <header className={styles.termsHeader}>
        <h1 className={styles.termsTitle}>Privacy notice</h1>
        <p className={styles.termsEffective}>For the trial. Updated 16 December 2026.</p>
      </header>

      <div className={styles.termsContent}>
        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Who is responsible</h2>
          <p>
            Who is responsible for trial members' data, the controller, has not been confirmed.
            Alex needs to confirm that before real members join. This page is not that confirmation.
          </p>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>What we hold, and why</h2>
          <p>The app holds this so a gym can run memberships, classes and payments:</p>
          <ul>
            <li>Name, email and sign-in details, so the member can use their account.</li>
            <li>Phone, emergency contact and emergency phone, if the member adds them, so the gym can reach them.</li>
            <li>Role and which gym they belong to, so the right screens open.</li>
            <li>Bookings and class attendance, so the gym can run the timetable.</li>
            <li>Payment records. The card number, expiry and security code stay inside Stripe, not in this app.</li>
          </ul>
          <p>How long each of these is kept has not been agreed yet.</p>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Who processes it</h2>
          <ul>
            <li>Supabase stores the database and the sign-in session.</li>
            <li>Stripe takes card payments and Connect payouts.</li>
            <li>Resend can send email, including the contact form.</li>
            <li>Vercel hosts the website.</li>
          </ul>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Asking for your data, or to have it deleted</h2>
          <p>
            A member can ask for a copy of their data, or ask for it to be deleted, by emailing the
            address on their gym's About page. There is no download or delete button in the app yet.
            The gym should not enrol real members until those requests can be handled and the
            controller has been confirmed.
          </p>
        </section>
      </div>
    </div>
  );
};

export default PrivacyNotice;
