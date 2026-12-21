/**
 * "Suggestions" in Settings: an educator turns on the on-device Suggestions
 * (settings.suggestions, off when missing; docs/content/PERSONALIZATION_SPEC.md).
 */
import { useId } from 'react';
import { useI18n } from '../../i18n';
import type { DeviceSettingsState } from './useDeviceSettings';

export function SuggestionsSetting({ deviceSettings }: { deviceSettings: DeviceSettingsState }) {
  const { t } = useI18n();
  const { settings, canSave, failed, save } = deviceSettings;
  const headingId = useId();
  const toggleId = useId();
  const helpId = useId();
  return (
    <section className="tw-settings-card" aria-labelledby={headingId} id="suggestions">
      <h2 id={headingId} className="tw-settings-h2">
        {t('pages.settings.suggestions.title')}
      </h2>
      <div className="tw-settings-option">
        <label className="tw-settings-check" htmlFor={toggleId}>
          <input
            id={toggleId}
            type="checkbox"
            className="tw-settings-checkbox"
            checked={settings?.suggestions === true}
            disabled={!canSave || settings === null}
            aria-describedby={helpId}
            onChange={(event) => void save({ suggestions: event.currentTarget.checked })}
          />
          <span>{t('pages.settings.suggestions.show')}</span>
        </label>
        <p id={helpId} className="tw-settings-help">
          {t('pages.settings.suggestions.help')}
          {!canSave ? ` ${t('pages.settings.noStorage')}` : ''}
          {failed === 'suggestions' ? ` ${t('pages.settings.saveFailed')}` : ''}
        </p>
      </div>
    </section>
  );
}
