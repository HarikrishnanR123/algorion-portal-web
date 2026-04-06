import { Component, OnInit, OnDestroy, HostListener } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import {
  DisasterReliefService,
  DisasterReliefState,
  UserLocation,
} from '../services/disaster-relief.service';

@Component({
  selector: 'app-disaster-relief-page',
  templateUrl: './disaster-relief-page.component.html',
  styleUrls: ['./disaster-relief-page.component.scss']
})
export class DisasterReliefPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  state: DisasterReliefState;
  moduleDropdownOpen = false;

  constructor(
    private drService: DisasterReliefService,
    private router: Router
  ) {
    this.state = drService.snapshot;
  }

  ngOnInit(): void {
    this.drService.state$
      .pipe(takeUntil(this.destroy$))
      .subscribe(s => { this.state = s; });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── SetupPanel output handlers ────────────────────────────────────────────
  onCenterSelected(id: number): void { this.drService.selectCenter(id); }

  onUserAdded(user: UserLocation): void {
    this.drService.updateUsers([...this.state.users, user]);
  }

  onUserRemoved(id: number): void {
    this.drService.updateUsers(this.state.users.filter(u => u.id !== id));
  }

  onUserPatched(event: { id: number; patch: Partial<UserLocation> }): void {
    const users = this.state.users.map(u => u.id === event.id ? { ...u, ...event.patch } : u);
    this.drService.updateUsers(users);
  }

  onProceeded(): void { this.drService.submitRequest(); }

  // ── TrackerPanel output handlers ──────────────────────────────────────────
  onUserToggled(userId: number): void    { this.drService.toggleUserSelection(userId); }
  onResourceToggled(key: string): void   { this.drService.toggleResource(key); }
  onConfirmed(): void                    { this.drService.confirmRequest(); }
  onBackToSetup(): void                  { this.drService.goToStep(1); }
  onViewSummary(): void                  { this.drService.goToStep(3); }
  onAllSelected(): void                  { this.drService.selectAllUsers(); }
  onSelectionCleared(): void             { this.drService.clearUserSelection(); }
  onMarkedRead(): void                   { this.drService.markNotificationsRead(); }

  // ── Navigation ────────────────────────────────────────────────────────────
  goToReliefCenter(): void { this.router.navigate(['/disaster-relief/relief-center']); }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as Element;
    if (!target.closest('.module-switcher')) {
      this.moduleDropdownOpen = false;
    }
  }

  toggleModuleDropdown(): void { this.moduleDropdownOpen = !this.moduleDropdownOpen; }

  navigateTo(path: string): void {
    this.moduleDropdownOpen = false;
    this.router.navigate([path]);
  }

  goToStep(step: number): void {
    if (step === 1) this.drService.goToStep(1);
  }

  newRequest(): void { this.drService.reset(); }

  trackLiveRoute(): void { this.drService.goToStep(2); }

  // ── Confirmed page helpers ────────────────────────────────────────────────
  get selectedResources() {
    return this.state.resources.filter(r => r.selected && r.available);
  }

  get filteredUsers(): UserLocation[] {
    const sel = this.state.selectedUserIds;
    if (sel.length === 0) return this.state.users;
    return this.state.users.filter(u => sel.includes(u.id));
  }

  get filteredRouteNodes(): import('../services/disaster-relief.service').NodeLocation[] {
    const res = this.state.response;
    if (!res) return [];
    const activeSet = new Set(this.filteredUsers.map(u => u.id));
    return res.nodes.filter(n => n.id === res.source.id || activeSet.has(n.id));
  }

  getUserByNodeId(nodeId: number): UserLocation | undefined {
    return this.state.users.find(u => u.id === nodeId);
  }

  getUserPriorityColor(nodeId: number): string {
    switch (this.state.users.find(u => u.id === nodeId)?.priority) {
      case 'high': return '#ef4444';
      case 'med':  return '#f59e0b';
      default:     return '#10b981';
    }
  }

  getUserPriorityLabel(nodeId: number): string {
    switch (this.state.users.find(u => u.id === nodeId)?.priority) {
      case 'high': return '🔴 Critical';
      case 'med':  return '🟡 Medium';
      default:     return '🟢 Low';
    }
  }

  get totalPeople(): number {
    return this.filteredUsers.reduce((sum, u) => sum + u.people, 0);
  }

  get dispatchTime(): string {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  }

  formatDistance(weight: number): string {
    if (!weight) return '—';
    return weight >= 1 ? `${weight.toFixed(1)} km` : `${Math.round(weight * 1000)} m`;
  }

  get selectedResourceLabels(): string {
    const res = this.selectedResources;
    return res.length > 0 ? res.map(r => r.label).join(', ') : 'essential supplies';
  }

  getStepClass(step: number): string {
    const current = this.state?.step ?? 1;
    if (step < current) return 'ps-done';
    if (step === current) return 'ps-active';
    return 'ps-inactive';
  }

  getLineClass(afterStep: number): string {
    return (this.state?.step ?? 1) > afterStep ? 'done' : '';
  }
}
