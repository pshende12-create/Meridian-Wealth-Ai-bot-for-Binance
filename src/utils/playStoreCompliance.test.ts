import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPLIANCE_PACKAGE_NAME,
  COMPLIANCE_POLICY_VERSION,
  DELETE_ACCOUNT_CONFIRM_PHRASE,
  GOOGLE_PLAY_DATA_SAFETY_ROWS,
  isValidDeleteConfirmation,
  PRIVACY_POLICY_SECTIONS,
  purgeLocalAppStorage,
  TERMS_AND_RISK_SECTIONS,
} from './playStoreCompliance.ts';

describe('Play Store Compliance Pack', () => {
  it('provides complete Privacy Policy, Terms & Risk, and Data Safety disclosures', () => {
    assert.ok(COMPLIANCE_POLICY_VERSION.length >= 6);
    assert.match(COMPLIANCE_PACKAGE_NAME, /^[a-z]+(\.[a-z0-9_]+)+$/);
    assert.ok(PRIVACY_POLICY_SECTIONS.length >= 4);
    assert.ok(TERMS_AND_RISK_SECTIONS.length >= 3);
    assert.ok(GOOGLE_PLAY_DATA_SAFETY_ROWS.length >= 4);

    for (const row of GOOGLE_PLAY_DATA_SAFETY_ROWS) {
      assert.equal(row.sharedWithThirdParties, false);
      assert.equal(row.encryptedInTransit, true);
      assert.equal(row.userCanDelete, true);
    }
  });

  it('requires exact DELETE confirmation phrase before account wipe', () => {
    assert.equal(DELETE_ACCOUNT_CONFIRM_PHRASE, 'DELETE');
    assert.equal(isValidDeleteConfirmation(''), false);
    assert.equal(isValidDeleteConfirmation('DEL'), false);
    assert.equal(isValidDeleteConfirmation('delete'), true);
    assert.equal(isValidDeleteConfirmation('  DELETE  '), true);
  });

  it('purges only app-scoped localStorage keys without touching unrelated entries', () => {
    const store = new Map<string, string>([
      ['smart_ai_account_bot_settings_v1:uid1', '{"realSpot":{}}'],
      ['meridian_theme', 'dark'],
      ['ai_research_pro_sub', '{}'],
      ['unrelated_key', 'keep-me'],
    ]);
    const mockStorage = {
      get length() {
        return store.size;
      },
      key(i: number) {
        return Array.from(store.keys())[i] ?? null;
      },
      removeItem(k: string) {
        store.delete(k);
      },
    };
    const removed = purgeLocalAppStorage(mockStorage);
    assert.equal(removed, 3);
    assert.equal(store.has('unrelated_key'), true);
    assert.equal(store.size, 1);
  });
});
