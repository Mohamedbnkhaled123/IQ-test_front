import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from './shared/components/navbar/navbar.component';
import { NeuralBackdropComponent } from './shared/components/neural-backdrop/neural-backdrop.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, NeuralBackdropComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App {}
