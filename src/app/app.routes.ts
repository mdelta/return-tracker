import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./ui/pages/home/home.page').then((m) => m.HomePage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
