import { Component, Input } from '@angular/core';
import { ReasoningState } from '../invariant-panel/invariant-panel.component';

@Component({
  selector: 'app-ai-insight-panel',
  templateUrl: './ai-insight-panel.component.html',
  styleUrls: ['./ai-insight-panel.component.scss']
})
export class AiInsightPanelComponent {
  @Input() reasoning: ReasoningState | null = null;
  @Input() currentStep = 0;
}