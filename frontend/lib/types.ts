export type ProductType = "L" | "M" | "H";
export type MachineStatus = "operational" | "warning" | "maintenance" | "offline";
export type MaintenanceType = "preventive" | "corrective" | "inspection";
export type MaintenanceStatus = "scheduled" | "in_progress" | "completed";
export type AlertSeverity = "low" | "medium" | "high";

export interface DatabaseHealth {
  configured: boolean;
  connected: boolean;
  error?: string | null;
}

export interface HealthResponse {
  status: string;
  project: string;
  database: DatabaseHealth;
}

export interface ReadinessResponse {
  ready: boolean;
  model_name: string;
  classification_threshold: number;
  pipeline_steps: string[];
  expected_features: string[];
  database: DatabaseHealth;
}

export interface PredictionRequest {
  air_temperature_k: number;
  process_temperature_k: number;
  rotational_speed_rpm: number;
  torque_nm: number;
  tool_wear_min: number;
  product_type: ProductType;
}

export interface FeatureContribution {
  name: string;
  value: number | string;
  contribution: number;
}

export interface PredictionExplanation {
  explanation_type: "raw_margin";
  base_value: number;
  features: FeatureContribution[];
}

export interface PredictionResponse {
  failure_probability: number;
  predicted_failure: boolean;
  classification_threshold: number;
  model_name: string;
  explanation?: PredictionExplanation | null;
}

export interface Machine {
  id: number;
  name: string;
  machine_type: ProductType;
  location: string | null;
  status: MachineStatus;
  created_at: string;
  updated_at: string;
}

export interface MachineCreate {
  name: string;
  machine_type: ProductType;
  location?: string | null;
  status?: MachineStatus;
}

export interface MachineUpdate {
  name?: string;
  machine_type?: ProductType;
  location?: string | null;
  status?: MachineStatus;
}

export interface PredictionRecord {
  id: number;
  machine_id: number | null;
  air_temperature_k: number;
  process_temperature_k: number;
  rotational_speed_rpm: number;
  torque_nm: number;
  tool_wear_min: number;
  product_type: ProductType;
  failure_probability: number;
  predicted_failure: boolean;
  classification_threshold: number;
  model_name: string;
  created_at: string;
}

export interface MaintenanceLog {
  id: number;
  machine_id: number;
  title: string;
  description: string | null;
  maintenance_type: MaintenanceType;
  status: MaintenanceStatus;
  scheduled_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface MaintenanceCreate {
  machine_id: number;
  title: string;
  description?: string | null;
  maintenance_type?: MaintenanceType;
  status?: MaintenanceStatus;
  scheduled_at?: string | null;
}

export interface MaintenanceUpdate {
  title?: string;
  description?: string | null;
  maintenance_type?: MaintenanceType;
  status?: MaintenanceStatus;
  scheduled_at?: string | null;
  completed_at?: string | null;
}

export interface Alert {
  id: number;
  machine_id: number | null;
  prediction_id: number | null;
  severity: AlertSeverity;
  title: string;
  message: string;
  acknowledged: boolean;
  acknowledged_at: string | null;
  created_at: string;
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  detail?: string;
}
