import AsyncStorage from '@react-native-async-storage/async-storage';
import type { WalkPoint, WalkRoute } from '../../models/memories';
export type SavedWalk = { id: string; name: string; route: WalkRoute };
export function validPoints(points: WalkPoint[] | undefined): WalkPoint[] {
 return (Array.isArray(points)?points:[]).filter(p=>p && Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180);
}
const key=(uid:string,petId:string)=>`pawmily.savedWalks.v1:${uid}:${petId}`;
export async function savedWalks(uid:string,petId:string):Promise<SavedWalk[]> { const raw=await AsyncStorage.getItem(key(uid,petId)); return raw?JSON.parse(raw):[]; }
export async function saveWalk(uid:string,petId:string,walk:SavedWalk){if(validPoints(walk.route.points).length<2)throw Error('This walk has too few GPS points.');const all=await savedWalks(uid,petId);await AsyncStorage.setItem(key(uid,petId),JSON.stringify([walk,...all.filter(w=>w.id!==walk.id)]));}
export async function removeSavedWalk(uid:string,petId:string,id:string){const all=await savedWalks(uid,petId);await AsyncStorage.setItem(key(uid,petId),JSON.stringify(all.filter(w=>w.id!==id)));}

export function routeDateName(route: WalkRoute): string {
 const date=new Date(route.startedAtMs);
 return Number.isFinite(date.getTime()) ? date.toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+', '+date.toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}) : 'Recorded route';
}
export function routeDisplayName(w: SavedWalk): string {
 const name=w.name.trim();
 return !name || /^Walk\s*·/i.test(name) || name==='Past walk' ? routeDateName(w.route) : name;
}
