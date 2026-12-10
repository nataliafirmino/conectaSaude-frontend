import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { ConsultasPageRoutingModule } from './consultas-routing.module';
import { ComponentsModule } from '../components/components.module'; 
import { ConsultasPage } from './consultas.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    ComponentsModule,
    ConsultasPageRoutingModule
  ],
  declarations: [ConsultasPage]
})
export class ConsultasPageModule {}
