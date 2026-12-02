import { ChangeDetectionStrategy, Component } from '@angular/core';
import { CoursesCatalogComponent } from '../courses-catalog/courses-catalog.component';

@Component({
  selector: 'app-courses-page',
  imports: [CoursesCatalogComponent],
  templateUrl: './courses-page.component.html',
  styleUrl: './courses-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CoursesPageComponent {}
