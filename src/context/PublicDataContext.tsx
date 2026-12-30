import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_SITE_SETTINGS,
  INITIAL_FAQS,
  INITIAL_FORMATIONS,
  INITIAL_NEWS,
  INITIAL_PROJECTS,
  INITIAL_SERVICES,
} from '../lib/seedData';
import type {
  FaqItem,
  FormationItem,
  NewsItem,
  ProjectItem,
  ServiceItem,
  SiteSettings,
  TestimonialItem,
} from '../types';

interface PublicDataContextValue {
  siteSettings: SiteSettings;
  services: ServiceItem[];
  formations: FormationItem[];
  projects: ProjectItem[];
  news: NewsItem[];
  faqs: FaqItem[];
  testimonials: TestimonialItem[];
  loading: boolean;
  isFromDatabase: boolean;
  firebaseConnected: boolean;
  refreshPublicData: () => Promise<void>;
  seedInitialCatalog: () => Promise<void>;
}

const PublicDataContext = createContext<PublicDataContextValue | null>(null);

const fallbackServices: ServiceItem[] = INITIAL_SERVICES.map((s, i) => ({
  ...s,
  id: `srv_${String(i + 1).padStart(2, '0')}`,
}));
const fallbackFormations: FormationItem[] = INITIAL_FORMATIONS.map((f, i) => ({
  ...f,
  id: `frm_${String(i + 1).padStart(2, '0')}`,
}));
const fallbackProjects: ProjectItem[] = INITIAL_PROJECTS.map((p, i) => ({
  ...p,
  id: `prj_${String(i + 1).padStart(2, '0')}`,
}));
const fallbackNews: NewsItem[] = INITIAL_NEWS.map((n, i) => ({
  ...n,
  id: `nws_${String(i + 1).padStart(2, '0')}`,
}));
const fallbackFaqs: FaqItem[] = INITIAL_FAQS.map((f, i) => ({
  ...f,
  id: `faq_${String(i + 1).padStart(2, '0')}`,
}));

export function PublicDataProvider({ children }: { children: React.ReactNode }) {
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>(fallbackServices);
  const [formations, setFormations] = useState<FormationItem[]>(fallbackFormations);
  const [projects, setProjects] = useState<ProjectItem[]>(fallbackProjects);
  const [news, setNews] = useState<NewsItem[]>(fallbackNews);
  const [faqs, setFaqs] = useState<FaqItem[]>(fallbackFaqs);
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isFromDatabase, setIsFromDatabase] = useState(false);
  const [firebaseConnected, setFirebaseConnected] = useState(false);

  const refreshPublicData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        settingsSnap,
        servicesSnap,
        formationsSnap,
        projectsSnap,
        newsSnap,
        faqsSnap,
        testimonialsSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'site_settings', 'main')).catch((err) => {
          handleFirestoreError(err, OperationType.GET, 'site_settings/main');
        }),
        getDocs(query(collection(db, 'services'), limit(100))).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'services');
        }),
        getDocs(query(collection(db, 'formations'), limit(50))).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'formations');
        }),
        getDocs(
          query(collection(db, 'projects'), where('clientAuthorized', '==', true), limit(50))
        ).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'projects');
        }),
        getDocs(query(collection(db, 'news'), where('active', '==', true), limit(50))).catch(
          (err) => {
            handleFirestoreError(err, OperationType.LIST, 'news');
          }
        ),
        getDocs(query(collection(db, 'faqs'), limit(100))).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'faqs');
        }),
        getDocs(
          query(collection(db, 'testimonials'), where('approved', '==', true), limit(50))
        ).catch((err) => {
          handleFirestoreError(err, OperationType.LIST, 'testimonials');
        }),
      ]);

      setFirebaseConnected(true);

      if (settingsSnap.exists()) {
        setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...(settingsSnap.data() as SiteSettings) });
      }

      if (!servicesSnap.empty) {
        const list = servicesSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) }))
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        setServices(list);
        setIsFromDatabase(true);
      } else {
        setIsFromDatabase(false);
      }

      if (!formationsSnap.empty) {
        setFormations(
          formationsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FormationItem, 'id'>),
          }))
        );
      }

      if (!projectsSnap.empty) {
        setProjects(
          projectsSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ProjectItem, 'id'>),
          }))
        );
      }

      if (!newsSnap.empty) {
        const sorted = newsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) }))
          .sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
        setNews(sorted);
      }

      if (!faqsSnap.empty) {
        const sorted = faqsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }))
          .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        setFaqs(sorted);
      }

      setTestimonials(
        testimonialsSnap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TestimonialItem, 'id'>),
        }))
      );
    } catch (error) {
      setFirebaseConnected(false);
      console.warn('Lecture Firebase impossible, affichage des données par défaut:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  const seedInitialCatalog = useCallback(async () => {
    throw new Error(
      'L’écriture dans le catalogue Firebase sera activée dès que nous mettrons en place la connexion sécurisée ensemble.'
    );
  }, []);

  return (
    <PublicDataContext.Provider
      value={{
        siteSettings,
        services,
        formations,
        projects,
        news,
        faqs,
        testimonials,
        loading,
        isFromDatabase,
        firebaseConnected,
        refreshPublicData,
        seedInitialCatalog,
      }}
    >
      {children}
    </PublicDataContext.Provider>
  );
}

export function usePublicData() {
  const ctx = useContext(PublicDataContext);
  if (!ctx) throw new Error('usePublicData must be used within PublicDataProvider');
  return ctx;
}
