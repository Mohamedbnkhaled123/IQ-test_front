import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  inject,
  input,
  output
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { WorksheetItem } from '../../../core/models/worksheet.model';
import { ageGroupLabel, categoryLabel, difficultyLabel } from '../worksheets-labels.util';

@Component({
  selector: 'app-worksheet-preview-modal',
  imports: [],
  templateUrl: './worksheet-preview-modal.component.html',
  styleUrl: './worksheet-preview-modal.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorksheetPreviewModalComponent {
  private readonly sanitizer = inject(DomSanitizer);

  readonly sheet = input.required<WorksheetItem>();
  readonly closed = output<void>();

  readonly ageText = computed(() => ageGroupLabel(this.sheet().ageGroup));
  readonly levelText = computed(() => difficultyLabel(this.sheet().difficulty));
  readonly catText = computed(() => categoryLabel(this.sheet().exerciseCategory));

  readonly safeExternalUrl = computed<string | null>(() => {
    const raw = (this.sheet().previewUrl || '').trim();
    return /^https?:\/\//i.test(raw) ? raw : null;
  });

  readonly safePreviewUrl = computed<SafeResourceUrl | null>(() => {
    const raw = (this.sheet().previewUrl || '').trim();
    if (!raw.startsWith('https://drive.google.com/file/d/')) {
      return null;
    }
    return this.sanitizer.bypassSecurityTrustResourceUrl(raw);
  });

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    this.close();
  }

  close(): void {
    this.closed.emit();
  }
}
