import { Component, Input, Output, EventEmitter } from '@angular/core';
import {
  DisasterReliefState,
  NodeLocation,
  MapEdge,
  UserLocation,
} from '../../services/disaster-relief.service';

interface SvgPos { x: number; y: number; }

@Component({
  selector: 'app-tracker-panel',
  templateUrl: './tracker-panel.component.html',
  styleUrls: ['./tracker-panel.component.scss']
})
export class TrackerPanelComponent {
  @Input() state!: DisasterReliefState;

  @Output() userToggled        = new EventEmitter<number>();
  @Output() resourceToggled    = new EventEmitter<string>();
  @Output() confirmed          = new EventEmitter<void>();
  @Output() backToSetupEvent   = new EventEmitter<void>();
  @Output() viewSummaryEvent   = new EventEmitter<void>();
  @Output() allSelected        = new EventEmitter<void>();
  @Output() selectionCleared   = new EventEmitter<void>();
  @Output() markedRead         = new EventEmitter<void>();

  resourceSearch = '';

  readonly SVG_W = 560;
  readonly SVG_H = 210;
  readonly SVG_PAD = 56;

  // ── Animation state comes from service ───────────────────────────────────
  get animStep(): number  { return this.state.animStep; }
  get isArrived(): boolean { return this.state.isArrived; }

  // ── Assigned users for selected center ───────────────────────────────────
  get assignedUsers(): UserLocation[] {
    const ids = new Set(this.state.centerGroups[String(this.state.selectedCenterId)] ?? []);
    return this.state.users.filter(u => ids.has(u.id));
  }

  get hasAssignedUsers(): boolean { return this.assignedUsers.length > 0; }

  get routeSubtitle(): string {
    const res = this.state.response;
    if (!res || res.nodes.length <= 1) return 'Relief Center';
    return 'Relief Center → ' + res.nodes.slice(1).map(n => {
      const u = this.state.users.find(u => u.id === n.id);
      return u ? u.name : `Stop ${n.id}`;
    }).join(' → ');
  }

  formatDistance(weight: number): string {
    if (weight == null || weight === 0) return '—';
    if (weight >= 1) return `${weight.toFixed(1)} km`;
    return `${Math.round(weight * 1000)} m`;
  }

  get totalDistanceLabel(): string { return this.formatDistance(this.mstTotalWeight); }

  // ── SVG coordinate scaling ────────────────────────────────────────────────
  private _nodeMap: Map<number, SvgPos> | null = null;
  private _lastResponseId: any = null;

  get svgNodeMap(): Map<number, SvgPos> {
    const res = this.state?.response;
    if (!res) return new Map();
    if (res === this._lastResponseId && this._nodeMap) return this._nodeMap;
    this._lastResponseId = res;
    const nodes = res.nodes;
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const rangeX = maxX - minX || 1, rangeY = maxY - minY || 1;
    const usableW = this.SVG_W - 2 * this.SVG_PAD;
    const usableH = this.SVG_H - 2 * this.SVG_PAD;
    this._nodeMap = new Map<number, SvgPos>();
    nodes.forEach(n => {
      this._nodeMap!.set(n.id, {
        x: this.SVG_PAD + ((n.x - minX) / rangeX) * usableW,
        y: this.SVG_H - this.SVG_PAD - ((n.y - minY) / rangeY) * usableH,
      });
    });
    return this._nodeMap;
  }

  getPos(id: number): SvgPos { return this.svgNodeMap.get(id) ?? { x: this.SVG_W / 2, y: this.SVG_H / 2 }; }

  getMidX(edge: MapEdge): number {
    const f = this.svgNodeMap.get(edge.from.id), t = this.svgNodeMap.get(edge.to.id);
    return f && t ? (f.x + t.x) / 2 : this.SVG_W / 2;
  }
  getMidY(edge: MapEdge): number {
    const f = this.svgNodeMap.get(edge.from.id), t = this.svgNodeMap.get(edge.to.id);
    return f && t ? (f.y + t.y) / 2 : this.SVG_H / 2;
  }

  // ── Edge appearance ───────────────────────────────────────────────────────
  getRouteEdgeForStep(stepIdx: number): MapEdge | null {
    const res = this.state?.response;
    if (!res || stepIdx <= 0 || stepIdx >= res.nodes.length) return null;
    const fromId = res.nodes[stepIdx - 1].id, toId = res.nodes[stepIdx].id;
    return res.edges.find(e =>
      (e.from.id === fromId && e.to.id === toId) ||
      (e.from.id === toId   && e.to.id === fromId)
    ) ?? null;
  }

  edgeStrokeColor(edge: MapEdge): string {
    const res = this.state?.response;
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

  edgeStrokeWidth(edge: MapEdge): number  { return this.edgeStrokeColor(edge) === '#3b82f6' ? 3 : 2.5; }
  edgeDashArray(edge: MapEdge): string    { return this.edgeStrokeColor(edge) === '#e2e8f0' ? '5,4' : 'none'; }
  edgeLabelFill(edge: MapEdge): string     { return this.edgeStrokeColor(edge) === '#3b82f6' ? '#2563eb' : 'white'; }
  edgeLabelTextFill(edge: MapEdge): string { return this.edgeStrokeColor(edge) === '#3b82f6' ? 'white' : '#94a3b8'; }

  // ── Node state ────────────────────────────────────────────────────────────
  isSourceNode(node: NodeLocation): boolean { return node.id === this.state?.response?.source?.id; }
  isNodeVisited(idx: number): boolean  { return idx > 0 && idx < this.animStep; }
  isNodeCurrent(idx: number): boolean  { return idx === this.animStep && idx > 0 && !this.isArrived; }
  isNodeArrived(idx: number): boolean  { return this.isArrived && idx === this.animStep; }
  isLastNode(idx: number): boolean {
    const total = this.state?.response?.nodes?.length ?? 0;
    return idx === total - 1 && total > 1;
  }

  get truckPos(): SvgPos | null {
    const res = this.state?.response;
    if (!res) return null;
    const node = res.nodes[this.animStep];
    return node ? (this.svgNodeMap.get(node.id) ?? null) : null;
  }

  get progressPct(): number {
    if (this.isArrived) return 100;
    const res = this.state?.response;
    if (!res) return 0;
    const total = res.nodes.length - 1;
    return total <= 0 ? 100 : Math.round((this.animStep / total) * 100);
  }

  // ── MST summary ───────────────────────────────────────────────────────────
  get mstTotalWeight(): number { return this.state.response?.summary.totalWeight ?? 0; }
  get mstNodeCount(): number   { return this.state.response?.summary.nodeCount ?? 0; }
  get mstEdgeCount(): number   { return this.state.response?.summary.edgeCount ?? 0; }
  get mstPriority(): string    { return this.state.response?.summary.priority ?? '—'; }

  // ── User labels ───────────────────────────────────────────────────────────
  getUserName(nodeId: number): string {
    if (nodeId === this.state?.response?.source?.id) return this.state.center.name;
    return this.state?.users?.find(u => u.id === nodeId)?.name ?? `Stop ${nodeId}`;
  }
  getUserInitials(nodeId: number): string {
    if (nodeId === this.state?.response?.source?.id) return 'RC';
    const name = this.state?.users?.find(u => u.id === nodeId)?.name ?? '';
    return name.charAt(0).toUpperCase() || `${nodeId}`;
  }
  getUserPriorityColor(nodeId: number): string {
    switch (this.state?.users?.find(u => u.id === nodeId)?.priority) {
      case 'high': return '#ef4444';
      case 'med':  return '#f59e0b';
      default:     return '#10b981';
    }
  }

  // ── Resources ─────────────────────────────────────────────────────────────
  get filteredResources() {
    const q = this.resourceSearch.trim().toLowerCase();
    return this.state.resources.filter(r => r.available && (!q || r.label.toLowerCase().includes(q)));
  }
  get resourceNotFound(): boolean {
    const q = this.resourceSearch.trim().toLowerCase();
    return !!q && this.filteredResources.length === 0;
  }
  toggleResource(key: string): void { this.resourceToggled.emit(key); }
  get selectedResourceCount(): number { return this.state.resources.filter(r => r.selected && r.available).length; }

  // ── User selection ────────────────────────────────────────────────────────
  toggleUser(userId: number): void { this.userToggled.emit(userId); }
  isUserSelected(userId: number): boolean { return this.state.selectedUserIds.includes(userId); }

  selectAllAssigned(): void { this.allSelected.emit(); }
  clearUserSelection(): void { this.selectionCleared.emit(); }

  get activeUserIds(): number[] { return this.state.selectedUserIds; }

  get filteredRouteNodes(): NodeLocation[] {
    const res = this.state?.response;
    if (!res || this.state.selectedUserIds.length === 0) return [];
    const active = new Set(this.activeUserIds);
    return res.nodes.filter(n => n.id === res.source.id || active.has(n.id));
  }

  getFullNodeIndex(nodeId: number): number {
    return this.state?.response?.nodes.findIndex(n => n.id === nodeId) ?? -1;
  }

  isNodeActiveInSelection(node: NodeLocation): boolean {
    if (this.isSourceNode(node)) return true;
    if (this.state.selectedUserIds.length === 0) return false;
    return this.state.selectedUserIds.includes(node.id);
  }

  // ── Confirm ───────────────────────────────────────────────────────────────
  confirmRequest(): void { this.confirmed.emit(); }
  get isConfirmed(): boolean { return this.state.dispatched || this.state.step === 3; }

  // ── Navigation ────────────────────────────────────────────────────────────
  backToSetup(): void { this.backToSetupEvent.emit(); }
  viewSummary(): void { this.viewSummaryEvent.emit(); }
  markRead(): void    { this.markedRead.emit(); }

  trackByNodeId(_: number, node: NodeLocation): number { return node.id; }
  trackByEdge(_: number, edge: MapEdge): string        { return `${edge.from.id}-${edge.to.id}`; }
  trackByUserId(_: number, u: UserLocation): number    { return u.id; }
}
