import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme/tokens';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import PublicResumeScoreScreen from '../screens/PublicResumeScoreScreen';
import ResumeListScreen from '../screens/ResumeListScreen';
import ResumeEditorScreen from '../screens/ResumeEditorScreen';
import PreviewScreen from '../screens/PreviewScreen';
import InterviewPrepScreen from '../screens/InterviewPrepScreen';
import JobMatchScreen from '../screens/JobMatchScreen';
import JobSearchScreen from '../screens/JobSearchScreen';
import GovtPrepScreen from '../screens/GovtPrepScreen';
import ReferralScreen from '../screens/ReferralScreen';
import DailyQuizScreen from '../screens/DailyQuizScreen';
import MockInterviewScreen from '../screens/MockInterviewScreen';
import JobCalendarScreen from '../screens/JobCalendarScreen';
import JobUpdatesScreen from '../screens/JobUpdatesScreen';
import GlobalJobsScreen from '../screens/GlobalJobsScreen';
import GlobalJobCalendarScreen from '../screens/GlobalJobCalendarScreen';
import CareerHomeScreen from '../screens/CareerHomeScreen';
import LanguageSettingsScreen from '../screens/LanguageSettingsScreen';
import { useLanguage } from '../context/LanguageContext';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const screenOptions = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.textPrimary,
  headerShadowVisible: false,
};

function MainTabs() {
  const { language, translate, requestTranslation } = useLanguage();
  const labels = ['Career plan', 'Home', 'Resumes', 'Interview Prep', 'Interview', 'Get Interview Calls', 'Job Match', 'Find Jobs', 'Jobs', 'IT calendar', 'IT job calendar', 'Worldwide IT jobs'];
  useEffect(() => { labels.forEach(requestTranslation); }, [language, requestTranslation]);
  return (
    <Tab.Navigator
      screenOptions={{
        ...screenOptions,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
      }}
    >
      <Tab.Screen name="Home" component={CareerHomeScreen} options={{ title: translate('Career plan'), tabBarLabel: translate('Home') }} />
      <Tab.Screen name="Resumes" component={ResumeListScreen} options={{ headerShown: false, tabBarLabel: translate('Resumes') }} />
      <Tab.Screen name="InterviewPrep" component={InterviewPrepScreen} options={{ title: translate('Interview Prep'), tabBarLabel: translate('Interview') }} />
      <Tab.Screen name="JobMatch" component={JobMatchScreen} options={{ title: translate('Get Interview Calls'), tabBarLabel: translate('Job Match') }} />
      <Tab.Screen name="Jobs" component={JobSearchScreen} options={{ title: translate('Find Jobs'), tabBarLabel: translate('Jobs') }} />
      <Tab.Screen name="GlobalCalendar" component={GlobalJobCalendarScreen} options={{ title: translate('IT job calendar'), tabBarLabel: translate('IT calendar') }} />
      <Tab.Screen name="GovtPrep" component={GovtPrepScreen} options={{ title: 'Government & Bank Prep', tabBarLabel: 'Govt Prep', tabBarButton: () => null }} />
      <Tab.Screen name="Rewards" component={ReferralScreen} options={{ title: 'Refer & Earn', tabBarLabel: 'Rewards', tabBarButton: () => null }} />
      <Tab.Screen name="DailyQuiz" component={DailyQuizScreen} options={{ title: 'Daily Quiz', tabBarLabel: 'Quiz', tabBarButton: () => null }} />
      <Tab.Screen name="MockInterview" component={MockInterviewScreen} options={{ title: 'AI Mock Interview', tabBarLabel: 'Mock', tabBarButton: () => null }} />
      <Tab.Screen name="JobCalendar" component={JobCalendarScreen} options={{ title: translate('Job calendar'), tabBarButton: () => null }} />
      <Tab.Screen name="JobUpdates" component={JobUpdatesScreen} options={{ title: translate('Job updates'), tabBarButton: () => null }} />
      <Tab.Screen name="GlobalJobs" component={GlobalJobsScreen} options={{ title: translate('Worldwide IT jobs'), tabBarButton: () => null }} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();
  const { language, translate, requestTranslation } = useLanguage();
  const headerLabels = ['App language / भाषा', 'Edit Resume', 'Preview', 'Free ATS Score', 'Reset Password'];
  useEffect(() => { headerLabels.forEach(requestTranslation); }, [language, requestTranslation]);
  if (loading) return null;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={screenOptions}>
        <Stack.Screen name="LanguageSettings" component={LanguageSettingsScreen} options={{ title: translate('App language / भाषा') }} />
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
            <Stack.Screen name="Editor" component={ResumeEditorScreen} options={{ title: translate('Edit Resume') }} />
            <Stack.Screen name="Preview" component={PreviewScreen} options={{ title: translate('Preview') }} />
          </>
        ) : (
          <>
            <Stack.Screen name="PublicResumeScore" component={PublicResumeScoreScreen} options={{ title: translate('Free ATS Score') }} />
            <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Stack.Screen name="Register" component={RegisterScreen} options={{ headerShown: false }} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: translate('Reset Password') }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
