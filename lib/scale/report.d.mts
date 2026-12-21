export function prepare(input: unknown, now?: Date): {
  funnelType: string;
  requestId: string;
  email: string;
  business: string;
  goal: string;
  total: number;
  scores: number[];
  permission: string;
  pdf: string;
};
