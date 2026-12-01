import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {colors, formatDateTime, formatVND} from 'super-app-showcase-sdk';
import type {TransferStackParamList} from '../navigation/MainNavigator';

type Props = NativeStackScreenProps<TransferStackParamList, 'TransferSuccess'>;

const Row = ({label, value}: {label: string; value: string}) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{value}</Text>
  </View>
);

const TransferSuccessScreen = ({navigation, route}: Props) => {
  const {transaction} = route.params;

  const goHome = () => {
    // Inside the host, the parent navigator is the host stack — going back
    // there returns to the Dashboard. Standalone, there is no parent.
    const parent = navigation.getParent();
    if (parent?.canGoBack()) {
      parent.goBack();
    } else {
      navigation.replace('TransferForm');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.icon}>
          <Text style={styles.iconText}>✓</Text>
        </View>
        <Text style={styles.title}>Chuyển tiền thành công</Text>
        <Text style={styles.amount}>-{formatVND(transaction.amount)}</Text>
      </View>

      <View style={styles.card}>
        <Row label="Người nhận" value={transaction.counterpartyName} />
        <Row label="Số tài khoản" value={transaction.counterpartyAccount} />
        <Row label="Nội dung" value={transaction.note} />
        <Row label="Thời gian" value={formatDateTime(transaction.createdAt)} />
        <Row label="Mã giao dịch" value={transaction.id} />
      </View>

      <View style={styles.actions}>
        <Pressable
          style={({pressed}) => [styles.button, pressed && styles.pressed]}
          onPress={goHome}>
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
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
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

export default TransferSuccessScreen;
