export type AngleMode = 'DEG' | 'RAD';

export interface EvaluateRequest {
  expression: string;
  angleMode: AngleMode;
}

export interface EvaluateResponse {
  expression: string;
  result: number;
  angleMode: AngleMode;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  position?: number;
}

export interface ApiErrorResponse {
  error: ApiErrorDetail;
}

export interface HistoryItem {
  id: string;
  expression: string;
  result: number;
  angleMode: AngleMode;
  scientific: boolean;
  timestamp: number;
}

export type KeyCategory =
  | 'digit'
  | 'operator'
  | 'scientific'
  | 'constant'
  | 'action'
  | 'equals';

export type KeyAction =
  | 'insert'
  | 'clear'
  | 'delete'
  | 'evaluate'
  | 'toggleSign';

export interface KeypadButton {
  label: string;
  ariaLabel: string;
  value: string;
  category: KeyCategory;
  action: KeyAction;
}
