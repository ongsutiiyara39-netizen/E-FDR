import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch, apiPost } from '../lib/apiClient';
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

interface PublicCatalogResponse {
  siteSettings?: SiteSettings | null;
  services?: ServiceItem[];
  formations?: FormationItem[];
  projects?: ProjectItem[];
  news?: NewsItem[];
  faqs?: FaqItem[];
  testimonials?: TestimonialItem[];
  isFromDatabase?: boolean;
}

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
      const data = await apiFetch<PublicCatalogResponse>('/api/public/catalog', {
        skipAuthClearOn401: true,
      });

      if (data.siteSettings) {
        setSiteSettings(data.siteSettings);
      }
      if (Array.isArray(data.services) && data.services.length > 0) {
        setServices(data.services);
      }
      if (Array.isArray(data.formations) && data.formations.length > 0) {
        setFormations(data.formations);
      }
      if (Array.isArray(data.projects) && data.projects.length > 0) {
        setProjects(data.projects);
      }
      if (Array.isArray(data.news) && data.news.length > 0) {
        const sorted = [...data.news].sort((a, b) =>
          (b.publishedDate || '').localeCompare(a.publishedDate || '')
        );
        setNews(sorted);
      }
      if (Array.isArray(data.faqs) && data.faqs.length > 0) {
        const sorted = [...data.faqs].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        setFaqs(sorted);
      }
      if (Array.isArray(data.testimonials)) {
        setTestimonials(data.testimonials);
      }
      setIsFromDatabase(Boolean(data.isFromDatabase));
    } catch (error) {
      console.warn('Chargement du catalogue public replié sur les valeurs par défaut:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPublicData();
  }, [refreshPublicData]);

  const seedInitialCatalog = useCallback(async () => {
    await apiPost('/api/admin/seed-catalog');
    await refreshPublicData();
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
