import {
  GSS_LEAD_THRESHOLDS,
  GSS_MUTUAL_EXCLUSION_GROUPS,
  GSS_SCORING_WEIGHTS,
} from './constants';
import type {
  GssConversationState,
  GssLeadCategory,
  GssScoringAction,
} from './types';

export function applyScoringAction(
  state: GssConversationState,
  action: GssScoringAction,
  customWeights?: Partial<Record<GssScoringAction, number>>,
): GssConversationState {
  if (state.doNotContact) return state;
  if (state.scoredActions.includes(action)) {
    return state;
  }

  const weight = customWeights?.[action] ?? GSS_SCORING_WEIGHTS[action] ?? 0;
  const nextActions = [...state.scoredActions, action];
  const nextScore = Math.min(
    GSS_LEAD_THRESHOLDS.maxScore,
    state.leadScore + weight,
  );

  const updated: GssConversationState = {
    ...state,
    scoredActions: nextActions,
    leadScore: nextScore,
  };
  return {
    ...updated,
    leadCategory: recomputeLeadCategory(updated),
  };
}

export function recomputeLeadCategory(
  state: GssConversationState,
): GssLeadCategory {
  if (state.doNotContact || state.mode === 'opted_out') {
    return 'do_not_contact';
  }
  if (
    state.missedDeadline === true &&
    state.applicationStatus !== 'submitted'
  ) {
    return 'not_applying';
  }

  const hasGenuineInterest =
    state.currentGssInterest === 'interested' ||
    state.callbackRequested ||
    state.campusVisitRequested ||
    state.scoredActions.includes('considering_gss') ||
    state.scoredActions.includes('requested_counselling') ||
    state.scoredActions.includes('requested_campus_visit');

  if (state.leadScore >= GSS_LEAD_THRESHOLDS.hotMin && hasGenuineInterest) {
    return 'hot';
  }
  if (state.leadScore >= GSS_LEAD_THRESHOLDS.warmMin) {
    return 'warm';
  }
  if (state.leadScore >= GSS_LEAD_THRESHOLDS.potentialMin) {
    return 'potential';
  }
  return 'unknown';
}

export interface ReconciledTagsResult {
  added: string[];
  removed: string[];
  transitions: Array<{ previous: string | null; next: string }>;
}

/**
 * Compute tag additions/removals while reconciling mutually exclusive status groups
 * so contradictory current-status tags never co-exist on a contact.
 */
export function reconcileTags(
  currentContactTags: string[],
  tagsToAdd: string[],
  tagsToRemove: string[] = [],
): ReconciledTagsResult {
  const currentSet = new Set(currentContactTags);
  const removedSet = new Set<string>(
    tagsToRemove.filter((t) => currentSet.has(t)),
  );
  const addedList: string[] = [];
  const transitions: Array<{ previous: string | null; next: string }> = [];

  for (const tag of tagsToAdd) {
    for (const group of GSS_MUTUAL_EXCLUSION_GROUPS) {
      if (group.includes(tag)) {
        for (const sibling of group) {
          if (sibling !== tag && currentSet.has(sibling)) {
            removedSet.add(sibling);
            transitions.push({ previous: sibling, next: tag });
          }
        }
      }
    }

    if (!currentSet.has(tag)) {
      addedList.push(tag);
      if (!transitions.some((tr) => tr.next === tag)) {
        transitions.push({ previous: null, next: tag });
      }
    }
  }

  return {
    added: [...new Set(addedList)],
    removed: [...removedSet],
    transitions,
  };
}
