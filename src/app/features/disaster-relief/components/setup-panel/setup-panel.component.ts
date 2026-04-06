import { Component, Input, Output, EventEmitter } from '@angular/core';
import {
  DisasterReliefState,
  UserLocation,
  DrReliefCenter,
} from '../../services/disaster-relief.service';

export interface SvgNode {
  id: number; svgX: number; svgY: number;
  type: 'center' | 'user';
  name: string;
  priority?: 'high' | 'med' | 'low';
  // center-specific
  centerId?: number;
  selected?: boolean;
  color?: string;
  // user-specific
  nearestCenterId?: number;
}

export const CENTER_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ef4444'];

@Component({
  selector: 'app-setup-panel',
  templateUrl: './setup-panel.component.html',
  styleUrls: ['./setup-panel.component.scss']
})
export class SetupPanelComponent {
  @Input() state!: DisasterReliefState;

  @Output() centerSelected  = new EventEmitter<number>();
  @Output() userAdded       = new EventEmitter<UserLocation>();
  @Output() userRemoved     = new EventEmitter<number>();
  @Output() userPatched     = new EventEmitter<{ id: number; patch: Partial<UserLocation> }>();
  @Output() proceeded       = new EventEmitter<void>();

  readonly SVG_W = 400;
  readonly SVG_H = 260;
  readonly SVG_PAD = 44;
  readonly CENTER_COLORS = CENTER_COLORS;

  // ── Relief center selection ───────────────────────────────────────────────
  selectCenter(id: number): void {
    this.centerSelected.emit(id);
  }

  availableCount(center: DrReliefCenter): number {
    return center.resources.filter(r => r.available).length;
  }

  centerColor(centerId: number | undefined): string {
    if (centerId == null) return '#e2e8f0';
    const idx = this.state.reliefCenters.findIndex(c => c.id === centerId);
    return CENTER_COLORS[idx >= 0 ? idx % CENTER_COLORS.length : 0];
  }

  // ── User assignment helpers ───────────────────────────────────────────────
  getAssignmentForUser(userId: number) {
    return this.state.userAssignments.find(a => a.userId === userId);
  }

  getUsersAssignedToCenter(centerId: number): number[] {
    return this.state.centerGroups[String(centerId)] ?? [];
  }

  getCenterSvgPos(centerId: number | undefined): { svgX: number; svgY: number } | null {
    if (centerId == null) return null;
    return this.svgNodes.find(n => n.type === 'center' && n.centerId === centerId) ?? null;
  }

  // ── User management ───────────────────────────────────────────────────────
  addUser(): void {
    const maxId = this.state.users.length > 0
      ? Math.max(...this.state.users.map(u => u.id))
      : 0;
    const newUser: UserLocation = {
      id: maxId + 1,
      name: `User ${maxId + 1}`,
      x: parseFloat((this.state.center.x + 2 + Math.random() * 4).toFixed(1)),
      y: parseFloat((this.state.center.y + 2 + Math.random() * 4).toFixed(1)),
      priority: 'med',
      people: 2,
    };
    this.userAdded.emit(newUser);
  }

  removeUser(id: number): void {
    this.userRemoved.emit(id);
  }

  updateUserName(id: number, name: string): void   { this.patchUser(id, { name }); }
  updateUserPeople(id: number, val: string): void  {
    const people = parseInt(val, 10);
    if (!isNaN(people) && people > 0) this.patchUser(id, { people });
  }
  updateUserX(id: number, val: string): void {
    const x = parseFloat(val);
    if (!isNaN(x)) this.patchUser(id, { x });
  }
  updateUserY(id: number, val: string): void {
    const y = parseFloat(val);
    if (!isNaN(y)) this.patchUser(id, { y });
  }
  updateUserPriority(id: number, val: string): void {
    this.patchUser(id, { priority: val as 'high' | 'med' | 'low' });
  }

  proceed(): void {
    this.proceeded.emit();
  }

  // ── SVG map — all centers + users with assignment lines ───────────────────
  get svgNodes(): SvgNode[] {
    const centers = this.state.reliefCenters;
    const users   = this.state.users;
    if (centers.length === 0 && users.length === 0) return [];

    const rawPoints: Array<{
      id: number; x: number; y: number;
      type: 'center' | 'user'; name: string;
      priority?: 'high' | 'med' | 'low';
      centerId?: number; selected?: boolean; color?: string;
      nearestCenterId?: number;
    }> = [
      ...centers.map((c, i) => ({
        id: -(c.id),               // negative IDs for centers (no collision with user IDs)
        x: c.x, y: c.y,
        type: 'center' as const,
        name: c.name,
        centerId: c.id,
        selected: c.id === this.state.selectedCenterId,
        color: CENTER_COLORS[i % CENTER_COLORS.length],
      })),
      ...users.map(u => ({
        id: u.id, x: u.x, y: u.y,
        type: 'user' as const,
        name: u.name,
        priority: u.priority,
        nearestCenterId: this.state.userAssignments.find(a => a.userId === u.id)?.nearestCenterId,
      })),
    ];

    if (rawPoints.length === 0) return [];

    const xs = rawPoints.map(p => p.x);
    const ys = rawPoints.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const rangeX = maxX - minX || 1;
    const rangeY = maxY - minY || 1;
    const usableW = this.SVG_W - 2 * this.SVG_PAD;
    const usableH = this.SVG_H - 2 * this.SVG_PAD;
// you have points like:

// (x, y) → real data (maybe map, coordinates, etc.)

// But your screen (SVG) has a fixed size like:

// width = 500
// height = 500

// 👉 So you need to fit all your points nicely inside this box
// FOR X
//     Step-by-step:
// x - minX
// 👉 How far this point is from the smallest value
// / rangeX
// 👉 Convert into 0 to 1 range (percentage)
// * usableW
// 👉 Stretch it to fit screen width
// + PAD
// 👉 Add margin (don’t stick to edge)

//FOR Y
// same as X but also invert (SVG Y=0 is top, but we want it to be bottom)
    return rawPoints.map(p => ({
      ...p,
      svgX: this.SVG_PAD + ((p.x - minX) / rangeX) * usableW,
      svgY: this.SVG_H - this.SVG_PAD - ((p.y - minY) / rangeY) * usableH,
    }));
  }

  priorityColor(priority: 'high' | 'med' | 'low' | undefined): string {
    switch (priority) {
      case 'high': return '#ef4444';
      case 'med':  return '#f59e0b';
      default:     return '#10b981';
    }
  }

  trackByUserId(_: number, user: UserLocation): number   { return user.id; }
  trackByCenterId(_: number, c: DrReliefCenter): number  { return c.id; }
  trackBySvgId(_: number, n: SvgNode): number            { return n.id; }

  private patchUser(id: number, patch: Partial<UserLocation>): void {
    this.userPatched.emit({ id, patch });
  }
}
