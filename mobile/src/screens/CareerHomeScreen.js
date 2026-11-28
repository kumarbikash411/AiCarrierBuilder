import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import { colors, radius, spacing, typography } from '../theme/tokens';

const todayKey = () => new Date().toLocaleDateString('en-CA');

export default function CareerHomeScreen({ navigation }) {
  const { user, deleteAccount, logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [completed, setCompleted] = useState({});
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [apps, resumeList, savedPlan] = await Promise.all([
        api.get('/applications'), api.get('/resumes'), AsyncStorage.getItem(`dailyCareerPlan:${todayKey()}`), ]);
      setApplications(apps.data);
      setResumes(resumeList.data);
      setCompleted(savedPlan ? JSON.parse(savedPlan) : {});
    } catch {
      setApplications([]);
      setResumes([]);
    } finally { setLoading(false); }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const due = applications.find((application) => application.followUpAt && new Date(application.followUpAt) <= new Date());
  const tasks = [
    resumes.length === 0
      ? { id: 'resume', title: 'Create your first resume', detail: 'Start with your experience and let AI help polish it.', screen: 'Resumes', action: 'Build resume' }
      : { id: 'resume', title: 'Improve one resume section', detail: 'Add a measurable achievement or tailor your summary.', screen: 'Resumes', action: 'Open resumes' }, due
      ? { id: 'followup', title: `Follow up with ${due.company}`, detail: `Check in about ${due.role}.`, screen: 'Jobs', action: 'Open tracker' }
      : { id: 'job', title: 'Move one application forward', detail: 'Find a suitable role and save it to your tracker.', screen: 'Jobs', action: 'Find a job' }, { id: 'interview', title: 'Practise one interview answer', detail: 'Choose your target role and company for focused practice.', screen: 'MockInterview', action: 'Practise now' }, { id: 'quiz', title: 'Complete today’s 5 question quiz', detail: 'Build a short daily learning habit.', screen: 'DailyQuiz', action: 'Start quiz' }, ];

  async function toggleTask(id) {
    const next = { ...completed, [id]: !completed[id] };
    setCompleted(next);
    await AsyncStorage.setItem(`dailyCareerPlan:${todayKey()}`, JSON.stringify(next));
  }

  async function performDeleteAccount() {
    setDeleting(true);
    try {
      await deleteAccount();
    } catch (error) {
      const message = error.response?.data?.error || 'Check your connection and try again.';
      if (Platform.OS === 'web') globalThis.alert(`Could not delete account\n\n${message}`);
      else Alert.alert('Could not delete account', message);
      setDeleting(false);
    }
  }

  function confirmDeleteAccount() {
    const message = 'This permanently deletes your account, resumes, saved applications and rewards. Career plans, exam data and reminders saved on this device will also be removed, including data shared by accounts on this device. This cannot be undone.';
    if (Platform.OS === 'web') {
      if (globalThis.confirm(`Delete account?\n\n${message}`)) performDeleteAccount();
      return;
    }
    Alert.alert(
      'Delete account?',
      message,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete account', style: 'destructive', onPress: performDeleteAccount },
      ]
    );
  }

  async function handleLogout() {
    try {
      await logout();
    } catch (error) {
      const message = error.message || 'Please try again.';
      if (Platform.OS === 'web') globalThis.alert(`Could not log out\n\n${message}`);
      else Alert.alert('Could not log out', message);
    }
  }

  const activeCount = applications.filter((item) => ['APPLIED', 'INTERVIEWING'].includes(item.status)).length;
  const progress = tasks.length ? Math.round((tasks.filter((task) => completed[task.id]).length / tasks.length) * 100) : 0;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={typography.h1}>Hi{user?.name ? `, ${user.name.split(' ')[0]}` : ''} 👋</Text>
      <Text style={[typography.body, styles.subtitle]}>A few focused steps can move your job search forward.</Text>
      <TouchableOpacity style={styles.languageButton} onPress={() => navigation.navigate('LanguageSettings')}>
        <Text style={styles.languageButtonText}>🌐 Choose app language / भाषा चुनें</Text>
      </TouchableOpacity>

      <View style={styles.stats}>
        <Card style={styles.stat}><Text style={styles.statNumber}>{resumes.length}</Text><Text style={typography.caption}>Resumes</Text></Card>
        <Card style={styles.stat}><Text style={styles.statNumber}>{applications.length}</Text><Text style={typography.caption}>Tracked jobs</Text></Card>
        <Card style={styles.stat}><Text style={styles.statNumber}>{activeCount}</Text><Text style={typography.caption}>In progress</Text></Card>
      </View>

      <Card>
        <SectionHeader title="Your plan for today" subtitle={`${progress}% complete · saved on this device`} />
        {loading ? <ActivityIndicator color={colors.accent} /> : tasks.map((task) => (
          <View key={task.id} style={styles.task}>
            <TouchableOpacity style={styles.taskCopy} onPress={() => navigation.navigate(task.screen)}>
              <Text style={[typography.h3, completed[task.id] && styles.done]}>{completed[task.id] ? '✓ ' : ''}{task.title}</Text>
              <Text style={[typography.caption, { marginTop: 4 }]}>{task.detail}</Text>
              <Text style={styles.openAction}>{task.action} →</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => toggleTask(task.id)} style={styles.check} accessibilityLabel={completed[task.id] ? 'Mark task incomplete' : 'Mark task complete'}>
              <Text style={styles.checkText}>{completed[task.id] ? '✓' : '○'}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </Card>

      <Card>
        <SectionHeader title="Choose a preparation path" subtitle="Practise for a role, company, or competitive exam." />
        <View style={styles.quickLinks}>
          {[
            ['Company-wise IT prep', 'InterviewPrep'], ['Voice mock interview', 'MockInterview'], ['Bank & government exams', 'GovtPrep'], ['Job calendar', 'JobCalendar'], ['Job updates', 'JobUpdates'], ['Worldwide IT jobs', 'GlobalJobs'], ['Daily quiz', 'DailyQuiz'], ['Find & track jobs', 'Jobs'], ['Refer & earn', 'Rewards'], ].map(([label, screen]) => (
            <TouchableOpacity key={screen} style={styles.quickLink} onPress={() => navigation.navigate(screen)}>
              <Text style={styles.quickLinkText}>{label} →</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>
      <Card>
        <SectionHeader title="Account" subtitle="Permanently remove your account and its saved data." />
        <TouchableOpacity onPress={handleLogout} disabled={deleting} accessibilityRole="button">
          <Text style={{ color: colors.accentAlt, fontWeight: '700', paddingVertical: spacing.sm }}>Log out</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={confirmDeleteAccount} disabled={deleting} accessibilityRole="button">
          <Text style={{ color: colors.danger, fontWeight: '700', paddingVertical: spacing.sm }}>
            {deleting ? 'Deleting account...' : 'Delete account'}
          </Text>
        </TouchableOpacity>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, subtitle: { color: colors.textSecondary, marginTop: 5, marginBottom: spacing.md }, languageButton: { alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 12, marginBottom: spacing.md }, languageButtonText: { color: colors.accentAlt, fontWeight: '700' }, stats: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }, stat: { flex: 1, alignItems: 'center', padding: spacing.sm }, statNumber: { color: colors.accentAlt, fontSize: 24, fontWeight: '800' }, task: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }, taskCopy: { flex: 1 }, done: { color: colors.success }, openAction: { color: colors.accentAlt, fontWeight: '700', marginTop: 8 }, check: { padding: 8 }, checkText: { color: colors.success, fontSize: 25, fontWeight: '800' }, quickLinks: { gap: spacing.sm }, quickLink: { borderRadius: radius.sm, borderColor: colors.border, borderWidth: 1, padding: spacing.md }, quickLinkText: { color: colors.accentAlt, fontWeight: '700' },
});
