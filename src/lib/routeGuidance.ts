import type { WalkPoint } from '../../models/memories';
import { distance } from './walkSession';
export function bearing(a:WalkPoint,b:WalkPoint){const r=Math.PI/180,d=(b.longitude-a.longitude)*r;return (Math.atan2(Math.sin(d)*Math.cos(b.latitude*r),Math.cos(a.latitude*r)*Math.sin(b.latitude*r)-Math.sin(a.latitude*r)*Math.cos(b.latitude*r)*Math.cos(d))/r+360)%360;}
export function guidance(points:WalkPoint[],p:WalkPoint,previous?:number){
 const lengths=[0];for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+(points[i].breakBefore?0:distance(points[i-1],points[i])));
 const total=lengths[lengths.length-1];let best={offset:Infinity,along:0,index:0};const scale=Math.cos(p.latitude*Math.PI/180);
 for(let i=1;i<points.length;i++){if(points[i].breakBefore)continue;const a=points[i-1],b=points[i],x=(b.longitude-a.longitude)*scale,y=b.latitude-a.latitude;const t=Math.max(0,Math.min(1,((p.longitude-a.longitude)*scale*x+(p.latitude-a.latitude)*y)/(x*x+y*y||1)));const q={latitude:a.latitude+t*y,longitude:a.longitude+t*(b.longitude-a.longitude)};const along=lengths[i-1]+t*(lengths[i]-lengths[i-1]),offset=distance(p,q);if(previous!==undefined&&(along<previous-35||along>previous+100))continue;if(offset<best.offset)best={offset,along,index:i};}
 if(!Number.isFinite(best.offset)){if(previous!==undefined)return guidance(points,p);return {along:0,total,offset:Infinity,remaining:total,instruction:"No continuous route",turnDistance:0};}
 const along=best.offset<=25?Math.max(previous??0,best.along):previous??best.along;let instruction='Continue along route',turnDistance=0;
 for(let i=1;i<points.length-1;i++){if(lengths[i]<along+8||points[i].breakBefore||points[i+1].breakBefore)continue;let a=i-1,b=i+1;while(a>0&&!points[a].breakBefore&&lengths[i]-lengths[a]<12)a--;while(b<points.length-1&&!points[b+1].breakBefore&&lengths[b]-lengths[i]<12)b++;const angle=(bearing(points[i],points[b])-bearing(points[a],points[i])+540)%360-180;if(Math.abs(angle)>45){instruction=angle>0?'Turn right':'Turn left';turnDistance=lengths[i]-along;break;}}
 return {along,total,offset:best.offset,remaining:Math.max(0,total-along),instruction,turnDistance};
}
