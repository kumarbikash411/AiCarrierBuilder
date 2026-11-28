import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import { Card, SectionHeader } from '../components/Card';
import CalendarGrid from '../components/CalendarGrid';
import GlobalJobCard from '../components/GlobalJobCard';
import IndianCompanyCareers from '../components/IndianCompanyCareers';
import useGlobalJobs from '../services/useGlobalJobs';
import { matchesJobCountry } from '../services/globalJobs';
import { globalJobDeadlines, globalJobOpenings, localDateKey } from '../utils/jobCalendar';
import { colors, radius, spacing, typography } from '../theme/tokens';

const COUNTRIES = ['All', 'India', 'US', 'UK'];

export default function GlobalJobCalendarScreen({ navigation }) {
  const { result, loading, error, refresh } = useGlobalJobs();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => localDateKey(new Date()));
  const [country, setCountry] = useState('All');
  const [view, setView] = useState('Openings');
  const [visible, setVisible] = useState(20);
  useEffect(() => { setVisible(20); }, [selected, country, view, result]);
  const jobs = (result?.jobs || []).filter((job) => matchesJobCountry(job.location, country));
  const entries = view === 'Openings' ? globalJobOpenings(jobs) : globalJobDeadlines(jobs);
  const dates = new Set(entries.map((job) => job.date));
  const selectedJobs = entries.filter((job) => job.date === selected);
  const highlights = view === 'Openings'
    ? entries.filter((job) => Date.parse(job.publishedAt) <= Date.now()).slice(-5).reverse()
    : entries.filter((job) => Date.parse(job.deadline) >= Date.now()).slice(0, 5);

  function moveMonth(offset) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next);
    setSelected(localDateKey(next));
  }

  function selectJobDate(job) {
    const date = new Date(view === 'Openings' ? job.publishedAt : job.deadline);
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setSelected(localDateKey(date));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="IT job calendar" subtitle="See posting dates and published deadlines from selected company boards." />
      <Text style={[typography.caption, styles.note]}>Dates use your local time. Country filters use listing locations and may miss unspecified or ambiguous locations. Verify details on the official job page.</Text>
      <View style={styles.actions}>
        <TouchableOpacity onPress={refresh} disabled={loading} accessibilityRole="button"><Text style={styles.link}>Refresh jobs</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('GlobalJobs')} accessibilityRole="button"><Text style={styles.link}>Browse worldwide IT jobs</Text></TouchableOpacity>
      </View>
      <IndianCompanyCareers />
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
      {error ? <Text style={styles.error}>Could not load worldwide jobs. Check your connection and try again.</Text> : null}
      {result?.unavailable.length ? <Text style={styles.error}>Some company boards could not be loaded: {result.unavailable.join(', ')}. Refresh to retry.</Text> : null}
      <Text style={typography.label}>LOCATION</Text>
      <View style={styles.filters}>
        {COUNTRIES.map((item) => (
          <TouchableOpacity key={item} style={[styles.chip, country === item && styles.active]} onPress={() => setCountry(item)} accessibilityRole="button" accessibilityState={{ selected: country === item }}>
            <Text style={typography.body}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.filters}>
        {['Openings', 'Deadlines'].map((item) => (
          <TouchableOpacity key={item} style={[styles.chip, view === item && styles.active]} onPress={() => setView(item)} accessibilityRole="button" accessibilityState={{ selected: view === item }}>
            <Text style={typography.body}>{item}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {view === 'Deadlines' ? <Text style={[typography.caption, styles.note]}>Most companies do not publish a deadline; only explicit deadlines are shown.</Text> : null}
      <Card>
        <CalendarGrid month={month} selected={selected} dates={dates} onSelect={setSelected} onMoveMonth={moveMonth} />
        <Text style={[typography.h3, styles.selected]}>{selected}</Text>
        {!loading && result && !selectedJobs.length ? <Text style={typography.caption}>{view === 'Openings' ? 'No matching jobs were posted on this day.' : 'No published IT job deadlines on this day.'}</Text> : null}
      </Card>
      {selectedJobs.slice(0, visible).map((job) => <GlobalJobCard key={job.id} job={job} />)}
      {visible < selectedJobs.length ? <TouchableOpacity onPress={() => setVisible((count) => count + 20)} accessibilityRole="button"><Text style={[styles.link, styles.note]}>Show more jobs</Text></TouchableOpacity> : null}
      {!loading && result && view === 'Deadlines' && !entries.length ? <Text style={[typography.body, styles.note]}>No explicit deadlines are currently available from these boards. Browse all jobs instead.</Text> : null}
      {highlights.length ? <Text style={[typography.h3, styles.note]}>{view === 'Openings' ? 'Recently posted jobs' : 'Upcoming deadlines'}</Text> : null}
      {highlights.map((job) => (
        <TouchableOpacity key={job.id} onPress={() => selectJobDate(job)} style={styles.upcoming} accessibilityRole="button">
          <Text style={typography.body}>{job.title} · {job.company}</Text>
          <Text style={typography.caption}>{new Date(view === 'Openings' ? job.publishedAt : job.deadline).toLocaleString()}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 },
  note: { marginBottom: spacing.md }, actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.md },
  link: { color: colors.accentAlt, fontWeight: '700' }, error: { color: colors.danger, marginBottom: spacing.sm },
  selected: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.md, paddingTop: spacing.md, marginBottom: spacing.sm },
  upcoming: { borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.sm },
  chip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 12 },
  active: { backgroundColor: colors.accent, borderColor: colors.accent },
});
