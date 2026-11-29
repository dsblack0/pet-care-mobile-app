import * as Location from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { View, Text, Platform, TurboModuleRegistry } from 'react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
type MapLibre = typeof import('@maplibre/maplibre-react-native');
function loadMapLibre(): MapLibre | null {
 if (Platform.OS !== 'android' && Platform.OS !== 'ios') return null;
 try {
  if (!TurboModuleRegistry.get('MLRNCameraModule')) return null;
  return require('@maplibre/maplibre-react-native') as MapLibre;
 } catch { return null; }
}
const nativeMaps = loadMapLibre();
import { colors } from '@/constants/theme';
import type { WalkPoint } from '../../../models/memories';
export function RoutePreview({points,live=false}:{points:WalkPoint[];live?:boolean}){
 if (!nativeMaps) return <View style={{minHeight:120,padding:16,borderRadius:16,backgroundColor:colors.surface,justifyContent:'center',gap:8}}><Text style={{color:colors.text,fontWeight:'bold'}}>Street map unavailable in this build</Text><Text style={{color:colors.textMuted}}>Install a new Pawmily APK with native MapLibre support. You can still log a walk manually.</Text></View>;
 return <NativeRoutePreview points={points} live={live} maps={nativeMaps}/>;
}
function NativeRoutePreview({points,live,maps}:{points:WalkPoint[];live:boolean;maps:MapLibre}){
 const {Map,Camera,GeoJSONSource,Layer}=maps;
 const camera=useRef<CameraRef>(null);
 const coords=points.filter(p=>Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)).map(p=>[p.longitude,p.latitude] as [number, number]);
 const [previewPosition,setPreviewPosition]=useState<[number,number] | null>(null);
 const [status,setStatus]=useState('Locating you…');
 const hasPoints=coords.length>0;
 useEffect(()=>{
  if(hasPoints)return;
  let active=true;
  async function locate(){
   try {
    const permission=await Location.getForegroundPermissionsAsync();
    const granted=permission.granted?permission:await Location.requestForegroundPermissionsAsync();
    if(!active)return;
    if(!granted.granted){setStatus('Location unavailable. You can still log manually.');return;}
    const cached=await Location.getLastKnownPositionAsync({maxAge:60000,requiredAccuracy:100});
    if(active&&cached)setPreviewPosition([cached.coords.longitude,cached.coords.latitude]);
    const fix=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.High});
    if(active){setPreviewPosition([fix.coords.longitude,fix.coords.latitude]);setStatus('');}
   }catch{if(active)setStatus('Unable to locate you. You can still log manually.');}
  }
  void locate();return()=>{active=false;};
 },[hasPoints]);
 const last=coords[coords.length-1]??previewPosition;
 const longitude=last?.[0],latitude=last?.[1];
 useEffect(()=>{if(!last)return;if(live||coords.length<2){camera.current?.easeTo({center:last,zoom:16,duration:400});}else{const xs=coords.map(p=>p[0]),ys=coords.map(p=>p[1]);const x=(Math.min(...xs)+Math.max(...xs))/2,y=(Math.min(...ys)+Math.max(...ys))/2;camera.current?.setStop({bounds:[Math.min(...xs,x-.001),Math.min(...ys,y-.001),Math.max(...xs,x+.001),Math.max(...ys,y+.001)],padding:{top:35,right:35,bottom:35,left:35}});}},[points,live,longitude,latitude]);
 return <View style={{height:live?320:220,width:'100%',borderRadius:16,overflow:'hidden'}}><Map style={{flex:1}} mapStyle="https://tiles.openfreemap.org/styles/liberty" logo={false} attribution><Camera ref={camera} initialViewState={{center:last??[0,0],zoom:last?16:1}}/>{coords.length>1&&<GeoJSONSource id="walk-line" data={{type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coords}}}><Layer type="line" id="walk-stroke" style={{lineColor:colors.primary,lineWidth:5,lineCap:'round',lineJoin:'round'}}/></GeoJSONSource>}{last&&<GeoJSONSource id="walk-position" data={{type:'Feature',properties:{},geometry:{type:'Point',coordinates:last}}}><Layer type="circle" id="walk-dot" style={{circleRadius:6,circleColor:colors.primary,circleStrokeColor:'white',circleStrokeWidth:2}}/></GeoJSONSource>}</Map>{!hasPoints&&!!status&&<Text style={{position:'absolute',top:8,left:8,right:8,padding:8,backgroundColor:colors.surface,color:colors.text}}>{status}</Text>}</View>;
}
