import React from 'react';
import { Alert, Linking, StyleSheet, TouchableOpacity } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { Card } from './Card';
import { colors, spacing, typography } from '../theme/tokens';

export default function GlobalJobCard({ job }) {
  async function openJob() {
    try {
      await Linking.openURL(job.url);
    } catch {
      Alert.alert('Could not open website', 'Please try again later.');
    }
  }
  return (
    <Card>
      <Text style={typography.h3}>{job.title}</Text>
      <Text style={[typography.body, styles.detail]}>{job.company} · {job.location}</Text>
      {job.publishedAt ? <Text style={[typography.caption, styles.detail]}>Posted: {new Date(job.publishedAt).toLocaleDateString()}</Text> : null}
      {job.deadline ? <Text style={[typography.caption, styles.detail]}>Deadline: {new Date(job.deadline).toLocaleString()}</Text> : null}
      <TouchableOpacity onPress={openJob} accessibilityRole="link"><Text style={styles.link}>View official job ↗</Text></TouchableOpacity>
    </Card>
  );
}

const styles = StyleSheet.create({
  detail: { marginTop: spacing.xs },
  link: { color: colors.accentAlt, fontWeight: '700', marginTop: spacing.sm },
});
