import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {DEMO_OTP, mockBackend} from '../mock-backend';
import type {ConfirmFailureMode, KillSwitchState} from '../mock-backend';
import {colors} from '../theme';

const REVOKE_DELAY_MS = 10_000;

const Chip = ({
  label,
  active,
  onPress,
  testID,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  testID?: string;
}) => (
  <Pressable
    style={[styles.chip, active && styles.chipActive]}
    onPress={onPress}
    testID={testID}>
    <Text style={[styles.chipText, active && styles.chipTextActive]}>
      {label}
    </Text>
  </Pressable>
);

/**
 * Demo-only controls for scenarios that are hard to trigger by hand: kill
 * switch states and failures at confirm time. Rendered in __DEV__ only.
 */
const DevPanel = () => {
  const [transferState, setTransferState] =
    React.useState<KillSwitchState>('ENABLED');
  const [failure, setFailure] = React.useState<ConfirmFailureMode>(null);
  const [revokeScheduled, setRevokeScheduled] = React.useState(false);

  const setKillSwitch = (state: KillSwitchState) => {
    mockBackend.debug.setKillSwitch('transfer', state);
    setTransferState(state);
  };

  const setNextFailure = (mode: ConfirmFailureMode) => {
    mockBackend.debug.failNextConfirm(mode);
    setFailure(mode);
  };

  const scheduleRevoke = () => {
    setRevokeScheduled(true);
    setTimeout(() => {
      setKillSwitch('REVOKED');
      setRevokeScheduled(false);
    }, REVOKE_DELAY_MS);
  };

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>Demo controls · OTP {DEMO_OTP}</Text>

      <Text style={styles.label}>Kill switch "Chuyển tiền"</Text>
      <View style={styles.row}>
        <Chip
          label="Bật"
          active={transferState === 'ENABLED'}
          onPress={() => setKillSwitch('ENABLED')}
        />
        <Chip
          label="Bảo trì"
          active={transferState === 'DISABLED_NEW_LAUNCH'}
          onPress={() => setKillSwitch('DISABLED_NEW_LAUNCH')}
        />
        <Chip
          label="Thu hồi"
          active={transferState === 'REVOKED'}
          onPress={() => setKillSwitch('REVOKED')}
        />
      </View>
      <Chip
        label={
          revokeScheduled
            ? 'Sẽ thu hồi sau 10 giây...'
            : 'Thu hồi sau 10 giây (mở Chuyển tiền để xem)'
        }
        active={revokeScheduled}
        onPress={scheduleRevoke}
      />

      <Text style={styles.label}>Lần xác nhận tới</Text>
      <View style={styles.row}>
        <Chip
          label="Bình thường"
          active={failure === null}
          onPress={() => setNextFailure(null)}
        />
        <Chip
          label="Timeout trước commit"
          active={failure === 'timeout-before-commit'}
          onPress={() => setNextFailure('timeout-before-commit')}
        />
        <Chip
          label="Timeout sau commit"
          active={failure === 'timeout-after-commit'}
          onPress={() => setNextFailure('timeout-after-commit')}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    marginTop: 28,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    gap: 10,
  },
  title: {color: colors.secondary, fontSize: 13, fontWeight: '600'},
  label: {color: colors.secondary, fontSize: 12, marginTop: 4},
  row: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: colors.surfaceVariant,
  },
  chipActive: {backgroundColor: colors.primary},
  chipText: {color: colors.onSurface, fontSize: 12},
  chipTextActive: {color: colors.onPrimary},
});

export default DevPanel;
