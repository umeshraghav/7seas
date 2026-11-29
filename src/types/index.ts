export type BatchStatus = 'Open' | 'Posted'
export type LineState = 'Unmatched' | 'Matched' | 'Suspense' | 'Excluded'

export interface Charge {
    id: string, 
    labId: string,
    claimId: string,
    code: string,
    dateOfService : string, 
    amount : string
}

export interface Batch {
    id : string, 
    labId: string,
    expectedAmount : string, 
    status : BatchStatus
}
export interface Allocation{
    chargeId: string,
    amount:string
}

export interface Line {
    id: string, 
    batchId: string,
    claimId:string, 
    code : string,
    originalCode?:string,
    dateOfService : string, 
    billed : string, 
    paid: string, 
    adjustments : string, 
    state : LineState, 
    allocations: Allocation[],
    reasons?: string,
    remark?: string,
    version: number
}

export interface BatchSummaryResponse {
  batch: Batch;
  totals: Record<LineState, string>;
  canPost: boolean;
}

export type ApiErrorCode =
  | 'bad_request'
  | 'not_found'
  | 'batch_posted'
  | 'stale_version'
  | 'validation';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  code: ApiErrorCode;
  current?: Line;
  errors?: Record<string, string[]>;
}

export class ApiClientError extends Error {
  public readonly problem: ProblemDetails;

  constructor(problem: ProblemDetails) {
    super(problem.title);
    this.name = 'ApiClientError';
    this.problem = problem;
  }
}