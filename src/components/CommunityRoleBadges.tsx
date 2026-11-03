import { useContext } from "react";
import type { Unit } from "../logic/combination";
import { COMMUNITY_ROLES, communityRoleConditions, communityRoleDescription, hasCommunityRole } from "../logic/communityRoles";
import { CommunityRolePreferencesContext } from "../logic/communityRolePreferences";
import { Icon } from "./Icon";
import styles from "./CommunityRoleBadges.module.css";
import colors from "./RoleColors.module.css";

export function CommunityRoleBadges({ unit }: { unit: Unit }) {
  const enabled = useContext(CommunityRolePreferencesContext);
  const roles = COMMUNITY_ROLES.filter((role) => enabled[role] && hasCommunityRole(unit, role));
  if (!roles.length) return null;
  return <span className={styles.badges}>
    {roles.map((role) => <span key={role} className={`${styles.badge} ${colors[role]}`} data-community-role={role}
      role="img" aria-label={communityRoleDescription(unit, role)} title={communityRoleDescription(unit, role)}>
      <Icon name={role} size={12} />
      {communityRoleConditions(unit, role).length > 0 && <sup>*</sup>}
    </span>)}
  </span>;
}
