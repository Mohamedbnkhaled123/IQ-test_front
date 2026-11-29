import { ChangeDetectionStrategy, Component } from '@angular/core';
import { WorksheetsCatalogComponent } from '../worksheets-catalog/worksheets-catalog.component';

@Component({
  selector: 'app-worksheets-page',
  imports: [WorksheetsCatalogComponent],
  templateUrl: './worksheets-page.component.html',
  styleUrl: './worksheets-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class WorksheetsPageComponent {}
