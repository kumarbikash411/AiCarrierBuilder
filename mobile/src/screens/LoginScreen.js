import React, { useState } from 'react';
import { Image, ScrollView, View, TouchableOpacity, StyleSheet, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import LabeledInput from '../components/LabeledInput';
import { colors, spacing, radius, typography } from '../theme/tokens';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleLogin() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      return Alert.alert('Enter your email and password');
    }
    setBusy(true);
    try {
      await login(email, password);
    } catch (err) {
      Alert.alert(
        'Login failed', (err.code === 'AUTH_STORAGE_ERROR' ? err.message : null) || err.response?.data?.error ||
          (err.request ? 'Could not reach the server. Check your internet connection or contact the app developer.' : 'Please try again')
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brand}>
          <Image source={require('../../assets/icon.png')} style={styles.brandIcon} accessibilityIgnoresInvertColors />
          <Text style={styles.logo}>AiCarrierBuilder</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('LanguageSettings')}><Text style={styles.forgotLink}>🌐 Choose app language / भाषा चुनें</Text></TouchableOpacity>
        <Text style={[typography.body, { color: colors.textSecondary, marginBottom: spacing.xl }]}>
          Build a sharp resume, faster, with AI doing the heavy lifting.
        </Text>

        <LabeledInput
          label="Email"
          placeholder="you@example.com"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <LabeledInput label="Password" placeholder="••••••••" secureTextEntry value={password} onChangeText={setPassword} />

        <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={busy}>
          <Text style={styles.buttonText}>{busy ? 'Logging in…' : 'Log In'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <Text style={styles.link}>New here? Create an account</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('PublicResumeScore')}>
          <Text style={styles.freeLink}>Check my resume score for free</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('ForgotPassword')}>
          <Text style={styles.forgotLink}>Forgot password?</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg }, brand: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.xs }, brandIcon: { width: 58, height: 58, borderRadius: 14, marginRight: spacing.md }, logo: { flexShrink: 1, fontSize: 26, fontWeight: '800', color: colors.textPrimary }, button: {
    backgroundColor: colors.accent, borderRadius: radius.md, padding: 16, marginTop: spacing.sm, }, buttonText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, link: { color: colors.accentAlt, textAlign: 'center', marginTop: spacing.lg }, freeLink: { color: colors.success, textAlign: 'center', marginTop: spacing.md, fontWeight: '700' }, forgotLink: { color: colors.accentAlt, textAlign: 'center', marginTop: spacing.md, textDecorationLine: 'underline' },
});
