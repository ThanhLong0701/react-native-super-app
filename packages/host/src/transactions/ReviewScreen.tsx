import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {formatVND} from 'super-app-showcase-sdk';
import {DEMO_OTP} from '../mock-backend';
import type {MainStackParamList} from '../navigation/navigationRef';
import {registry} from '../miniapps/registry';
import type {MiniAppDefinition} from '../miniapps/registry';
import {colors} from '../theme';
import {coordinator} from '.';

type Props = NativeStackScreenProps<MainStackParamList, 'TransferReview'>;

const Row = ({label, value}: {label: string; value: string}) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{value}</Text>
  </View>
);

/**
 * Host-owned confirmation screen. It shows the backend snapshot — never data
 * passed by the mini app — and it is the only place a transfer is confirmed.
 * Step 4 of the roadmap replaces it with a native screen + biometrics.
 */
const ReviewScreen = ({navigation}: Props) => {
  const workflow = React.useSyncExternalStore(
    coordinator.subscribe,
    coordinator.getCurrent,
  );
  const [otp, setOtp] = React.useState('');

  // Close once the mini app has its outcome.
  React.useEffect(() => {
    if (workflow?.settled && navigation.canGoBack()) {
      navigation.goBack();
    }
  }, [workflow?.settled, navigation]);

  // Leaving the screen (back gesture, popToTop) before submitting = cancel.
  React.useEffect(() => () => coordinator.cancel(), []);

  if (!workflow || workflow.state === 'PREPARING' || !workflow.snapshot) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.muted}>Đang tải thông tin giao dịch...</Text>
      </View>
    );
  }

  const {snapshot, state} = workflow;
  const origin =
    (registry as Record<string, MiniAppDefinition>)[workflow.origin]?.title ??
    workflow.origin;
  const busy = state === 'SUBMITTING' || state === 'OUTCOME_UNKNOWN';
  const canSubmit = state === 'REVIEW' && otp.length === 6;

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <Text style={styles.origin} testID="review-origin">
          Yêu cầu từ mini app: {origin}
        </Text>
        <Text style={styles.amount} testID="review-amount">
          {formatVND(snapshot.total)}
        </Text>

        <View style={styles.card}>
          <Row label="Người nhận" value={snapshot.counterpartyName} />
          <Row label="Ngân hàng" value={snapshot.counterpartyBank} />
          <Row label="Số tài khoản" value={snapshot.toAccount} />
          <Row label="Nội dung" value={snapshot.note} />
          <Row label="Số tiền" value={formatVND(snapshot.amount)} />
          <Row label="Phí" value={formatVND(snapshot.fee)} />
        </View>

        <Text style={styles.label}>Mã OTP</Text>
        <TextInput
          style={styles.input}
          value={otp}
          onChangeText={text => setOtp(text.replace(/\D/g, '').slice(0, 6))}
          placeholder="Nhập 6 số"
          placeholderTextColor={colors.secondary}
          keyboardType="number-pad"
          secureTextEntry
          editable={state === 'REVIEW'}
          testID="review-otp"
        />
        <Text style={styles.hint}>Demo: OTP là {DEMO_OTP}</Text>

        {workflow.error ? (
          <Text style={styles.error}>{workflow.error}</Text>
        ) : null}
        {state === 'OUTCOME_UNKNOWN' ? (
          <Text style={styles.muted}>Chưa rõ kết quả, đang tra cứu...</Text>
        ) : null}

        <Pressable
          style={({pressed}) => [
            styles.button,
            !canSubmit && styles.disabled,
            pressed && styles.pressed,
          ]}
          disabled={!canSubmit}
          onPress={() => coordinator.submit(otp)}
          testID="review-confirm">
          {busy ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>Xác nhận</Text>
          )}
        </Pressable>
        <Pressable
          style={({pressed}) => [styles.secondary, pressed && styles.pressed]}
          disabled={busy}
          onPress={() => coordinator.cancel()}
          testID="review-cancel">
          <Text style={[styles.secondaryText, busy && styles.disabled]}>
            Hủy giao dịch
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {flex: 1, backgroundColor: colors.background},
  content: {padding: 16, paddingBottom: 48, gap: 12},
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    backgroundColor: colors.background,
  },
  origin: {color: colors.secondary, fontSize: 13, textAlign: 'center'},
  amount: {
    color: colors.onBackground,
    fontSize: 32,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  row: {flexDirection: 'row', justifyContent: 'space-between', gap: 16},
  rowLabel: {color: colors.secondary, fontSize: 14},
  rowValue: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  label: {color: colors.secondary, fontSize: 13, marginTop: 8},
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.onSurface,
    fontSize: 20,
    letterSpacing: 6,
  },
  hint: {color: colors.secondary, fontSize: 12},
  muted: {color: colors.secondary, fontSize: 14, textAlign: 'center'},
  error: {color: colors.danger, fontSize: 14},
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  buttonText: {color: colors.onPrimary, fontSize: 16, fontWeight: '600'},
  secondary: {paddingVertical: 14, alignItems: 'center'},
  secondaryText: {color: colors.danger, fontSize: 15},
  disabled: {opacity: 0.5},
  pressed: {opacity: 0.8},
});

export default ReviewScreen;
