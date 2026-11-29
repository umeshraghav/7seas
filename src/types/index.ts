export type BatchStatus = 'Open' | 'Posted'
export type LineState = 'Unmatched' | 'Matched' | 'Suspense' | 'Excluded'

export interface Charge {
    id: string, 
    labId: string,
    claimID: string,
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
    allocation: [],
    reasons?: string,
    remark?: string,
    version: number
}