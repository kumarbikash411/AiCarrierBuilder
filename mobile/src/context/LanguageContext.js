import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Text as NativeText } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { TRANSLATABLE_TEXT } from './languageCatalog';

export const INDIAN_LANGUAGES = [
  { code: 'as', name: 'অসমীয়া', englishName: 'Assamese' },
  { code: 'bn', name: 'বাংলা', englishName: 'Bengali' },
  { code: 'brx', name: 'बर\u094b', englishName: 'Bodo' },
  { code: 'doi', name: 'डोगरी', englishName: 'Dogri' },
  { code: 'gu', name: 'ગુજરાતી', englishName: 'Gujarati' },
  { code: 'hi', name: 'हिन्दी', englishName: 'Hindi' },
  { code: 'kn', name: 'ಕನ್ನಡ', englishName: 'Kannada' },
  { code: 'ks', name: 'کٲشُر', englishName: 'Kashmiri' },
  { code: 'kok', name: 'कोंकणी', englishName: 'Konkani' },
  { code: 'mai', name: 'मैथिली', englishName: 'Maithili' },
  { code: 'ml', name: 'മലയാളം', englishName: 'Malayalam' },
  { code: 'mni', name: 'ꯃꯩꯇꯩꯂꯣꯟ', englishName: 'Manipuri (Meitei)' },
  { code: 'mr', name: 'मराठी', englishName: 'Marathi' },
  { code: 'ne', name: 'नेपाली', englishName: 'Nepali' },
  { code: 'or', name: 'ଓଡ଼ିଆ', englishName: 'Odia' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ', englishName: 'Punjabi' },
  { code: 'sa', name: 'संस्कृतम्', englishName: 'Sanskrit' },
  { code: 'sat', name: 'ᱥᱟᱱᱛᱟᱲᱤ', englishName: 'Santali' },
  { code: 'sd', name: 'سنڌي', englishName: 'Sindhi' },
  { code: 'ta', name: 'தமிழ்', englishName: 'Tamil' },
  { code: 'te', name: 'తెలుగు', englishName: 'Telugu' },
  { code: 'ur', name: 'اردو', englishName: 'Urdu' },
];

const LanguageContext = createContext({ language: 'en', setLanguage: async () => {}, translate: (text) => text, requestTranslation: () => {} });
const LANGUAGE_KEY = 'appLanguage';
const rtlLanguages = new Set(['ks', 'sd', 'ur']);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState('en');
  const [dictionary, setDictionary] = useState({});
  const pending = useRef(new Set());
  const timer = useRef(null);
  const loadedLanguage = useRef('en');

  useEffect(() => {
    AsyncStorage.getItem(LANGUAGE_KEY).then((saved) => {
      if (saved === 'en' || INDIAN_LANGUAGES.some((item) => item.code === saved)) setLanguageState(saved);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    loadedLanguage.current = language;
    setDictionary({});
    AsyncStorage.getItem(`translations:${language}`).then((value) => {
      if (active && value) setDictionary(JSON.parse(value));
    }).catch(() => {});
    return () => { active = false; };
  }, [language]);

  const setLanguage = useCallback(async (code) => {
    if (code !== 'en' && !INDIAN_LANGUAGES.some((item) => item.code === code)) return;
    await AsyncStorage.setItem(LANGUAGE_KEY, code);
    setLanguageState(code);
  }, []);

  const translate = useCallback((text) => dictionary[text] || text, [dictionary]);

  const requestTranslation = useCallback((source) => {
    if (language === 'en' || !TRANSLATABLE_TEXT.has(source) || dictionary[source]) return;
    pending.current.add(source);
    if (timer.current) return;
    timer.current = setTimeout(async () => {
      timer.current = null;
      const targetLanguage = loadedLanguage.current;
      const batch = [...pending.current].slice(0, 35);
      batch.forEach((text) => pending.current.delete(text));
      if (!batch.length || targetLanguage === 'en') return;
      try {
        const { data } = await api.post('/localization/translate', { locale: targetLanguage, texts: batch }, { timeout: 60000 });
        if (loadedLanguage.current !== targetLanguage) return;
        setDictionary((current) => {
          const next = { ...current, ...(data.translations || {}) };
          AsyncStorage.setItem(`translations:${targetLanguage}`, JSON.stringify(next)).catch(() => {});
          return next;
        });
      } catch {
        // Keep the English label when translation is offline or not configured.
      }
      if (pending.current.size) {
        timer.current = setTimeout(() => {
          timer.current = null;
          const rest = [...pending.current];
          rest.forEach((text) => requestTranslation(text));
        }, 350);
      }
    }, 350);
  }, [dictionary, language]);

  const value = useMemo(() => ({ language, isRTL: rtlLanguages.has(language), setLanguage, translate, requestTranslation }), [language, setLanguage, translate, requestTranslation]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

function collectCatalogStrings(children, output = []) {
  if (typeof children === 'string') {
    const normalized = children.replace(/\s+/g, ' ').trim();
    if (TRANSLATABLE_TEXT.has(normalized)) output.push(normalized);
  } else if (Array.isArray(children)) {
    children.forEach((child) => collectCatalogStrings(child, output));
  } else if (React.isValidElement(children)) {
    collectCatalogStrings(children.props.children, output);
  }
  return output;
}

function translateCatalogChildren(children, translate) {
  if (typeof children === 'string') {
    const normalized = children.replace(/\s+/g, ' ').trim();
    return TRANSLATABLE_TEXT.has(normalized) ? translate(normalized) : children;
  }
  if (Array.isArray(children)) return children.map((child, index) => React.isValidElement(child) ? React.cloneElement(child, { key: child.key || index }) : translateCatalogChildren(child, translate));
  if (React.isValidElement(children)) return React.cloneElement(children, { children: translateCatalogChildren(children.props.children, translate) });
  return children;
}

export function LocalizedText({ children, ...props }) {
  const { language, isRTL, translate, requestTranslation } = useLanguage();
  const keys = useMemo(() => [...new Set(collectCatalogStrings(children))], [children]);
  useEffect(() => { keys.forEach(requestTranslation); }, [keys, language, requestTranslation]);
  return <NativeText {...props} style={[{ writingDirection: isRTL ? 'rtl' : 'auto' }, props.style]}>{translateCatalogChildren(children, translate)}</NativeText>;
}

export function translatedPlaceholder(source, translate, requestTranslation) {
  if (source && TRANSLATABLE_TEXT.has(source.replace(/\s+/g, ' ').trim())) requestTranslation(source.replace(/\s+/g, ' ').trim());
  return translate(source);
}
