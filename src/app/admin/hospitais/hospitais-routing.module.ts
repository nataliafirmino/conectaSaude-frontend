import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { HospitaisPage } from './hospitais.page';

const routes: Routes = [
  {
    path: '',
    component: HospitaisPage
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class HospitaisPageRoutingModule {}
