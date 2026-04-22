export interface PermissionRule {
  id: string;
  name: string;
  description: string;
  pathPattern?: string;
  toolPattern?: string;
  inputPattern?: string;
  decision: 'allow' | 'deny' | 'ask';
  reason: string;
  priority: number;
}

export class PermissionAdapter {
  addRule(rule: PermissionRule): void {
    // Stub
  }
}

let instance: PermissionAdapter | null = null;

export function initializePermissionAdapter(config: any): PermissionAdapter {
  instance = new PermissionAdapter();
  return instance;
}

export function getPermissionAdapter(): PermissionAdapter {
  if (!instance) {
    instance = new PermissionAdapter();
  }
  return instance;
}
