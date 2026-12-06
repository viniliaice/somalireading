/**
 * One component per activity kind. Each is a separate chunk, loaded the first time a lesson
 * needs it, so a stage only downloads the activities it uses.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { ActivityKind } from '../types';
import type { ActivityProps } from './types';

export const ACTIVITIES: Record<ActivityKind, LazyExoticComponent<ComponentType<ActivityProps>>> = {
  meet: lazy(() => import('../activities/meet')),
  blend: lazy(() => import('../activities/blend')),
  read: lazy(() => import('../activities/read')),
  picture: lazy(() => import('../activities/picture')),
  listen: lazy(() => import('../activities/listen')),
  write: lazy(() => import('../activities/write')),
  comprehend: lazy(() => import('../activities/comprehend')),
};
