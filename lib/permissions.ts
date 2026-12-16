import { OrgRole, PermissionCheckResult } from '@/types';

/**
 * 5M BBOX 2.0 Enterprise Governance Engine
 * Implements strict multi-tier permissions matching PostgreSQL RLS specifications
 */

export const BBOX_GOVERNANCE = {
  /**
   * Group/Channel Creation:
   * Only CEO and HOD can create groups/channels.
   * HR and MEMBER cannot create new groups.
   */
  canCreateGroup(role: OrgRole): PermissionCheckResult {
    if (role === 'CEO' || role === 'HOD') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Role '${role}' is not authorized to create workspace groups. Only CEO and HODs have channel provisioning privileges.`,
    };
  },

  /**
   * Group Membership Management:
   * Only CEO and HOD can invite or remove members.
   * Regular members and HR cannot alter departmental memberships.
   */
  canManageGroupMembership(role: OrgRole, isGroupAdmin: boolean = false): PermissionCheckResult {
    if (role === 'CEO' || (role === 'HOD' && isGroupAdmin)) {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: `Only CEO and assigned HOD group administrators can invite or remove team members.`,
    };
  },

  /**
   * Message Deletion / Archival:
   * Regular MEMBER has 0% delete power (Immutable audit record).
   * Only CEO and HOD can soft-delete messages, and it requires an audit reason.
   */
  canDeleteMessage(role: OrgRole): PermissionCheckResult {
    if (role === 'CEO' || role === 'HOD') {
      return { allowed: true };
    }
    if (role === 'MEMBER') {
      return {
        allowed: false,
        reason: 'CRITICAL AUDIT POLICY: Team Members cannot delete or redact published messages. Records are immutable for corporate accountability.',
      };
    }
    return {
      allowed: false,
      reason: 'Role is not authorized to archive or redact communication records.',
    };
  },

  /**
   * Employee Removal / Offboarding Initiation:
   * HR and HOD can initiate offboarding requests.
   */
  canInitiateEmployeeRemoval(role: OrgRole): PermissionCheckResult {
    if (role === 'CEO' || role === 'HOD' || role === 'HR') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'Only HR, HOD, and Executive roles can initiate employee lifecycle or offboarding requests.',
    };
  },

  /**
   * Employee Removal / Offboarding Approval:
   * STRICT GOVERNANCE: ONLY CEO CAN VERIFY AND APPROVE EMPLOYEE REMOVAL!
   * HR or HOD cannot finalize employee deactivations.
   */
  canApproveEmployeeRemoval(role: OrgRole): PermissionCheckResult {
    if (role === 'CEO') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'GOVERNANCE VIOLATION: Employee removal strictly requires verified CEO approval. HR/HOD requests remain pending until executive sign-off.',
    };
  },

  /**
   * Group Conversation & File Access (HR Confidentiality Boundary):
   * HR has NO access to groups HR is not an explicit member of!
   * Prevents HR snooping on Executive, Finance, Production or Tech groups.
   */
  canAccessGroupContent(
    userRole: OrgRole,
    isGroupMember: boolean,
    isPrivate: boolean = true
  ): PermissionCheckResult {
    // If user is an explicit group member, access is granted
    if (isGroupMember) {
      return { allowed: true };
    }

    // CEO has executive oversight for audit purposes
    if (userRole === 'CEO') {
      return { allowed: true };
    }

    // HR CANNOT ACCESS UNJOINED GROUPS!
    if (userRole === 'HR') {
      return {
        allowed: false,
        reason: 'SECURITY RESTRICTION: HR accounts are strictly restricted from accessing departmental conversations or confidential documents unless explicitly invited as an active participant.',
      };
    }

    // MEMBER cannot access unjoined private groups
    if (!isPrivate) {
      return { allowed: true };
    }

    return {
      allowed: false,
      reason: 'Access denied: You must be an invited member of this group to view topics and documents.',
    };
  },

  /**
   * Audit Trail Inspection:
   * CEO has full access; HOD has departmental access.
   * MEMBER has no audit event view.
   */
  canViewAuditLogs(role: OrgRole): PermissionCheckResult {
    if (role === 'CEO' || role === 'HOD') {
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'Audit logs and administrative event trails are restricted to CEO and Department Heads.',
    };
  },
};
