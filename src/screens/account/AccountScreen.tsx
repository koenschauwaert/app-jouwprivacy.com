// SPDX-License-Identifier: Apache-2.0
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { api, isApiClientError } from '@/api';
import { Account, AccountPatch } from '@/api/contract';
import {
  AsyncBoundary,
  Button,
  DisableTwoFactorSheet,
  EnableTwoFactorSheet,
  GlassCard,
  Screen,
  Text,
  TextField,
  TwoFactorConfirmSheet,
} from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { useI18n } from '@/i18n/I18nProvider';
import type { RootStackParamList } from '@/navigation/types';
import { spacing } from '@/theme';

/**
 * Account tab. View + edit own/delivery info (any change is re-confirmed with
 * 2FA, or the password when 2FA is off), and turn 2FA on or off.
 */
export function AccountScreen() {
  const { t } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { data, loading, error, reload } = useAsync(() => api.getAccount(), []);

  return (
    <Screen edges={['left', 'right']}>
      <AsyncBoundary loading={loading} error={error} onRetry={reload}>
        {data && <AccountForm initial={data} onSaved={reload} />}
      </AsyncBoundary>

      {/* Support entry - kept outside the AsyncBoundary so it stays reachable
          even if the account payload fails to load. */}
      <GlassCard variant="subtle">
        <Text variant="heading">{t('tickets.title')}</Text>
        <Text variant="caption" tone="muted">
          {t('tickets.intro')}
        </Text>
        <Button
          label={t('tickets.cta')}
          variant="secondary"
          onPress={() => navigation.navigate('Tickets')}
        />
      </GlassCard>
    </Screen>
  );
}

function AccountForm({ initial, onSaved }: { initial: Account; onSaved: () => void }) {
  const { t } = useI18n();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Account>(initial);
  const [show2fa, setShow2fa] = useState(false);
  const [showDisable2fa, setShowDisable2fa] = useState(false);
  const [showEnable2fa, setShowEnable2fa] = useState(false);
  const [twoFactorNotice, setTwoFactorNotice] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // keep draft in sync if the source data reloads (intentional prop→state sync)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(initial);
  }, [initial]);

  const setPersonal = (field: keyof Account['personal'], value: string) =>
    setDraft((prev) => ({ ...prev, personal: { ...prev.personal, [field]: value } }));
  const setDelivery = (field: keyof Account['delivery'], value: string) =>
    setDraft((prev) => ({ ...prev, delivery: { ...prev.delivery, [field]: value } }));

  const saveWithToken = async (confirmationToken: string) => {
    setShow2fa(false);
    setBusy(true);
    setError(null);
    try {
      const patch: AccountPatch = {
        confirmationToken,
        personal: draft.personal,
        delivery: draft.delivery,
      };
      await api.updateAccount(patch);
      setEditing(false);
      setSaved(true);
      onSaved();
    } catch (e) {
      // Surface a visible error and stay in edit mode with the draft intact,
      // rather than silently swallowing a failed save.
      if (!isApiClientError(e)) throw e;
      setError(t('errors.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <GlassCard>
        <Text variant="heading">{t('account.personal')}</Text>
        <ReadOrEdit
          editing={editing}
          label={t('account.firstName')}
          value={draft.personal.firstName}
          onChangeText={(v) => setPersonal('firstName', v)}
        />
        <ReadOrEdit
          editing={editing}
          label={t('account.lastName')}
          value={draft.personal.lastName}
          onChangeText={(v) => setPersonal('lastName', v)}
        />
        {/* The address is the login and changes only on the website, with a
            code mailed to the new address. Here it is shown, never edited. */}
        <View style={styles.field}>
          <Text variant="caption" tone="faint">
            {t('account.email')}
          </Text>
          <Text>{draft.personal.email}</Text>
          {editing ? (
            <Text variant="caption" tone="faint">
              {t('account.emailOnWebsite')}
            </Text>
          ) : null}
        </View>
      </GlassCard>

      <GlassCard>
        <Text variant="heading">{t('account.delivery')}</Text>
        <ReadOrEdit
          editing={editing}
          label={t('account.street')}
          value={draft.delivery.street}
          onChangeText={(v) => setDelivery('street', v)}
        />
        <ReadOrEdit
          editing={editing}
          label={t('account.postalCode')}
          value={draft.delivery.postalCode}
          onChangeText={(v) => setDelivery('postalCode', v)}
          maxLength={12}
        />
        <ReadOrEdit
          editing={editing}
          label={t('account.city')}
          value={draft.delivery.city}
          onChangeText={(v) => setDelivery('city', v)}
        />
        <ReadOrEdit
          editing={editing}
          label={t('account.country')}
          value={draft.delivery.country}
          onChangeText={(v) => setDelivery('country', v)}
        />
      </GlassCard>

      {error && (
        <Text variant="caption" tone="danger">
          {error}
        </Text>
      )}
      {saved && !editing && <Text tone="success">{t('account.saved')}</Text>}

      {editing ? (
        <View style={styles.row}>
          <Button
            label={t('common.cancel')}
            variant="secondary"
            style={styles.flex}
            onPress={() => {
              setDraft(initial);
              setEditing(false);
            }}
          />
          <Button
            label={t('common.save')}
            style={styles.flex}
            loading={busy}
            onPress={() => setShow2fa(true)}
          />
        </View>
      ) : (
        <Button
          label={t('account.edit')}
          variant="secondary"
          onPress={() => {
            setSaved(false);
            setEditing(true);
          }}
        />
      )}

      {/* Two-factor section. 2FA is optional but strongly advised: when it is
          off, the card says so and offers to turn it on (primary action). */}
      {initial.twoFactorEnabled ? (
        <GlassCard variant="subtle">
          <Text variant="heading">{t('account.twoFactorTitle')}</Text>
          <Text variant="caption" tone="muted">
            {t('account.twoFactorEnabledLabel')}
          </Text>
          <Button
            label={t('account.disableTwoFactor')}
            variant="secondary"
            onPress={() => setShowDisable2fa(true)}
          />
        </GlassCard>
      ) : (
        <GlassCard>
          <Text variant="heading">{t('account.twoFactorTitle')}</Text>
          <Text variant="caption" tone="danger">
            {t('account.twoFactorOffLabel')}
          </Text>
          <Button label={t('account.enableTwoFactor')} onPress={() => setShowEnable2fa(true)} />
        </GlassCard>
      )}
      {twoFactorNotice && <Text tone="success">{twoFactorNotice}</Text>}

      {/* Deleting the account happens on the website, after the step-up
          there; the app only says where (Koen, 2026-12-15). */}
      <GlassCard variant="subtle">
        <Text variant="heading">{t('account.deleteTitle')}</Text>
        <Text variant="caption" tone="muted">
          {t('account.deleteOnWebsite')}
        </Text>
      </GlassCard>

      <TwoFactorConfirmSheet
        visible={show2fa}
        onClose={() => setShow2fa(false)}
        action="account_patch"
        twoFactorEnabled={initial.twoFactorEnabled}
        onConfirmed={saveWithToken}
      />
      <DisableTwoFactorSheet
        visible={showDisable2fa}
        onClose={() => setShowDisable2fa(false)}
        onDisabled={() => {
          setShowDisable2fa(false);
          setTwoFactorNotice(t('account.twoFactorDisabled'));
          onSaved();
        }}
      />
      <EnableTwoFactorSheet
        visible={showEnable2fa}
        onClose={() => setShowEnable2fa(false)}
        onEnabled={() => {
          setShowEnable2fa(false);
          setTwoFactorNotice(t('account.twoFactorEnabledNow'));
          onSaved();
        }}
      />
    </View>
  );
}

function ReadOrEdit({
  editing,
  label,
  value,
  onChangeText,
  keyboardType,
  maxLength = 100,
}: {
  editing: boolean;
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  keyboardType?: 'default' | 'email-address';
  maxLength?: number;
}) {
  if (editing) {
    return (
      <TextField
        label={label}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType ?? 'default'}
        autoCapitalize={keyboardType === 'email-address' ? 'none' : 'sentences'}
        maxLength={maxLength}
      />
    );
  }
  return (
    <View style={styles.field}>
      <Text variant="caption" tone="faint">
        {label}
      </Text>
      <Text>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  field: { gap: 2, marginTop: spacing.xs },
});
