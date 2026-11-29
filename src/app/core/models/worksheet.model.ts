export type WorksheetAgeGroup = '3-6' | '6-9' | '9-12' | '3-7' | '3-12';
export type WorksheetDifficulty = 'level_1' | 'level_2' | 'level_3' | 'all_levels';
export type WorksheetCategory = 'visual_perception' | 'pre_writing' | 'academic' | 'all_skills';
export type WorksheetBundleType = 'one_skill_one_level' | 'one_skill_all_levels' | 'all_skills_bundle';

export interface WorksheetItem {
  _id: string;
  slug: string;
  title: string;
  titleEn: string;
  description: string;
  ageGroup: WorksheetAgeGroup;
  difficulty: WorksheetDifficulty;
  exerciseCategory: WorksheetCategory;
  bundleType: WorksheetBundleType;
  skills: string[];
  previewFileId: string;
  previewUrl: string;
  coverImageUrl: string;
  hasFullFile: boolean;
  fullDownloadUrl?: string;
  price: number;
  pageCountLabel: string;
  order: number;
  isActive?: boolean;
}

export interface WorksheetFilterParams {
  ageGroup?: WorksheetAgeGroup | '';
  difficulty?: WorksheetDifficulty | '';
  exerciseCategory?: WorksheetCategory | '';
  bundleType?: WorksheetBundleType | '';
}

export interface WorksheetPayload {
  slug: string;
  title: string;
  titleEn: string;
  description: string;
  ageGroup: WorksheetAgeGroup;
  difficulty: WorksheetDifficulty;
  exerciseCategory: WorksheetCategory;
  bundleType: WorksheetBundleType;
  skills: string[];
  previewFileId: string;
  previewUrl: string;
  coverImageUrl: string;
  fullDownloadUrl: string;
  price: number;
  pageCountLabel: string;
  order: number;
  isActive: boolean;
}
