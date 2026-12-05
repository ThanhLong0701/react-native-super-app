import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {
  colors,
  formatDateTime,
  formatVND,
  useBridge,
} from 'super-app-showcase-sdk';
import type {TransferOutcome} from 'super-app-showcase-sdk';
import type {TransferStackParamList} from '../navigation/MainNavigator';
import {FAILURE_MESSAGES} from '../messages';

type Props = NativeStackScreenProps<TransferStackParamList, 'TransferResult'>;

const Row = ({label, value}: {label: string; value: string}) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{value}</Text>
  </View>
);

const Header = ({outcome}: {outcome: TransferOutcome}) => {
  switch (outcome.status) {
    case 'COMPLETED':
      return (
        <View style={styles.header}>
          <View style={[styles.icon, styles.iconSuccess]}>
            <Text style={styles.iconText}>✓</Text>
          </View>
          <Text style={styles.title}>Chuyển tiền thành công</Text>
          <Text style={styles.amount}>-{formatVND(outcome.amount)}</Text>
        </View>
      );
    case 'PENDING':
      return (
        <View style={styles.header}>
          <View style={[styles.icon, styles.iconPending]}>
            <Text style={styles.iconText}>…</Text>
          </View>
          <Text style={styles.title}>Giao dịch đang xử lý</Text>
          <Text style={styles.amount}>{formatVND(outcome.amount)}</Text>
          <Text style={styles.subtitle}>
            Chưa xác định được kết quả. Vui lòng kiểm tra lịch sử giao dịch
            trước khi chuyển lại.
          </Text>
        </View>
      );
    case 'FAILED':
      return (
        <View style={styles.header}>
          <View style={[styles.icon, styles.iconFailed]}>
            <Text style={styles.iconText}>✕</Text>
          </View>
          <Text style={styles.title}>Giao dịch không thành công</Text>
          <Text style={styles.subtitle}>
            {FAILURE_MESSAGES[outcome.failureCode]}
          </Text>
        </View>
      );
    case 'CANCELLED':
      return null;
  }
};

const TransferResultScreen = ({navigation, route}: Props) => {
  const {outcome} = route.params;
  const bridge = useBridge();

  return (
    <View style={styles.container}>
      <Header outcome={outcome} />

      {outcome.status === 'COMPLETED' ? (
        <View style={styles.card}>
          <Row label="Người nhận" value={outcome.counterpartyName} />
          <Row label="Số tài khoản" value={outcome.counterpartyAccount} />
          <Row label="Nội dung" value={outcome.note} />
          <Row label="Thời gian" value={formatDateTime(outcome.completedAt)} />
          <Row label="Mã giao dịch" value={outcome.transactionRef} />
        </View>
      ) : null}

      <View style={styles.actions}>
        <Pressable
          style={({pressed}) => [styles.button, pressed && styles.pressed]}
          // Back to the host's Dashboard — only via the catalog method.
          onPress={() => bridge.navigation.goHome().catch(() => {})}>
          <Text style={styles.buttonText}>Về trang chủ</Text>
        </Pressable>
        <Pressable
          style={({pressed}) => [styles.secondary, pressed && styles.pressed]}
          onPress={() => navigation.replace('TransferForm')}>
          <Text style={styles.secondaryText}>Thực hiện giao dịch khác</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    paddingTop: 32,
    gap: 24,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  iconSuccess: {backgroundColor: colors.success},
  iconPending: {backgroundColor: colors.surfaceVariant},
  iconFailed: {backgroundColor: colors.danger},
  iconText: {
    color: colors.onPrimary,
    fontSize: 36,
    fontWeight: '700',
  },
  title: {
    color: colors.onBackground,
    fontSize: 20,
    fontWeight: '600',
  },
  subtitle: {
    color: colors.secondary,
    fontSize: 14,
    textAlign: 'center',
  },
  amount: {
    color: colors.onBackground,
    fontSize: 28,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 16,
  },
  rowLabel: {
    color: colors.secondary,
    fontSize: 14,
  },
  rowValue: {
    color: colors.onSurface,
    fontSize: 14,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  actions: {
    gap: 12,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  secondary: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  secondaryText: {
    color: colors.primary,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.8,
  },
});

export default TransferResultScreen;
