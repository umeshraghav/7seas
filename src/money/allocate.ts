export interface ChargeInput {
    id : string;
    amountCents: number;
}
export interface AllocationCents {
    chargeId: string,
    amountCents :number
}


export function allocate (paidCents:number, charges: ChargeInput[]): AllocationCents[]{

    //charges should not be empty
    if(charges.length===0 || charges.some(charge => !charge.id.trim()) || new Set(charges.map(charge=>charge.id)).size!==charges.length) 
    {
        throw new Error('Invalid Charges')
    }
    if(charges.length===1)
    {
        return[{chargeId:charges[0]!.id, amountCents: paidCents}]
    }

    const totalAmount = charges.reduce((sum, charge)=>sum + Math.abs(charge.amountCents),0)


    if(totalAmount===0)
    {
        throw new Error('Invalid Charges')
    }

    const absPaid = Math.abs(paidCents)

    const allocations = charges.map(charge=>{
        const exactShare = (paidCents * Math.abs(charge.amountCents))/ totalAmount;
        return {
            chargeId: charge.id,
            amountCents : Math.floor(exactShare),
            remainder : exactShare-Math.floor(exactShare),
            chargeAmount : Math.abs(charge.amountCents)
        }
    });

    //leftover cents

    const allocatedTotal = allocations.reduce((sum,allocation)=> sum+allocation.amountCents,0)

    const leftover = absPaid-allocatedTotal;

    const sorted = [...allocations].sort((a,b)=>{
        if(a.chargeAmount!== b.chargeAmount){
            return b.chargeAmount-a.chargeAmount
        }
        return a.chargeId< b.chargeId?-1 : a.chargeId>b.chargeId?1:0
    })

    for(let i=0; i<leftover;i++)
    {
        sorted[i]!.amountCents +=1;
    }
//Sign
const sign = Math.sign(paidCents)

    return allocations.map(allocation =>({
        chargeId: allocation.chargeId,
        amountCents: allocation.amountCents * sign
    }));
}