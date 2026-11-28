import React, { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { LocalizedText as Text } from '../context/LanguageContext';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import CalendarGrid from '../components/CalendarGrid';
import { colors, radius, spacing, typography } from '../theme/tokens';
import { buildCalendarEvents, localDateKey, validateCalendarRecords } from '../utils/jobCalendar';

export default function JobCalendarScreen({ navigation }) {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(() => localDateKey(new Date()));
  const [events, setEvents] = useState([]);
  const [errors, setErrors] = useState([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(useCallback(() => {
    let active = true;
    async function load() {
      setLoading(true);
      const [applications, exams] = await Promise.allSettled([
        api.get('/applications').then(({ data }) => validateCalendarRecords(data)),
        AsyncStorage.getItem('trackedExamAlerts').then((value) => {
          const parsed = value ? JSON.parse(value) : [];
          return validateCalendarRecords(parsed);
        }),
      ]);
      if (!active) return;
      const failures = [];
      if (applications.status === 'rejected') failures.push('Could not load application follow-ups.');
      if (exams.status === 'rejected') failures.push('Could not load saved exam deadlines.');
      setErrors(failures);
      setEvents(buildCalendarEvents(applications.status === 'fulfilled' ? applications.value : [], exams.status === 'fulfilled' ? exams.value : []));
      setLoading(false);
    }
    load();
    return () => { active = false; };
  }, []));

  const dayEvents = events.filter((event) => event.date === selected);
  const daysWithEvents = new Set(events.map((event) => event.date));

  function moveMonth(offset) {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    setMonth(next);
    setSelected(localDateKey(next));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="Job calendar" subtitle="Your saved application follow-ups and exam deadlines." />
      <Card>
        <CalendarGrid month={month} selected={selected} dates={daysWithEvents} onSelect={setSelected} onMoveMonth={moveMonth} />
        {loading ? <ActivityIndicator color={colors.accent} /> : (
          <View style={styles.events}>
            <Text style={typography.h3}>{selected}</Text>
            {errors.map((error) => <Text key={error} style={styles.error}>{error}</Text>)}
            {dayEvents.length ? dayEvents.map((event) => (
              <View key={event.id} style={styles.event}>
                <Text style={typography.h3}>{event.title}</Text>
                <Text style={typography.caption}>{event.type === 'follow-up' ? 'Application follow-up' : 'Exam deadline'}{event.detail ? ` · ${event.detail}` : ''}</Text>
              </View>
            )) : !errors.length ? <Text style={[typography.caption, { marginTop: 8 }]}>No saved dates on this day.</Text> : null}
          </View>
        )}
      </Card>
      <Text style={[typography.caption, { marginBottom: spacing.md }]}>Exam deadlines are saved on this device. Dates are entered by you; verify them on the official notice.</Text>
      <TouchableOpacity style={styles.link} onPress={() => navigation.navigate('Jobs')}><Text style={styles.linkText}>Manage application follow-ups</Text></TouchableOpacity>
      <TouchableOpacity style={styles.link} onPress={() => navigation.navigate('GovtPrep')}><Text style={styles.linkText}>Manage exam deadlines</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 },
  events: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.md },
  event: { paddingTop: spacing.md }, error: { color: colors.danger, marginTop: 8 },
  link: { borderColor: colors.border, borderWidth: 1, borderRadius: radius.sm, padding: spacing.md, marginBottom: spacing.sm },
  linkText: { color: colors.accentAlt, fontWeight: '700' },
});
