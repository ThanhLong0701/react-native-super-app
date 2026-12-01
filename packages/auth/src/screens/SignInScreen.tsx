import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {colors, useAuth} from 'super-app-showcase-sdk';
import {DEMO_PASSWORD, DEMO_USERNAME} from '../providers/AuthProvider';

const SignInScreen = () => {
  const {signIn} = useAuth();
  const [username, setUsername] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const canSubmit = username.length > 0 && password.length > 0 && !submitting;

  const onSubmit = async () => {
    if (!canSubmit) {
      return;
    }
    setError(null);
    setSubmitting(true);
    const result = await signIn(username, password);
    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
    }
    // On success AuthProvider switches the host to the Dashboard and this
    // screen unmounts, so there is no state left to reset.
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <View style={styles.logo}>
          <Text style={styles.logoText}>DB</Text>
        </View>
        <Text style={styles.appName}>Demo Bank</Text>
        <Text style={styles.tagline}>Ngân hàng số trong tầm tay</Text>
      </View>

      <View style={styles.form}>
        <Text style={styles.label}>Tên đăng nhập</Text>
        <TextInput
          style={styles.input}
          value={username}
          onChangeText={text => {
            setUsername(text);
            setError(null);
          }}
          placeholder="Nhập tên đăng nhập"
          placeholderTextColor={colors.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          testID="username-input"
        />

        <Text style={styles.label}>Mật khẩu</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={text => {
            setPassword(text);
            setError(null);
          }}
          placeholder="Nhập mật khẩu"
          placeholderTextColor={colors.secondary}
          secureTextEntry
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          testID="password-input"
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Pressable
          style={({pressed}) => [
            styles.button,
            !canSubmit && styles.buttonDisabled,
            pressed && styles.buttonPressed,
          ]}
          disabled={!canSubmit}
          onPress={onSubmit}
          testID="sign-in-button">
          {submitting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.buttonText}>Đăng nhập</Text>
          )}
        </Pressable>

        <Text style={styles.hint}>
          Tài khoản demo: {DEMO_USERNAME} / {DEMO_PASSWORD}
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background,
    flex: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 40,
  },
  header: {
    alignItems: 'center',
    gap: 8,
  },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  logoText: {
    color: colors.onPrimary,
    fontSize: 28,
    fontWeight: '800',
  },
  appName: {
    color: colors.onBackground,
    fontSize: 28,
    fontWeight: '700',
  },
  tagline: {
    color: colors.secondary,
    fontSize: 15,
  },
  form: {
    gap: 8,
  },
  label: {
    color: colors.secondary,
    fontSize: 13,
    marginTop: 8,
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
  error: {
    color: colors.danger,
    fontSize: 14,
    marginTop: 4,
  },
  button: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: colors.onPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    color: colors.secondary,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 12,
  },
});

export default SignInScreen;
