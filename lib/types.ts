export type ItemStatus = 'ok' | 'defect' | 'na';
export type Severity = 'minor' | 'serious';
export type VehicleKind = 'tractor' | 'trailer';

export type Vehicle = {
  id: string;
  unit: string;
  kind: VehicleKind;
  make: string;
};

export type InspectionItem = {
  itemId: string;
  status: ItemStatus;
  note?: string;
  severity?: Severity;
  repaired?: boolean;
  repairCertifiedBy?: string;
  photoData?: string;
};

export type Inspection = {
  id: string;
  createdAt: string;
  driver: string;
  vehicleIds: string[];
  odometer?: number;
  items: InspectionItem[];
  signedAt?: string;
  status: 'draft' | 'submitted';
  updatedAt?: string;
};

export type ViolationSeverity = 'block' | 'fix';

export type Violation = {
  rule: string;
  citation: string;
  message: string;
  severity: ViolationSeverity;
};
