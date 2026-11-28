import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LocalizedText as Text } from '../context/LanguageContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import api from '../services/api';
import { Card, SectionHeader } from '../components/Card';
import LabeledInput from '../components/LabeledInput';
import { renderTemplate } from '../templates';
import { cancelReminder, dateAtNine, scheduleReminder } from '../services/reminders';
import { JOB_CATEGORIES, JOB_PLATFORMS, JOB_REGIONS, JOB_SUGGESTIONS, buildJobSearchUrl } from '../data/jobPlatforms';
import { colors, radius, spacing, typography } from '../theme/tokens';

const IT_SEARCH_ROLES = ['Java Developer', 'Java Full Stack Developer', 'Full Stack Developer (FSD)', 'Backend Developer', 'Frontend Developer', 'QA Automation Engineer', 'DevOps Engineer'];
const TARGET_COMPANIES = ['Cognizant', 'Wipro', 'TCS', 'Infosys', 'Accenture', 'HCLTech', 'Capgemini'];
const STATUS = {
  SAVED: 'Saved', APPLIED: 'Applied', INTERVIEWING: 'Interviewing', OFFER: 'Offer', REJECTED: 'Rejected',
};
const BOARD_STATUSES = ['SAVED', 'APPLIED', 'INTERVIEWING', 'OFFER', 'REJECTED'];

function jobAlertError(error) {
  if (error.response?.status === 404) return 'Job alerts are not available on this server yet. Update the backend and try again.';
  return error.response?.data?.error || 'Check your connection and try again.';
}

function normaliseUrl(url) {
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function parseDateInput(value) {
  if (!value.trim()) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.trim())) return undefined;
  const date = dateAtNine(`${value.trim()}T09:00:00`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value.trim() ? date : undefined;
}

export default function JobSearchScreen({ navigation, route }) {
  const [query, setQuery] = useState('');
  const [searchCompany, setSearchCompany] = useState('');
  const [searchLocation, setSearchLocation] = useState('');
  const [jobType, setJobType] = useState('All jobs');
  const [jobRegion, setJobRegion] = useState('All regions');
  const [showAllPlatforms, setShowAllPlatforms] = useState(false);
  const [customPlatforms, setCustomPlatforms] = useState([]);
  const [customPlatformName, setCustomPlatformName] = useState('');
  const [customPlatformUrl, setCustomPlatformUrl] = useState('');
  const [applications, setApplications] = useState([]);
  const [resumes, setResumes] = useState([]);
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [location, setLocation] = useState('');
  const [applicationUrl, setApplicationUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [jobAlerts, setJobAlerts] = useState({ email: false, whatsapp: false, whatsappPhone: '' });
  const [alertAvailability, setAlertAvailability] = useState({ email: false, whatsapp: false });
  const [jobRecommendations, setJobRecommendations] = useState(null);
  const [jobAlertsError, setJobAlertsError] = useState(null);
  const [alertBusy, setAlertBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('customJobPlatforms').then((value) => {
      setCustomPlatforms(value ? JSON.parse(value) : []);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const suggestedQuery = route?.params?.searchQuery;
    if (!suggestedQuery) return;
    setQuery(suggestedQuery);
    setJobType('All jobs');
    navigation.setParams({ searchQuery: undefined });
  }, [route?.params?.searchQuery, navigation]);

  const load = useCallback(async () => {
    try {
      const [applicationResponse, resumeResponse] = await Promise.all([api.get('/applications'), api.get('/resumes')]);
      setApplications(applicationResponse.data);
      setResumes(resumeResponse.data);
      try {
        const { data: alertData } = await api.get('/applications/alerts');
        setJobAlerts(alertData.preferences);
        setAlertAvailability(alertData.available);
        setJobRecommendations(alertData.recommendations);
        setJobAlertsError(null);
      } catch (error) {
        setJobRecommendations(null);
        setJobAlertsError(jobAlertError(error));
      }
      for (const application of applicationResponse.data) {
        if (!application.followUpAt || new Date(application.followUpAt) <= new Date()) continue;
        const key = `applicationReminder:${application.id}`;
        if (await AsyncStorage.getItem(key)) continue;
        const id = await scheduleReminder({
          title: `Follow up: ${application.company}`, body: `Check in about your ${application.role} application.`, date: new Date(application.followUpAt), });
        if (id) await AsyncStorage.setItem(key, id);
      }
      if (!selectedResumeId && resumeResponse.data.length) setSelectedResumeId(resumeResponse.data[0].id);
    } catch {
      Alert.alert('Could not load jobs', 'Please check your internet connection and try again.');
    }
  }, [selectedResumeId]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function search(site) {
    const categoryKeyword = jobType === 'All jobs' ? '' : jobType.toLowerCase();
    const keywords = [query.trim(), searchCompany.trim(), categoryKeyword].filter(Boolean).join(' ') || 'jobs';
    await Linking.openURL(buildJobSearchUrl(site, keywords, searchLocation));
  }

  async function saveJobAlertPreferences() {
    setAlertBusy(true);
    try {
      const { data } = await api.put('/applications/alerts', jobAlerts);
      setJobAlerts((current) => ({ ...current, ...data.preferences }));
      Alert.alert('Alert preferences saved', 'Your personalized job suggestions are sent weekly to the channels you selected.');
    } catch (err) {
      Alert.alert('Could not save preferences', jobAlertError(err));
    } finally { setAlertBusy(false); }
  }

  async function sendPersonalizedAlert() {
    const channel = jobAlerts.email && jobAlerts.whatsapp ? 'both' : jobAlerts.email ? 'email' : jobAlerts.whatsapp ? 'whatsapp' : null;
    if (!channel) return Alert.alert('Choose a channel', 'Enable email or WhatsApp alerts and save your preferences first.');
    setAlertBusy(true);
    try {
      await api.put('/applications/alerts', jobAlerts);
      const { data } = await api.post('/applications/alerts/send', { channel });
      Alert.alert('Suggestions sent', data.message);
    } catch (err) {
      Alert.alert('Could not send suggestions', jobAlertError(err));
    } finally { setAlertBusy(false); }
  }

  async function addCustomPlatform() {
    if (customPlatformName.trim().length < 2) return Alert.alert('Enter a job platform name');
    let url = customPlatformUrl.trim();
    if (!url) return Alert.alert('Enter the platform website URL');
    if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
    try {
      const parsed = new URL(url);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Invalid URL');
    } catch {
      return Alert.alert('Enter a valid website URL');
    }
    const item = {
      name: customPlatformName.trim(), url, region: jobRegion === 'All regions' ? 'Global' : jobRegion, modes: jobType === 'All jobs' ? JOB_CATEGORIES.filter((category) => category !== 'All jobs') : [jobType], isCustom: true, };
    const next = [item, ...customPlatforms];
    setCustomPlatforms(next);
    await AsyncStorage.setItem('customJobPlatforms', JSON.stringify(next));
    setCustomPlatformName('');
    setCustomPlatformUrl('');
    setShowAllPlatforms(true);
  }

  async function removeCustomPlatform(platform) {
    const next = customPlatforms.filter((item) => item.url !== platform.url || item.name !== platform.name);
    setCustomPlatforms(next);
    await AsyncStorage.setItem('customJobPlatforms', JSON.stringify(next));
  }

  async function saveApplication() {
    if (!company.trim() || !role.trim()) return Alert.alert('Enter the company and role');
    const followUp = parseDateInput(followUpDate);
    if (followUpDate.trim() && !followUp) return Alert.alert('Use YYYY-MM-DD for the follow-up date');
    if (followUp && followUp <= new Date()) return Alert.alert('Choose a future follow-up date');
    setSaving(true);
    try {
      const { data } = await api.post('/applications', {
        company: company.trim(), role: role.trim(), location: location.trim() || null, applicationUrl: normaliseUrl(applicationUrl.trim()), notes: notes.trim() || null, submittedResumeId: selectedResumeId, followUpAt: followUp?.toISOString() || null, });
      setApplications((items) => [data, ...items]);
      if (followUp) {
        const notificationId = await scheduleReminder({
          title: `Follow up: ${data.company}`, body: `Check in about your ${data.role} application.`, date: followUp, });
        if (notificationId) await AsyncStorage.setItem(`applicationReminder:${data.id}`, notificationId);
      }
      setCompany(''); setRole(''); setLocation(''); setApplicationUrl(''); setNotes(''); setFollowUpDate('');
    } catch (err) {
      Alert.alert('Could not save application', err.response?.data?.error || 'Please try again.');
    } finally { setSaving(false); }
  }

  async function setQuickFollowUp(application, days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(9, 0, 0, 0);
    try {
      const { data } = await api.put(`/applications/${application.id}`, { followUpAt: date.toISOString() });
      setApplications((items) => items.map((item) => item.id === application.id ? data : item));
      const key = `applicationReminder:${application.id}`;
      await cancelReminder(await AsyncStorage.getItem(key));
      const id = await scheduleReminder({ title: `Follow up: ${application.company}`, body: `Check in about your ${application.role} application.`, date });
      if (id) await AsyncStorage.setItem(key, id);
      else await AsyncStorage.removeItem(key);
    } catch (error) {
      Alert.alert('Could not set follow-up', error.response?.data?.error || 'Please try again.');
    }
  }

  async function clearFollowUp(application) {
    try {
      const { data } = await api.put(`/applications/${application.id}`, { followUpAt: null });
      setApplications((items) => items.map((item) => item.id === application.id ? data : item));
      const key = `applicationReminder:${application.id}`;
      await cancelReminder(await AsyncStorage.getItem(key));
      await AsyncStorage.removeItem(key);
    } catch { Alert.alert('Could not remove follow-up'); }
  }

  async function updateApplication(id, data) {
    try {
      const response = await api.put(`/applications/${id}`, data);
      setApplications((items) => items.map((item) => item.id === id ? response.data : item));
    } catch (err) { Alert.alert('Could not update application', err.response?.data?.error || 'Please try again.'); }
  }

  function markApplied(application) {
    updateApplication(application.id, { status: 'APPLIED', appliedAt: new Date().toISOString() });
  }

  function advanceApplication(application) {
    const index = BOARD_STATUSES.indexOf(application.status);
    const nextStatus = BOARD_STATUSES[Math.min(index + 1, BOARD_STATUSES.length - 1)];
    if (nextStatus === application.status) return;
    updateApplication(application.id, {
      status: nextStatus, appliedAt: nextStatus === 'APPLIED' ? new Date().toISOString() : application.appliedAt, });
  }

  function remove(application) {
    Alert.alert('Remove application', `Remove ${application.role} at ${application.company}?`, [
      { text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await api.delete(`/applications/${application.id}`); setApplications((items) => items.filter((item) => item.id !== application.id)); }
        catch { Alert.alert('Could not remove application'); }
      } }, ]);
  }

  async function shareResume(resumeId) {
    if (!resumeId) return Alert.alert('Create a resume first', 'You can select it here before applying.');
    try {
      const { data } = await api.get(`/resumes/${resumeId}`);
      const { uri } = await Print.printToFileAsync({ html: renderTemplate(data.template, data.content) });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Share resume' });
      else Alert.alert('Resume ready', uri);
    } catch { Alert.alert('Could not prepare resume', 'Please try again.'); }
  }

  async function sendWhatsAppReminder(application) {
    const message = `Reminder: follow up on ${application.role} at ${application.company}. Status: ${STATUS[application.status]}.`;
    await Linking.openURL(`whatsapp://send?text=${encodeURIComponent(message)}`);
  }

  const filteredPlatforms = JOB_PLATFORMS.concat(customPlatforms).filter((platform) => {
    const categoryMatch = jobType === 'All jobs' || platform.modes.includes(jobType);
    const regionMatch = jobRegion === 'All regions' || platform.region === jobRegion || platform.region === 'Global';
    return categoryMatch && regionMatch;
  });
  const visiblePlatforms = showAllPlatforms ? filteredPlatforms : filteredPlatforms.slice(0, 12);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <SectionHeader title="Find & Track Jobs" subtitle="Search job boards, save each opportunity, and apply with your resume." />

      <Card>
        <SectionHeader title="Job calendar and updates" subtitle="Review saved dates and browse official vacancy notices." />
        <View style={styles.actionRow}>
          <TouchableOpacity style={styles.outlineBtn} onPress={() => navigation.navigate('JobCalendar')}><Text style={styles.outlineText}>Job calendar</Text></TouchableOpacity>
          <TouchableOpacity style={styles.outlineBtn} onPress={() => navigation.navigate('JobUpdates')}><Text style={styles.outlineText}>Job updates</Text></TouchableOpacity>
          <TouchableOpacity style={styles.outlineBtn} onPress={() => navigation.navigate('GlobalJobs')}><Text style={styles.outlineText}>Worldwide IT jobs</Text></TouchableOpacity>
        </View>
      </Card>

      <Card>
        <SectionHeader title="Search jobs around the world" subtitle="Choose a work type and region, then open a matching job platform. Newer and more suitable results depend on each platform's filters." />
        <Text style={[typography.label, { marginBottom: 8 }]}>WORK TYPE</Text>
        <View style={[styles.siteRow, { marginBottom: spacing.md }]}>
          {JOB_CATEGORIES.map((type) => <TouchableOpacity key={type} onPress={() => { setJobType(type); setShowAllPlatforms(false); }} style={[styles.resumeChip, jobType === type && styles.resumeChipActive]}><Text style={[styles.resumeText, jobType === type && styles.resumeTextActive]}>{type}</Text></TouchableOpacity>)}
        </View>
        <Text style={[typography.label, { marginBottom: 8 }]}>REGION</Text>
        <View style={[styles.siteRow, { marginBottom: spacing.md }]}>
          {JOB_REGIONS.map((region) => <TouchableOpacity key={region} onPress={() => { setJobRegion(region); setShowAllPlatforms(false); }} style={[styles.resumeChip, jobRegion === region && styles.resumeChipActive]}><Text style={[styles.resumeText, jobRegion === region && styles.resumeTextActive]}>{region}</Text></TouchableOpacity>)}
        </View>
        <LabeledInput label="Role, skill, or keywords" value={query} onChangeText={setQuery} placeholder="e.g. Java Developer, tutor, video editor" />
        <LabeledInput label="City or country (optional)" value={searchLocation} onChangeText={setSearchLocation} placeholder="e.g. Bengaluru, Toronto, London" />
        <Text style={[typography.label, { marginBottom: 8 }]}>COMPANY FILTER (OPTIONAL)</Text>
        <View style={[styles.siteRow, { marginBottom: spacing.md }]}>
          {TARGET_COMPANIES.map((item) => <TouchableOpacity key={item} onPress={() => setSearchCompany(searchCompany === item ? '' : item)} style={[styles.resumeChip, searchCompany === item && styles.resumeChipActive]}><Text style={[styles.resumeText, searchCompany === item && styles.resumeTextActive]}>{item}</Text></TouchableOpacity>)}
        </View>
        <Text style={[typography.label, { marginBottom: 8 }]}>SUGGESTED SEARCHES</Text>
        <View style={[styles.siteRow, { marginBottom: spacing.md }]}>
          {(JOB_SUGGESTIONS[jobType] || JOB_SUGGESTIONS['All jobs']).map((item) => <TouchableOpacity key={item} onPress={() => setQuery(item)} style={[styles.resumeChip, query === item && styles.resumeChipActive]}><Text style={[styles.resumeText, query === item && styles.resumeTextActive]}>{item}</Text></TouchableOpacity>)}
        </View>
        <Text style={[typography.label, { marginBottom: 8 }]}>{filteredPlatforms.length} MATCHING PLATFORMS</Text>
        <View style={styles.siteRow}>
          {visiblePlatforms.map((site) => (
            <View key={`${site.name}-${site.url || site.search}`} style={styles.platformEntry}>
              <TouchableOpacity style={styles.outlineBtn} onPress={() => search(site)}><Text style={styles.outlineText}>{site.name} ↗</Text></TouchableOpacity>
              {site.isCustom ? <TouchableOpacity onPress={() => removeCustomPlatform(site)} style={styles.removePlatform}><Text style={styles.removePlatformText}>×</Text></TouchableOpacity> : null}
            </View>
          ))}
        </View>
        {filteredPlatforms.length > 12 ? <TouchableOpacity style={styles.morePlatforms} onPress={() => setShowAllPlatforms((shown) => !shown)}><Text style={styles.morePlatformsText}>{showAllPlatforms ? 'Show fewer platforms' : `Show all ${filteredPlatforms.length} platforms`}</Text></TouchableOpacity> : null}
        <View style={styles.addPlatformBox}>
          <SectionHeader title="Add another job website" subtitle="Add a local, industry-specific, or new platform that isn’t in this directory." />
          <LabeledInput label="Platform name" value={customPlatformName} onChangeText={setCustomPlatformName} placeholder="e.g. Local tech job board" />
          <LabeledInput label="Website URL" value={customPlatformUrl} onChangeText={setCustomPlatformUrl} placeholder="https://example.com/jobs" autoCapitalize="none" keyboardType="url" />
          <TouchableOpacity style={styles.outlineBtn} onPress={addCustomPlatform}><Text style={styles.outlineText}>Add website to my directory</Text></TouchableOpacity>
        </View>
        <Text style={[typography.caption, { marginTop: spacing.md }]}>These links open third-party sites. Availability and filters vary by country; review each listing and apply on the platform.</Text>
      </Card>

      <Card>
        <SectionHeader title="Personalized job suggestions" subtitle="AiCarrier uses your analyzed resume and tracked applications to suggest role searches, avoiding roles you already applied for." />
        {jobAlertsError ? <Text style={[typography.caption, { color: colors.danger, marginBottom: spacing.sm }]}>{jobAlertsError}</Text> : null}
        {jobRecommendations?.suggestions?.length ? jobRecommendations.suggestions.map((suggestion) => (
          <View key={suggestion.title} style={styles.suggestionCard}>
            <Text style={typography.h3}>{suggestion.title}</Text>
            <Text style={[typography.caption, { marginTop: 4 }]}>{suggestion.reason}</Text>
            <View style={styles.actionRow}>
              {suggestion.searchLinks.map((link) => <TouchableOpacity key={link.platform} style={styles.outlineBtn} onPress={() => Linking.openURL(link.url)}><Text style={styles.outlineText}>{link.platform} ↗</Text></TouchableOpacity>)}
            </View>
          </View>
        )) : !jobAlertsError ? <Text style={typography.caption}>Upload and analyze a resume to get role suggestions based on your skills. Track jobs you apply to so suggestions can avoid repeats.</Text> : null}
        {jobRecommendations?.historyInsight ? <Text style={[typography.caption, { marginTop: spacing.sm }]}>{jobRecommendations.historyInsight}</Text> : null}
        <Text style={[typography.label, { marginTop: spacing.md }]}>WEEKLY ALERTS</Text>
        <View style={styles.alertChannels}>
          <TouchableOpacity style={[styles.alertChoice, jobAlerts.email && styles.alertChoiceActive]} onPress={() => setJobAlerts((item) => ({ ...item, email: !item.email }))}>
            <Text style={[styles.alertChoiceText, jobAlerts.email && styles.alertChoiceTextActive]}>{jobAlerts.email ? '✓ ' : ''}Email</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.alertChoice, jobAlerts.whatsapp && styles.alertChoiceActive]} onPress={() => setJobAlerts((item) => ({ ...item, whatsapp: !item.whatsapp }))}>
            <Text style={[styles.alertChoiceText, jobAlerts.whatsapp && styles.alertChoiceTextActive]}>{jobAlerts.whatsapp ? '✓ ' : ''}WhatsApp</Text>
          </TouchableOpacity>
        </View>
        {jobAlerts.whatsapp ? <LabeledInput label="WhatsApp number with country code" value={jobAlerts.whatsappPhone} onChangeText={(value) => setJobAlerts((item) => ({ ...item, whatsappPhone: value }))} placeholder="+14155550123" keyboardType="phone-pad" /> : null}
        <Text style={[typography.caption, { marginTop: 4 }]}>
          {!alertAvailability.email ? 'Email delivery needs to be configured on the server. ' : ''}
          {!alertAvailability.whatsapp ? 'WhatsApp delivery needs a Twilio WhatsApp sender and approved template on the server. ' : ''}
          Turn a channel on to consent to weekly messages. You can turn it off here anytime.
        </Text>
        <TouchableOpacity style={styles.outlineBtn} onPress={saveJobAlertPreferences} disabled={alertBusy}>
          {alertBusy ? <ActivityIndicator color={colors.accentAlt} /> : <Text style={styles.outlineText}>Save alert preferences</Text>}
        </TouchableOpacity>
        <TouchableOpacity style={styles.primaryBtn} onPress={sendPersonalizedAlert} disabled={alertBusy}>
          <Text style={styles.primaryText}>Send my suggestions now</Text>
        </TouchableOpacity>
      </Card>

      <Card>
        <SectionHeader title="Save an application" subtitle="Add a job after you find it, then keep its progress in one place." />
        <LabeledInput label="Company" value={company} onChangeText={setCompany} placeholder="Company name" />
        <LabeledInput label="Role" value={role} onChangeText={setRole} placeholder="e.g. Product Manager" />
        <LabeledInput label="Location (optional)" value={location} onChangeText={setLocation} placeholder="Remote, Bengaluru..." />
        <LabeledInput label="Application link (optional)" value={applicationUrl} onChangeText={setApplicationUrl} placeholder="https://company.com/careers/job" autoCapitalize="none" />
        <LabeledInput label="Notes (optional)" value={notes} onChangeText={setNotes} multiline placeholder="Referral, deadline, recruiter contact..." />
        <LabeledInput label="Follow-up date (optional)" value={followUpDate} onChangeText={setFollowUpDate} placeholder="YYYY-MM-DD · reminder at 9 AM" autoCapitalize="none" />
        <Text style={[typography.label, { marginBottom: 8 }]}>RESUME TO SUBMIT</Text>
        <View style={styles.resumeRow}>
          {resumes.map((resume) => <TouchableOpacity key={resume.id} onPress={() => setSelectedResumeId(resume.id)} style={[styles.resumeChip, selectedResumeId === resume.id && styles.resumeChipActive]}><Text style={[styles.resumeText, selectedResumeId === resume.id && styles.resumeTextActive]}>{resume.title}</Text></TouchableOpacity>)}
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveApplication} disabled={saving}>
          {saving ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>Save application</Text>}
        </TouchableOpacity>
      </Card>

      <SectionHeader title="Your applications" subtitle={`${applications.length} saved`} />
      {BOARD_STATUSES.map((boardStatus) => {
        const boardApplications = applications.filter((application) => application.status === boardStatus);
        return (
          <View key={boardStatus} style={styles.boardColumn}>
            <Text style={[typography.label, styles.boardTitle]}>{STATUS[boardStatus]} · {boardApplications.length}</Text>
            {boardApplications.map((application) => (
              <Card key={application.id}>
                <View style={styles.applicationHeader}>
                  <View style={{ flex: 1 }}><Text style={typography.h3}>{application.role}</Text><Text style={[typography.caption, { marginTop: 3 }]}>{application.company}{application.location ? ` · ${application.location}` : ''}</Text></View>
                  <Text style={[styles.status, application.status === 'REJECTED' && styles.rejected, application.status === 'OFFER' && styles.offer]}>{STATUS[application.status]}</Text>
                </View>
                {application.notes ? <Text style={[typography.caption, { marginBottom: spacing.sm }]}>{application.notes}</Text> : null}
                <View style={styles.followUpBox}>
                  <Text style={typography.caption}>{application.followUpAt ? `Follow up: ${new Date(application.followUpAt).toLocaleDateString()}` : 'Set a follow-up reminder'}</Text>
                  <View style={styles.actionRow}>
                    {[1, 3, 7].map((days) => <TouchableOpacity key={days} style={styles.outlineBtn} onPress={() => setQuickFollowUp(application, days)}><Text style={styles.outlineText}>{days === 1 ? 'Tomorrow' : `${days} days`}</Text></TouchableOpacity>)}
                    {application.followUpAt ? <TouchableOpacity style={styles.outlineBtn} onPress={() => clearFollowUp(application)}><Text style={styles.outlineText}>Clear</Text></TouchableOpacity> : null}
                  </View>
                </View>
                <View style={styles.actionRow}>
                  {application.applicationUrl ? <TouchableOpacity style={styles.outlineBtn} onPress={() => Linking.openURL(application.applicationUrl)}><Text style={styles.outlineText}>Open & Apply</Text></TouchableOpacity> : null}
                  <TouchableOpacity style={styles.outlineBtn} onPress={() => shareResume(application.submittedResumeId)}><Text style={styles.outlineText}>Share Resume</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.outlineBtn} onPress={() => sendWhatsAppReminder(application)}><Text style={styles.outlineText}>WhatsApp Reminder</Text></TouchableOpacity>
                  {application.status !== 'REJECTED' && application.status !== 'OFFER' ? <TouchableOpacity style={styles.outlineBtn} onPress={() => advanceApplication(application)}><Text style={styles.outlineText}>Move Forward</Text></TouchableOpacity> : null}
                </View>
                <TouchableOpacity onPress={() => remove(application)}><Text style={styles.removeText}>Remove</Text></TouchableOpacity>
              </Card>
            ))}
          </View>
        );
      })}
      {!applications.length && <Text style={[typography.caption, { textAlign: 'center', marginBottom: spacing.xl }]}>Your saved job applications will appear here.</Text>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.lg, paddingBottom: 60 }, siteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, resumeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: spacing.md }, outlineBtn: { borderWidth: 1, borderColor: colors.accentAlt, borderRadius: radius.sm, paddingVertical: 9, paddingHorizontal: 11 }, outlineText: { color: colors.accentAlt, fontSize: 12, fontWeight: '700' }, primaryBtn: { backgroundColor: colors.accent, borderRadius: radius.md, padding: 14, marginTop: spacing.sm }, primaryText: { color: colors.white, textAlign: 'center', fontWeight: '700' }, morePlatforms: { alignSelf: 'center', padding: 11, marginTop: spacing.sm }, morePlatformsText: { color: colors.accentAlt, fontWeight: '700' }, platformEntry: { flexDirection: 'row', alignItems: 'center', gap: 3 }, removePlatform: { paddingHorizontal: 5, paddingVertical: 2 }, removePlatformText: { color: colors.danger, fontSize: 18, fontWeight: '700' }, addPlatformBox: { borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.md, paddingTop: spacing.md }, resumeChip: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 6, paddingHorizontal: 10 }, resumeChipActive: { borderColor: colors.accent, backgroundColor: colors.accent }, resumeText: { color: colors.textSecondary, fontSize: 12 }, resumeTextActive: { color: colors.white, fontWeight: '700' }, applicationHeader: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.sm }, status: { alignSelf: 'flex-start', color: colors.accentAlt, backgroundColor: `${colors.accentAlt}22`, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, fontSize: 11, fontWeight: '700' }, rejected: { color: colors.danger, backgroundColor: `${colors.danger}22` }, offer: { color: colors.success, backgroundColor: `${colors.success}22` }, actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing.sm, marginBottom: spacing.md }, removeText: { color: colors.danger, fontSize: 12, fontWeight: '600' }, followUpBox: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, marginBottom: spacing.sm }, suggestionCard: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, marginTop: spacing.sm }, alertChannels: { flexDirection: 'row', gap: 8, marginVertical: spacing.sm }, alertChoice: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingVertical: 8, paddingHorizontal: 14 }, alertChoiceActive: { borderColor: colors.accent, backgroundColor: colors.accent }, alertChoiceText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' }, alertChoiceTextActive: { color: colors.white }, boardColumn: { marginBottom: spacing.sm }, boardTitle: { marginBottom: spacing.sm, color: colors.accentAlt },
});
