import styles from './TermsOfService.module.scss';

const PrivacyNotice = () => {
  return (
    <div className={styles.termsPage}>
      <header className={styles.termsHeader}>
        <h1 className={styles.termsTitle}>Privacy notice</h1>
        <p className={styles.termsEffective}>For the trial. Updated 23 December 2026.</p>
      </header>

      <div className={styles.termsContent}>
        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Who is responsible</h2>
          <p>
            For a member's data, the gym is the controller and NoSweat is the processor.
            NoSweat is the controller only for a gym owner's own account data.
          </p>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>What we hold, and why</h2>
          <p>
            Visitors, members and gym owners can see what personal data is kept, and why:
          </p>
          <ul>
            <li>Account and login details, so a person can sign in and use their account.</li>
            <li>Gym membership, so the gym can run memberships and open the right screens.</li>
            <li>Class bookings, so the gym can run the timetable.</li>
            <li>Stripe payments. The card number, expiry and security code stay inside Stripe, not in this app.</li>
            <li>Transactional emails via Resend, so the gym or NoSweat can send a needed message, including the contact form.</li>
            <li>Phone, emergency contact and emergency phone, if the member adds them, so the gym can reach them.</li>
          </ul>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>How long each category is kept</h2>
          <ul>
            <li>Active member and owner data: kept while the account is active, and deleted immediately on self-delete, owner delete, or gym delete.</li>
            <li>Inactive ex-member data: deleted after 12 months.</li>
            <li>Anonymised payment records: kept for 6 years for UK tax and accounting, then purged.</li>
            <li>Rate-limit logs: purged after 24 hours.</li>
            <li>Stripe webhook event logs: purged after 90 days.</li>
          </ul>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Who processes it</h2>
          <ul>
            <li>Supabase stores the database and the sign-in session.</li>
            <li>Stripe takes card payments and Connect payouts.</li>
            <li>Resend sends transactional email, including the contact form.</li>
            <li>Vercel hosts the website.</li>
          </ul>
        </section>

        <section className={styles.termsSection}>
          <h2 className={styles.termsSectionTitle}>Your rights in the app</h2>
          <p>
            A signed-in member can export their data and delete their account directly
            in the app, from Profile Settings. A gym owner must delete the gym from the
            Data tab first.
          </p>
        </section>
      </div>
    </div>
  );
};

export default PrivacyNotice;
