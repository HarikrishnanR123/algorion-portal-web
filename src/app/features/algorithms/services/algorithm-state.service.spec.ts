import { TestBed } from '@angular/core/testing';

import { AlgorithmStateService } from './algorithm-state.service';

describe('AlgorithmStateService', () => {
  let service: AlgorithmStateService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AlgorithmStateService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
