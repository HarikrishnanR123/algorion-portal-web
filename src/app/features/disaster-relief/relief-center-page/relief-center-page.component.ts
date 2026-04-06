import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import {
  DisasterReliefService,
  DisasterReliefState,
  NodeLocation,
  MapEdge,
  UserLocation,
  DrResource,
  DispatchNotification,
} from '../services/disaster-relief.service';

interface SvgPos { x: number; y: number; }

@Component({
  selector: 'app-relief-center-page',
  templateUrl: './relief-center-page.component.html',
  styleUrls: ['./relief-center-page.component.scss']
})
export class ReliefCenterPageComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  state: DisasterReliefState;

  readonly SVG_W = 640;
  readonly SVG_H = 260;
  readonly SVG_PAD = 64;

  constructor(
    private drService: DisasterReliefService,
    private router: Router,
  ) {
    this.state = drService.snapshot;
  }

  ngOnInit(): void {
    this.drService.state$.pipe(takeUntil(this.destroy$)).subscribe(s => {
      this.state = s;
    });
    // Load notifications for the current center from the API
    this.drService.loadCenterNotifications();
  }

  get dispatchStatus(): string { return this.state.dispatchStatus ?? 'RECEIVED'; }
  get isConfirmed(): boolean {
    return this.state.dispatchStatus === 'DISPATCHED' || this.state.dispatchStatus === 'DELIVERED';
  }
  showAllHistory = false;

  get centerNotifications(): DispatchNotification[] {
    const all = this.state.centerNotifications;
    return this.showAllHistory ? all : all.slice(0, 5);
  }

  get totalNotificationCount(): number { return this.state.centerNotifications.length; }

  confirmDispatch(): void {
    this.drService.centerConfirmDispatch();
  }

  statusLabel(status: string): string {
    switch (status) {
      case 'DISPATCHED': return '🚛 Dispatched';
      case 'DELIVERED':  return '✅ Delivered';
      default:           return '📥 Received';
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Guard: redirect to dashboard if no dispatch data ──────────────────────
  // response is null until post-confirmation; check dispatched flag instead
  get hasDispatch(): boolean { return this.state.dispatched; }

  // ── Animation state from service (shared) ────────────────────────────────
  get animStep(): number   { return this.state.animStep; }
  get isArrived(): boolean { return this.state.isArrived; }

  get progressPct(): number {
    if (this.isArrived) return 100;
    const res = this.state.response;
    if (!res) return 0;
    const total = res.nodes.length - 1;
    return total <= 0 ? 100 : Math.round((this.animStep / total) * 100);
  }

  // ── Filtered users (selection) ────────────────────────────────────────────
  get filteredUsers(): UserLocation[] {
    const sel = this.state.selectedUserIds;
    if (sel.length === 0) return this.state.users;
    return this.state.users.filter(u => sel.includes(u.id));
  }

  get filteredRouteNodes(): NodeLocation[] {
    const res = this.state.response;
    if (!res) return [];
    const active = new Set(this.filteredUsers.map(u => u.id));
    return res.nodes.filter(n => n.id === res.source.id || active.has(n.id));
  }

  get selectedResources(): DrResource[] {
    return this.state.resources.filter(r => r.selected && r.available);
  }

  get totalPeople(): number {
    return this.filteredUsers.reduce((s, u) => s + u.people, 0);
  }

  get dispatchTime(): string {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  }

  formatDistance(w: number): string {
    if (!w) return '—';
    return w >= 1 ? `${w.toFixed(1)} km` : `${Math.round(w * 1000)} m`;
  }

  get selectedResourceLabels(): string {
    return this.selectedResources.length > 0
      ? this.selectedResources.map(r => r.label).join(', ')
      : 'essential supplies';
  }

  // ── SVG for live tracking ─────────────────────────────────────────────────
  private _nodeMap: Map<number, SvgPos> | null = null;
  private _lastRes: any = null;

  get svgNodeMap(): Map<number, SvgPos> {
    const res = this.state.response;
    if (!res) return new Map();
    if (res === this._lastRes && this._nodeMap) return this._nodeMap;
    this._lastRes = res;
    const nodes = res.nodes;
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const rX = maxX - minX || 1, rY = maxY - minY || 1;
    const uW = this.SVG_W - 2 * this.SVG_PAD, uH = this.SVG_H - 2 * this.SVG_PAD;
    this._nodeMap = new Map();
    nodes.forEach(n => this._nodeMap!.set(n.id, {
      x: this.SVG_PAD + ((n.x - minX) / rX) * uW,
      y: this.SVG_H - this.SVG_PAD - ((n.y - minY) / rY) * uH,
    }));
    return this._nodeMap;
  }

  getPos(id: number): SvgPos { return this.svgNodeMap.get(id) ?? { x: this.SVG_W / 2, y: this.SVG_H / 2 }; }

  getMidX(e: MapEdge): number {
    const f = this.svgNodeMap.get(e.from.id), t = this.svgNodeMap.get(e.to.id);
    return f && t ? (f.x + t.x) / 2 : this.SVG_W / 2;
  }
  getMidY(e: MapEdge): number {
    const f = this.svgNodeMap.get(e.from.id), t = this.svgNodeMap.get(e.to.id);
    return f && t ? (f.y + t.y) / 2 : this.SVG_H / 2;
  }

  edgeColor(edge: MapEdge): string {
    const res = this.state.response;
    if (!res) return '#e2e8f0';
    for (let i = 1; i < res.nodes.length; i++) {
      const fId = res.nodes[i - 1].id, tId = res.nodes[i].id;
      if ((edge.from.id === fId && edge.to.id === tId) ||
          (edge.from.id === tId && edge.to.id === fId)) {
        if (i <= this.animStep) return '#94a3b8';
        if (i === this.animStep + 1) return '#3b82f6';
        return '#e2e8f0';
      }
    }
    return '#e2e8f0';
  }

  getNodeIndex(nodeId: number): number {
    return this.state.response?.nodes.findIndex(n => n.id === nodeId) ?? -1;
  }

  isSourceNode(n: NodeLocation): boolean { return n.id === this.state.response?.source?.id; }
  isNodeVisited(i: number): boolean  { return i > 0 && i < this.animStep; }
  isNodeCurrent(i: number): boolean  { return i === this.animStep && i > 0 && !this.isArrived; }
  isNodeArrived(i: number): boolean  { return this.isArrived && i === this.animStep; }
  isLastNode(i: number): boolean {
    const total = this.state.response?.nodes?.length ?? 0;
    return i === total - 1 && total > 1;
  }

  get truckPos(): SvgPos | null {
    const res = this.state.response;
    if (!res) return null;
    const node = res.nodes[this.animStep];
    return node ? (this.svgNodeMap.get(node.id) ?? null) : null;
  }

  getUserName(nodeId: number): string {
    if (nodeId === this.state.response?.source?.id) return this.state.center.name;
    return this.state.users.find(u => u.id === nodeId)?.name ?? `Stop ${nodeId}`;
  }
  getUserInitials(nodeId: number): string {
    if (nodeId === this.state.response?.source?.id) return 'RC';
    return (this.state.users.find(u => u.id === nodeId)?.name ?? '').charAt(0).toUpperCase() || `${nodeId}`;
  }
  getUserPriorityColor(nodeId: number): string {
    switch (this.state.users.find(u => u.id === nodeId)?.priority) {
      case 'high': return '#ef4444';
      case 'med':  return '#f59e0b';
      default:     return '#10b981';
    }
  }
  getUserByNodeId(nodeId: number): UserLocation | undefined {
    return this.state.users.find(u => u.id === nodeId);
  }
  getUserPriorityLabel(nodeId: number): string {
    switch (this.state.users.find(u => u.id === nodeId)?.priority) {
      case 'high': return '🔴 Critical';
      case 'med':  return '🟡 Medium';
      default:     return '🟢 Low';
    }
  }

  // ── Current stop label ────────────────────────────────────────────────────
  get currentStopName(): string {
    const res = this.state.response;
    if (!res) return '—';
    if (this.isArrived) return 'Delivered ✓';
    const node = res.nodes[this.animStep];
    return node ? this.getUserName(node.id) : '—';
  }

  clearHistory(): void { this.drService.clearCenterNotifications(); }

  goToDashboard(): void { this.router.navigate(['/disaster-relief/dashboard']); }

  trackByNodeId(_: number, n: NodeLocation): number { return n.id; }
  trackByEdge(_: number, e: MapEdge): string         { return `${e.from.id}-${e.to.id}`; }
  trackByUserId(_: number, u: UserLocation): number  { return u.id; }
}
