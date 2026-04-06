import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DisasterReliefPageComponent } from './disaster-relief-page/disaster-relief-page.component';
import { ReliefCenterPageComponent } from './relief-center-page/relief-center-page.component';

export const disasterReliefRoutes: Routes = [
  { path: 'dashboard', component: DisasterReliefPageComponent },
  { path: 'relief-center', component: ReliefCenterPageComponent },
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' }
];



