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
import {
  colors,
  formatAmountInput,
  formatVND,
  parseAmountInput,
  useBridge,
  useBridgeQuery,
} from 'super-app-showcase-sdk';
import type {Contact} from 'super-app-showcase-sdk';
import type {TransferStackParamList} from '../navigation/MainNavigator';
import {errorMessage} from '../messages';

type Props = NativeStackScreenProps<TransferStackParamList, 'TransferForm'>;

const QUICK_AMOUNTS = [100_000, 500_000, 1_000_000];

const TransferFormScreen = ({navigation}: Props) => {
  // Everything goes through the bridge: the host checks this mini app's
  // capabilities on every call and owns the confirmation step.
  const bridge = useBridge();
  const summary = useBridgeQuery('account.getSummary');
  const contactsQuery = useBridgeQuery('contacts.list');
  const balance = summary.data?.balance;
  const contacts = contactsQuery.data ?? [];
  const [submitting, setSubmitting] = React.useState(false);

  const [selectedContact, setSelectedContact] = React.useState<Contact | null>(
    null,
  );
  const [accountNumber, setAccountNumber] = React.useState('');
  const [receiverName, setReceiverName] = React.useState('');
  const [amountText, setAmountText] = React.useState('');
  const [note, setNote] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const amount = parseAmountInput(amountText);
  const canSubmit =
    accountNumber.trim().length > 0 && amount > 0 && !submitting;

  const selectContact = (contact: Contact) => {
    setSelectedContact(contact);
    setAccountNumber(contact.accountNumber);
    setReceiverName(contact.name);
    setError(null);
  };

  const onChangeAccount = (text: string) => {
    setAccountNumber(text);
    // Typing a different account number un-selects the contact.
    if (selectedContact && text !== selectedContact.accountNumber) {
      setSelectedContact(null);
      setReceiverName('');
    }
    setError(null);
  };

  // The mini app only prepares the transfer. Review, OTP and confirmation
  // happen on the host's screen; we get back a filtered outcome.
  const onSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const {draftId} = await bridge.transfer.createDraft({
        toAccount: accountNumber,
        toName: receiverName || undefined,
        amount,
        note: note || undefined,
      });
      const outcome = await bridge.transfer.requestReview({draftId});
      if (outcome.status !== 'CANCELLED') {
        navigation.replace('TransferResult', {outcome});
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={100}>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        <View style={styles.balanceCard}>
          <Text style={styles.muted}>Số dư khả dụng</Text>
          <Text style={styles.balance}>
            {balance === undefined ? '…' : formatVND(balance)}
          </Text>
        </View>

        <Text style={styles.sectionTitle}>Người nhận gần đây</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.contacts}>
          {contacts.map(contact => {
            const selected = selectedContact?.id === contact.id;
            return (
              <Pressable
                key={contact.id}
                onPress={() => selectContact(contact)}
                style={[styles.contact, selected && styles.contactSelected]}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>
                    {contact.name.split(' ').pop()?.charAt(0)}
                  </Text>
                </View>
                <Text style={styles.contactName} numberOfLines={1}>
                  {contact.name}
                </Text>
                <Text style={styles.contactBank} numberOfLines={1}>
                  {contact.bankName}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <Text style={styles.label}>Số tài khoản</Text>
        <TextInput
          style={styles.input}
          value={accountNumber}
          onChangeText={onChangeAccount}
          placeholder="Nhập số tài khoản người nhận"
          placeholderTextColor={colors.secondary}
          keyboardType="number-pad"
        />

        <Text style={styles.label}>Tên người nhận</Text>
        <TextInput
          style={styles.input}
          value={receiverName}
          onChangeText={setReceiverName}
          placeholder="Tên người nhận (không bắt buộc)"
          placeholderTextColor={colors.secondary}
          autoCapitalize="characters"
        />

        <Text style={styles.label}>Số tiền (₫)</Text>
        <TextInput
          style={[styles.input, styles.amountInput]}
          value={amountText}
          onChangeText={text => {
            setAmountText(formatAmountInput(text));
            setError(null);
          }}
          placeholder="0"
          placeholderTextColor={colors.secondary}
          keyboardType="number-pad"
        />
        <View style={styles.quickRow}>
          {QUICK_AMOUNTS.map(value => (
            <Pressable
              key={value}
              style={({pressed}) => [
                styles.quickChip,
                pressed && styles.pressed,
              ]}
              onPress={() => {
                setAmountText(formatAmountInput(String(value)));
                setError(null);
              }}>
              <Text style={styles.quickText}>{formatVND(value)}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Nội dung</Text>
        <TextInput
          style={styles.input}
          value={note}
          onChangeText={setNote}
          placeholder="Nội dung chuyển khoản"
          placeholderTextColor={colors.secondary}
          maxLength={100}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={({pressed}) => [
            styles.button,
            !canSubmit && styles.buttonDisabled,
            pressed && styles.pressed,
          ]}
          disabled={!canSubmit}
          onPress={onSubmit}>
          {submitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>Tiếp tục</Text>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 48,
  },
  balanceCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  muted: {
    color: colors.secondary,
    fontSize: 13,
  },
  balance: {
    color: colors.onSurface,
    fontSize: 22,
    fontWeight: '700',
  },
  sectionTitle: {
    color: colors.onBackground,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 12,
  },
  contacts: {
    gap: 12,
  },
  contact: {
    width: 104,
    alignItems: 'center',
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.transparent,
    gap: 4,
  },
  contactSelected: {
    borderColor: colors.primary,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarText: {
    color: colors.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  contactName: {
    color: colors.onSurface,
    fontSize: 13,
    fontWeight: '500',
  },
  contactBank: {
    color: colors.secondary,
    fontSize: 11,
  },
  label: {
    color: colors.secondary,
    fontSize: 13,
    marginTop: 16,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: colors.onSurface,
    fontSize: 16,
  },
  amountInput: {
    fontSize: 22,
    fontWeight: '700',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  quickChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.surfaceVariant,
    alignItems: 'center',
  },
  quickText: {
    color: colors.onSurface,
    fontSize: 13,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    marginTop: 16,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  pressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default TransferFormScreen;
