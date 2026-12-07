import { MODULE_MAP, type FeatureStatus, type ModuleId } from '@/lib/registry';
import type { AccountRole } from '@/lib/auth/roles';

export interface ModuleEntitlement {
  moduleId: ModuleId;
  status: FeatureStatus;
  enabledForWorkspace: boolean;
  canConfigure: boolean;
}

const CONFIGURE_ROLES: Set<AccountRole> = new Set(['owner', 'admin']);

/**
 * Resolves whether a module is operational in the workspace and whether the
 * current role may configure its settings.
 */
export function getModuleEntitlement(
  moduleId: ModuleId,
  role: AccountRole = 'viewer',
  betaOptIn = false,
): ModuleEntitlement {
  const mod = MODULE_MAP[moduleId];
  const enabledForWorkspace =
    mod.status === 'available' || (mod.status === 'beta' && betaOptIn);

  return {
    moduleId,
    status: mod.status,
    enabledForWorkspace,
    canConfigure: CONFIGURE_ROLES.has(role),
  };
}
