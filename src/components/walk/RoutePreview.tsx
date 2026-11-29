import { useEffect, useRef } from 'react';
import { View, Text } from 'react-native';
import { MapView, Camera, ShapeSource, LineLayer, CircleLayer } from '@maplibre/maplibre-react-native';
import { colors } from '@/constants/theme';
import type { WalkPoint } from '../../../models/memories';
export function RoutePreview({points,live=false}:{points:WalkPoint[];live?:boolean}){
 const camera=useRef<Camera>(null);
 const coords=points.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)).map(p=>[p.longitude,p.latitude]);
 const last=coords[coords.length-1];
 useEffect(()=>{if(!last)return;if(live||coords.length<2){camera.current?.setCamera({centerCoordinate:last,zoomLevel:16,animationDuration:400});}else{const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;camera.current?.fitBounds([Math.max(...xs,x+.001),Math.max(...ys,y+.001)],[Math.min(...xs,x-.001),Math.min(...ys,y-.001)],35,0);}},[points,live]);
 if(!last)return <View style={{height:220,justifyContent:'center',alignItems:'center',backgroundColor:colors.primarySoft}}><Text>Waiting for accurate GPS…</Text></View>;
 return <View style={{height:live?320:220,borderRadius:16,overflow:'hidden'}}><MapView style={{flex:1}} mapStyle="https://tiles.openfreemap.org/styles/liberty" logoEnabled={false} attributionEnabled><Camera ref={camera} defaultSettings={{centerCoordinate:last,zoomLevel:16}}/><ShapeSource id="walk-line" shape={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords.length>1?coords:[last,last]}}}><LineLayer id="walk-stroke" style={{lineColor:colors.primary,lineWidth:5,lineCap:'round',lineJoin:'round'}}/></ShapeSource><ShapeSource id="walk-position" shape={{type:'Feature',properties:{},geometry:{type:'Point',coordinates:last}}}><CircleLayer id="walk-dot" style={{circleRadius:6,circleColor:colors.primary,circleStrokeColor:'white',circleStrokeWidth:2}}/></ShapeSource></MapView></View>;
}
