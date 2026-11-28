import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { SectionHeader } from '../components/Card';
import GlobalJobCard from '../components/GlobalJobCard';
import IndianCompanyCareers from '../components/IndianCompanyCareers';
import LabeledInput from '../components/LabeledInput';
import useGlobalJobs from '../services/useGlobalJobs';
import { COMPANIES } from '../services/globalJobs';
import { colors, spacing, typography } from '../theme/tokens';

export default function GlobalJobsScreen({ navigation }) {
  const { result, loading, error, refresh } = useGlobalJobs();
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('');
  const [visible, setVisible] = useState(25);
  useEffect(() => { setVisible(25); }, [search, location, result]);

  const query = search.trim().toLowerCase();
  const place = location.trim().toLowerCase();
  const jobs = (result?.jobs || []).filter((job) =>
    (!query || `${job.title} ${job.company}`.toLowerCase().includes(query)) &&
    (!place || job.location.toLowerCase().includes(place)));

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <SectionHeader title="Worldwide IT jobs" subtitle="Open roles from selected company career boards, updated when you refresh." />
      <Text style={typography.caption}>Sources: {COMPANIES.map((company) => company.name).join(', ')} · Greenhouse</Text>
      <IndianCompanyCareers />
      <LabeledInput value={search} onChangeText={setSearch} placeholder="Search role or company" accessibilityLabel="Search role or company" />
      <LabeledInput value={location} onChangeText={setLocation} placeholder="Search location or remote" accessibilityLabel="Search location or remote" />
      <View style={styles.actions}>
        <TouchableOpacity onPress={refresh} disabled={loading} accessibilityRole="button"><Text style={styles.link}>Refresh jobs</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('GlobalCalendar')} accessibilityRole="button"><Text style={styles.link}>IT job calendar</Text></TouchableOpacity>
      </View>
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
      {error ? <Text style={styles.error}>Could not load worldwide jobs. Check your connection and try again.</Text> : null}
      {result?.unavailable.length ? <Text style={styles.error}>Some company boards could not be loaded: {result.unavailable.join(', ')}. Refresh to retry.</Text> : null}
      {result ? <Text style={[typography.caption, styles.count]}>{jobs.length} matching jobs · {new Date(result.loadedAt).toLocaleString()}</Text> : null}
      {!loading && result && !jobs.length && !error ? <Text style={typography.body}>No matching IT jobs found in the available company boards.</Text> : null}
      {jobs.slice(0, visible).map((job) => <GlobalJobCard key={job.id} job={job} />)}
      {visible < jobs.length ? <TouchableOpacity onPress={() => setVisible((count) => count + 25)} accessibilityRole="button"><Text style={styles.link}>Show more jobs</Text></TouchableOpacity> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', marginVertical: spacing.md, gap: spacing.sm },
  link: { color: colors.accentAlt, fontWeight: '700' }, error: { color: colors.danger, marginBottom: spacing.sm },
  count: { marginBottom: spacing.md },
});
