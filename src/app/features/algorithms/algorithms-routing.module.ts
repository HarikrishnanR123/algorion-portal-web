import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AlgorithmPageComponent } from './algorithm-playground/algorithm-page/algorithm-page.component';

const routes: Routes = [
  { path: 'playground',component: AlgorithmPageComponent}
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AlgorithmsRoutingModule {}
