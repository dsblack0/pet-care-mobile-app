import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import type { WalkRoute, WalkPoint } from '../../models/memories';
export const TASK = 'pawmily-walk-location';
const KEY = 'pawmily.walk.session.v1';
export type Session = WalkRoute & { owner: string; running: boolean; lastAt: number; activeSince: number; lastAccuracy: number; gap: boolean };
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn:()=>Promise<T>):Promise<T>{ const next=queue.then(fn,fn); queue=next.catch(()=>{}); return next; }
export async function readWalk():Promise<Session|null>{const raw=await AsyncStorage.getItem(KEY);return raw?JSON.parse(raw):null;}
export function writeWalk(s:Session|null){return serial(async()=>{if(s)await AsyncStorage.setItem(KEY,JSON.stringify(s));else await AsyncStorage.removeItem(KEY);});}
export function distance(a:WalkPoint,b:WalkPoint){const r=Math.PI/180;const h=Math.sin((b.latitude-a.latitude)*r/2)**2+Math.cos(a.latitude*r)*Math.cos(b.latitude*r)*Math.sin((b.longitude-a.longitude)*r/2)**2;return 12742000*Math.asin(Math.sqrt(Math.min(1,h)));}
export function elapsed(s:Session){return s.durationSeconds+(s.running?Math.max(0,Math.floor((Date.now()-s.activeSince)/1000)):0);}
TaskManager.defineTask<{locations:Location.LocationObject[]}>(TASK,async({data,error})=>{if(error||!data)return;await serial(async()=>{const s=await readWalk();if(!s?.running)return;for(const fix of data.locations.sort((a,b)=>a.timestamp-b.timestamp)){const a=fix.coords.accuracy??Infinity;if(a>15||fix.timestamp<s.activeSince||fix.timestamp<=s.lastAt||s.points.length>=10000)continue;const p={latitude:fix.coords.latitude,longitude:fix.coords.longitude};if(!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude))continue;const prev=s.points[s.points.length-1];if(prev){const d=distance(prev,p),dt=(fix.timestamp-s.lastAt)/1000;if(!s.gap&&dt<120&&(d<Math.max(5,(a+s.lastAccuracy)*0.5)||d/dt>4.5))continue;if(!s.gap&&dt<120)s.distanceMeters+=d;}s.points.push(p);s.lastAt=fix.timestamp;s.lastAccuracy=a;s.gap=false;}await AsyncStorage.setItem(KEY,JSON.stringify(s));});});
export async function pauseWalk(){if(await Location.hasStartedLocationUpdatesAsync(TASK))await Location.stopLocationUpdatesAsync(TASK);return serial(async()=>{const s=await readWalk();if(!s)return null;s.durationSeconds=elapsed(s);s.running=false;s.gap=true;await AsyncStorage.setItem(KEY,JSON.stringify(s));return s;});}
export async function startWalk(s:Session){s.running=true;s.activeSince=Date.now();s.gap=true;await writeWalk(s);try{await Location.startLocationUpdatesAsync(TASK,{accuracy:Location.Accuracy.BestForNavigation,distanceInterval:5,timeInterval:2000,pausesUpdatesAutomatically:false,showsBackgroundLocationIndicator:true,foregroundService:{notificationTitle:'Pawmily is recording your walk',notificationBody:'Your route is being saved while you walk.',killServiceOnDestroy:false}});}catch(e){await pauseWalk();throw e;}}
