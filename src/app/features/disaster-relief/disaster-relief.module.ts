import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';


import { DisasterReliefPageComponent } from './disaster-relief-page/disaster-relief-page.component';
import { SetupPanelComponent } from './components/setup-panel/setup-panel.component';
import { TrackerPanelComponent } from './components/tracker-panel/tracker-panel.component';
import { ReliefCenterPageComponent } from './relief-center-page/relief-center-page.component';
import { RouterModule } from '@angular/router';
import { routes } from '../../app.routes';
import { disasterReliefRoutes } from './disaster-relief-routing.module';

@NgModule({
  declarations: [
    DisasterReliefPageComponent,
    SetupPanelComponent,
    TrackerPanelComponent,
    ReliefCenterPageComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    RouterModule.forChild(disasterReliefRoutes),
  ]
})
export class DisasterReliefModule {}
