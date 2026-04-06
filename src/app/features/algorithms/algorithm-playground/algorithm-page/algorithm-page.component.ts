// Binary Search Visualizer Page
import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { AlgorithmStateService, VisualizationState, ReasoningState } from '../../services/algorithm-state.service';

@Component({
  selector: 'app-algorithm-page',
  templateUrl: './algorithm-page.component.html',
  styleUrls: ['./algorithm-page.component.scss']
})

export class AlgorithmPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  visualizationState: VisualizationState | null = null;
  reasoningState: ReasoningState | null = null;

  isReasoningScrolling: boolean = false;
  private scrollTimeout: any;

  moduleDropdownOpen = false;

  constructor(
    private algorithmState: AlgorithmStateService,
    private router: Router
  ) { }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as Element;
    if (!target.closest('.module-switcher')) {
      this.moduleDropdownOpen = false;
    }
  }

  toggleModuleDropdown(): void {
    this.moduleDropdownOpen = !this.moduleDropdownOpen;
  }

  navigateTo(path: string): void {
    this.moduleDropdownOpen = false;
    this.router.navigate([path]);
  }

  ngOnInit(): void {
    this.algorithmState.visualizationState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => this.visualizationState = state);

    this.algorithmState.reasoningState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => this.reasoningState = state);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onCalculate(data: any): void {
    this.algorithmState.executeBinarySearch(data.array, data.target);
  }

  onReset(): void {
    this.algorithmState.reset();
  }

  onReasoningScroll(): void {
    this.isReasoningScrolling = true;
    clearTimeout(this.scrollTimeout);

    this.scrollTimeout = setTimeout(() => {
      this.isReasoningScrolling = false;
    }, 1000);
  }
}