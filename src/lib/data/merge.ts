import { useCallback, useMemo } from "react";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { PersonRow } from "@/lib/supabase/database.types";

export interface MergePreview {
  winnerName: string;
  loserName: string;
  attendanceCount: number;
  groupsToMove: string[];
  rolesToMove: string[];
  conflictingGroups: string[]; // loser already in group winner is in
  conflictingRoles: string[]; // loser has role winner already has
}

export interface MergeActions {
  preview: (winnerId: string, loserId: string) => Promise<MergePreview>;
  merge: (winnerId: string, loserId: string) => Promise<void>;
}

export function useMergeActions(): MergeActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<MergeActions>(() => {
    const preview: MergeActions["preview"] = async (winnerId, loserId) => {
      const [winner, loser] = await Promise.all([
        db.people.get(winnerId),
        db.people.get(loserId),
      ]);
      if (!winner || !loser) throw new Error("אדם לא נמצא");

      const [loserAttendance, winnerMembers, loserMembers, winnerRoles, loserRoles, groups] =
        await Promise.all([
          db.attendance.where("person_id").equals(loserId).count(),
          db.group_members.where("person_id").equals(winnerId).filter((r) => !r.deleted_at).toArray(),
          db.group_members.where("person_id").equals(loserId).filter((r) => !r.deleted_at).toArray(),
          db.person_roles.where("person_id").equals(winnerId).filter((r) => !r.deleted_at).toArray(),
          db.person_roles.where("person_id").equals(loserId).filter((r) => !r.deleted_at).toArray(),
          db.groups.toArray(),
        ]);

      const groupById = new Map(groups.map((g) => [g.id, g.name]));
      const winnerGroupIds = new Set(winnerMembers.map((m) => m.group_id));
      const winnerRoleKeys = new Set(winnerRoles.map((r) => r.role));

      const conflictingGroups = loserMembers
        .filter((m) => winnerGroupIds.has(m.group_id))
        .map((m) => groupById.get(m.group_id) ?? m.group_id);

      const groupsToMove = loserMembers
        .filter((m) => !winnerGroupIds.has(m.group_id))
        .map((m) => groupById.get(m.group_id) ?? m.group_id);

      const conflictingRoles = loserRoles
        .filter((r) => winnerRoleKeys.has(r.role))
        .map((r) => r.role);

      const rolesToMove = loserRoles
        .filter((r) => !winnerRoleKeys.has(r.role))
        .map((r) => r.role);

      return {
        winnerName: winner.name,
        loserName: loser.name,
        attendanceCount: loserAttendance,
        groupsToMove,
        rolesToMove,
        conflictingGroups,
        conflictingRoles,
      };
    };

    const merge: MergeActions["merge"] = async (winnerId, loserId) => {
      requireOwner();
      const now = new Date().toISOString();

      const [winner, loser, attendanceRows, loserMembers, winnerMembers, loserRoles, winnerRoles] =
        await Promise.all([
          db.people.get(winnerId),
          db.people.get(loserId),
          db.attendance.where("person_id").equals(loserId).toArray(),
          db.group_members.where("person_id").equals(loserId).toArray(),
          db.group_members.where("person_id").equals(winnerId).toArray(),
          db.person_roles.where("person_id").equals(loserId).toArray(),
          db.person_roles.where("person_id").equals(winnerId).toArray(),
        ]);

      if (!winner || !loser) throw new Error("אדם לא נמצא");

      const winnerGroupIds = new Set(
        winnerMembers.filter((m) => !m.deleted_at).map((m) => m.group_id),
      );
      const winnerRoleKeys = new Set(
        winnerRoles.filter((r) => !r.deleted_at).map((r) => r.role),
      );

      // Move attendance rows to winner
      if (attendanceRows.length) {
        await sync.mutateMany(
          "attendance",
          attendanceRows.map((r) => ({ ...r, person_id: winnerId } as Record<string, unknown>)),
        );
      }

      // Move group memberships
      const memberMutations: Record<string, unknown>[] = [];
      for (const m of loserMembers) {
        if (m.deleted_at) continue;
        if (!winnerGroupIds.has(m.group_id)) {
          // Create winner's membership in this group
          memberMutations.push({
            group_id: m.group_id,
            person_id: winnerId,
            owner_id: m.owner_id,
            auto: m.auto,
            created_at: m.created_at,
            updated_at: now,
            client_updated_at: now,
            deleted_at: null,
          } as Record<string, unknown>);
        }
        // Soft-delete loser's membership
        memberMutations.push({ ...m, deleted_at: now } as Record<string, unknown>);
      }
      if (memberMutations.length) await sync.mutateMany("group_members", memberMutations);

      // Move roles
      const roleMutations: Record<string, unknown>[] = [];
      for (const r of loserRoles) {
        if (r.deleted_at) continue;
        if (!winnerRoleKeys.has(r.role)) {
          // Create winner's role
          roleMutations.push({
            person_id: winnerId,
            role: r.role,
            owner_id: r.owner_id,
            created_at: r.created_at,
            updated_at: now,
            client_updated_at: now,
            deleted_at: null,
          } as Record<string, unknown>);
        }
        // Soft-delete loser's role
        roleMutations.push({ ...r, deleted_at: now } as Record<string, unknown>);
      }
      if (roleMutations.length) await sync.mutateMany("person_roles", roleMutations);

      // Soft-delete the loser person
      await sync.mutate("people", { ...loser, deleted_at: now } as Record<string, unknown>);
    };

    return { preview, merge };
  }, [requireOwner]);
}

export function usePeopleForMerge(): PersonRow[] | undefined {
  return useMemo(() => undefined, []); // placeholder — component uses usePeople from queries
}
