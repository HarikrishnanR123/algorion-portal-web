import { Component, Input, Output, EventEmitter, ElementRef, ViewChild, AfterViewInit, OnChanges, SimpleChanges } from '@angular/core';

export interface VisualizationState {
  currentStep: number;
  totalSteps: number;
  data: any[];
  highlights: number[];
  validStates: number[];
  invalidStates: number[];
  metadata?: Record<string, any>;
}

@Component({
  selector: 'app-visualizer',
  templateUrl: './visualizer.component.html',
  styleUrls: ['./visualizer.component.scss']
})
export class VisualizerComponent implements AfterViewInit, OnChanges {
  @ViewChild('canvas', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;

  @Input() state: VisualizationState | null = null;
  @Input() isPlaying = false;
  @Input() speed = 1;

  @Output() elementClick = new EventEmitter<number>();
  @Output() speedChange = new EventEmitter<number>();

  private ctx: CanvasRenderingContext2D | null = null;

  ngAfterViewInit(): void {
    if (this.canvasRef) {
      this.ctx = this.canvasRef.nativeElement.getContext('2d');
      this.render();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['state'] && this.ctx) {
      this.render();
    }
  }

  onCanvasClick(event: MouseEvent): void {
    const rect = this.canvasRef.nativeElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const elementIndex = this.detectElementAtPosition(x, y);
    if (elementIndex !== -1) {
      this.elementClick.emit(elementIndex);
    }
  }

  onSpeedChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    const speed = parseFloat(target.value);
    this.speedChange.emit(speed);
  }

  private detectElementAtPosition(x: number, y: number): number {
    return -1;
  }

  isIndexHighlighted(index: number): boolean {
    return this.state?.highlights.includes(index) || false;
  }

  isIndexValid(index: number): boolean {
    return this.state?.validStates.includes(index) || false;
  }

  isIndexInvalid(index: number): boolean {
    if (!this.state?.metadata) return false;
    const { left, right } = this.state.metadata;
    if (this.state.metadata['status'] === 'not_found' || this.state.metadata['status'] === 'found') {
      return !this.state.validStates.includes(index);
    }
    return this.state.invalidStates.includes(index) || index < left || index > right;
  }

  isMidIndex(index: number): boolean {
    return this.state?.metadata?.['mid'] === index;
  }

  getSearchStatus(): string {
    return this.state?.metadata?.['status'] || 'idle';
  }

  private render(): void {
    if (!this.ctx) return;
    const canvas = this.canvasRef.nativeElement;
    this.ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}
