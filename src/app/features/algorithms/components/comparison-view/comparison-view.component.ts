import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';

export interface ComplexityData {
  timeComplexity: string;
  spaceComplexity: string;
  dataPoints: number[];
}

@Component({
  selector: 'app-comparison-view',
  templateUrl: './comparison-view.component.html',
  styleUrls: ['./comparison-view.component.scss']
})
export class ComparisonViewComponent implements OnChanges {
 @Input() bruteForce: any | null = null;
 @Input() optimal: any | null = null;


  maxDataPoint = 100;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['bruteForce'] || changes['optimal']) {
      this.calculateMaxDataPoint();
    }
  }

  private calculateMaxDataPoint(): void {
    const allPoints = [
      ...(this.bruteForce?.dataPoints || []),
      ...(this.optimal?.dataPoints || [])
    ];
    this.maxDataPoint = Math.max(...allPoints, 100);
  }

  getBarHeight(value: number): number {
    return (value / this.maxDataPoint) * 100;
  }
}