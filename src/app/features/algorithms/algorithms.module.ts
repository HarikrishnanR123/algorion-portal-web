import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AlgorithmsRoutingModule } from './algorithms-routing.module';
import { AlgorithmPageComponent } from './algorithm-playground/algorithm-page/algorithm-page.component';

import { InputPanelComponent } from './components/input-panel/input-panel.component';
import { VisualizerComponent } from './components/visualizer/visualizer.component';
import { InvariantPanelComponent } from './components/invariant-panel/invariant-panel.component';
import { AiInsightPanelComponent } from './components/ai-insight-panel/ai-insight-panel.component';
import { ComparisonViewComponent } from './components/comparison-view/comparison-view.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

@NgModule({
  declarations: [
    AlgorithmPageComponent,
    InputPanelComponent,
    VisualizerComponent,
    InvariantPanelComponent,
    AiInsightPanelComponent,
    ComparisonViewComponent
  ],
  imports: [
    CommonModule,
     ReactiveFormsModule,
      FormsModule,
    AlgorithmsRoutingModule
  ]
})
export class AlgorithmsModule {}
