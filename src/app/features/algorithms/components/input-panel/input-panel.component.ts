import { Component, Output, EventEmitter, Input } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-input-panel',
  templateUrl: './input-panel.component.html',
  styleUrls: ['./input-panel.component.scss']
})
export class InputPanelComponent {


  @Output() calculate = new EventEmitter<any>();
  @Output() reset = new EventEmitter<void>();

  isScrolling: boolean = false;
  private scrollTimeout: any;


  inputForm: FormGroup;

  constructor(private fb: FormBuilder) {
    this.inputForm = this.fb.group({
      array: ['1,2,3,4,5,6,7,8,9', Validators.required],
      target: [5, Validators.required],
      iotMode: [false]
    });
  }

  onCalculate(): void {
    if (this.inputForm.valid) {
      const array = this.parseArray(this.inputForm.value.array);
      const target = this.inputForm.value.target;
      this.calculate.emit({ array, target });
    }
  }

  onReset(): void {
    this.inputForm.reset({
      array: '1,2,3,4,5,6,7,8,9',
      target: 5,
      iotMode: false
    });
    this.reset.emit();
  }

  onScroll(): void {
    this.isScrolling = true;
    clearTimeout(this.scrollTimeout);

    this.scrollTimeout = setTimeout(() => {
      this.isScrolling = false;
    }, 1000); // Hide after 1 second of no scrolling
  }


  private parseArray(value: string): number[] {
    try {
      return value.split(',').map(v => parseInt(v.trim(), 10)).filter(n => !isNaN(n));
    } catch {
      return [];
    }
  }

  getAlgorithmTitle(): string {
    return 'Binary Search Visualizer';
  }

  getAlgorithmSubtitle(): string {
    return 'Enter array values and target for IoT simulation';
  }

  getButtonText(): string {
    return 'Search';
  }
}
