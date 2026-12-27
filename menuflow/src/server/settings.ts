import 'server-only';
import { cache } from 'react';
import { system } from './db';
import { FeaturesSchema, LimitsSchema, type Plan } from '@/lib/plans';

export type PlatformSettings = {
  brand_name: string; support_email: string; support_phone: string; legal_name: string;
  legal_address: string; vat_number: string; privacy_email: string; grace_days: number;
};
export const getSettings = cache(async (): Promise<PlatformSettings> =>
  (await system((sql) => sql<PlatformSettings[]>`
    select brand_name, support_email, support_phone, legal_name, legal_address, vat_number, privacy_email, grace_days
    from platform_settings`))[0]);

export const parsePlan = (row: Plan): Plan =>
  ({ ...row, features: FeaturesSchema.parse(row.features), limits: LimitsSchema.parse(row.limits) });
export const getPlans = cache(async (): Promise<Plan[]> =>
  (await system((sql) => sql<Plan[]>`select * from plans order by position`)).map(parsePlan));
