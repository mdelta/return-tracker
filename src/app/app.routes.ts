import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./ui/pages/return-list/return-list.page').then((m) => m.ReturnListPage),
  },
  {
    path: 'returns/new',
    loadComponent: () => import('./ui/pages/return-edit/return-edit.page').then((m) => m.ReturnEditPage),
  },
  {
    path: 'returns/:id',
    loadComponent: () => import('./ui/pages/return-detail/return-detail.page').then((m) => m.ReturnDetailPage),
  },
  {
    path: 'returns/:id/edit',
    loadComponent: () => import('./ui/pages/return-edit/return-edit.page').then((m) => m.ReturnEditPage),
  },
  {
    path: 'settings',
    loadComponent: () => import('./ui/pages/settings/settings.page').then((m) => m.SettingsPage),
  },
  {
    path: 'settings/carriers',
    loadComponent: () => import('./ui/pages/carrier-settings/carrier-settings.page').then((m) => m.CarrierSettingsPage),
  },
  {
    path: '**',
    redirectTo: '',
  },
];
