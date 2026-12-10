import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { HospitaisPageRoutingModule } from './hospitais-routing.module';

import { HospitaisPage } from './hospitais.page';

import {ComponentsModule} from "../../components/components.module";

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    HospitaisPageRoutingModule, 
    ComponentsModule
  ],
  declarations: [HospitaisPage]
})
export class HospitaisPageModule {}
