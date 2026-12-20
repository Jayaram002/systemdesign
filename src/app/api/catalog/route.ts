import {modules} from '@/content/curriculum';
import {cases} from '@/content/cases';
import {canUsePremium} from '../member-access';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 const headers={'Cache-Control':'private, no-store'};
 if(!await canUsePremium(req))return Response.json({error:'Full access is required.'},{status:403,headers});
 return Response.json({modules,cases},{headers});
}
