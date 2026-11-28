import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import * as DocumentPicker from 'expo-document-picker';
import axios from 'axios';
import Constants from 'expo-constants';
import { Card, SectionHeader } from '../components/Card';
import { colors, radius, spacing, typography } from '../theme/tokens';

const apiBaseUrl =
  Constants.expoConfig?.extra?.apiBaseUrl ||
  Constants.manifest?.extra?.apiBaseUrl;

export default function PublicResumeScoreScreen({ navigation }) {
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);

  async function scoreResume() {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], copyToCacheDirectory: true, });
    if (picked.canceled) return;

    const file = picked.assets[0];
    if (file.size && file.size > 10 * 1024 * 1024) {
      return Alert.alert('File too large', 'Choose a resume smaller than 10 MB.');
    }

    const form = new FormData();
    form.append('file', {
      uri: file.uri, name: file.name, type: file.mimeType || (file.name.toLowerCase().endsWith('.pdf')
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), });

    setImporting(true);
    setResult(null);
    try {
      const response = await axios.post(
        `${apiBaseUrl?.replace(/\/$/, '')}/resumes/public-import`, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }
      );
      setResult(response.data);
    } catch (error) {
      Alert.alert(
        'Could not score resume', error.response?.data?.error || 'Check your connection and try again.'
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Free ATS Resume Score</Text>
      <Text style={[typography.body, styles.subtitle]}>
        Upload a PDF or DOCX resume. No signup required.
      </Text>

      <View style={styles.authActions}>
        <TouchableOpacity
          style={[styles.authButton, styles.loginButton]}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.loginText}>Log In</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.authButton, styles.registerButton]}
          onPress={() => navigation.navigate('Register')}
        >
          <Text style={styles.registerText}>Create Account</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.uploadButton} onPress={scoreResume} disabled={importing}>
        {importing
          ? <ActivityIndicator color={colors.white} />
          : <Text style={styles.uploadText}>Upload & get my score</Text>}
      </TouchableOpacity>
      <Text style={[typography.caption, styles.limit]}>
        PDF or DOCX, up to 10 MB. Scanned image PDFs are not supported.
      </Text>

      {result && (
        <Card>
          <View style={styles.scoreRow}>
            <Text style={styles.score}>{result.score}</Text>
            <Text style={typography.caption}>/ 100 ATS score</Text>
          </View>
          <Text style={[typography.body, styles.summary]}>{result.scoreSummary}</Text>
          {result.topFixes?.length > 0 && (
            <View style={styles.fixBox}>
              <Text style={typography.label}>TOP 5 FIXES</Text>
              {result.topFixes.map((fix, index) => (
                <Text key={`${index}-${fix}`} style={[typography.body, styles.fix]}>
                  {index + 1}. {fix}
                </Text>
              ))}
            </View>
          )}
          <TouchableOpacity style={styles.unlockButton} onPress={() => navigation.navigate('Register')}>
            <Text style={styles.unlockText}>Sign up to unlock editing and unlimited AI help</Text>
          </TouchableOpacity>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, subtitle: { color: colors.textSecondary, marginTop: 6, marginBottom: spacing.lg }, authActions: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg }, authButton: { flex: 1, borderRadius: radius.md, padding: 14 }, loginButton: { borderWidth: 1, borderColor: colors.accent }, registerButton: { backgroundColor: colors.accent }, loginText: { color: colors.accent, textAlign: 'center', fontWeight: '700' }, registerText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, uploadButton: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 16 }, uploadText: { color: colors.white, textAlign: 'center', fontWeight: '700', fontSize: 15 }, limit: { textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.lg }, scoreRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: spacing.sm }, score: { color: colors.accentAlt, fontSize: 54, fontWeight: '800' }, summary: { color: colors.textSecondary }, fixBox: { marginTop: spacing.lg }, fix: { marginTop: 8, color: colors.textPrimary }, unlockButton: { marginTop: spacing.lg, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.md, padding: 13 }, unlockText: { color: colors.accent, textAlign: 'center', fontWeight: '700' },
});
