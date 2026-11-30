import * as Location from 'expo-location';
import { useEffect, useRef, useState, useMemo } from 'react';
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
import { validPoints } from '@/lib/savedWalks';
import { colors } from '@/constants/theme';
import type { WalkPoint } from '../../../models/memories';
type Props={points:WalkPoint[];live?:boolean;reference?:WalkPoint[];position?:WalkPoint;locate?:boolean;heading?:number;follow?:boolean};
export function RoutePreview({points,live=false,reference,position,locate=live,heading,follow=true}:Props){
 if (!nativeMaps) return <View style={{minHeight:120,padding:16,borderRadius:16,backgroundColor:colors.surface,justifyContent:'center',gap:8}}><Text style={{color:colors.text,fontWeight:'bold'}}>Street map unavailable in this build</Text><Text style={{color:colors.textMuted}}>Install a new Pawmily APK with native MapLibre support. You can still log a walk manually.</Text></View>;
 return <NativeRoutePreview points={points} live={live} reference={reference} position={position} locate={locate} heading={heading} follow={follow} maps={nativeMaps}/>;
}
function NativeRoutePreview({points,live,reference,position,locate,heading,follow,maps}:Props & {maps:MapLibre}){
 const {Map,Camera,GeoJSONSource,Layer}=maps;
 const camera=useRef<CameraRef>(null);
 const coords=useMemo(()=>validPoints(points).map(p=>[p.longitude,p.latitude] as [number,number]),[points]);
 const segments=(ps:WalkPoint[]|undefined)=>{const result:[number,number][][]=[];for(const p of validPoints(ps)){if(!result.length||p.breakBefore)result.push([]);result[result.length-1].push([p.longitude,p.latitude]);}return result.filter(a=>a.length>1);};
 const walkSegments=useMemo(()=>segments(points),[points]);const guideSegments=useMemo(()=>segments(reference),[reference]);
 const guide=useMemo(()=>validPoints(reference).map(p=>[p.longitude,p.latitude] as [number,number]),[reference]);
 const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 const extent=guide.length?guide:coords;
 const bounds=useMemo(()=>{if(extent.length<2)return undefined;let w=180,e=-180,s=90,n=-90;for(const [x,y] of extent){w=Math.min(w,x);e=Math.max(e,x);s=Math.min(s,y);n=Math.max(n,y);}return [w-.0002,s-.0002,e+.0002,n+.0002] as [number,number,number,number];},[extent]);
 const [previewPosition,setPreviewPosition]=useState<[number,number] | null>(null);
 const [status,setStatus]=useState('Locating you…');
 const hasPoints=coords.length>0;
 useEffect(()=>{
  if(hasPoints||!locate||position)return;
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
 },[hasPoints,locate,!!position]);
 const last=position?[position.longitude,position.latitude] as [number,number]:coords[coords.length-1]??previewPosition;
 const center=last??guide[0];
 const longitude=center?.[0],latitude=center?.[1];
 const padding={top:32,right:32,bottom:32,left:32};
 useEffect(()=>{if(!ready)return;if(live&&follow&&longitude!=null&&latitude!=null){camera.current?.easeTo({center:[longitude,latitude],zoom:17,duration:400});}else if(bounds){camera.current?.fitBounds(bounds,{padding,duration:0});}else if(longitude!=null&&latitude!=null){camera.current?.jumpTo({center:[longitude,latitude],zoom:16});}},[ready,live,follow,longitude,latitude,bounds]);
 return <View style={{height:live?320:240,width:'100%',borderRadius:16,overflow:'hidden'}}>
 <Map style={{flex:1}} mapStyle="https://tiles.openfreemap.org/styles/liberty" logo={false} attribution onDidFinishLoadingStyle={()=>{setReady(true);setFailed(false);}} onDidFailLoadingMap={()=>setFailed(true)}>
 <Camera ref={camera} initialViewState={bounds&&!live?{bounds,padding}:{center:center??[0,0],zoom:center?16:1}}/>
 {guideSegments.length>0&&<GeoJSONSource id="reference-route" data={{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:guideSegments}}}><Layer id="reference-line" type="line" style={{lineColor:'#2878c8',lineWidth:6,lineOpacity:.75,lineCap:'round',lineJoin:'round'}}/></GeoJSONSource>}
 {walkSegments.length>0&&<GeoJSONSource id="walk-line" data={{type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates:walkSegments}}}><Layer type="line" id="walk-stroke" style={{lineColor:colors.primary,lineWidth:4,lineCap:'round',lineJoin:'round'}}/></GeoJSONSource>}
 {last&&<GeoJSONSource id="walk-position" data={{type:'Feature',properties:{},geometry:{type:'Point',coordinates:last}}}><Layer type="circle" id="walk-dot" style={{circleRadius:6,circleColor:colors.primary,circleStrokeColor:'white',circleStrokeWidth:2}}/></GeoJSONSource>}
 </Map>{live&&follow&&heading!==undefined&&position&&<View pointerEvents="none" style={{position:"absolute",top:"50%",left:"50%",width:24,height:24,marginLeft:-12,marginTop:-12,alignItems:"center",justifyContent:"center",transform:[{rotate:`${heading}deg`}]}}><Text style={{color:colors.primary,fontSize:22,fontWeight:"bold"}}>▲</Text></View>}{(failed||(!hasPoints&&locate&&!position&&status))&&<Text style={{position:'absolute',top:8,left:8,right:8,padding:8,backgroundColor:colors.surface,color:colors.text}}>{failed?'Street map failed to load. Check your internet connection.':status}</Text>}</View>;
}
