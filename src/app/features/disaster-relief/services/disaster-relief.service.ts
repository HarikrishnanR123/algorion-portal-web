import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';

export interface NodeLocation { 
  id: number;
  x: number;
  y: number; 
}
export interface MapEdge { 
  from: NodeLocation;
  to: NodeLocation; 
  weight: number;
}
export interface ReliefResponse {
  source: NodeLocation;
  nodes: NodeLocation[];
  edges: MapEdge[];
  summary: { totalWeight: number; nodeCount: number; edgeCount: number; priority: string; };
}
export interface UserLocation {
  id: number;
  name: string;
  x: number; 
  y: number;
  priority: 'high' | 'med' | 'low'; 
  people: number;
}
export interface ReliefCenter { 
  name: string; 
  x: number; 
  y: number;
 }
export interface DrNotification {
  type: 'success' | 'info' | 'warning';
  icon: string; title: string; message: string; time: string; unread: boolean;
}
export interface DrResource {
  key: string; icon: string; label: string; selected: boolean; available: boolean;
}
export interface DrReliefCenter {
  id: number; name: string; x: number; y: number;
  resources: { key: string; icon: string; label: string; available: boolean; }[];
}
export interface UserAssignment {
  userId: number;
  nearestCenterId: number;
  distance: number;
}
export interface UserAssignmentResponse {
  assignments: UserAssignment[];
  centerGroups: { [centerId: string]: number[] };
}
export interface EtaResponse {
  etaMinutes: number;
  label: string;
}

// ── Dispatch Notification interfaces ─────────────────────────────────────────
export interface DispatchLocation {
   x: number;
    y: number;
   }
export interface DispatchUser { 
  id: number; 
  name: string;
   x: number; 
   y: number; 
   priority: string;
   people: number;
   }
export interface DispatchRouteNode { id: number; x: number; y: number; }

export interface DispatchNotificationRequest {
  centerId: number;
  centerName: string;
  centerLocation: DispatchLocation;
  priority: string;
  totalPeople: number;
  totalDistance: number;
  etaLabel: string;
  requestedAt: string;
  users: DispatchUser[];
  resources: string[];
  routeNodes: DispatchRouteNode[];
}
export interface DispatchNotificationResponse {
  notificationId: string;
  status: string;
  message: string;
}
export interface DispatchNotification {
  notificationId: string;
  centerId: number;
  centerName: string;
  centerLocation: DispatchLocation;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  totalPeople: number;
  totalDistance: number;
  etaLabel: string;
  requestedAt: string;
  users: DispatchUser[];
  resources: string[];
  routeNodes: DispatchRouteNode[];
  status: 'RECEIVED' | 'DISPATCHED' | 'DELIVERED';
  createdAt: string;
  updatedAt: string;
}
export interface DispatchStatusUpdateRequest {
  status: 'RECEIVED' | 'DISPATCHED' | 'DELIVERED';
}

export interface DisasterReliefState {
  step: number;
  reliefCenters: DrReliefCenter[];
  selectedCenterId: number;
  center: ReliefCenter;
  users: UserLocation[];
  response: ReliefResponse | null;
  loading: boolean;
  error: string | null;
  selectedUserIds: number[];
  notifications: DrNotification[];
  resources: DrResource[];
  dispatched: boolean;
  centersLoading: boolean;
  userAssignments: UserAssignment[];
  centerGroups: { [centerId: string]: number[] };
  etaLabel: string;
  etaTotalMinutes: number;
  // Animation state — owned by service so all pages share it
  animStep: number;
  isArrived: boolean;
  // Dispatch notification tracking
  dispatchNotificationId: string | null;
  centerNotifications: DispatchNotification[];
  dispatchStatus: 'RECEIVED' | 'DISPATCHED' | 'DELIVERED' | null;
}

const DEFAULT_USERS: UserLocation[] = [
  { id: 1, name: 'User A', x: 15.0, y: 11.0, priority: 'high', people: 2 },
];

const DEFAULT_STATE: DisasterReliefState = {
  step: 1,
  reliefCenters: [],
  selectedCenterId: 0,
  center: { name: 'Loading…', x: 0, y: 0 },
  users: DEFAULT_USERS.map(u => ({ ...u })),
  response: null,
  loading: false,
  error: null,
  selectedUserIds: [],
  notifications: [],
  resources: [],
  dispatched: false,
  centersLoading: true,
  userAssignments: [],
  centerGroups: {},
  etaLabel: '—',
  etaTotalMinutes: 0,
  animStep: 0,
  isArrived: false,
  dispatchNotificationId: null,
  centerNotifications: [],
  dispatchStatus: null,
};

@Injectable({ providedIn: 'root' })
export class DisasterReliefService {

  private readonly BASE_URL = 'http://localhost:8080';
  private readonly MINS_PER_UNIT = 1.5;
  private readonly MIN_STEP_MS   = 1000;

  private stateSubject = new BehaviorSubject<DisasterReliefState>({
    ...DEFAULT_STATE,
    users: DEFAULT_USERS.map(u => ({ ...u })),
  });

  public state$ = this.stateSubject.asObservable();

  private assignTimeout: any;
  private animTimeouts: any[] = [];
  private etaCountdownInterval: any;
  private statusPollInterval: any;
  private animStartTime = 0;
  private animTotalMs   = 0;

  constructor(private http: HttpClient) {
    this.loadCenters();
  }

  get snapshot(): DisasterReliefState { return this.stateSubject.getValue(); }

  // ── Load relief centers from API ─────────────────────────────────────────
  loadCenters(): void {
    this.patch({ centersLoading: true, error: null });
    this.http.get<DrReliefCenter[]>(`${this.BASE_URL}/api/relief-centers`).subscribe({
      next: (centers) => {
        if (!centers || centers.length === 0) {
          this.patch({ centersLoading: false });
          return;
        }
        const first = centers[0];
        const resources = first.resources.map(r => ({ ...r, selected: r.available }));
        this.patch({
          reliefCenters: centers,
          selectedCenterId: first.id,
          center: { name: first.name, x: first.x, y: first.y },
          resources,
          centersLoading: false,
        });
        // Compute user-center assignments for default users
        this.fetchUserAssignments(this.snapshot.users, centers);
      },
      error: () => {
        this.patch({
          centersLoading: false,
          error: 'Failed to load relief centers. Ensure server is running on port 8080.',
        });
      }
    });
  }

  // ── Relief center selection ───────────────────────────────────────────────
  selectCenter(id: number): void {
    const center = this.snapshot.reliefCenters.find(c => c.id === id);
    if (!center) return;
    const resources = center.resources.map(r => ({ ...r, selected: r.available }));
    this.patch({
      selectedCenterId: id,
      center: { name: center.name, x: center.x, y: center.y },
      resources,
      response: null,
      selectedUserIds: [],
    });
  }

  // ── User management ───────────────────────────────────────────────────────
  updateUsers(users: UserLocation[]): void {
    this.patch({ users: users.map(u => ({ ...u })), response: null });
    this.fetchUserAssignments(users);
  }

  // ── User assignment — POST /api/route/assign-users ────────────────────────
  fetchUserAssignments(users?: UserLocation[], centers?: DrReliefCenter[]): void {
    clearTimeout(this.assignTimeout);
    this.assignTimeout = setTimeout(() => {
      const targetUsers   = users   ?? this.snapshot.users;
      const targetCenters = centers ?? this.snapshot.reliefCenters;
      if (targetCenters.length === 0 || targetUsers.length === 0) return;

      const body = {
        centers: targetCenters.map(c => ({ id: c.id, x: c.x, y: c.y })),
        users:   targetUsers.map(u => ({ id: u.id, x: u.x, y: u.y })),
      };

      this.http.post<UserAssignmentResponse>(
        `${this.BASE_URL}/api/route/assign-users`, body
      ).subscribe({
        next: (res) => {
          this.patch({ userAssignments: res.assignments, centerGroups: res.centerGroups });
        },
        error: () => { /* non-critical — assignments stay empty */ }
      });
    }, 400);
  }

  // ── ETA — POST /api/route/eta ─────────────────────────────────────────────
  fetchEta(totalWeight: number, visitedWeight: number): void {
    this.http.post<EtaResponse>(
      `${this.BASE_URL}/api/route/eta`, { totalWeight, visitedWeight }
    ).subscribe({
      next: (res) => {
        this.patch({ etaLabel: res.label, etaTotalMinutes: res.etaMinutes });
        this.patchNotificationLocally({ etaLabel: res.label });
        if (this.snapshot.dispatchStatus === 'DISPATCHED') {
          this.startAnimation();
        }
      },
      error: () => {
        const remaining = totalWeight - visitedWeight;
        const mins = remaining <= 0 ? 0 : Math.ceil(remaining * 1.5);
        const label = mins <= 0 ? 'Arrived' : `~${mins} min`;
        this.patch({ etaLabel: label, etaTotalMinutes: mins });
        this.patchNotificationLocally({ etaLabel: label });
        if (this.snapshot.dispatchStatus === 'DISPATCHED') {
          this.startAnimation();
        }
      }
    });
  }

  // ── User selection — clear route when nothing selected ───────────────────
  toggleUserSelection(userId: number): void {
    const current = this.snapshot.selectedUserIds;
    const updated = current.includes(userId)
      ? current.filter(id => id !== userId)
      : [...current, userId];
    const clearRoute = updated.length === 0;
    this.patch({
      selectedUserIds: updated,
      ...(clearRoute ? { response: null, etaLabel: '—', etaTotalMinutes: 0 } : {})
    });
  }

  selectAllUsers(): void {
    const assigned = this.getAssignedUserIds();
    this.patch({ selectedUserIds: assigned });
  }

  clearUserSelection(): void {
    this.patch({ selectedUserIds: [], response: null, etaLabel: '—', etaTotalMinutes: 0 });
  }

  // Returns IDs of users assigned to the currently selected center
  getAssignedUserIds(): number[] {
    const cid = String(this.snapshot.selectedCenterId);
    return this.snapshot.centerGroups[cid] ?? [];
  }

  // ── Resource toggle ───────────────────────────────────────────────────────
  toggleResource(key: string): void {
    const resources = this.snapshot.resources.map(r =>
      r.key === key && r.available ? { ...r, selected: !r.selected } : r
    );
    this.patch({ resources });
  }

  // ── Route fetch (debounced externally by tracker panel) ───────────────────
  fetchRoute(userIds?: number[]): void {
    const { center, users } = this.snapshot;
    const ids = userIds && userIds.length > 0 ? userIds : users.map(u => u.id);
    const targetUsers = users.filter(u => ids.includes(u.id));
    if (targetUsers.length === 0) return;

    const request = {
      source: { id: 0, x: center.x, y: center.y },
      locations: targetUsers.map(u => ({ id: u.id, x: u.x, y: u.y })),
      priority: 'high',
    };

    this.patch({ loading: true, error: null });

    this.http.post<ReliefResponse>(`${this.BASE_URL}/route/optimize`, request).subscribe({
      next: (response) => {
        const resCount = this.snapshot.resources.filter(r => r.selected && r.available).length;
        const freshNotifs: DrNotification[] = [
          {
            type: 'success', icon: '🗺️', title: 'Route Computed',
            message: `MST route ready for ${targetUsers.length} location(s). Weight: ${response.summary.totalWeight}.`,
            time: 'Just now', unread: true,
          },
          {
            type: 'info', icon: '📦', title: 'Resources Ready',
            message: `${resCount} resource(s) loaded at ${center.name}.`,
            time: 'Just now', unread: false,
          },
        ];
        if (response.summary.totalWeight > 10) {
          freshNotifs.push({
            type: 'warning', icon: '⚠️', title: 'High Route Weight',
            message: `Total weight ${response.summary.totalWeight}. Monitor for delays.`,
            time: 'Just now', unread: false,
          });
        }
        const kept = this.snapshot.notifications.filter(n =>
          n.title !== 'Route Computed' &&
          n.title !== 'Resources Ready' &&
          n.title !== 'High Route Weight'
        );
        this.patch({ response, loading: false, notifications: [...freshNotifs, ...kept] });
        // Update notification record with computed route data (in-memory; backend stub in patchNotificationLocally)
        this.patchNotificationLocally({
          totalDistance: response.summary.totalWeight,
          routeNodes: response.nodes.map(n => ({ id: n.id, x: n.x, y: n.y })),
        });
        // Fetch ETA — its callback also patches etaLabel into the notification
        this.fetchEta(response.summary.totalWeight, 0);
      },
      error: () => {
        this.patch({
          loading: false,
          error: 'Failed to connect to backend. Ensure server is running on port 8080.',
        });
      }
    });
  }

  // ── Step 1 → Step 2 ──────────────────────────────────────────────────────
  submitRequest(): void {
    const assignedIds = this.getAssignedUserIds();
    if (assignedIds.length === 0) return; // blocked by template validation
    this.patch({
      step: 2, response: null, dispatched: false,
      selectedUserIds: assignedIds,        // pre-select assigned users
      notifications: [], etaLabel: '—', etaTotalMinutes: 0,
    });
  }

  // ── Confirm → Step 3 ──────────────────────────────────────────────────────
  // NOTE: Route is NOT computed here — it is fetched AFTER the relief center confirms.
  // This mirrors real-world flow: multiple requests queue up; center processes one at a time.
  confirmRequest(): void {
    const { selectedUserIds, resources, center, selectedCenterId, users } = this.snapshot;
    const targetUsers = selectedUserIds.length > 0
      ? users.filter(u => selectedUserIds.includes(u.id))
      : users;
    if (targetUsers.length === 0) return;

    const selRes      = resources.filter(r => r.selected && r.available);
    const selectedRes = selRes.map(r => r.label).join(', ');

    // Derive overall priority from users (no backend route data yet)
    const priority = targetUsers.some(u => u.priority === 'high') ? 'HIGH'
      : targetUsers.some(u => u.priority === 'med') ? 'MEDIUM' : 'LOW';

    const notif: DrNotification = {
      type: 'info', icon: '📋',
      title: 'Request Submitted — Awaiting Center Confirmation',
      message: `Relief request sent to ${center.name} for ${targetUsers.length} location(s). Resources: ${selectedRes || 'none'}. Waiting for center to confirm dispatch.`,
      time: 'Just now', unread: true,
    };
    this.patch({
      notifications: [notif, ...this.snapshot.notifications],
      step: 3,
      dispatched: true,
      animStep: 0,
      isArrived: false,
      response: null,
      etaLabel: '—',
      etaTotalMinutes: 0,
      dispatchNotificationId: null,
      dispatchStatus: null,
    });
    // Route + ETA fetched AFTER center confirms — see _activateDispatch()

    // ── POST /api/dispatch/notify ────────────────────────────────────────────
    const dispatchReq: DispatchNotificationRequest = {
      centerId: selectedCenterId,
      centerName: center.name,
      centerLocation: { x: center.x, y: center.y },
      priority,
      totalPeople: targetUsers.reduce((s, u) => s + u.people, 0),
      totalDistance: 0,   // unknown until route is computed post-confirmation
      etaLabel: '—',
      requestedAt: new Date().toISOString(),
      users: targetUsers.map(u => ({ id: u.id, name: u.name, x: u.x, y: u.y, priority: u.priority, people: u.people })),
      resources: selRes.map(r => r.label),
      routeNodes: [],     // unknown until route is computed post-confirmation
    };
    this.http.post<DispatchNotificationResponse>(`${this.BASE_URL}/api/dispatch/notify`, dispatchReq).subscribe({
      next: (notifRes) => {
        this.patch({ dispatchNotificationId: notifRes.notificationId, dispatchStatus: 'RECEIVED' });
        this.startStatusPolling(notifRes.notificationId);
      },
      error: () => {
        // Backend unavailable — mark RECEIVED so center must still manually confirm via UI
        this.patch({ dispatchStatus: 'RECEIVED' });
      }
    });
  }

  // ── Poll backend every 5 s until center confirms ─────────────────────────
  private startStatusPolling(notificationId: string): void {
    clearInterval(this.statusPollInterval);
    this.statusPollInterval = setInterval(() => {
      this.http.get<DispatchNotification>(
        `${this.BASE_URL}/api/dispatch/notifications/${notificationId}`
      ).subscribe({
        next: (n) => {
          if (n.status === 'DISPATCHED' || n.status === 'DELIVERED') {
            this._activateDispatch();
          }
        },
        error: () => { /* keep polling */ }
      });
    }, 5000);
  }

  // ── Called when center manually confirms via the relief center page ───────
  centerConfirmDispatch(): void {
    const id = this.snapshot.dispatchNotificationId;
    const doConfirm = () => this._activateDispatch();
    if (id) {
      this.http.put<DispatchNotification>(
        `${this.BASE_URL}/api/dispatch/notifications/${id}/status`,
        { status: 'DISPATCHED' }
      ).subscribe({ next: doConfirm, error: doConfirm }); // optimistic on error
    } else {
      doConfirm(); // backend unavailable — confirm locally
    }
  }

  private _activateDispatch(): void {
    clearInterval(this.statusPollInterval);
    this.patch({ dispatchStatus: 'DISPATCHED' });
    // NOW fetch route — the first time we compute MST/ETA is post-confirmation
    const ids = this.snapshot.selectedUserIds;
    if (ids.length > 0) {
      this.fetchRoute(ids);
    }
  }

  // ── Update notification record locally (in-memory) after route is computed ─
  // NOTE: To persist across sessions, backend needs PATCH /api/dispatch/notifications/{id}
  // accepting { etaLabel, totalDistance, routeNodes }. Wire up below when ready.
  private patchNotificationLocally(partial: Partial<DispatchNotification>): void {
    const id = this.snapshot.dispatchNotificationId;
    if (!id) return;
    const updated = this.snapshot.centerNotifications.map(n =>
      n.notificationId === id ? { ...n, ...partial } : n
    );
    this.patch({ centerNotifications: updated });
    this.http.patch(`${this.BASE_URL}/api/dispatch/notifications/${id}`, partial).subscribe({
      error: () => { /* non-critical — in-memory state already updated above */ }
    });
  }

  // ── Clear local notification history ─────────────────────────────────────
  clearCenterNotifications(): void {
    this.patch({ centerNotifications: [] });
  }

  // ── Fetch notifications for a center ──────────────────────────────────────
  loadCenterNotifications(centerId?: number): void {
    const cid = centerId ?? this.snapshot.selectedCenterId;
    this.http.get<DispatchNotification[]>(`${this.BASE_URL}/api/dispatch/notifications?centerId=${cid}`).subscribe({
      next: (notifs) => this.patch({ centerNotifications: notifs }),
      error: () => { /* keep existing */ }
    });
  }

  // ── Update dispatch status ─────────────────────────────────────────────────
  updateDispatchStatus(status: 'RECEIVED' | 'DISPATCHED' | 'DELIVERED'): void {
    const id = this.snapshot.dispatchNotificationId;
    if (!id) return;
    this.http.put<DispatchNotification>(`${this.BASE_URL}/api/dispatch/notifications/${id}/status`, { status }).subscribe({
      next: () => this.patch({ dispatchStatus: status }),
      error: () => this.patch({ dispatchStatus: status }) // optimistic
    });
  }

  // ── Animation — owned by service, shared across pages ────────────────────
  startAnimation(): void {
    this.clearAnimationTimers();
    const res = this.snapshot.response;
    if (!res) return;
    const totalSteps  = res.nodes.length - 1;
    if (totalSteps <= 0) { this.patch({ isArrived: true }); return; }
    const totalWeight = res.summary.totalWeight;
    const etaMins     = this.snapshot.etaTotalMinutes || totalWeight * this.MINS_PER_UNIT;
    // Total animation time = actual ETA in real milliseconds.
    const totalAnimMs = etaMins * 60_000;

    this.animStartTime = Date.now();
    this.animTotalMs   = totalAnimMs;

    // ── Per-second countdown ticker ──────────────────────────────────────
    this.etaCountdownInterval = setInterval(() => {
      if (this.snapshot.isArrived) {
        clearInterval(this.etaCountdownInterval);
        return;
      }
      const elapsed    = Date.now() - this.animStartTime;
      const remainingMs = Math.max(this.animTotalMs - elapsed, 0);
      const remainingMins = remainingMs / 60_000;
      let label: string;
      if (remainingMs <= 0) {
        label = 'Arrived';
      } else if (remainingMins < 1) {
        label = `~${Math.ceil(remainingMs / 1000)}s`;
      } else {
        label = `~${Math.ceil(remainingMins)} min`;
      }
      this.patch({ etaLabel: label });
    }, 1000);

    // ── Stop-by-stop timeouts ─────────────────────────────────────────────
    let elapsed = 0;
    for (let i = 1; i <= totalSteps; i++) {
      const fromId = res.nodes[i - 1].id, toId = res.nodes[i].id;
      const edge   = res.edges.find(e =>
        (e.from.id === fromId && e.to.id === toId) ||
        (e.from.id === toId   && e.to.id === fromId)
      );
      const edgeW    = edge ? edge.weight : totalWeight / totalSteps;
      const fraction = totalWeight > 0 ? edgeW / totalWeight : 1 / totalSteps;
      const stepMs   = Math.max(fraction * totalAnimMs, this.MIN_STEP_MS);
      elapsed += stepMs;
      const stepIdx = i;
      const t = setTimeout(() => {
        this.patch({ animStep: stepIdx });
        if (stepIdx === totalSteps) {
          const a = setTimeout(() => {
            clearInterval(this.etaCountdownInterval);
            this.patch({ isArrived: true, etaLabel: 'Arrived' });
            this.updateDispatchStatus('DELIVERED');
          }, 800);
          this.animTimeouts.push(a);
        }
      }, elapsed);
      this.animTimeouts.push(t);
    }
  }

  resetAnimation(): void {
    this.clearAnimationTimers();
    this.patch({ animStep: 0, isArrived: false });
  }

  private clearAnimationTimers(): void {
    this.animTimeouts.forEach(t => clearTimeout(t));
    this.animTimeouts = [];
    clearInterval(this.etaCountdownInterval);
    clearInterval(this.statusPollInterval);
    this.animStartTime = 0;
    this.animTotalMs   = 0;
  }


  goToStep(step: number): void {
    if (step === 1) {
      this.clearAnimationTimers();
      this.patch({ step, dispatched: false, response: null, selectedUserIds: [], etaLabel: '—', etaTotalMinutes: 0, animStep: 0, isArrived: false });
    } else {
      this.patch({ step });
    }
  }

  markNotificationsRead(): void {
    const notifications = this.snapshot.notifications.map(n => ({ ...n, unread: false }));
    this.patch({ notifications });
  }

  reset(): void {
    this.clearAnimationTimers();
    this.stateSubject.next({
      ...DEFAULT_STATE,
      users: DEFAULT_USERS.map(u => ({ ...u })),
    });
    this.loadCenters();
  }

  private patch(partial: Partial<DisasterReliefState>): void {
    this.stateSubject.next({ ...this.snapshot, ...partial });
  }
}
