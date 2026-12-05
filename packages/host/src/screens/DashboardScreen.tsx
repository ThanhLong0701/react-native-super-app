import React from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import {MaterialDesignIcons as Icon} from '@react-native-vector-icons/material-design-icons/static';
import {formatDateTime, formatVND} from 'super-app-showcase-sdk';
import type {Transaction} from 'super-app-showcase-sdk';
import DevPanel from '../components/DevPanel';
import {openMiniApp} from '../miniapps/launcher';
import type {MainStackParamList} from '../navigation/MainNavigator';
import {useAccount} from '../state/accountStore';
import {colors} from '../theme';

type Props = NativeStackScreenProps<MainStackParamList, 'Dashboard'>;

const RECENT_COUNT = 5;

const ActionButton = ({
  icon,
  label,
  onPress,
  testID,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  onPress: () => void;
  testID: string;
}) => (
  <Pressable
    style={({pressed}) => [styles.action, pressed && styles.pressed]}
    onPress={onPress}
    testID={testID}>
    <View style={styles.actionIcon}>
      <Icon name={icon} size={28} color={colors.primary} />
    </View>
    <Text style={styles.actionLabel}>{label}</Text>
  </Pressable>
);

const TransactionRow = ({tx}: {tx: Transaction}) => {
  const isIn = tx.direction === 'in';
  return (
    <View style={styles.txRow}>
      <View style={[styles.txIcon, isIn ? styles.txIconIn : styles.txIconOut]}>
        <Icon
          name={isIn ? 'arrow-bottom-left' : 'arrow-top-right'}
          size={18}
          color={isIn ? colors.success : colors.danger}
        />
      </View>
      <View style={styles.txBody}>
        <Text style={styles.txName} numberOfLines={1}>
          {tx.counterpartyName}
        </Text>
        <Text style={styles.txMeta} numberOfLines={1}>
          {tx.note} · {formatDateTime(tx.createdAt)}
        </Text>
      </View>
      <Text style={[styles.txAmount, isIn ? styles.txIn : styles.txOut]}>
        {isIn ? '+' : '-'}
        {formatVND(tx.amount)}
      </Text>
    </View>
  );
};

const DashboardScreen = ({navigation}: Props) => {
  // The host's own view of account data. A transfer confirmed on the host's
  // review screen updates the backend, and this re-renders.
  const user = useAccount(s => s.user);
  const balance = useAccount(s => s.balance);
  const transactions = useAccount(s => s.transactions);
  const open = (id: 'transfer' | 'profile') =>
    openMiniApp(id, route => navigation.navigate(route));
  const [balanceHidden, setBalanceHidden] = React.useState(false);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.greeting}>Xin chào,</Text>
      <Text style={styles.name}>{user.fullName}</Text>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Số dư tài khoản</Text>
        <View style={styles.balanceRow}>
          <Text style={styles.balance} testID="dashboard-balance">
            {balanceHidden ? '••••••••' : formatVND(balance)}
          </Text>
          <Pressable
            hitSlop={12}
            onPress={() => setBalanceHidden(hidden => !hidden)}>
            <Icon
              name={balanceHidden ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color={colors.onPrimary}
            />
          </Pressable>
        </View>
        <Text style={styles.account}>
          {user.bankName} · {user.accountNumber}
        </Text>
      </View>

      <View style={styles.actions}>
        <ActionButton
          icon="bank-transfer"
          label="Chuyển tiền"
          onPress={() => open('transfer')}
          testID="dashboard-transfer-button"
        />
        <ActionButton
          icon="account-circle-outline"
          label="Hồ sơ"
          onPress={() => open('profile')}
          testID="dashboard-profile-button"
        />
      </View>

      <Text style={styles.sectionTitle}>Giao dịch gần đây</Text>
      <View style={styles.txCard}>
        {transactions.length === 0 ? (
          <Text style={styles.empty}>Chưa có giao dịch</Text>
        ) : (
          transactions
            .slice(0, RECENT_COUNT)
            .map(tx => <TransactionRow key={tx.id} tx={tx} />)
        )}
      </View>

      {__DEV__ ? <DevPanel /> : null}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  greeting: {
    color: colors.secondary,
    fontSize: 15,
  },
  name: {
    color: colors.onBackground,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
  },
  balanceCard: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  balanceLabel: {
    color: colors.onPrimary,
    opacity: 0.85,
    fontSize: 14,
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  balance: {
    color: colors.onPrimary,
    fontSize: 30,
    fontWeight: '700',
  },
  account: {
    color: colors.onPrimary,
    opacity: 0.85,
    fontSize: 13,
    marginTop: 4,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  action: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingVertical: 20,
    alignItems: 'center',
    gap: 10,
  },
  actionIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
  sectionTitle: {
    color: colors.onBackground,
    fontSize: 17,
    fontWeight: '600',
    marginTop: 28,
    marginBottom: 12,
  },
  txCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  txIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txIconIn: {
    backgroundColor: 'rgba(46, 204, 113, 0.15)',
  },
  txIconOut: {
    backgroundColor: 'rgba(231, 76, 60, 0.15)',
  },
  txBody: {
    flex: 1,
    gap: 2,
  },
  txName: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: '500',
  },
  txMeta: {
    color: colors.secondary,
    fontSize: 12,
  },
  txAmount: {
    fontSize: 15,
    fontWeight: '600',
  },
  txIn: {
    color: colors.success,
  },
  txOut: {
    color: colors.onSurface,
  },
  empty: {
    color: colors.secondary,
    textAlign: 'center',
    paddingVertical: 24,
  },
});

export default DashboardScreen;
