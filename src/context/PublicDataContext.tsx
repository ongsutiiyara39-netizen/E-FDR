import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType, testConnection } from '../lib/firebase';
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

  const refreshPublicData = useCallback(async () => {
    setLoading(true);
    try {
      await testConnection();
      const [settingsSnap, srvSnap, frmSnap, prjSnap, newsSnap, faqSnap, tstSnap] =
        await Promise.all([
          getDoc(doc(db, 'site_settings', 'public')),
          getDocs(query(collection(db, 'services'), orderBy('sortOrder', 'asc'), limit(100))),
          getDocs(query(collection(db, 'formations'), limit(50))),
          getDocs(query(collection(db, 'projects'), limit(50))),
          getDocs(query(collection(db, 'news'), limit(50))),
          getDocs(query(collection(db, 'faqs'), limit(50))),
          getDocs(
            query(collection(db, 'testimonials'), where('approved', '==', true), limit(30))
          ),
        ]);

      let hasDbData = false;
      if (settingsSnap.exists()) {
        setSiteSettings(settingsSnap.data() as SiteSettings);
        hasDbData = true;
      }
      if (!srvSnap.empty) {
        setServices(srvSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) })));
        hasDbData = true;
      }
      if (!frmSnap.empty) {
        setFormations(frmSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FormationItem, 'id'>) })));
        hasDbData = true;
      }
      if (!prjSnap.empty) {
        setProjects(prjSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProjectItem, 'id'>) })));
        hasDbData = true;
      }
      if (!newsSnap.empty) {
        const items = newsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<NewsItem, 'id'>) }));
        items.sort((a, b) => (b.publishedDate || '').localeCompare(a.publishedDate || ''));
        setNews(items);
        hasDbData = true;
      }
      if (!faqSnap.empty) {
        const items = faqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FaqItem, 'id'>) }));
        items.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        setFaqs(items);
        hasDbData = true;
      }
      setTestimonials(
        tstSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TestimonialItem, 'id'>) }))
      );
      setIsFromDatabase(hasDbData);
    } catch (error) {
      console.warn('Public data load fell back to defaults:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  // Explicit staff-triggered catalog seeding (writes Section 17 defaults into Firestore)
  const seedInitialCatalog = useCallback(async () => {
    try {
      await setDoc(
        doc(db, 'site_settings', 'public'),
        { ...DEFAULT_SITE_SETTINGS, updatedAt: serverTimestamp() },
        { merge: true }
      );

      const batch = writeBatch(db);
      INITIAL_SERVICES.forEach((s, i) => {
        batch.set(doc(db, 'services', `srv_${String(i + 1).padStart(2, '0')}`), {
          ...s,
          updatedAt: serverTimestamp(),
        });
      });
      INITIAL_FORMATIONS.forEach((f, i) => {
        batch.set(doc(db, 'formations', `frm_${String(i + 1).padStart(2, '0')}`), {
          ...f,
          updatedAt: serverTimestamp(),
        });
      });
      INITIAL_PROJECTS.forEach((p, i) => {
        batch.set(doc(db, 'projects', `prj_${String(i + 1).padStart(2, '0')}`), {
          ...p,
          createdAt: serverTimestamp(),
        });
      });
      INITIAL_NEWS.forEach((n, i) => {
        batch.set(doc(db, 'news', `nws_${String(i + 1).padStart(2, '0')}`), {
          ...n,
          createdAt: serverTimestamp(),
        });
      });
      INITIAL_FAQS.forEach((f, i) => {
        batch.set(doc(db, 'faqs', `faq_${String(i + 1).padStart(2, '0')}`), f);
      });
      await batch.commit();
      await refreshPublicData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'catalog_seed');
    }
  }, [refreshPublicData]);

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
