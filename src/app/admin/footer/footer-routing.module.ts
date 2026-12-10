import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { FooterPage } from './footer.page';

const routes: Routes = [
  {
    path: '',
    component: FooterPage,
    children: [
      {
        path: 'home',
        loadChildren: () =>
          import('../home/home.module').then((m) => m.HomePageModule),
      },
      {
        path: 'agendamentos',
        loadChildren: () =>
          import('../agendamentos/agendamentos.module').then((m) => m.AgendamentosPageModule),
      },
      {
        path: 'hospitais',
        loadChildren: () =>
          import('../hospitais/hospitais.module').then((m) => m.HospitaisPageModule),
      },
      {
        path: 'medicos',
        loadChildren: () =>
          import('../medicos/medicos.module').then((m) => m.MedicosPageModule),
      },
      {
        path: '',
        redirectTo: 'home',
        pathMatch: 'full',
      },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class FooterPageRoutingModule {}