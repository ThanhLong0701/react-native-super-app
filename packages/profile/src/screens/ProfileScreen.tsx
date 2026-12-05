import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  colors,
  formatVND,
  useBridge,
  useBridgeQuery,
} from 'super-app-showcase-sdk';

const InfoRow = ({label, value}: {label: string; value: string}) => (
  <View style={styles.row}>
    <Text style={styles.rowLabel}>{label}</Text>
    <Text style={styles.rowValue}>{value}</Text>
  </View>
);

const getInitials = (fullName: string) => {
  const parts = fullName.trim().split(/\s+/);
  const first = parts[0]?.charAt(0) ?? '';
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (first + last).toUpperCase();
};

const ProfileScreen = () => {
  // Account data and sign-out both go through the bridge; the host grants
  // Profile only `account:read`, `session:signout` and `navigation`.
  const bridge = useBridge();
  const summary = useBridgeQuery('account.getSummary');
  const [signingOut, setSigningOut] = React.useState(false);

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await bridge.session.signOut();
    } catch {
      // Signing out unmounts this mini app and revokes its handle, so the
      // pending call is rejected — expected.
    }
  };

  if (!summary.data) {
    return (
      <View style={styles.center}>
        {summary.status === 'error' ? (
          <Text style={styles.muted}>Không tải được thông tin tài khoản</Text>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} />
        )}
      </View>
    );
  }

  const user = summary.data;
  const balance = summary.data.balance;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(user.fullName)}</Text>
        </View>
        <Text style={styles.name}>{user.fullName}</Text>
        <Text style={styles.muted}>{user.email}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Thông tin cá nhân</Text>
        <InfoRow label="Họ và tên" value={user.fullName} />
        <InfoRow label="Email" value={user.email} />
        <InfoRow label="Số điện thoại" value={user.phone} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tài khoản thanh toán</Text>
        <InfoRow label="Ngân hàng" value={user.bankName} />
        <InfoRow label="Số tài khoản" value={user.accountNumber} />
        <InfoRow label="Số dư" value={formatVND(balance)} />
      </View>

      <Pressable
        style={({pressed}) => [
          styles.button,
          (pressed || signingOut) && styles.pressed,
        ]}
        disabled={signingOut}
        onPress={onSignOut}>
        <Text style={styles.buttonText}>Đăng xuất</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
    gap: 16,
  },
  header: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 16,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: colors.onPrimary,
    fontSize: 32,
    fontWeight: '700',
  },
  name: {
    color: colors.onBackground,
    fontSize: 22,
    fontWeight: '700',
  },
  muted: {
    color: colors.secondary,
    fontSize: 14,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 14,
  },
  cardTitle: {
    color: colors.onSurface,
    fontSize: 15,
    fontWeight: '600',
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
  button: {
    borderWidth: 1,
    borderColor: colors.danger,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: colors.danger,
    fontSize: 16,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.7,
  },
});

export default ProfileScreen;
