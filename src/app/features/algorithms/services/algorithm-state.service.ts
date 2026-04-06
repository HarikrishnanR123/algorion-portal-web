import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';

export interface VisualizationState {
  currentStep: number;
  totalSteps: number;
  data: number[];
  highlights: number[];
  validStates: number[];
  invalidStates: number[];
  metadata?: BinarySearchStep;
}

export interface ReasoningState {
  currentStepDescription: string;
  invariant: string;
  whyThisStep: string;
  aiAnalogy: string;
}

export interface BinarySearchStep {
  left: number;
  right: number;
  mid: number;
  status: 'checking' | 'found' | 'not_found' | 'searching';
}

export interface BinarySearchRequest {
  array: number[];
  target: number;
}

export interface BinarySearchResponse {
  sortedArray: number[];
  steps: BinarySearchStep[];
}

@Injectable({
  providedIn: 'root'
})
export class AlgorithmStateService {

  private readonly API_URL_BINARY = 'http://localhost:8080/algorithm/binarySearch';

  private visualizationStateSubject = new BehaviorSubject<VisualizationState | null>(null);
  public visualizationState$ = this.visualizationStateSubject.asObservable();

  private reasoningStateSubject = new BehaviorSubject<ReasoningState | null>(null);
  public reasoningState$ = this.reasoningStateSubject.asObservable();

  constructor(private http: HttpClient) { }

  reset(): void {
    this.visualizationStateSubject.next(null);
    this.reasoningStateSubject.next(null);
  }
  executeBinarySearch(array: number[], target: number): void {
    this.reset();

    const request: BinarySearchRequest = { array, target };

    this.http.post<BinarySearchResponse>(this.API_URL_BINARY, request).subscribe({
      next: (response) => {
        this.playBackendSteps(response.sortedArray, response.steps);
      },
      error: (error) => {
        console.error('Binary Search API Error:', error);
        alert('Backend API Error: Unable to execute search.');
      }
    });
  }

  private playBackendSteps(sortedArray: number[], steps: BinarySearchStep[]): void {

    let currentStepIndex = 0;

    const interval = setInterval(() => {

      if (currentStepIndex >= steps.length) {
        clearInterval(interval);
        return;
      }

      const backendStep = steps[currentStepIndex];

      const visualizationState: VisualizationState = {
        currentStep: currentStepIndex + 1,
        totalSteps: steps.length,
        data: sortedArray,
        highlights: backendStep.mid >= 0 ? [backendStep.mid] : [],
        validStates: backendStep.status === 'found' ? [backendStep.mid] : [],
        invalidStates: [],
        metadata: backendStep
      };

      this.visualizationStateSubject.next(visualizationState);

      const reasoning = this.generateReasoningForBinarySearch(visualizationState);
      this.reasoningStateSubject.next(reasoning);

      currentStepIndex++;

    }, 1000);
  }

  private generateReasoningForBinarySearch(state: VisualizationState): ReasoningState {
    debugger
    if (!state.metadata) {
      return {
        currentStepDescription: 'Initial state',
        invariant: 'Initializing search range...',
        whyThisStep: 'Preparing visualization.',
        aiAnalogy: 'Ready to start.'
      };
    }
    const { left, right, mid, status } = state.metadata;

    let description = '';
    let invariant = `Search range: [${left}, ${right}]`;
    let why = '';
    let analogy = 'Binary search works by dividing the search space in half repeatedly.';

    switch (status) {

      case 'checking':
        description = `Checking middle element at index ${mid}.`;
        why = `We compare the middle value with the target.`;
        break;

      case 'found':
        description = `Target found at index ${mid}.`;
        why = `The middle value matches the target.`;
        analogy = 'Like finding the exact key that fits a lock.';
        break;

      case 'not_found':
        description = `Target not found in the array.`;
        invariant = 'Search space exhausted.';
        why = 'All possible positions were checked.';
        break;

      default:
        description = `Continuing search...`;
        why = `Adjusting search boundaries.`;
    }

    return {
      currentStepDescription: description,
      invariant,
      whyThisStep: why,
      aiAnalogy: analogy
    };
  }
}
