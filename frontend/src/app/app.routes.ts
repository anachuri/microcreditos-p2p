import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
  { path: 'pedir-credito', loadComponent: () => import('./features/borrower/borrower.component').then((m) => m.BorrowerComponent) },
  { path: 'invertir', loadComponent: () => import('./features/lender/lender.component').then((m) => m.LenderComponent) },
  { path: 'como-funciona', loadComponent: () => import('./features/como-funciona/como-funciona.component').then((m) => m.ComoFuncionaComponent) },
  { path: '**', redirectTo: '' },
];
