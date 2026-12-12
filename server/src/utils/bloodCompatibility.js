/**
 * Maps recipient blood group -> compatible donor blood groups (RBC compatibility).
 */
export const COMPATIBLE_DONORS_FOR_RECIPIENT = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function getAllowedDonorBloodGroups(recipientBloodGroup, includeCompatible = false) {
  if (!recipientBloodGroup) return null;
  if (!includeCompatible) return [recipientBloodGroup];
  return COMPATIBLE_DONORS_FOR_RECIPIENT[recipientBloodGroup] || [recipientBloodGroup];
}
