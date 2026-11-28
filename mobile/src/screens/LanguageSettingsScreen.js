import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { INDIAN_LANGUAGES, useLanguage } from '../context/LanguageContext';
import { Card, SectionHeader } from '../components/Card';
import { useAuth } from '../context/AuthContext';
import { colors, spacing, typography } from '../theme/tokens';

export default function LanguageSettingsScreen({ navigation }) {
  const { language, setLanguage } = useLanguage();
  const { user } = useAuth();

  async function selectLanguage(code) {
    await setLanguage(code);
    if (user) {
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.navigate('Main');
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backButton} onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Login')} accessibilityRole="button" accessibilityLabel="Go back">
        <Text style={styles.backText}>← Back</Text>
      </TouchableOpacity>
      <SectionHeader title="App language / भाषा" subtitle="Choose English or one of India's 22 scheduled languages. App text is translated and saved on this device." />
      <Card>
        <TouchableOpacity style={styles.row} onPress={() => selectLanguage('en')}>
          <View><Text style={typography.h3}>English</Text><Text style={typography.caption}>English</Text></View>
          <Text style={styles.check}>{language === 'en' ? '✓' : ''}</Text>
        </TouchableOpacity>
        {INDIAN_LANGUAGES.map((item) => (
          <TouchableOpacity key={item.code} style={styles.row} onPress={() => selectLanguage(item.code)}>
            <View><Text style={typography.h3}>{item.name}</Text><Text style={typography.caption}>{item.englishName}</Text></View>
            <Text style={styles.check}>{language === item.code ? '✓' : ''}</Text>
          </TouchableOpacity>
        ))}
      </Card>
      <Text style={styles.note}>Translations are generated with AI on first use and cached on this device. If translation is unavailable, English text remains visible. Names, resume text, job listings, and third-party websites stay in their original language.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, backButton: { alignSelf: 'flex-start', paddingVertical: spacing.sm, paddingHorizontal: spacing.md, marginBottom: spacing.sm, borderRadius: 8, backgroundColor: colors.surface }, backText: { color: colors.accentAlt, fontWeight: '700', fontSize: 15 }, row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm }, check: { color: colors.success, fontSize: 22, fontWeight: '800' }, note: { ...typography.caption, marginTop: spacing.md, lineHeight: 20 },
});
