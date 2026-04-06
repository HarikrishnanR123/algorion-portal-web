import { ComponentFixture, TestBed } from '@angular/core/testing';

import { InvariantPanelComponent } from './invariant-panel.component';

describe('InvariantPanelComponent', () => {
  let component: InvariantPanelComponent;
  let fixture: ComponentFixture<InvariantPanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InvariantPanelComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(InvariantPanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
