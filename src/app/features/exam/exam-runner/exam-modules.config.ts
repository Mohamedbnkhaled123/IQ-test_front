export interface ExamModuleMeta {
  section: number;
  ordinal: string;
  title: string;
  coverImageUrl: string;
  tip: string;
}

export const EXAM_MODULES: ExamModuleMeta[] = [
  {
    section: 1,
    ordinal: 'أولاً',
    title: 'المهارات والتركيز والذاكرة البصرية',
    coverImageUrl: '/exam-images/module_1_cover.jpg',
    tip: 'ركّز جيداً في التفاصيل البصرية، مواقع الأشكال، وعدّ العناصر بدقة قبل انتهاء المؤقت.'
  },
  {
    section: 2,
    ordinal: 'ثانياً',
    title: 'الذكاء التخيلي والتفكير المنطقي',
    coverImageUrl: '/exam-images/module_2_cover.jpg',
    tip: 'اقرأ كل موقف بتمعن وفكّر في الاستنتاج المنطقي الأدق والأوضح.'
  },
  {
    section: 3,
    ordinal: 'ثالثاً',
    title: 'الحسابات الذهنية',
    coverImageUrl: '/exam-images/module_3_cover.jpg',
    tip: 'أجرِ العمليات الحسابية ذهنياً بهدوء وأدخل القيمة الرقمية الصحيحة.'
  },
  {
    section: 4,
    ordinal: 'رابعاً',
    title: 'تحليل الشخصية',
    coverImageUrl: '/exam-images/module_4_cover.jpg',
    tip: 'اختر الاستجابة الأقرب لطبيعتك وتصرفك الحقيقي في المواقف اليومية.'
  }
];

export function formatDurationSeconds(totalSeconds: number | null | undefined): string {
  const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (secs <= 0) {
    return 'حسب توقيت الأسئلة';
  }
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  if (mins === 0) return `${rem} ثانية`;
  if (rem === 0) return mins === 1 ? 'دقيقة واحدة' : mins === 2 ? 'دقيقتان' : `${mins} دقائق`;
  return `${mins} د و ${rem} ث`;
}

export function getModuleMeta(section: number): ExamModuleMeta {
  return (
    EXAM_MODULES.find((m) => m.section === section) ?? {
      section,
      ordinal: `المرحلة ${section}`,
      title: 'مرحلة الاختبار',
      coverImageUrl: '/exam-images/cover_hero.jpg',
      tip: 'أجب عن كل سؤال قبل انتهاء المؤقت.'
    }
  );
}
