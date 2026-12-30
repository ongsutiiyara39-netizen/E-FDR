import type {
  FaqItem,
  FormationItem,
  NewsItem,
  ProjectItem,
  ServiceItem,
  SiteSettings,
} from '../types';
import {
  DEFAULT_SITE_SETTINGS as SERVER_DEFAULT_SITE_SETTINGS,
  INITIAL_FAQS as SERVER_INITIAL_FAQS,
  INITIAL_FORMATIONS as SERVER_INITIAL_FORMATIONS,
  INITIAL_NEWS as SERVER_INITIAL_NEWS,
  INITIAL_PROJECTS as SERVER_INITIAL_PROJECTS,
  INITIAL_SERVICES as SERVER_INITIAL_SERVICES,
} from '../../server/defaults';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  ...SERVER_DEFAULT_SITE_SETTINGS,
};

export const INITIAL_SERVICES: Omit<ServiceItem, 'id'>[] = SERVER_INITIAL_SERVICES.map(
  ({ id: _id, ...rest }) => rest
);

export const INITIAL_FORMATIONS: Omit<FormationItem, 'id'>[] = SERVER_INITIAL_FORMATIONS.map(
  ({ id: _id, ...rest }) => rest
);

export const INITIAL_PROJECTS: Omit<ProjectItem, 'id'>[] = SERVER_INITIAL_PROJECTS.map(
  ({ id: _id, ...rest }) => rest
);

export const INITIAL_NEWS: Omit<NewsItem, 'id'>[] = SERVER_INITIAL_NEWS.map(
  ({ id: _id, ...rest }) => ({
    ...rest,
    kind: rest.kind as NewsItem['kind'],
  })
);

export const INITIAL_FAQS: Omit<FaqItem, 'id'>[] = SERVER_INITIAL_FAQS.map(
  ({ id: _id, ...rest }) => rest
);
