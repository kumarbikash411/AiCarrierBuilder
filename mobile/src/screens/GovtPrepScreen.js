import React, { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Card, SectionHeader } from '../components/Card';
import LabeledInput from '../components/LabeledInput';
import { cancelReminder, scheduleReminder } from '../services/reminders';
import { colors, radius, spacing, typography } from '../theme/tokens';

const OFFICIAL_ALERTS = [
  { name: 'IBPS updates', url: 'https://www.ibps.in/index.php/crp-updates/' }, { name: 'SBI Careers', url: 'https://sbi.co.in/web/careers' }, { name: 'SSC notices', url: 'https://ssc.gov.in/' }, { name: 'UPSC recruitment', url: 'https://www.upsc.gov.in/recruitment/recruitment-advertisement' },
];

const APPLY_LINKS = [
  { name: 'Bank jobs (FreeJobAlert)', url: 'https://www.freejobalert.com/bank-jobs/' }, { name: 'Government jobs (FreeJobAlert)', url: 'https://www.freejobalert.com/government-jobs/' }, { name: 'Employment News', url: 'https://www.employmentnews.gov.in/' }, { name: 'National Career Service', url: 'https://www.ncs.gov.in/' }, { name: 'IBPS apply', url: 'https://www.ibps.in/' }, { name: 'SBI apply', url: 'https://sbi.co.in/web/careers/current-openings' },
];

const BANK_TOPICS = [
  ['Quantitative aptitude', 'Simplification, number series, percentage, ratio, averages, profit & loss, time-work, DI.'], ['Reasoning', 'Puzzles, seating arrangement, syllogism, inequalities, coding-decoding, data sufficiency.'], ['English language', 'Reading comprehension, cloze test, error spotting, vocabulary and para-jumbles.'], ['General / banking awareness', 'Current affairs, RBI, banking terms, financial awareness and static GK.'], ['Computer aptitude', 'Internet, operating systems, MS Office, networking and cyber-security basics.'],
];

const GOVT_TOPICS = [
  ['SSC exams', 'Reasoning, general awareness, quantitative aptitude and English; practise previous-year papers.'], ['UPSC foundation', 'Polity, history, geography, economics, environment, science-tech and current affairs.'], ['Daily routine', 'Study concepts, solve timed questions, analyse mistakes, then revise short notes.'],
];

function TopicList({ topics }) {
  return topics.map(([title, detail]) => (
    <View key={title} style={styles.topic}>
      <Text style={typography.h3}>{title}</Text>
      <Text style={[typography.caption, { marginTop: 4, lineHeight: 18 }]}>{detail}</Text>
    </View>
 ));
}

const ELIGIBILITY_EXAMS = [
  { name: 'SBI PO', minAge: 21, maxAge: 30, qualifications: ['graduate'], relaxation: true }, { name: 'SBI Clerk', minAge: 20, maxAge: 28, qualifications: ['graduate', '12th'], relaxation: true }, { name: 'IBPS PO', minAge: 20, maxAge: 30, qualifications: ['graduate'], relaxation: true }, { name: 'IBPS RRB', minAge: 18, maxAge: 30, qualifications: ['graduate', '12th'], relaxation: true }, { name: 'SSC CGL', minAge: 18, maxAge: 32, qualifications: ['graduate'], relaxation: true }, { name: 'RRB NTPC', minAge: 18, maxAge: 33, qualifications: ['graduate', '12th'], relaxation: true }, { name: 'UPSC Civil Services', minAge: 21, maxAge: 32, qualifications: ['graduate'], relaxation: true },
];

const PREP_PLANS = {
  'SBI PO - 90 days': [
    'Quantitative aptitude foundations', 'Reasoning puzzles and arrangements', 'English reading comprehension', 'Current affairs and banking awareness', 'Preliminary mock test', 'Speed and accuracy revision', 'Main exam descriptive practice', ], 'SSC CGL - 60 days': [
    'General intelligence and reasoning', 'Quantitative aptitude revision', 'English grammar and vocabulary', 'General studies foundation', 'Previous-year question practice', 'Full mock tests', ],
};

export default function GovtPrepScreen({ navigation }) {
  const [age, setAge] = useState('');
  const [qualification, setQualification] = useState('');
  const [category, setCategory] = useState('General');
  const [selectedPlan, setSelectedPlan] = useState('SBI PO - 90 days');
  const [completedTasks, setCompletedTasks] = useState({});
  const [savedAlerts, setSavedAlerts] = useState([]);
  const [examName, setExamName] = useState('');
  const [examDeadline, setExamDeadline] = useState('');
  const [examEligibility, setExamEligibility] = useState('');
  const [examStages, setExamStages] = useState('');
  const [examSource, setExamSource] = useState(OFFICIAL_ALERTS[0]);

  useEffect(() => {
    AsyncStorage.getItem(`prepProgress:${selectedPlan}`).then((value) => {
      setCompletedTasks(value ? JSON.parse(value) : {});
    });
  }, [selectedPlan]);

  useEffect(() => {
    AsyncStorage.getItem('trackedExamAlerts').then((value) => setSavedAlerts(value ? JSON.parse(value) : []));
  }, []);

  async function saveExamAlert() {
    if (examName.trim().length < 2) return Alert.alert('Enter the exam or vacancy name');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(examDeadline.trim())) return Alert.alert('Enter the last date as YYYY-MM-DD');
    const deadline = new Date(`${examDeadline.trim()}T09:00:00`);
    if (!Number.isFinite(deadline.getTime()) || deadline.toISOString().slice(0, 10) !== examDeadline.trim()) return Alert.alert('Check the deadline date');
    if (examEligibility.trim().length < 3) return Alert.alert('Add the eligibility from the official notice');
    const item = {
      id: `${Date.now()}`, name: examName.trim(), deadline: examDeadline.trim(), eligibility: examEligibility.trim(), stages: examStages.trim(), sourceName: examSource.name, sourceUrl: examSource.url, };
    const next = [item, ...savedAlerts];
    setSavedAlerts(next);
    await AsyncStorage.setItem('trackedExamAlerts', JSON.stringify(next));
    const reminderDate = new Date(deadline);
    reminderDate.setDate(reminderDate.getDate() - 1);
    reminderDate.setHours(9, 0, 0, 0);
    const notificationId = await scheduleReminder({
      title: `Application closes tomorrow: ${item.name}`, body: 'Review the official notice and submit before the deadline.', date: reminderDate, });
    if (notificationId) await AsyncStorage.setItem(`examReminder:${item.id}`, notificationId);
    setExamName(''); setExamDeadline(''); setExamEligibility(''); setExamStages('');
  }

  async function removeExamAlert(item) {
    const next = savedAlerts.filter((entry) => entry.id !== item.id);
    setSavedAlerts(next);
    await AsyncStorage.setItem('trackedExamAlerts', JSON.stringify(next));
    const key = `examReminder:${item.id}`;
    await cancelReminder(await AsyncStorage.getItem(key));
    await AsyncStorage.removeItem(key);
  }

  async function toggleTask(task) {
    const next = { ...completedTasks, [task]: !completedTasks[task] };
    setCompletedTasks(next);
    await AsyncStorage.setItem(`prepProgress:${selectedPlan}`, JSON.stringify(next));
  }

  function eligibleExams() {
    const parsedAge = Number(age);
    const normalizedQualification = qualification.trim().toLowerCase();
    if (!parsedAge || !normalizedQualification) return [];
    const categoryRelaxation = ['SC', 'ST'].includes(category) ? 5 : category === 'OBC' ? 3 : 0;
    return ELIGIBILITY_EXAMS.filter((exam) => {
      const ageMatches = parsedAge >= exam.minAge && parsedAge <= exam.maxAge + categoryRelaxation;
      const qualificationMatches = exam.qualifications.some((item) =>
        item === '12th'
          ? normalizedQualification.includes('12') || normalizedQualification.includes('graduate')
          : normalizedQualification.includes(item)
      );
      return ageMatches && qualificationMatches;
    });
  }

  async function openOfficialAlert(item) {
    try {
      await Linking.openURL(item.url);
    } catch {
      Alert.alert('Could not open website', 'Please try again later.');
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="Government & Bank Prep" subtitle="Prepare for competitive exams and check vacancies from official sources." />

      <Card>
        <SectionHeader title="Official vacancy alerts" subtitle="Always verify eligibility, dates and fees on the official notice before applying." />
        <View style={styles.alertGrid}>
          {OFFICIAL_ALERTS.map((item) => (
            <TouchableOpacity key={item.name} style={styles.alertButton} onPress={() => openOfficialAlert(item)}>
              <Text style={styles.alertText}>{item.name} ↗</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={[typography.caption, { marginTop: spacing.md }]}>These links open the latest official notice boards; the app does not collect application fees or represent an exam authority.</Text>
      </Card>

      <Card>
        <SectionHeader title="Track an exam or vacancy deadline" subtitle="Save details from an official notice. We’ll remind you one day before the last date when notifications are enabled." />
        <LabeledInput label="Exam or vacancy" value={examName} onChangeText={setExamName} placeholder="e.g. IBPS PO recruitment" />
        <LabeledInput label="Application last date" value={examDeadline} onChangeText={setExamDeadline} placeholder="YYYY-MM-DD" autoCapitalize="none" />
        <LabeledInput label="Eligibility from the notice" value={examEligibility} onChangeText={setExamEligibility} multiline placeholder="Age, qualification, category rules..." />
        <LabeledInput label="Selection stages (optional)" value={examStages} onChangeText={setExamStages} placeholder="Prelims, Mains, Interview" />
        <Text style={[typography.label, { marginBottom: 8 }]}>OFFICIAL NOTICE SOURCE</Text>
        <View style={styles.alertGrid}>
          {OFFICIAL_ALERTS.map((item) => (
            <TouchableOpacity key={item.name} style={[styles.alertButton, examSource.name === item.name && styles.selectedAlert]} onPress={() => setExamSource(item)}>
              <Text style={styles.alertText}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveExamAlert}><Text style={styles.primaryText}>Save deadline reminder</Text></TouchableOpacity>
        {savedAlerts.map((item) => (
          <View key={item.id} style={styles.savedAlert}>
            <Text style={typography.h3}>{item.name}</Text>
            <Text style={[typography.caption, { marginTop: 4 }]}>Last date: {item.deadline}</Text>
            <Text style={[typography.caption, { marginTop: 4 }]}>Eligibility: {item.eligibility}</Text>
            {item.stages ? <Text style={[typography.caption, { marginTop: 4 }]}>Stages: {item.stages}</Text> : null}
            <View style={styles.alertGrid}>
              <TouchableOpacity style={styles.alertButton} onPress={() => openOfficialAlert({ name: item.sourceName, url: item.sourceUrl })}><Text style={styles.alertText}>Open official notice ↗</Text></TouchableOpacity>
              <TouchableOpacity style={styles.alertButton} onPress={() => removeExamAlert(item)}><Text style={styles.alertText}>Remove</Text></TouchableOpacity>
            </View>
          </View>
        ))}
        <Text style={[typography.caption, { marginTop: spacing.sm }]}>Dates and eligibility are entered by you. Confirm every detail on the linked official notice.</Text>
      </Card>

      <Card>
        <SectionHeader title="Apply for government & bank jobs" subtitle="Open the application page, then track it under Jobs." />
        <View style={styles.alertGrid}>
          {APPLY_LINKS.map((item) => (
            <TouchableOpacity key={item.name} style={styles.alertButton} onPress={() => openOfficialAlert(item)}>
              <Text style={styles.alertText}>{item.name} ↗</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => navigation?.navigate('Jobs')}>
          <Text style={styles.primaryText}>Track my applications</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.primaryBtn, { marginTop: spacing.sm }]} onPress={() => navigation?.navigate('InterviewPrep')}>
          <Text style={styles.primaryText}>Practice interview questions</Text>
        </TouchableOpacity>
      </Card>

      <Card>
        <SectionHeader title="Check exam eligibility" subtitle="Initial estimate only. Verify the official notification for exact rules." />
        <LabeledInput label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="e.g. 24" />
        <LabeledInput label="Highest qualification" value={qualification} onChangeText={setQualification} placeholder="e.g. graduate or 12th pass" />
        <View style={styles.alertGrid}>
          {['General', 'OBC', 'SC', 'ST'].map((item) => (
            <TouchableOpacity
              key={item}
              style={[styles.categoryButton, category === item && styles.categoryButtonActive]}
              onPress={() => setCategory(item)}
            >
              <Text style={[styles.categoryText, category === item && styles.categoryTextActive]}>{item}</Text>
            </TouchableOpacity>
          ))}
        </View>
        {age && qualification ? (
          <View style={styles.resultBox}>
            {eligibleExams().length ? eligibleExams().map((exam) => (
              <Text key={exam.name} style={styles.eligibleExam}>✓ {exam.name}</Text>
            )) : <Text style={styles.noExam}>No listed exam currently matches these details.</Text>}
          </View>
        ) : (
          <Text style={[typography.caption, { marginTop: spacing.md }]}>Enter both age and qualification to see matches.</Text>
        )}
      </Card>

      <Card>
        <SectionHeader title="Prep plans" subtitle="Structured task plan with saved on-device progress." />
        <View style={styles.alertGrid}>
          {Object.keys(PREP_PLANS).map((plan) => (
            <TouchableOpacity
              key={plan}
              style={[styles.categoryButton, selectedPlan === plan && styles.categoryButtonActive]}
              onPress={() => setSelectedPlan(plan)}
            >
              <Text style={[styles.categoryText, selectedPlan === plan && styles.categoryTextActive]}>{plan}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={{ marginTop: spacing.md }}>
          {PREP_PLANS[selectedPlan].map((task) => (
            <TouchableOpacity
              key={task}
              style={[styles.taskRow, completedTasks[task] && styles.taskComplete]}
              onPress={() => toggleTask(task)}
            >
              <Text style={[styles.taskText, completedTasks[task] && styles.taskTextComplete]}>
                {completedTasks[task] ? '✓ ' : '○ '}{task}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      <Card>
        <SectionHeader title="Bank exam material" subtitle="Useful for IBPS PO/Clerk/RRB, SBI PO/Clerk and similar exams." />
        <TopicList topics={BANK_TOPICS} />
      </Card>

      <Card>
        <SectionHeader title="Government exam material" subtitle="Build a foundation for SSC, UPSC and other competitive examinations." />
        <TopicList topics={GOVT_TOPICS} />
      </Card>

      <Card>
        <SectionHeader title="A practical weekly plan" />
        <Text style={[typography.body, styles.plan]}>• Mon–Fri: 2 topic sessions + 30 timed questions{`\n`}• Saturday: one mock test under exam timing{`\n`}• Sunday: review errors, revise formulas and current affairs{`\n`}• Track accuracy first, then reduce time per question.</Text>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, alertGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }, alertButton: { borderWidth: 1, borderColor: colors.accentAlt, borderRadius: radius.sm, paddingVertical: 10, paddingHorizontal: 12 }, selectedAlert: { backgroundColor: `${colors.accent}22`, borderColor: colors.accent }, alertText: { color: colors.accentAlt, fontSize: 12, fontWeight: '700' }, savedAlert: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.md, paddingTop: spacing.md }, topic: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.md }, plan: { lineHeight: 23 }, primaryBtn: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 14, marginTop: spacing.md }, primaryText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, categoryButton: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 11 }, categoryButtonActive: { backgroundColor: colors.accent, borderColor: colors.accent }, categoryText: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' }, categoryTextActive: { color: colors.white }, resultBox: { marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md }, eligibleExam: { color: colors.success, fontWeight: '700', marginBottom: 6 }, noExam: { color: colors.textSecondary }, taskRow: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 10 }, taskComplete: { opacity: 0.7 }, taskText: { color: colors.textPrimary }, taskTextComplete: { color: colors.success, textDecorationLine: 'line-through' },
});
