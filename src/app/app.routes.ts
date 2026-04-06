import { Routes } from '@angular/router';

export const routes: Routes = [
  {path: 'algorithms',loadChildren: () => import('./features/algorithms/algorithms.module').then(m => m.AlgorithmsModule)},
  {path: 'disaster-relief',loadChildren: () => import('./features/disaster-relief/disaster-relief.module').then(m => m.DisasterReliefModule)},
  { path: '', redirectTo: 'algorithms/playground', pathMatch: 'full' }
];

