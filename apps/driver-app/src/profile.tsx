import { useApi, useAuth, type ApiState } from '@rentbook/mobile';
import type { PartnerProfileDto } from '@rentbook/types';
import { createContext, useContext, type ReactNode } from 'react';

const ProfileContext = createContext<ApiState<PartnerProfileDto> | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const profile = useApi<PartnerProfileDto>(me ? `/partner/profile?u=${me.id}` : null, {
    interval: 60_000,
  });
  return <ProfileContext.Provider value={profile}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside <ProfileProvider>');
  return ctx;
}
