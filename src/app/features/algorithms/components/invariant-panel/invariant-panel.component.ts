import { Component, Input } from '@angular/core';

export interface ReasoningState {
  currentStepDescription: string;
  invariant: string;
  whyThisStep: string;
  aiAnalogy: string;
}

@Component({
  selector: 'app-invariant-panel',
  templateUrl: './invariant-panel.component.html',
  styleUrls: ['./invariant-panel.component.scss']
})
export class InvariantPanelComponent {
  @Input() reasoning: ReasoningState | null = null;
}