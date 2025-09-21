import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ClarkUniversityMapComponent } from './clark-university-map/clark-university-map';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ClarkUniversityMapComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('UniversityCampusNavigator');
}