import { useState, useEffect } from 'react';
import { useTenant } from '../../contexts/TenantContext';
import { supabase } from '../../lib/supabase';
import { useMessage } from '../../hooks/useMessage';
import { Button, Card } from '../common';
import CustomDomainPanel from './CustomDomainPanel';
import OwnerMfaEnrol from '../OwnerMfa/OwnerMfaEnrol';
import styles from './GymSettings.module.scss';

const GymSettings: React.FC = () => {
  const { gym, refreshTenant } = useTenant();
  const [isLoading, setIsLoading] = useState(false);
  const { message, showSuccess, showError } = useMessage();

  const [formData, setFormData] = useState({
    name: gym?.name || '',
    slug: gym?.slug || '',
    contact_email: gym?.contact_email || '',
    contact_phone: gym?.contact_phone || '',
    address_line1: gym?.address_line1 || '',
    address_line2: gym?.address_line2 || '',
    city: gym?.city || '',
    postcode: gym?.postcode || '',
    country: gym?.country || 'United Kingdom',
    google_maps_embed_url: gym?.google_maps_embed_url || '',
    social_facebook: gym?.social_facebook || '',
    social_instagram: gym?.social_instagram || '',
    social_twitter: gym?.social_twitter || '',
  });

  useEffect(() => {
    if (gym) {
      setFormData({
        name: gym.name || '',
        slug: gym.slug || '',
        contact_email: gym.contact_email || '',
        contact_phone: gym.contact_phone || '',
        address_line1: gym.address_line1 || '',
        address_line2: gym.address_line2 || '',
        city: gym.city || '',
        postcode: gym.postcode || '',
        country: gym.country || 'United Kingdom',
        google_maps_embed_url: gym.google_maps_embed_url || '',
        social_facebook: gym.social_facebook || '',
        social_instagram: gym.social_instagram || '',
        social_twitter: gym.social_twitter || '',
      });
    }
  }, [gym]);

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!gym) return;

    setIsLoading(true);

    try {
      const { error } = await supabase
        .from('gyms')
        .update({
          name: formData.name,
          slug: formData.slug,
          contact_email: formData.contact_email || null,
          contact_phone: formData.contact_phone || null,
          address_line1: formData.address_line1 || null,
          address_line2: formData.address_line2 || null,
          city: formData.city || null,
          postcode: formData.postcode || null,
          country: formData.country || null,
          google_maps_embed_url: formData.google_maps_embed_url || null,
          social_facebook: formData.social_facebook || null,
          social_instagram: formData.social_instagram || null,
          social_twitter: formData.social_twitter || null,
        })
        .eq('id', gym.id);

      if (error) throw error;

      await refreshTenant();
      showSuccess('Settings saved successfully!');
    } catch (error) {
      console.error('Error saving settings:', error);
      showError('Failed to save settings. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (!gym) {
    return (
      <div className={styles.gymSettings}>
        <p>Loading gym information...</p>
      </div>
    );
  }

  return (
    <div className={styles.gymSettings}>
      <OwnerMfaEnrol />
      {message && (
        <div className={`${styles.settingsMessage} ${styles[message.type]}`}>
          {message.text}
        </div>
      )}

      <CustomDomainPanel
        gymName={formData.name}
        onNameChange={(name) => handleChange('name', name)}
        slug={formData.slug}
        onSlugChange={(slug) => handleChange('slug', slug)}
      />

      <Card className={styles.settingsSection}>
        <h2 className={styles.settingsSectionTitle}>Contact Information</h2>
        <div className={styles.settingsFormGrid}>
          <div className={styles.settingsFormField}>
            <label htmlFor="contact_email">Contact Email</label>
            <input
              type="email"
              id="contact_email"
              value={formData.contact_email}
              onChange={(e) => handleChange('contact_email', e.target.value)}
              className={styles.settingsInput}
              placeholder="info@yourgym.com"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="contact_phone">Contact Phone</label>
            <input
              type="tel"
              id="contact_phone"
              value={formData.contact_phone}
              onChange={(e) => handleChange('contact_phone', e.target.value)}
              className={styles.settingsInput}
              placeholder="+44 20 1234 5678"
            />
          </div>
        </div>
      </Card>

      <Card className={styles.settingsSection}>
        <h2 className={styles.settingsSectionTitle}>Address</h2>
        <div className={styles.settingsFormGrid}>
          <div className={styles.settingsFormField}>
            <label htmlFor="address_line1">Address Line 1</label>
            <input
              type="text"
              id="address_line1"
              value={formData.address_line1}
              onChange={(e) => handleChange('address_line1', e.target.value)}
              className={styles.settingsInput}
              placeholder="123 Main Street"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="address_line2">Address Line 2</label>
            <input
              type="text"
              id="address_line2"
              value={formData.address_line2}
              onChange={(e) => handleChange('address_line2', e.target.value)}
              className={styles.settingsInput}
              placeholder="Suite 100"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="city">City</label>
            <input
              type="text"
              id="city"
              value={formData.city}
              onChange={(e) => handleChange('city', e.target.value)}
              className={styles.settingsInput}
              placeholder="London"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="postcode">Postcode</label>
            <input
              type="text"
              id="postcode"
              value={formData.postcode}
              onChange={(e) => handleChange('postcode', e.target.value)}
              className={styles.settingsInput}
              placeholder="SW1A 1AA"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="country">Country</label>
            <input
              type="text"
              id="country"
              value={formData.country}
              onChange={(e) => handleChange('country', e.target.value)}
              className={styles.settingsInput}
              placeholder="United Kingdom"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="google_maps_embed_url">Google Maps Embed URL</label>
            <input
              type="url"
              id="google_maps_embed_url"
              value={formData.google_maps_embed_url}
              onChange={(e) => handleChange('google_maps_embed_url', e.target.value)}
              className={styles.settingsInput}
              placeholder="https://www.google.com/maps/embed?pb=..."
            />
            <span className={styles.settingsFieldHelp}>
              Get this from Google Maps: Share &gt; Embed a map &gt; Copy HTML
            </span>
          </div>
        </div>
      </Card>

      <Card className={styles.settingsSection}>
        <h2 className={styles.settingsSectionTitle}>Social Media</h2>
        <div className={styles.settingsFormGrid}>
          <div className={styles.settingsFormField}>
            <label htmlFor="social_facebook">Facebook URL</label>
            <input
              type="url"
              id="social_facebook"
              value={formData.social_facebook}
              onChange={(e) => handleChange('social_facebook', e.target.value)}
              className={styles.settingsInput}
              placeholder="https://facebook.com/yourgym"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="social_instagram">Instagram URL</label>
            <input
              type="url"
              id="social_instagram"
              value={formData.social_instagram}
              onChange={(e) => handleChange('social_instagram', e.target.value)}
              className={styles.settingsInput}
              placeholder="https://instagram.com/yourgym"
            />
          </div>

          <div className={styles.settingsFormField}>
            <label htmlFor="social_twitter">Twitter/X URL</label>
            <input
              type="url"
              id="social_twitter"
              value={formData.social_twitter}
              onChange={(e) => handleChange('social_twitter', e.target.value)}
              className={styles.settingsInput}
              placeholder="https://twitter.com/yourgym"
            />
          </div>
        </div>
      </Card>

      <div className={styles.settingsActions}>
        <Button onClick={handleSave} disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
};

export default GymSettings;
