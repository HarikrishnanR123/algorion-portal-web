import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AiInsightPanelComponent } from './ai-insight-panel.component';

describe('AiInsightPanelComponent', () => {
  let component: AiInsightPanelComponent;
  let fixture: ComponentFixture<AiInsightPanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiInsightPanelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AiInsightPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
