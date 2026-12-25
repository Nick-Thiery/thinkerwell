import type { Page } from '@playwright/test';

/**
 * One device setting as stored on the device (settings.saveData, settings.speechCheck, ...).
 *
 * Saving is not instant: a test that changes a setting and then loads another page must wait for it here
 * (`await expect.poll(() => storedSetting(page, 'suggestions')).toBe(true)`), or on a busy machine the page
 * goes before the setting is saved.
 */
export async function storedSetting(page: Page, key: string): Promise<unknown> {
  return page.evaluate(
    (name) =>
      new Promise((resolve, reject) => {
        const open = indexedDB.open('thinkerwell');
        open.onerror = () => reject(new Error('IndexedDB open failed'));
        open.onsuccess = () => {
          const db = open.result;
          const get = db.transaction('settings').objectStore('settings').get('device');
          get.onsuccess = () => {
            db.close();
            resolve((get.result as Record<string, unknown> | undefined)?.[name]);
          };
          get.onerror = () => reject(new Error('IndexedDB read failed'));
        };
      }),
    key,
  );
}
