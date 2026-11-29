import {
  WorksheetAgeGroup,
  WorksheetBundleType,
  WorksheetCategory,
  WorksheetDifficulty
} from '../../core/models/worksheet.model';

export function ageGroupLabel(age: WorksheetAgeGroup): string {
  const map: Record<WorksheetAgeGroup, string> = {
    '3-6': '3 – 6 سنوات',
    '6-9': '6 – 9 سنوات',
    '9-12': '9 – 12 سنة',
    '3-7': '3 – 7 سنوات',
    '3-12': '3 – 12 سنة'
  };
  return map[age] ?? age;
}

export function difficultyLabel(diff: WorksheetDifficulty): string {
  const map: Record<WorksheetDifficulty, string> = {
    level_1: 'المستوى 1 (مبتدئ)',
    level_2: 'المستوى 2 (متوسط)',
    level_3: 'المستوى 3 (متقدم)',
    all_levels: 'المستويات 1–3'
  };
  return map[diff] ?? diff;
}

export function categoryLabel(cat: WorksheetCategory): string {
  const map: Record<WorksheetCategory, string> = {
    all_skills: 'باقة شاملة',
    visual_perception: 'إدراك بصري وتركيز',
    pre_writing: 'تأسيس وما قبل الكتابة',
    academic: 'مهارات أكاديمية'
  };
  return map[cat] ?? cat;
}

export function bundleLabel(bundle: WorksheetBundleType): string {
  const map: Record<WorksheetBundleType, string> = {
    all_skills_bundle: 'كل المهارات لمستوى',
    one_skill_all_levels: 'مهارة لكل المستويات',
    one_skill_one_level: 'مهارة ومستوى محدد'
  };
  return map[bundle] ?? bundle;
}
